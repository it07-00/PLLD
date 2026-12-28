"""API test with synthetic data only in the isolated online.py database."""
from typing import NamedTuple


class ProjectFixture(NamedTuple):
    project: int
    approved_job: int
    current_job: int
    first_worker: int


def exercise_projects(api, password):
    def login(name):
        return api('login',dict(username=name,password=password))['token']
    admin=login('admin')
    api('create_user',dict(username='manager',password=password),admin)
    staff=login('manager')
    def call(op, token=admin, expect=200, **body):
        return api('occupation',dict(op=op,**body),token,expect)
    pid=call('create', company='Đơn vị kiểm thử',name='Đánh giá xưởng',agency='Phòng khảo sát')['id']
    def p(op, **kw):
        return call(op,project=pid,**kw)
    assert not call('list',staff)['projects']
    p('home',token=staff,expect=403)
    p('audit',token=staff,expect=403)
    p('member',username='manager',role='manager',revision=1)
    tokens={}
    for i,role in enumerate(['technician','surveyor','reviewer','approver','viewer']):
        api('create_user', dict(username=role,password=password),admin)
        p('member',username=role,role=role,revision=i+2,token=staff)
        tokens[role]=login(role)
    rules=p('home')['project']['rules']
    p('rule',revision=7,rule=dict(rules['4'],version='Thử 2',weight='Phương pháp kiểm thử'))
    jid=p('job',revision=8,token=staff,name='Vận hành',factory='Nhà máy 1',department='Tổ 1',site='Xưởng A',population=2,margin=0,basis='Toàn bộ')['id']
    def j(op, role=None, **kw):
        return p(op,job=jid,token=tokens[role] if role else admin,**kw)
    def change(op,role=None,**kw):
        return j(op,role,revision=j('open')['job']['revision'],**kw)
    change('applyRules','viewer',projectRevision=9,expect=403)
    change('applyRules',projectRevision=9)
    person=dict(name='Nguyễn An',code='LD01',shift='Ca 1',minutes=480)
    change('workers','viewer',rows=[person],expect=403)
    change('workers',rows=[person,dict(person,code='ld01')],expect=409)
    assert not j('open')['workers']
    change('workers',rows=[person,dict(person,code='LD02',name='Trần Mai')])
    change('applyRules',projectRevision=9,expect=409)
    a,b=[x['id'] for x in j('open')['workers']]
    times=['2026-01-01T08:00','2026-01-01T12:00','2026-01-01T16:00']
    answers={k:dict(status='na',note='Ngoài phạm vi') for k,v in rules.items() if v['group']!='A'}
    answers.update({'14.1':dict(value=250,end=300),'14.2':dict(value=250,end=301),'15.2':dict(value=5,end=4),'21.2':dict(value=0),'22.2':dict(value=8),'23.1':dict(value=2),'20.1':dict(value=2100)})
    for x in answers.values():
        if 'value' in x: x['observations']='Biên bản ba thời điểm QA'
    form=dict(times=times,answers=answers)
    def save(worker,revision,done,form=form,expect=200):
        return j('save','surveyor',worker=worker,revision=revision,done=done,form=form,expect=expect)
    save(a,0,True,{},422)
    save(a,0,False)
    save(a,0,False,expect=409)
    save(b,0,True)
    audit=j('history',worker=a)['rows'][0]
    j('recover','surveyor',worker=a,revision=1,id=audit['id'])
    save(a,2,True)
    assert j('survey',worker=a)['inspection']['answers']['21.2']['status']=='zero'
    row=dict(code='4',position='Máy 1',shift='Ca 1',times=times,values=[1,2,3],pick=1,basis='Vị trí đại diện')
    change('measures','technician',rows=[row,dict(row,position='Máy 2',pick=3)])
    assert any('chưa liên kết' in e for e in j('open')['check']['errors'])
    for worker in (a,b):
        change('exposure','technician',worker=worker,rows=[dict(position='Máy 1',minutes=481,basis='QA')],expect=422)
        change('exposure','technician',worker=worker,rows=[dict(position='Máy 1',minutes=240,basis='QA'),dict(position='Máy 2',minutes=240,basis='QA')])
    plan=[dict(code=k,worker=a,reason='Kiểm thử',minutes=480) for k in ['4','14.1','15.2','21.2','22.2','23.1']]
    change('calculate','reviewer',plan=plan+[dict(plan[1],code='14.2')])
    assert j('open')['job']['state']=='draft'
    change('confirm','reviewer',note='Duyệt',expect=409)
    change('calculate','reviewer',plan=plan[:5])
    assert not j('open')['check']['level']
    extra=dict(plan[1],code='20.1')
    change('calculate','reviewer',plan=plan[1:]+[extra])
    assert not j('open')['check']['level']
    change('calculate','reviewer',plan=plan+[extra])
    assert len(j('open')['check']['lines'])==7 and j('open')['check']['level']
    change('calculate','reviewer',plan=plan)
    x=j('open')
    assert x['job']['state']=='calculated',x['check']['errors']
    assert x['check']['lines'][0]['value']==2 and x['check']['level']=='II'
    change('approve','approver',note='Duyệt',expect=409)
    change('confirm','reviewer',note='Chưa kiểm tra',expect=422)
    change('confirm','reviewer',note='Đã kiểm tra',verified=True)
    save(a,3,False,expect=409)
    change('return','approver',note='Rà soát')
    returned=j('open')
    assert len(returned['check']['plan'])==6 and returned['job']['state']=='draft'
    change('approve','approver',note='Phê duyệt',verified=True,expect=409)
    change('calculate','reviewer',plan=plan)
    change('confirm','reviewer',note='Đã rà soát',verified=True)
    change('approve','approver',note='Phê duyệt',verified=True)
    change('return',note='Gỡ khóa',expect=409)
    assert change('report','viewer')['job']['state']=='approved'
    assert p('audit')['rows']
    other=p('job',revision=9,name='Bảo trì',factory='Nhà máy 1',department='Tổ 2',site='Xưởng B',population=1500,margin=10,basis='Mẫu đại diện')['id']
    p('workers',job=other,revision=1,rows=[dict(person,code=f'NV{i}') for i in range(1500)])
    assert len(p('home')['workers'])==1502
    roster=p('open',job=other)['workers']
    wid=roster[0]['id']
    p('task',job=other,worker=wid,token=tokens['viewer'],expect=403)
    p('task',job=other,worker=a,token=tokens['surveyor'],expect=404)
    assert p('task',job=other,worker=wid,token=tokens['surveyor'])['next']==roster[1]['id']
    p('save',job=other,worker=wid,form=form,revision=0,done=False,token=tokens['surveyor'])
    print('Project lifecycle, roles, rules, audit, 1500-worker import OK')
    return ProjectFixture(project=pid, approved_job=jid, current_job=other, first_worker=wid)


def verify_imports_and_evidence(page, click, screen, url):
    from pathlib import Path
    import tempfile
    import openpyxl

    def upload(rows, duplicate=False):
        click('Nhập Excel')
        with tempfile.TemporaryDirectory() as tmp:
            with page.expect_download() as download:
                click('Tải tệp Excel mẫu')
            path = Path(tmp) / 'test.xlsx'
            download.value.save_as(path)
            book = openpyxl.load_workbook(path)
            for row in rows:
                book.active.append(row)
            choose = page.get_by_label('Chọn tệp Excel')
            if duplicate:
                book.active['A3'] = rows[0][0]
                book.save(path)
                choose.set_input_files(path)
                page.get_by_text('Dòng 3 thiếu hoặc trùng mã / bộ đo.').first.wait_for()
                assert not page.get_by_role('button', name='Nhập 2 dòng').count()
                book.active['A3'] = rows[1][0]
            book.save(path)
            book.close()
            choose.set_input_files(path)
            click(f'Nhập {len(rows)} dòng')
            choose.wait_for(state='hidden')

    page.set_viewport_size({'width': 820, 'height': 1100})
    page.goto(url + '&tab=workers')
    upload([['001', 'Nguyễn An', 'A', 480], ['002', 'Trần Mai', 'A', 480]], duplicate=True)
    page.locator('.oc-roster').get_by_text('001 · Nguyễn An', exact=True).wait_for()
    screen('tablet-import')
    page.locator('.oc-sections').get_by_role('button', name='Nhóm A').click()
    upload([['4', 'Máy A', 'A', '2026-01-01T08:00', '2026-01-01T10:00', '2026-01-01T16:00', 1, 2, 3, 2, 'Biên bản']])
    page.get_by_text('Kết quả đo môi trường Nhóm A · 1 bộ đo').wait_for()
    page.locator('.oc-sections').get_by_role('button', name='Nhóm B').click()
    search = page.get_by_label('Lọc nhanh theo tên hoặc mã chỉ tiêu')
    search.fill('14.1')
    page.get_by_label('Ảnh minh chứng 14.1', exact=True).set_input_files('public/logo.png')
    page.get_by_text('Đã lưu nháp · v1', exact=True).first.wait_for()
    page.reload()
    search.fill('14.1')
    page.get_by_role('button', name='Xem ảnh minh chứng #').click()
    image = page.get_by_alt_text('Minh chứng 14.1', exact=True)
    image.wait_for()
    assert image.evaluate('async img => { await img.decode(); return img.naturalWidth > 0 }')
    screen('tablet-evidence')
    page.set_viewport_size({'width': 1440, 'height': 960})
    print('Tablet, duplicate codes, Excel roster and measurements, saved evidence OK')

def browser_projects(page,click,screen):
    from pathlib import Path
    import tempfile
    import openpyxl
    click('Điều kiện lao động')
    ui=page.locator('.occ')
    def tab(name):
        ui.get_by_role('navigation').get_by_role('button',name=name,exact=True).click()
        ui.locator(':scope > fieldset:not([disabled])').wait_for()
    def button(name):
        ui.get_by_role('button',name=name,exact=True).first.click()
    ui.get_by_text('Tiến độ dự án').wait_for()
    screen('project-overview')
    for name in ['Dự án','Người lao động','Phiếu B và C','Đo nhóm A','Tiếp xúc','Kiểm tra','Phân loại','Phê duyệt','Chỉ tiêu','Nhật ký','Báo cáo']:
        tab(name)
        if name=='Phân loại':
            ui.get_by_text('Bảng tính theo nghề').wait_for()
            screen('project-result')
    verify_reports(page, ui)
    tab('Người lao động')
    ui.locator('.oc-head select').nth(1).select_option(index=1)
    ui.get_by_text('Danh sách khảo sát · 1500 người').wait_for(timeout=20000)
    page.set_viewport_size({'width':390,'height':844})
    screen('project-workers-mobile')
    tab('Phiếu B và C')
    ui.get_by_text('Tâm sinh lý lao động',exact=True).wait_for()
    ui.get_by_label('Lọc theo tên hoặc mã').fill('14.1')
    ui.get_by_label('Đầu ca',exact=True).fill('250')
    ui.get_by_label('Cuối ca',exact=True).fill('300')
    ui.get_by_text('2 điểm trước điều chỉnh',exact=True).wait_for()
    screen('project-survey-mobile')
    page.set_viewport_size({'width':820,'height':1000})
    screen('project-survey-tablet')
    page.set_viewport_size({'width':1440,'height':960})
    tab('Đo nhóm A')
    ui.get_by_role('combobox',name='Chỉ tiêu A',exact=True).select_option('4')
    screen('project-measure')
    assert not ui.locator('[role=alert]').count()
    print('Project tabs, mobile, tablet, autosave OK')
    button('+ Dự án')
    def fill(name,v):
        ui.get_by_label(name,exact=True).fill(str(v))
    fill('Doanh nghiệp','Cơ sở Excel')
    fill('Tên dự án','Kiểm thử nhập')
    fill('Đơn vị đánh giá','QA')
    button('Tạo dự án')
    for name,v in [('Nhà máy','Xưởng 1'),('Phòng ban / bộ phận','Tổ A'),('Nghề, công việc','Thử nghiệm'),('Nơi đánh giá','Số 1'),('Tổng số người làm nghề (N)','4'),('Sai số e (%) · điều tra toàn bộ nhập 0','0'),('Căn cứ và phương án lấy mẫu','Toàn bộ')]:
        fill(name,v)
    button('Thêm nghề')
    def upload(data):
        ui.get_by_text('Nhập Excel · Tải mẫu').click()
        with tempfile.TemporaryDirectory() as tmp:
            with page.expect_download() as response:
                button('Tải mẫu Excel')
            path=Path(tmp)/'test.xlsx'
            response.value.save_as(path)
            wb=openpyxl.load_workbook(path)
            for row in data:
                wb.active.append(row)
            wb.save(path)
            ui.locator('input[type=file]').set_input_files(path)
    upload([['001','Nguyễn An','A',480],['001','Trần Mai','A',480]])
    ui.get_by_text('Dòng 3 thiếu hoặc trùng mã / bộ đo.').wait_for()
    ui.locator('[role=alert] button').click()
    ui.get_by_text('Nhập Excel · Tải mẫu').click()
    upload([['001','Nguyễn An','A',480],['002','Trần Mai','A',480]])
    button('Nhập 2 dòng')
    ui.get_by_text('001 · Nguyễn An',exact=True).wait_for()
    tab('Đo nhóm A')
    upload([['4','Máy A','A','2026-01-01T08:00','2026-01-01T10:00','2026-01-01T16:00',1,2,3,2,'Biên bản']])
    button('Nhập 1 dòng')
    ui.get_by_text('Kết quả đo A · 1',exact=True).wait_for()
    tab('Phiếu B và C')
    fill('Lọc theo tên hoặc mã','14.2')
    page.context.set_offline(True)
    fill('Đầu ca','205')
    ui.get_by_text('Chưa lưu',exact=True).first.wait_for()
    page.context.set_offline(False)
    ui.get_by_text('Đã lưu nháp · v1',exact=True).wait_for()
    ui.locator('input[type=file]').first.set_input_files('public/logo.png')
    ui.get_by_text('Đã lưu nháp · v2',exact=True).wait_for()
    tab('Người lao động')
    tab('Phiếu B và C')
    fill('Lọc theo tên hoặc mã','14.2')
    assert ui.get_by_label('Đầu ca',exact=True).input_value()=='205'
    ui.locator('button',has_text='Xem ảnh #').click()
    ui.locator('img[alt^="Minh chứng"]').wait_for()
    print('Excel imports, duplicate detection, network recovery OK')


def verify_reports(page, ui):
    from pathlib import Path
    import tempfile
    import openpyxl, fitz, docx
    ui.locator('.oc-report').last.wait_for()
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(10):
            for k,ext in enumerate(['docx','xlsx','pdf']):
                with page.expect_download(timeout=20000) as info:
                    ui.locator('.oc-report').nth(i).get_by_role('button').nth(k).click()
                file=Path(tmp)/f'{i}.{ext}'
                info.value.save_as(file)
                assert info.value.suggested_filename.endswith('.'+ext)
                if k==0:
                    doc=docx.Document(file)
                    assert doc.tables and 'Đơn vị kiểm thử' in ' '.join(p.text for p in doc.paragraphs)
                elif k==1:
                    wb=openpyxl.load_workbook(file)
                    assert wb.active['A1'].value and wb.active.max_row>4
                else:
                    with fitz.open(file) as pdf:
                        content=' '.join(p.get_text() for p in pdf)
                        assert 'Đơn vị kiểm thử' in content,content[:250]
                        if i==5: assert '14.1' in content and 'II' in content
    print('10 reports × 3 file types verified')
