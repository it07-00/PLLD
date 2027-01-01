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
    change('calculate','reviewer',plan=plan+[dict(plan[1],code='14.2')],expect=422)
    assert j('open')['job']['state']=='draft'
    change('confirm','reviewer',note='Duyệt',expect=409)
    change('calculate','reviewer',plan=plan[:5])
    assert not j('open')['check']['level']
    extra=dict(plan[1],code='20.1')
    change('calculate','reviewer',plan=plan[1:]+[extra])
    assert not j('open')['check']['level']
    change('calculate','reviewer',plan=plan+[extra])
    assert len(j('open')['check']['lines'])==7 and j('open')['check']['level']
    change('calculate','reviewer',plan=plan,expect=409)
    assert len(j('open')['check']['lines'])==7
    change('return','reviewer',note='Điều chỉnh số yếu tố')
    change('calculate','reviewer',plan=plan)
    x=j('open')
    assert x['job']['state']=='calculated',x['check']['errors']
    # Two equal exposures at C/G = 1 and 3 give C/G = 2, excess = 1.
    dust = x['check']['lines'][0]
    assert (dust['code'], dust['ratio'], dust['value'], dust['base']) == ('4', 2, 1, 3)
    assert x['check']['level']=='II'
    plan[1]['supplementaryCodes'] = ['14.2']
    change('calculate', 'reviewer', plan=plan, expect=409)
    change('return','reviewer',note='Bổ sung mã tham khảo')
    change('calculate', 'reviewer', plan=plan)
    change('calculate', 'reviewer', plan=plan)
    enriched = j('open')['check']
    assert len(enriched['lines']) == 6 and enriched['plan'][1]['supplementaryCodes'] == ['14.2']
    for key in ['sum', 'mean', 'level']:
        assert enriched[key] == x['check'][key]
    change('approve','approver',note='Duyệt',expect=409)
    change('confirm','reviewer',note='Chưa kiểm tra',expect=422)
    change('confirm','reviewer',note='Đã kiểm tra',verified=True)
    save(a,3,False,expect=409)
    change('return','approver',note='Rà soát')
    returned=j('open')
    assert len(returned['check']['plan'])==6 and returned['job']['state']=='draft'
    assert returned['check']['plan'][1]['supplementaryCodes'] == ['14.2']
    change('approve','approver',note='Phê duyệt',verified=True,expect=409)
    change('calculate','reviewer',plan=plan)
    change('confirm','reviewer',note='Đã rà soát',verified=True)
    change('approve','approver',note='Phê duyệt',verified=True)
    change('return',note='Gỡ khóa',expect=409)
    report = change('report', 'viewer')
    assert report['job']['state']=='approved' and report['check']['plan'][1]['supplementaryCodes']==['14.2']
    change('savePlan', 'reviewer', plan=[], expect=409)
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
    change('savePlan', 'viewer', plan=[], expect=409)
    p('savePlan', job=other, token=tokens['surveyor'], revision=3, plan=[], expect=403)
    fork = j('forkJob', site='Xưởng A kỳ 2')['id']
    copied = p('open', job=fork)['check']['plan']
    assert copied[1] == {'code': '14.1', 'supplementaryCodes': ['14.2']}
    p('savePlan', job=fork, revision=1, planVersion=2, plan=[dict(code='14.2')])
    source_revision = report['job']['revision']
    copy = dict(job=fork, revision=2, sourceJob=jid, sourceRevision=source_revision, codes=['4', '23.1'])
    for op in ['previewPlanCopy', 'copyPlan']:
        for role in ['viewer', 'technician', 'surveyor', 'approver']:
            p(op, token=tokens[role], expect=403, **copy)
        change(op, 'reviewer', sourceJob=fork, sourceRevision=2, codes=['14.2'], expect=409)
    preview = p('previewPlanCopy', token=staff, **copy)
    assert preview['rows'][1]['status'] == 'duplicate'
    assert preview['sourceRevision'] == source_revision
    p('copyPlan', token=tokens['reviewer'], **copy)
    assert p('open', job=fork)['check']['plan'] == [dict(code=c) for c in ['14.2', '4', '23.1']]
    p('copyPlan', token=staff, **dict(copy, revision=3, codes=['15.2']))
    assert j('open')['job']['revision'] == source_revision
    p('deleteJob', job=fork, revision=4)
    rev = p('home')['project']['revision']
    p('editProject',revision=rev,company='Tên mới',agency='Cơ quan mới',name='Kỳ mới',meta=dict(projectCode='NEW'))
    reprint = change('report', 'viewer')
    assert reprint['project']['company'] == 'Đơn vị kiểm thử'
    assert reprint['project']['agency'] == 'Phòng khảo sát'
    assert reprint['meta']['projectCode'] == report['meta']['projectCode']
    assert reprint['job']['revision'] == report['job']['revision']
    p('editProject',revision=rev+1,company='Đơn vị kiểm thử',agency='Phòng khảo sát',name='Đánh giá xưởng',meta=report['meta'])
    print('Project lifecycle, roles, rules, audit, 1500-worker import OK')
    return ProjectFixture(project=pid, approved_job=jid, current_job=other, first_worker=wid)


def verify_plan_copy(page, url, source, screen=None, concurrent_edit=None):
    page.goto(url + '&tab=plan')
    launch = page.get_by_role('button', name='Lấy phương án từ nghề khác', exact=True)
    dialog = page.get_by_role('dialog')
    def open_copy():
        launch.click()
        dialog.get_by_label('Nghề nguồn', exact=True).select_option(str(source))
        dialog.get_by_text('Trùng yếu tố', exact=True).first.wait_for()
    def choice(code):
        return dialog.get_by_role('checkbox', name='Sao chép ' + code, exact=True)
    open_copy()
    assert choice('14.1').is_disabled() and not choice('21.2').is_checked()
    choice('21.2').check()
    dialog.get_by_role('button', name='Hủy', exact=True).click()
    assert not page.locator('.occ tbody').get_by_text('21.2', exact=True).count()
    open_copy()
    assert not choice('21.2').is_checked()
    dialog.get_by_label('Chọn tất cả yếu tố hợp lệ', exact=True).check()
    assert choice('21.2').is_checked()
    if concurrent_edit:
        concurrent_edit()
        dialog.get_by_role('button', name='Thêm 1 yếu tố', exact=True).click()
        dialog.get_by_role('button', name='Tải lại để đối chiếu', exact=True).click()
        dialog.get_by_text('Trùng yếu tố', exact=True).first.wait_for()
        assert not choice('21.2').is_checked()
        choice('21.2').check()
    else:
        # Switching sources cannot carry over a checked row from a different job.
        picker = dialog.get_by_label('Nghề nguồn', exact=True)
        other = next(value for value in picker.locator('option').evaluate_all('items => items.map(x => x.value)') if value and value != str(source))
        picker.select_option(other)
        dialog.get_by_text('Trùng yếu tố', exact=True).first.wait_for()
        assert not choice('21.2').is_checked()
        picker.select_option(str(source))
        dialog.get_by_text('Trùng yếu tố', exact=True).first.wait_for()
        assert not choice('21.2').is_checked()
        choice('21.2').check()
    if screen:
        for width, height in [(1440, 960), (390, 844), (820, 1100)]:
            page.set_viewport_size({'width': width, 'height': height})
            choice('21.2').locator('..').scroll_into_view_if_needed()
            screen(f'copy-{width}')
            assert dialog.evaluate('el => el.scrollWidth <= el.clientWidth')
    dialog.get_by_role('button', name='Thêm 1 yếu tố', exact=True).evaluate('b => { b.click(); b.click() }')
    dialog.wait_for(state='hidden')
    page.reload()
    page.locator('.occ tbody').get_by_text('21.2', exact=True).wait_for()
    page.locator('.oc-plan-extra').filter(has_text='14.2').wait_for()
    open_copy()
    assert choice('21.2').is_disabled() and dialog.get_by_label('Chọn tất cả yếu tố hợp lệ', exact=True).is_disabled()
    dialog.get_by_role('button', name='Hủy', exact=True).click()
    page.set_viewport_size({'width': 1440, 'height': 960})
    print('Plan copy preview, cancel, duplicates, double submit and reload OK')


def verify_plan_picker(page, url, screen=None, concurrent_edit=None):
    page.goto(url + '&tab=plan')
    def button(name):
        return page.get_by_role('button', name=name, exact=True)
    button('Chọn chỉ tiêu').click()
    dialog = page.get_by_role('dialog')
    def pick(code):
        return dialog.get_by_role('checkbox', name=f'Chọn {code}', exact=True)
    if screen:
        for width, height in [(1440, 960), (390, 844), (820, 1100)]:
            page.set_viewport_size({'width': width, 'height': height})
            screen(f'plan-{width}')
            assert dialog.evaluate('el => el.scrollWidth <= el.clientWidth')
            if width == 390:
                block = dialog.locator('.oc-factor').filter(has=page.get_by_role('checkbox', name='Chọn 14.1', exact=True))
                assert block.get_by_role('checkbox', name='Chọn 14.2').count() == 1
                assert dialog.locator('.oc-mobile-summary').is_visible()
    search = dialog.get_by_label('Tìm mã hoặc tên chỉ tiêu')
    dialog.get_by_role('button', name='A 19', exact=True).click()
    assert dialog.get_by_role('checkbox').count() == 19
    dialog.get_by_role('button', name='Tất cả 54', exact=True).click()
    search.fill('tieng on')
    pick('5').check()
    assert button('Lưu nháp').is_enabled()
    if not concurrent_edit:
        button('Lưu nháp').click()
        dialog.wait_for(state='hidden')
        page.reload()
        button('Chỉnh phương án').click()
        assert pick('5').is_checked()
    search.fill('')
    for code in ['4', '14.1', '14.2', '15.2', '22.2', '23.1']:
        pick(code).check()
    dialog.get_by_text('7 chỉ tiêu · 6 yếu tố · 1 tham khảo', exact=True).wait_for()
    pick('14.1').click()
    dialog.get_by_role('button', name='Quay lại', exact=True).click()
    assert pick('14.1').is_checked()
    button('Đặt 14.2 làm chính').click()
    button('Đặt 14.1 làm chính').click()
    if screen:
        screen('plan-selected')
    if concurrent_edit:
        concurrent_edit()
        button('Lưu phương án').click()
        button('Đối chiếu phiên bản').click()
        button('Giữ bản đang soạn').click()
    else:
        page.context.set_offline(True)
        try:
            button('Lưu phương án').click()
            dialog.get_by_role('alert').wait_for()
        finally:
            page.context.set_offline(False)
    assert pick('14.2').is_checked()
    button('Lưu phương án').evaluate('b => { b.click(); b.click() }')
    dialog.wait_for(state='hidden')
    page.reload()
    button('Chỉnh phương án').click()
    assert pick('14.2').is_checked()
    pick('14.2').uncheck()
    button('Hủy').click()
    button('Chỉnh phương án').click()
    assert pick('14.2').is_checked()
    button('Hủy').click()
    print('Plan selection, role swap, double submit, reload and cancel OK', 'with concurrent edit' if concurrent_edit else 'with draft and offline retry')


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
    upload([['4', 'Máy A', 'A', '2026-01-01T08:00', '2026-01-01T10:00', '2026-01-01T16:00', 1, 2, 3, 2, 'Biên bản', '', '', '', 'converted']])
    page.get_by_text('Kết quả đo môi trường Nhóm A · 1 bộ đo').wait_for()
    a_filters = page.get_by_role('group', name='Phạm vi bộ đo')
    a_filters.get_by_text('Chưa đo (1)', exact=True).click()
    page.get_by_role('button', name='Thêm bộ đo cho 5', exact=True).click()
    assert page.get_by_label('Chỉ tiêu A *').input_value() == '5'
    page.get_by_role('dialog').get_by_role('button', name='Hủy', exact=True).click()
    page.locator('.oc-sections').get_by_role('button', name='Nhóm B').click()
    filters = page.get_by_role('group', name='Phạm vi chỉ tiêu')
    filters.get_by_text('Theo phương án', exact=True).click()
    assert page.locator('.oc-item').count() == 3
    assert page.locator('.oc-item .oc-indicator-role').all_text_contents().count('Tham khảo') == 1
    filters.get_by_text('Còn thiếu (20)', exact=True).click()
    assert page.locator('.oc-item').count() == 20
    filters.get_by_text('Tất cả', exact=True).click()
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

    page.goto(url + '&tab=score')
    edit = page.locator('.occ tbody tr').filter(has_text='14.1').get_by_role('button', name='Sửa', exact=True)
    edit.click()
    dialog = page.get_by_role('dialog')
    worker = dialog.get_by_label('Phiếu người lao động đại diện *', exact=True)
    selected = worker.select_option(index=1)[0]
    minutes = dialog.get_by_label('Thời gian tiếp xúc trong ca (phút) *', exact=True)
    reason = dialog.get_by_label('Căn cứ đại diện và điều kiện áp dụng *', exact=True)
    minutes.fill('0')
    reason.fill('Biên bản kiểm tra')
    dialog.get_by_role('button', name='Lưu cấu hình yếu tố').click()
    dialog.wait_for(state='hidden')
    page.goto(url + '&tab=plan')
    page.get_by_role('button', name='Chỉnh phương án', exact=True).click()
    assert dialog.get_by_label('Chọn 14.2', exact=True).is_checked()
    dialog.get_by_role('button', name='Đặt 14.2 làm chính').click()
    dialog.get_by_role('alert').filter(has_text='0 phút').wait_for()
    dialog.get_by_role('button', name='Đặt 14.1 làm chính').click()
    dialog.get_by_label('Chọn 15.1', exact=True).check()
    dialog.get_by_role('button', name='Lưu phương án', exact=True).click()
    dialog.wait_for(state='hidden')
    page.goto(url + '&tab=score')
    edit.click()
    assert worker.input_value() == selected and minutes.input_value() == '0'
    assert reason.input_value() == 'Biên bản kiểm tra'
    dialog.get_by_role('button', name='Hủy', exact=True).click()
    assert page.locator('.oc-plan-extra').all_text_contents() == ['Tham khảo · 14.2', 'Tham khảo · 15.1']
    print('Representative worker, zero minutes, justification and supplements preserved OK')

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
        with page.expect_download(timeout=20000) as info:
            ui.get_by_role('button', name='Xuất Word mẫu', exact=True).click()
        template = Path(tmp)/'project.docx'
        info.value.save_as(template)
        doc = docx.Document(template)
        assert doc.tables and 'ĐƠN VỊ KIỂM THỬ' in ' '.join(p.text for p in doc.paragraphs)
        reports = ui.locator('.oc-report').filter(has=page.locator('.oc-fmt-xlsx'))
        assert reports.count() == 11
        for i in range(reports.count()):
            for k,ext in enumerate(['docx','xlsx','pdf']):
                with page.expect_download(timeout=20000) as info:
                    reports.nth(i).locator('.oc-fmt-' + ext).click()
                file=Path(tmp)/f'{i}.{ext}'
                info.value.save_as(file)
                assert info.value.suggested_filename.endswith('.'+ext)
                if k==0:
                    doc=docx.Document(file)
                    assert doc.tables and 'Đơn vị kiểm thử' in ' '.join(p.text for p in doc.paragraphs)
                    content = ' '.join(p.text for p in doc.paragraphs) + ' ' + ' '.join(cell.text for t in doc.tables for row in t.rows for cell in row.cells)
                elif k==1:
                    wb=openpyxl.load_workbook(file)
                    assert wb.active['A1'].value and wb.active.max_row>4
                    content = ' '.join(str(v) for sh in wb for row in sh.values for v in row if v is not None)
                    wb.close()
                else:
                    with fitz.open(file) as pdf:
                        content=' '.join(p.get_text() for p in pdf)
                        assert 'Đơn vị kiểm thử' in content,content[:250]
                        if i==5: assert '14.1' in content and 'II' in content
                if i in (4, 8, 9):
                    assert 'Chỉ tiêu tham khảo' in ' '.join(content.split()) and '14.2' in content, (i, ext)
                if i == 5:
                    assert '14.2' not in content and '14.1' in content
    print('Project Word template and 11 reports × 3 file types verified')
