"""Run with QA_EXPERT=1 in tests/online.py, against its disposable MySQL server."""
import json

from playwright.sync_api import sync_playwright, expect


def expert_workflow(api, origin, password):
    admin = api('login', dict(username='admin', password=password))['token']
    roles = ['manager', 'surveyor', 'technician', 'reviewer', 'approver', 'viewer']

    def call(op, **fields):
        return api('occupation', dict(op=op, project=project, **fields), admin)

    project = api('occupation', dict(op='create', company='QA Chuyên môn', name='Kiểm tra duyệt', agency='QA'), admin)['id']
    for i, role in enumerate(roles):
        username = 'qa_' + role
        api('create_user', dict(username=username, password=password), admin)
        call('member', username=username, role=role, revision=i+1)
    rules = call('home')['project']['rules']

    def fixture(name, pulse='85,5', done=True):
        job = call('job', revision=call('home')['project']['revision'], name=name, factory='QA',
                   department='Tổ 1', site='Xưởng', population=1, margin=0, basis='Toàn bộ')['id']
        def change(op, **body):
            return call(op, job=job, revision=call('open', job=job)['job']['revision'], **body)
        change('workers', rows=[dict(name='Nguyễn An', code=f'NV{job}', shift='Ca 1', minutes=480)])
        worker = call('open', job=job)['workers'][0]['id']
        times = ['2026-01-01T08:00', '2026-01-01T12:00', '2026-01-01T16:00']
        answers = {k:dict(status='na',note='Ngoài phạm vi') for k,v in rules.items() if v['group']!='A'}
        answers.update({'12.1':dict(value=pulse, note='Biên bản bình quân QA'), '14.1':dict(value=250,end=300),
                        '15.2':dict(value=4,end=2), '21.2':dict(value=0), '22.2':dict(value=8), '23.1':dict(value=2)})
        for a in answers.values():
            if 'value' in a:
                a['observations'] = 'Biên bản QA'
        call('save',job=job,worker=worker,revision=0,done=done,form=dict(times=times,answers=answers))
        change('measures', rows=[dict(code='4',position='Máy 1',shift='Ca 1',times=times,values=[2,2,2],pick=1,basis='QA')])
        change('exposure',worker=worker,rows=[dict(position='Máy 1',minutes=480,basis='QA')])
        plan = [dict(code=k,worker=worker,reason='Biên bản QA',minutes=480) for k in ['4','12.1','14.1','15.2','21.2','22.2','23.1']]
        change('savePlan',plan=plan)
        return job, worker

    job, worker = fixture('Hồ sơ riêng', '85', False)
    source, other = fixture('Nguồn quy tắc')
    older, _ = fixture('Tạo trước hiệu lực')
    def button(root, text):
        return root.get_by_role('button', name=text, exact=True)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        pages, errors = {}, []
        def open_job(role, jid=job, tab='review', wid=None):
            nonlocal page
            print('UI', role, jid, tab, flush=True)
            if role not in pages:
                page = browser.new_page(viewport=dict(width=1440,height=960))
                pages[role] = page
                page.set_default_timeout(7000)
                page.on('pageerror', lambda err: errors.append(str(err)))
                page.on('dialog', lambda dialog: dialog.accept())
                page.goto(origin)
                page.fill('#login-username', 'admin' if role=='admin' else 'qa_'+role)
                page.fill('#login-password', password)
                button(page,'Đăng nhập').click()
                page.locator('#login-username').wait_for(state='hidden')
            page = pages[role]
            page.goto(f'{origin}/?project={project}&job={jid}&tab={tab}' + (f'&worker={wid}' if wid else ''))
            if tab=='review':
                button(page,'Phê duyệt chuyên môn').click()
                page.get_by_role('heading', name='Phê duyệt chuyên môn', exact=True).wait_for()
            return page

        page = None
        def step(scope):
            return page.locator('.oc-expert-step').filter(has=page.get_by_text(scope, exact=True))
        def action(scope, label, note, score=None):
            panel = step(scope)
            panel.locator('textarea').last.fill(note)
            if score:
                panel.locator('select').select_option(str(score))
                field = 'Căn cứ chấp thuận' if label in ('Duyệt cho hồ sơ','Ban hành quy tắc') else 'Căn cứ đề xuất'
                panel.get_by_label(field,exact=True).fill('Biên bản QA '+note)
            button(panel,label).click()
            page.get_by_role('status').filter(has_text='Đã ').first.wait_for()
            print(label, note, 'OK', flush=True)
        case, rule = 'Riêng hồ sơ này', 'Quy tắc chung'
        try:
            open_job('surveyor', tab='group-b', wid=worker)
            page.get_by_label('Lọc nhanh theo tên hoặc mã chỉ tiêu').fill('12.1')
            # Simulate one CSRF rejection while the authenticated session is still valid.
            saves = []
            def expire_once(route):
                if '"save"' in (route.request.post_data or ''):
                    saves.append(route.request.post_data)
                    if len(saves) == 1:
                        route.fulfill(status=419, content_type='application/json', body='{}')
                        return
                route.fallback()
            page.route('**/*', expire_once)
            page.get_by_label('Kết quả ('+rules['12.1']['unit']+')', exact=True).fill('85,4')
            page.get_by_text('Đã lưu nháp · v2', exact=True).first.wait_for()
            page.unroute('**/*', expire_once)
            assert len(saves) == 2
            assert call('survey',job=job,worker=worker)['worker']['payload']['answers']['12.1']['value']=='85,4'
            print('419 recovered with exactly one retry', flush=True)
            page.get_by_label('Kết quả ('+rules['12.1']['unit']+')', exact=True).fill('85,5')
            # Expire the real Laravel session between input and the completion request.
            page.context.clear_cookies()
            button(page,'Hoàn tất phiếu B & C').click()
            page.fill('#login-password', password)
            page.locator('form').filter(has=page.locator('#login-password')).locator('[type=submit]').click()
            page.locator('#login-password').wait_for(state='hidden')
            page.get_by_text('Đã hoàn tất phiếu',exact=True).first.wait_for()
            raw = call('survey',job=job,worker=worker)['worker']
            assert raw['payload']['answers']['12.1']['value']=='85,5'
            open_job('reviewer', job, 'score')
            row = page.locator('.occ tbody tr').filter(has_text='12.1').filter(has=button(page,'Sửa'))
            button(row,'Sửa').click()
            modal = page.get_by_role('dialog')
            modal.get_by_label('Phiếu người lao động đại diện *',exact=True).select_option(str(worker))
            modal.get_by_label('Thời gian tiếp xúc trong ca (phút) *',exact=True).fill('480')
            modal.get_by_label('Căn cứ đại diện và điều kiện áp dụng *',exact=True).fill('Biên bản nguồn chính')
            button(modal,'Lưu cấu hình yếu tố').click()
            modal.wait_for(state='hidden')
            expect(row).to_contain_text('Biên bản nguồn chính')
            for role in ['surveyor','viewer','manager','admin','approver']:
                open_job(role)
                expect(page.locator('.oc-expert-step')).to_have_count(2)
                expect(page.locator('.oc-expert-step button')).to_have_count(0)
                assert button(page,'Cấp quyền').count()==int(role=='admin')
            open_job('technician')
            expect(step(case).locator('select option')).to_have_text(['Chọn…','3 điểm · 81 - 85','4 điểm · 86 - 90'])
            expect(button(step(case),'Gửi soát xét')).to_be_disabled()
            action(case,'Gửi soát xét','Lần 1',4)
            open_job('reviewer')
            action(case,'Yêu cầu bổ sung','Cần minh chứng')
            open_job('technician')
            action(case,'Gửi soát xét','Bổ sung',4)
            open_job('reviewer')
            action(case,'Chuyển phê duyệt','Kiểm tra')
            open_job('approver')
            action(case,'Từ chối','Chưa đồng ý')
            open_job('reviewer',job,'score')
            page.get_by_role('button',name='Tính điểm phân loại (').click()
            page.get_by_text('Đã lưu nháp. Chưa thể phân loại',exact=False).wait_for()
            assert call('open',job=job)['job']['state']=='draft'
            open_job('technician')
            action(case,'Gửi soát xét','Đối chiếu',4)
            open_job('reviewer')
            action(case,'Chuyển phê duyệt','Đủ căn cứ')
            open_job('approver')
            action(case,'Duyệt cho hồ sơ','Riêng',3)
            assert call('survey',job=job,worker=worker)['worker']==raw
            checked = call('open',job=job)['check']
            assert checked['lines'][1]['base']==3 and checked['level'],checked['errors']
            def sign(jid):
                open_job('reviewer', jid, 'score')
                page.get_by_role('button',name='Tính điểm phân loại (').click()
                page.get_by_text('Đã tính điểm phân loại.', exact=True).wait_for()
                for role, start, submit in [('reviewer','Xác nhận kết quả soát xét','Ký xác nhận soát xét'),
                                            ('approver','Phê duyệt và khóa hồ sơ','Ký phê duyệt & Khóa hồ sơ')]:
                    open_job(role,jid)
                    button(page,'Soát xét & Phê duyệt').click()
                    button(page,start).click()
                    modal = page.get_by_role('dialog')
                    expect(button(modal,submit)).to_be_disabled()
                    modal.get_by_role('checkbox').check()
                    modal.get_by_role('textbox').fill('Đã đối chiếu QA')
                    button(modal,submit).click()
                    modal.wait_for(state='hidden')
                assert call('open', job=jid)['job']['state']=='approved'
                print('Approved and locked', jid)
            sign(job)
            locked = call('open',job=job)
            assert locked['check']['lines'][1]['decision']['by']=='qa_approver'
            assert len(locked['expert']['history'])==8
            source_raw = call('survey',job=source,worker=other)['worker']
            measurements = call('open',job=source)['measures']
            open_job('technician',source)
            date = step(rule).locator('input[type=date]')
            today = date.input_value()
            date.fill('2000-01-01')
            step(rule).locator('select').select_option('4')
            step(rule).get_by_label('Căn cứ đề xuất').fill('QA')
            step(rule).get_by_label('Cách xử lý và lý do').fill('Kiểm tra hồi tố')
            button(step(rule),'Gửi soát xét').click()
            page.get_by_text('Ngày hiệu lực phải hợp lệ',exact=False).wait_for()
            assert not call('open',job=source)['expert']['history']
            date.fill(today)
            action(rule,'Gửi soát xét','Chung',4)
            open_job('reviewer',source)
            action(rule,'Chuyển phê duyệt','Rà soát chung')
            open_job('approver',source)
            expect(button(page,'Ban hành quy tắc')).to_have_count(0)
            page.get_by_text('Cần quản trị viên cấp quyền', exact=False).wait_for()
            open_job('admin',source)
            button(page,'Cấp quyền').click()
            button(page,'Thu hồi quyền').wait_for()
            open_job('approver',source)
            action(rule,'Ban hành quy tắc','Quyết định chung',4)
            assert call('survey',job=source,worker=other)['worker']==source_raw
            assert call('open',job=source)['measures']==measurements
            for jid in (older,source):
                pending = call('open',job=jid)['check']
                assert not pending['level'] and pending['issues'][0]['decision'] is None
                open_job('viewer',jid)
                expect(step(case)).to_contain_text('Chưa đề xuất')
            fresh, _ = fixture('Tạo sau hiệu lực')
            open_job('viewer', fresh)
            page.get_by_text('Quy tắc chung · 4 điểm', exact=False).wait_for()
            expect(step(rule)).not_to_contain_text('Hồ sơ hiện tại cần quyết định riêng')
            expect(step(rule)).not_to_contain_text('Chưa đề xuất')
            expect(step(rule)).to_contain_text('Đang áp dụng v1')
            open_job('technician',fresh)
            expect(button(step(rule),'Đề xuất phiên bản mới')).to_be_visible()
            expect(step(case)).to_have_count(0)
            assert call('open',job=fresh)['check']['lines'][1]['decision']['version']==1
            action(rule,'Đề xuất phiên bản mới','Lần hai',3)
            open_job('reviewer',fresh)
            action(rule,'Chuyển phê duyệt','Soát xét v2')
            open_job('approver',fresh)
            expect(step(rule)).to_contain_text('v2')
            action(rule,'Ban hành quy tắc','Phê duyệt v2',3)
            expect(page.locator('.oc-alert').filter(has_text='Quy tắc chung · 4 điểm')).to_contain_text('v1')
            sign(fresh)
            subsequent, _ = fixture('Áp dụng bản 2')
            open_job('viewer',subsequent)
            expect(step(rule)).to_contain_text('Đang áp dụng v2')
            expect(page.locator('.oc-alert').filter(has_text='Quy tắc chung · 3 điểm')).to_contain_text('v2')
            def verify_exports(jid, basis):
                from zipfile import ZipFile
                open_job('viewer',jid,'reports')
                report = page.locator('.oc-report').filter(has_text='6. Phiếu ghi tổng hợp')
                for kind in ('Word','Excel'):
                    with page.expect_download(timeout=20000) as dl:
                        button(report,kind).click()
                    with ZipFile(dl.value.path()) as package:
                        xml = ' '.join(package.read(f).decode() for f in package.namelist() if f.endswith('.xml'))
                    assert basis in xml and '85,5' in xml and 'qa_approver' in xml, (jid,kind)
                print('Word + Excel OK', jid, flush=True)
            verify_exports(job, 'Biên bản QA Riêng')
            verify_exports(fresh, 'Biên bản QA Quyết định chung')
            unmatched, _ = fixture('Khác giá trị', '85,4')
            open_job('viewer', unmatched)
            expect(step(case)).to_contain_text('Chưa đề xuất')
            open_job('admin',source)
            button(page,'Thu hồi quyền').click()
            button(page,'Cấp quyền').wait_for()
            open_job('approver',source)
            assert not call('home')['expertAccess']['grants']
            open_job('technician',job)
            expect(page.locator('.oc-expert-step button')).to_have_count(0)
            assert call('open',job=job)==locked
            assert call('survey',job=job,worker=worker)['worker']==raw
            # A staff member restores their own JSON session without admin import privileges.
            page.goto(origin + '/?page=data')
            session = dict(id='qa-restored', worker=dict(name='QA Phiên', companyName='QA',
                           selectedTests=dict(memory=True)), results=dict(memory=dict(score=4)), progress={})
            payload = dict(format='plld-draft', version=1, session=session)
            page.locator('input[type=file][accept*="json"]').set_input_files(dict(
                name='session.json', mimeType='application/json', buffer=json.dumps(payload).encode()))
            button(page, 'Khôi phục phiên').click()
            button(page, 'Tiếp tục phiên').wait_for()
            page.reload()
            button(page, 'Tiếp tục phiên').click()
            button(page, 'Lưu kết quả đã hoàn thành').click()
            expect(page.get_by_text('Đã lưu kết quả lên máy chủ.', exact=True)).to_be_visible()
            restored = next(r for r in api('workspace', token=admin)['records'] if r['id'] == session['id'])
            assert restored['tests']['memory']['score'] == 4
            assert call('open',job=job)==locked
            print('Staff draft restore, reload and finish OK',flush=True)
            assert not errors, errors
            print('Expert approval, rule publication and immutability OK',flush=True)
        except Exception:
            if page and not page.locator('#login-username').count():
                print('Screen:', page.locator('body').inner_text()[-1350:])
            print('JS errors', errors)
            raise
        finally:
            browser.close()
