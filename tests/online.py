"""Isolated MySQL + PHP integration tests. Run from the project root after npm run build."""
import datetime as dt
import json
import os
from pathlib import Path
import secrets
import base64
import socket
import subprocess as sp
import tempfile
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit

MYSQL = Path(os.environ.get('MYSQL_BIN', r'C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin'))
PASSWORD = secrets.token_hex(16)
HIDDEN = getattr(sp, 'CREATE_NO_WINDOW', 0)


def port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def wait(proc, number):
    for _ in range(150):
        assert proc.poll() is None, 'Server stopped'
        try:
            with socket.create_connection(('127.0.0.1', number), timeout=.2):
                return
        except OSError:
            time.sleep(.1)
    raise TimeoutError(number)


def api(action, body=None, token='', expected=200):
    request = Request(URL + '/' + action, json.dumps(body).encode() if body is not None else None,
                      headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token})
    try:
        response = urlopen(request, timeout=10)
    except HTTPError as err:
        response = err
    raw = response.read()
    assert response.status == expected, (action, response.status, raw[:240])
    return json.loads(raw)


def exercise():
    api('sync', {}, expected=404)
    api('workspace', expected=401)
    admin = api('login', dict(username='admin', password=PASSWORD))['token']
    api('create_user', dict(username='staff', password=PASSWORD), admin)
    staff = api('login', dict(username='staff', password=PASSWORD))['token']
    assert api('workspace', token=staff)['records'] == []
    api('archive', {}, staff, 403)
    api('import', {}, staff, 403)
    today = dt.datetime.now(dt.timezone(dt.timedelta(hours=7))).date()
    worker = dict(name='Đặng Minh An', companyName='Công ty An Phú', unit='Xưởng số 1', code='01', timeline='Đầu ca')
    record = dict(id='qa-0', date=str(today), time='08:35', worker=worker, tests={'memory': {'score': 4}})
    api('import', {'records': [record, {'id': 'bad'}]}, admin, 422)
    assert api('workspace', token=admin)['records'] == []
    rows = [dict(record, id=f'qa-{i}', date=str(today-dt.timedelta(days=i % 7 if i < 12 else i % 4)),
                 worker=dict(worker, name=['Đặng Minh An','Trần Ngọc Mai','Nguyễn Thanh Bình','Lê An Nhiên'][i%4],
                             code=f'{i%4+1:02}', timeline='Cuối ca' if i % 2 else 'Đầu ca'),
                 tests=dict(memory=dict(score=i%7), visual=dict(rounds=[205+i*18]*10), sound=dict(rounds=[182+i*20]*10)))
            for i in range(26)]
    result = api('import', {'records': rows + [record]}, admin)
    assert (result['added'], result['skipped']) == (26, 1)
    item = api('workspace', token=admin)['records'][0]
    api('edit', dict(items=[item], worker=worker), staff, 403)
    updated = api('edit', dict(items=[item], worker=worker), admin)['records'][0]
    api('edit', dict(items=[item], worker=worker), admin, 409)
    archived = api('archive', dict(items=[updated]), admin)['records'][0]
    assert len(api('workspace', token=staff)['records']) == 25
    api('restore', dict(items=[archived]), admin)
    draft = dict(id='qa-session', worker=dict(worker, selectedTests={'memory': True}), results={}, progress={})
    payload = dict(revision='', next=secrets.token_hex(16), draft=draft)
    api('draft', payload, staff)
    api('draft', payload, staff)
    api('draft', dict(payload, next=secrets.token_hex(16)), staff, 409)
    assert api('workspace', token=staff)['draft']['value'] == draft
    assert api('workspace', token=admin)['draft']['value'] is None
    auto = dict(payload, next=secrets.token_hex(16), autoCode=True)
    assert api('draft', auto, admin)['workerCode'] == '05'
    assert api('draft', auto, admin)['workerCode'] == '05'
    api('draft', dict(revision=auto['next'], next=secrets.token_hex(16), draft=None), admin)
    finish = dict(revision=payload['next'], next=secrets.token_hex(16), record=dict(record, id=draft['id']))
    api('finish', finish, staff)
    api('finish', finish, staff)
    assert api('workspace', token=staff)['draft']['value'] is None
    assert len(api('workspace', token=admin)['records']) == 27
    new = api('change_password', dict(currentPassword=PASSWORD, newPassword=secrets.token_hex(16)), staff)['token']
    api('workspace', token=staff, expected=401)
    api('workspace', token=new)
    reaction = dict(draft, id='reaction-qa', worker=dict(worker, name='Võ Thu Hà', companyName='Công ty khác', selectedTests={'visual': True, 'sound': True}))
    current = api('workspace', token=new)['draft']['revision']
    draft_reply = api('draft', dict(draft=reaction, revision=current, next=secrets.token_hex(16), autoCode=True), new)
    assert draft_reply['workerCode'] == '01'
    attempt = dict(record, id=reaction['id'], tests={'sound': {'rounds': [201]}, 'visual': {'rounds': [221]*10}})
    submission = dict(record=attempt, revision=draft_reply['revision'], next=secrets.token_hex(16))
    api('finish', submission, new, 422)
    assert api('workspace', token=new)['draft']['value']['id'] == 'reaction-qa'
    attempt['tests']['sound']['rounds'] = [201]*10
    api('finish', submission, new)

    for action in ['purge', 'backup_create', 'backup_read', 'backup_remove']:
        api(action, {}, new, 403)
    api('backups', token=new, expected=403)
    original = api('workspace', token=admin)['records']
    ident = dict(id=secrets.token_hex(16))
    api('backup_create', ident, admin)
    api('backup_create', ident, admin)
    assert len(api('backups', token=admin)['backups']) == 1
    snapshot = api('backup_read', ident, admin)['backup']
    assert len(snapshot['records']) == len(original)
    assert 'token' not in snapshot and 'user' not in snapshot
    trash = api('archive', dict(items=original[:2]), admin)['records']
    api('purge', dict(items=trash), admin, 422)
    api('purge', dict(items=trash[:1], emptyTrash=True, confirm='purge_trash'), admin, 409)
    api('purge', dict(items=trash+[original[2]], confirm='purge_trash'), admin, 409)
    api('purge', dict(items=[original[0]], confirm='purge_trash'), admin, 409)
    assert len(api('workspace', token=admin)['records']) == len(original)
    api('import', dict(records=[dict(record, id='rollback-qa')], restore=[trash[0], original[2]]), admin, 409)
    assert len(api('workspace', token=new)['records']) == len(original) - 2
    result = api('purge', dict(items=trash[:1], confirm='purge_trash'), admin)
    assert result['removed'] == [trash[0]['id']]
    restored = api('import', dict(records=snapshot['records'], restore=trash[1:]), admin)
    assert restored['added'] == 1 and restored['restored'] == 1
    assert len(api('workspace', token=new)['records']) == len(original)
    api('backup_remove', dict(**ident, confirm='remove_backup'), admin)
    api('backup_read', ident, admin, 404)
    api('backup_create', ident, admin, 409)
    print('API OK', flush=True)


def desktop_test(browser, fixture):
    # Keep every test request on the isolated server, including desktop login.
    build = Path('dist/index.html').read_text(encoding='utf-8')
    endpoint = 'https://25percent.tech/api/v1'
    assert endpoint in build and 'workspace-actions' not in build
    with tempfile.TemporaryDirectory() as folder:
        html = Path(folder) / 'desktop.html'
        html.write_text(build.replace(endpoint, ORIGIN + '/api/v1'), encoding='utf-8')
        page = browser.new_page()
        try:
            page.route('**/*', lambda route: route.continue_()
                       if route.request.url.startswith((ORIGIN + '/', 'file:')) else route.abort())
            page.goto(html.as_uri())
            page.fill('#login-username', 'admin')
            page.fill('#login-password', PASSWORD)
            with page.expect_response(ORIGIN + '/api/v1/workspace') as workspace:
                page.get_by_role('button', name='Đăng nhập', exact=True).click()
            assert workspace.value.ok
            pid = fixture.project
            from occupation import verify_plan_picker
            page.on('dialog', lambda dialog: dialog.accept())
            verify_plan_picker(page, f'{html.as_uri()}?project={pid}&job={fixture.current_job}')
            from occupation import verify_plan_copy
            verify_plan_copy(page, f'{html.as_uri()}?project={pid}&job={fixture.current_job}', fixture.approved_job)
            page.goto(f'{html.as_uri()}?project={pid}&job={fixture.current_job}&tab=group-b&worker={fixture.first_worker}')
            picker = page.get_by_label('Người lao động', exact=True)
            search = page.get_by_label('Lọc nhanh theo tên hoặc mã chỉ tiêu')
            search.wait_for()
            selected = picker.select_option(index=1)[0]
            search.fill('14.1')
            reading = page.get_by_label('Đầu ca', exact=True)
            assert reading.input_value() == '201'
            assert parse_qs(urlsplit(page.url).query)['worker'] == [selected], page.url
            page.context.set_offline(True)
            reading.fill('211')
            page.get_by_text('Chưa lưu', exact=True).first.wait_for()
            page.context.set_offline(False)
            page.get_by_text('Đã lưu nháp · v2', exact=True).first.wait_for()
            page.reload()
            search.fill('14.1')
            assert picker.input_value() == selected and reading.input_value() == '211'
            page.goto(f'{html.as_uri()}?project={pid}&job={fixture.approved_job}&tab=reports')
            from occupation import verify_reports
            verify_reports(page, page.locator('.occ'))
            print('Desktop worker selection, offline retry, reload and reports OK')
            page.get_by_role('button', name='Đăng xuất tài khoản', exact=True).first.click()
            page.locator('#login-username').wait_for()
            assert not page.evaluate("localStorage.getItem('plld_online_auth')")
            print('Desktop HTML login, workspace and logout via isolated v1 OK')
            page.fill('#login-username', 'surveyor')
            page.fill('#login-password', PASSWORD)
            page.get_by_role('button', name='Đăng nhập', exact=True).click()
            page.locator('.oc-report').first.wait_for()
            token = api('login', dict(username='admin', password=PASSWORD))['token']
            version = api('occupation', dict(op='home', project=pid), token)['project']['revision']
            api('occupation', dict(op='member', project=pid, revision=version, username='surveyor', role='remove'), token)
            page.get_by_role('button', name='Tải lại dự án').click()
            page.get_by_text('Bạn không có quyền thực hiện thao tác này trong dự án.', exact=False).first.wait_for()
            assert not page.locator('.oc-report, .oc-project-context').count()
            print('Project access revoked and cached content cleared OK')
        finally:
            page.close()


def browser_test(fixture):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(viewport={'width': 1440, 'height': 960})
        page.set_default_timeout(25000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(ORIGIN) else r.abort())
        page.add_init_script("""const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
        Storage.prototype.getItem = function(k){if(k.startsWith('envmonitor')) throw Error(k);return get.call(this,k)};
        Storage.prototype.setItem = function(k,v){if(k.startsWith('envmonitor')) throw Error(k);return set.call(this,k,v)}""")
        def click(name):
            page.get_by_role('button', name=name, exact=True).first.click()

        def screen(name):
            page.wait_for_timeout(380)
            if os.getenv('QA_IMAGES'):
                page.screenshot(path=os.path.join(os.environ['QA_IMAGES'], name + '.png'))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
            assert not errors, errors
        def backup_workflow(archived=False):
            def section(label):
                page.get_by_role('navigation', name='Quản lý dữ liệu').get_by_role('button', name=label).click()

            def approve(label):
                page.get_by_role('dialog').get_by_role('button', name=label, exact=True).click()

            if archived:
                section('Thùng rác')
                click('Khôi phục')
                approve('Khôi phục')
                page.get_by_text('Đã khôi phục 1 hồ sơ.').wait_for()
            section('Sao lưu')
            click('Tạo bản sao')
            page.get_by_text('Đã sao lưu 28 hồ sơ', exact=False).wait_for()
            screen('data-backup')
            with page.expect_download() as downloaded:
                click('Tải bản sao')
            backup_file = downloaded.value.path()
            assert len(json.loads(backup_file.read_text(encoding='utf-8'))['records']) == 28
            page.locator('input[type=file]').set_input_files(dict(name='bad.json', mimeType='application/json', buffer=b'{bad'))
            page.get_by_text('Không đọc được JSON', exact=False).wait_for()
            page.locator('input[type=file]').set_input_files(dict(name='test.json', mimeType='application/json', buffer=backup_file.read_bytes()))
            page.get_by_role('dialog').get_by_text('Không có hồ sơ mới').wait_for()
            click('Hủy')
            section('Hồ sơ')
            page.get_by_role('searchbox').last.fill('dang')
            page.get_by_role('checkbox').first.check()
            click('Chuyển vào thùng rác')
            approve('Chuyển vào thùng rác')
            page.get_by_text('Đã chuyển 8 hồ sơ vào thùng rác.').wait_for()
            section('Thùng rác')
            page.get_by_role('button', name='Xóa vĩnh viễn', exact=True).first.click()
            click('Hủy')
            assert page.get_by_role('button', name='Khôi phục', exact=True).count() == 8
            page.get_by_role('button', name='Xóa vĩnh viễn', exact=True).first.click()
            approve('Xóa vĩnh viễn')
            page.get_by_text('Đã xóa vĩnh viễn 1 hồ sơ', exact=False).wait_for()
            page.get_by_role('checkbox').nth(1).check()
            page.get_by_role('checkbox').nth(2).check()
            screen('data-trash')
            click('Xóa vĩnh viễn đã chọn')
            assert page.get_by_role('dialog').get_by_role('button', name='Xóa vĩnh viễn').is_disabled()
            page.get_by_role('dialog').get_by_role('textbox').fill('XÓA 2')
            approve('Xóa vĩnh viễn')
            page.get_by_text('Đã xóa vĩnh viễn 2 hồ sơ', exact=False).wait_for()
            section('Sao lưu')
            click('Xem và khôi phục')
            page.get_by_role('dialog').get_by_role('checkbox').first.check()
            screen('data-preview')
            approve('Khôi phục 8 hồ sơ')
            page.get_by_text('Đã thêm 3 hồ sơ mới và khôi phục 5 hồ sơ', exact=False).wait_for()
            section('Hồ sơ')
            page.get_by_role('searchbox').last.fill('thu ha')
            page.get_by_role('checkbox').first.check()
            click('Chuyển vào thùng rác')
            approve('Chuyển vào thùng rác')
            page.get_by_text('Đã chuyển 1 hồ sơ vào thùng rác.').wait_for()
            section('Thùng rác')
            click('Dọn sạch thùng rác (1)')
            page.get_by_role('dialog').get_by_role('textbox').fill('XÓA 1')
            approve('Dọn sạch thùng rác')
            page.get_by_text('Thùng rác đang trống.').wait_for()
            section('Sao lưu')
            click('Xem và khôi phục')
            approve('Khôi phục 1 hồ sơ')
            page.get_by_text('Đã thêm 1 hồ sơ mới', exact=False).wait_for()

        try:
            if os.getenv('QA_WORKFLOW'):
                pid = fixture.project
                manifest = json.loads((root / 'public/build/manifest.json').read_text(encoding='utf-8'))
                main = (root / 'public/build' / manifest['src/main.jsx']['file']).read_text(encoding='utf-8')
                assert '25percent.tech' not in main and '/api/v1' not in main
                page.goto(ORIGIN)
                page.locator('#login-username').wait_for()
                assert not page.get_by_text('Tùy chọn máy chủ API').count()
                assert not page.locator('meta[name="plld-api"]').count()
                rest = []
                page.on('request', lambda req: rest.append(req.url) if req.url.startswith(ORIGIN + '/api/') else None)
                page.set_viewport_size({'width':390,'height':844})
                page.fill('#login-username','surveyor')
                page.fill('#login-password',PASSWORD)
                click('Đăng nhập')
                page.wait_for_url(ORIGIN + '/?page=tasks')
                page.get_by_text('Đang làm · v1', exact=True).first.wait_for()
                screen('tasks-mobile')
                click('Tiếp tục')
                page.get_by_label('Lọc nhanh theo tên hoặc mã chỉ tiêu').fill('14.1')
                query = parse_qs(urlsplit(page.url).query)
                assert query['job'] == [str(fixture.current_job)] and query['worker'] == [str(fixture.first_worker)]
                assert page.get_by_label('Đầu ca',exact=True).input_value()=='250'
                screen('tasks-resume')
                page.goto(ORIGIN + '/viec-cua-toi')
                page.get_by_text('Đang làm',exact=True).first.wait_for()
                screen('worklist-mobile')
                page.get_by_role('searchbox').fill('NV0')
                page.get_by_text('1 / 75',exact=False).first.wait_for(state='hidden')
                page.get_by_role('link',name='Tiếp tục',exact=True).first.click()
                page.get_by_label('Lọc nhanh theo tên hoặc mã chỉ tiêu').fill('14.1')
                assert page.get_by_label('Đầu ca',exact=True).input_value()=='250'
                page.locator('.field-task .oc-item').first.scroll_into_view_if_needed()
                screen('field-form')
                click('Hoàn tất phiếu')
                page.get_by_text('Đã hoàn tất phiếu',exact=True).wait_for()
                page.get_by_role('link',name='Người tiếp theo cùng ca →').click()
                page.get_by_label('Lọc nhanh theo tên hoặc mã chỉ tiêu').fill('14.1')
                page.get_by_label('Đầu ca',exact=True).fill('201')
                page.get_by_text('Đã lưu nháp · v1',exact=True).wait_for()
                page.get_by_role('link',name='← Việc của tôi').click()
                page.get_by_role('link',name='Tiếp tục',exact=True).first.click()
                page.get_by_label('Lọc nhanh theo tên hoặc mã chỉ tiêu').fill('14.1')
                assert page.get_by_label('Đầu ca',exact=True).input_value()=='201'
                print('Mobile surveyor, resume, finish, next and autosave OK')
                assert not page.evaluate("Object.keys(localStorage).some(k => k.startsWith('plld_online_'))")
                page.goto(ORIGIN + '/viec-cua-toi')
                click('Đăng xuất')
                page.wait_for_url(ORIGIN + '/')
                page.set_viewport_size({'width':1440,'height':960})
                page.goto(ORIGIN)
                page.fill('#login-username', 'admin')
                page.fill('#login-password', PASSWORD)
                click('Đăng nhập')
                page.get_by_role('button', name='Đăng xuất tài khoản', exact=True).first.wait_for()
                page.goto(ORIGIN + '/?page=schedule')
                click('Đặt lịch')
                page.get_by_placeholder('Họ tên cán bộ phụ trách').fill('Nguyễn An QA')
                click('Lưu lịch khảo sát')
                notice = page.get_by_role('status').filter(has_text='Đã cập nhật lịch khảo sát dự án.')
                notice.wait_for()
                page.get_by_text('Nguyễn An QA', exact=True).wait_for()
                click('Đóng thông báo')
                notice.wait_for(state='hidden')
                print('Schedule edit and dismissible toast OK')
                from occupation import verify_imports_and_evidence, verify_reports
                page.goto(f'{ORIGIN}/?project={pid}&job={fixture.approved_job}&tab=reports')
                verify_reports(page, page.locator('.occ'))
                page.goto(ORIGIN+'/admin/projects?mode=companies')
                page.get_by_role('link',name='Xem dự án →').first.click()
                page.get_by_role('searchbox').fill('Vận hành')
                page.get_by_text('Đánh giá xưởng',exact=True).wait_for()
                click('Xem nghề')
                page.get_by_text('Vận hành',exact=True).wait_for()
                page.locator('article.card button').first.wait_for()
                screen('laravel-projects')
                page.get_by_role('link',name='Còn 1499 phiếu',exact=False).click()
                page.get_by_text('Danh sách khảo sát · 1500 người').wait_for()
                assert page.locator('.oc-roster').get_by_text('NV0 · Nguyễn An',exact=True).count()==0
                page.set_viewport_size({'width':390,'height':844})
                page.locator('.oc-roster tr').nth(1).scroll_into_view_if_needed()
                screen('manager-people')
                assert page.locator('.oc-roster .oc-scroll').evaluate('el => el.scrollWidth <= el.clientWidth')
                page.set_viewport_size({'width':1440,'height':960})

                nav = page.get_by_role('navigation', name='Quy trình dự án')
                assert nav.get_by_role('button').count() == 6
                nav.scroll_into_view_if_needed()
                page.evaluate('window.scrollTo(0,0)')
                screen('workflow')
                for index, name in enumerate(['survey-jobs','workers','check','score','review','reports']):
                    nav.get_by_role('button').nth(index).click()
                    page.wait_for_url('**tab='+name+'*')
                    assert nav.get_by_role('button').nth(index).get_attribute('aria-current') == 'step'
                screen('workflow-reports')
                print('Filament directory, mobile roster and six stages OK')
                token = api('login', dict(username='admin', password=PASSWORD))['token']
                version = api('occupation', dict(op='home', project=pid), token)['project']['revision']
                empty_job = api('occupation', dict(op='job', project=pid, revision=version, factory='Nhà máy 1',
                                department='Tổ 3', name='Kiểm tra', site='Xưởng C', population=2, margin=0,
                                basis='Toàn bộ'), token)['id']
                from occupation import verify_plan_picker
                def concurrent_edit():
                    api('occupation', dict(op='savePlan', project=pid, job=empty_job, revision=1, plan=[dict(code='4')]), token)
                url = f'{ORIGIN}/?project={pid}&job={empty_job}'
                verify_plan_picker(page, url, screen, concurrent_edit)
                saved = api('occupation', dict(op='open', project=pid, job=empty_job), token)
                assert saved['job']['revision'] == 3 and len(saved['check']['plan']) == 6
                assert saved['check']['plan'][2]['supplementaryCodes'] == ['14.2']
                verify_imports_and_evidence(page, click, screen, url)
                from occupation import verify_plan_copy
                def update_target():
                    target = api('occupation', dict(op='open', project=pid, job=empty_job), token)
                    rows = target['check']['plan']
                    rows[0]['reference'] = 'Căn cứ mới của nghề đích'
                    api('occupation', dict(op='savePlan', project=pid, job=empty_job, plan=rows,
                                           revision=target['job']['revision'], planVersion=2), token)
                verify_plan_copy(page, url, fixture.approved_job, screen, update_target)
                updated = api('occupation', dict(op='open', project=pid, job=empty_job), token)
                assert updated['check']['plan'][0]['reference'] == 'Căn cứ mới của nghề đích'
                assert updated['check']['plan'][-1] == {'code': '21.2'}
                assert updated['check']['plan'][2]['minutes'] == 0 and len(updated['check']['plan']) == 7
                # Keep the old row dialog open across a background refresh.
                page.goto(url + '&tab=plan')
                row = page.locator('.occ tr').filter(has_text='14.1').first
                row.wait_for()
                stripped = [x for x in updated['check']['plan'] if x['code'] != '14.1']
                api('occupation', dict(op='savePlan',project=pid,job=empty_job,planVersion=2,
                    revision=updated['job']['revision'], plan=stripped),token)
                pending_home = []
                def pause_home(route):
                    if '"home"' in (route.request.post_data or '') and not pending_home:
                        pending_home.append(route)
                    else:
                        route.fallback()
                page.route('**/*',pause_home)
                click('Tải lại dự án')
                row.get_by_role('button',name='Thời gian',exact=True).click()
                modal = page.get_by_role('dialog')
                field = modal.get_by_label('Căn cứ pháp lý về giới hạn thời gian')
                field.fill('ONLY-14.1')
                pending_home[0].continue_()
                modal.get_by_text('Hồ sơ đã thay đổi.',exact=False).wait_for()
                assert field.input_value() == 'ONLY-14.1'
                assert modal.get_by_role('button',name='Lưu vào phương án').is_disabled()
                page.unroute('**/*',pause_home)
                assert api('occupation', dict(op='open',project=pid,job=empty_job),token)['check']['plan'] == stripped
                print('Concurrent refresh preserved the draft and prevented a wrong-row write')
                page.goto(ORIGIN+'/?page=data')
                page.get_by_text('Sao lưu trên máy chủ',exact=True).wait_for()
                backup_workflow()
                page.get_by_role('button',name='Đăng xuất tài khoản',exact=True).first.click()
                page.locator('#login-username').wait_for()
                assert not rest, rest
                assert not page.evaluate("Object.keys(localStorage).some(k => k.startsWith('plld_online_'))")
                print('Laravel web session and Livewire without REST or stored web tokens OK')
                print('Server backup, restore, individual, selected and full trash purge OK')
                if os.getenv('QA_DESKTOP'):
                    desktop_test(browser, fixture)
                return

            page.goto(ORIGIN)
            page.fill('#login-username', 'admin')
            page.fill('#login-password', PASSWORD)
            click('Đăng nhập')
            page.get_by_text('Phân bố xếp loại').wait_for()
            screen('overview')
            click('Quản lý dự án')
            page.wait_for_url('**/du-an')
            page.get_by_role('searchbox').fill('Vận hành')
            page.get_by_text('Đánh giá xưởng',exact=True).wait_for()
            click('Xem nghề')
            page.get_by_text('Vận hành',exact=True).wait_for()
            screen('laravel-projects')
            page.get_by_role('link',name='Quản trị',exact=True).click()
            page.get_by_text('Phiếu hoàn tất',exact=True).first.wait_for()
            screen('laravel-admin')
            page.goto(ORIGIN+'/admin/users')
            page.get_by_text('surveyor',exact=True).first.wait_for()
            screen('laravel-users')
            page.goto(ORIGIN+'/admin/audits')
            page.get_by_text('Đánh giá xưởng',exact=True).first.wait_for()
            page.goto(ORIGIN)
            page.get_by_text('Phân bố xếp loại').wait_for()
            from occupation import browser_projects
            browser_projects(page, click, screen)
            page.locator('aside').get_by_role('button',name='Tổng quan',exact=True).click()
            page.get_by_text('Phân bố xếp loại').wait_for()
            click('Lịch sử')
            page.fill('#filter-query', 'dang an')
            assert page.locator('tbody tr').count() == 8
            page.locator('tbody button').first.click()
            click('Sửa thông tin')
            page.fill('#edit-worker-position', 'Kỹ thuật')
            click('Lưu thay đổi')
            page.get_by_text('Kỹ thuật', exact=True).wait_for()
            click('Chuyển vào thùng rác')
            page.locator('#filter-query').wait_for()
            click('Cài đặt')
            click('Dữ liệu & Sao lưu')
            backup_workflow(archived=True)
            click('Thông tin mặc định')
            page.fill('#default-unit', 'Phòng thử nghiệm')
            click('Lưu cài đặt')
            page.get_by_text('Đã lưu!').wait_for()
            click('Thống kê')
            page.select_option('#filter-shift', 'Đầu ca')
            screen('stats')
            click('Kiểm tra mới')
            assert page.input_value('#worker-unit') == 'Phòng thử nghiệm'
            page.fill('#worker-company', 'Công ty QA')
            page.fill('#worker-name', 'Hồ sơ kiểm thử')
            page.get_by_role('checkbox').nth(0).click()
            page.get_by_role('checkbox').nth(1).click()
            click('Bắt đầu kiểm tra →')
            click('Bắt đầu ngay →')
            shapes = page.locator('[role=button][aria-pressed][aria-label^="Hình"]')
            shapes.first.wait_for(timeout=16000)
            for i in range(2):
                shapes.nth(i).click()
            page.wait_for_timeout(450)
            page.reload()
            click('Tiếp tục')
            click('Tiếp tục chọn hình')
            assert page.locator('[aria-pressed=true]').count() == 2
            for i in range(2, 6):
                shapes.nth(i).click()
            click('Nộp kết quả')
            page.route('**/api/v1/finish', lambda route: route.abort(), times=1)
            click('Hoàn thành — Xem kết quả →')
            click('Thử lưu lại')
            page.get_by_text('Đã lưu kết quả trên máy chủ.').wait_for()
            page.reload()
            # Future-dated fixture times can displace this record on the dashboard early in the day.
            click('Lịch sử')
            page.fill('#filter-query', 'ho so kiem thu')
            page.get_by_text('Hồ sơ kiểm thử', exact=True).wait_for()
            # Filament persists its own theme and sidebar, never records or project data.
            keys = set(page.evaluate('Object.keys(localStorage)'))
            portal_ui = {'filament:theme:mode', 'filament:sidebar:open',
                         'filament:sidebar:desktop_open', 'filament:sidebar:collapsed_groups'}
            assert not keys - portal_ui, keys
            for tab in ['Tổng quan','Lịch sử','Cài đặt','Kiểm tra mới','Thống kê']:
                page.set_viewport_size({'width':390, 'height':844})
                if not page.locator('nav').first.get_by_role('button', name=tab, exact=True).first.is_visible():
                    click('Đóng mở trình đơn')
                page.locator('nav').first.get_by_role('button', name=tab, exact=True).click()
                screen('mobile-' + tab)
                if tab == 'Cài đặt':
                    click('Dữ liệu & Sao lưu')
                    page.get_by_text('Xem và khôi phục').wait_for()
                    screen('mobile-backup')
                    section('Hồ sơ')
                    screen('mobile-records')
            print('Chrome OK')
        except Exception:
            print(errors, page.locator('body').inner_text()[:900])
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder:
        base = Path(folder)
        root = Path(os.getenv('PLLD_QA_ROOT', '.')).resolve()
        web = root / 'public'
        dbport, http = port(), port()
        ORIGIN = f'http://127.0.0.1:{http}'
        URL = ORIGIN + '/api/v1'
        env = dict(os.environ, APP_KEY='base64:'+base64.b64encode(secrets.token_bytes(32)).decode(), APP_ENV='testing',APP_LOCALE='vi',APP_DEBUG='false',APP_URL=ORIGIN,DB_CONNECTION='mysql',DB_HOST='127.0.0.1',DB_PORT=str(dbport),DB_DATABASE='plldqa',DB_USERNAME='root',DB_PASSWORD='',DB_URL='',BCRYPT_ROUNDS='4',CACHE_STORE='array',APP_CONFIG_CACHE=str(base/'test-config.php'),SESSION_DRIVER='file')
        def artisan(*args, db='plldqa', **extra):
            sp.run(['php','artisan',*args],cwd=root,env=dict(env, DB_DATABASE=db, **extra),check=True,creationflags=HIDDEN)
        command = [MYSQL / 'mysqld.exe', '--no-defaults', f'--datadir={base / "db"}']
        sp.run(command + ['--initialize-insecure'], check=True, creationflags=HIDDEN)
        mysql = sp.Popen(command + ['--bind-address=127.0.0.1', f'--port={dbport}', '--mysqlx=OFF', '--secure-file-priv=NULL', '--console'], cwd=base, stdout=sp.PIPE, stderr=sp.STDOUT, creationflags=HIDDEN)
        client = ['--no-defaults', '-h127.0.0.1', f'-P{dbport}', '-uroot']
        try:
            try:
                wait(mysql, dbport)
            except Exception:
                print(mysql.poll(), mysql.stdout.read() if mysql.poll() is not None else '')
                for logfile in base.rglob('*.err'):
                    print(logfile.read_text(errors='replace')[-1900:])
                raise
            def sql(query):
                return sp.check_output([MYSQL / 'mysql', *client, '--batch', '--skip-column-names'],input=query,creationflags=HIDDEN)
            sql(b'CREATE DATABASE plldqa; CREATE DATABASE adoption; USE adoption;\n' +
                Path('database/schema/plld-before-laravel.sql').read_bytes()+Path('database/schema/occupation-before-laravel.sql').read_bytes()+
                b"INSERT INTO plld_settings VALUES('draft:123','preserve-draft','before',5); INSERT INTO occ_projects(company,name,agency,rules) VALUES('QA','keep','Agency','{}');")
            artisan('migrate','--force','--quiet',db='adoption')
            assert sql(b"SELECT payload FROM adoption.plld_settings WHERE id='draft:123'; SELECT name FROM adoption.occ_projects;").split()==[b'preserve-draft',b'keep']
            artisan('migrate','--force','--quiet')
            artisan('plld:admin','--quiet',PLLD_BOOTSTRAP_PASSWORD=PASSWORD)
            print('Laravel migrations fresh + legacy OK')
            router=root/'vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php'
            php=sp.Popen(['php','-d','zend_extension=opcache','-d','opcache.enable_cli=1','-S',f'127.0.0.1:{http}',str(router)],cwd=web,env=env,stdout=sp.DEVNULL,stderr=sp.DEVNULL,creationflags=HIDDEN)
            try:
                wait(php, http)
                if os.getenv('QA_EXPERT'):
                    from expert_ui import expert_workflow
                    expert_workflow(api, ORIGIN, PASSWORD)
                else:
                    exercise()
                    from occupation import exercise_projects
                    fixture = exercise_projects(api, PASSWORD)
                    if os.getenv('QA_BROWSER'):
                        browser_test(fixture)
                # Exercise a physical restore into another schema on this temporary server.
                artisan('plld:backup', '--directory='+str(base/'snapshots'), '--mysqldump='+str(MYSQL/'mysqldump.exe'))
                dump = next((base/'snapshots').glob('*.sql'))
                sql(b'CREATE DATABASE restore_test; USE restore_test;'+bytes([10])+dump.read_bytes())
                for table in ('occ_projects','occ_jobs','occ_workers','occ_surveys','occ_photos','occ_audit','plld_settings','occ_measures','occ_exposures','occ_members','plld_users'):
                    assert sql(f'SELECT COUNT(*) FROM plldqa.{table}'.encode()) == sql(f'SELECT COUNT(*) FROM restore_test.{table}'.encode()), table
                for table, key, column in [('occ_jobs','id','result'), ('occ_surveys','worker','payload'), ('occ_photos','id','image'), ('occ_audit','id','payload')]:
                    assert sql(f'SELECT COUNT(*) FROM plldqa.{table} a LEFT JOIN restore_test.{table} b USING ({key}) WHERE b.{key} IS NULL OR NOT (BINARY a.{column} <=> BINARY b.{column})'.encode()).strip() == b'0',table
                print('MySQL backup and restore verified including results, survey payloads, images and audit')
            finally:
                php.terminate()
                php.wait()
        finally:
            if mysql.poll() is None:
                sp.run([MYSQL / 'mysqladmin', *client, 'shutdown'], timeout=20)
                mysql.wait(timeout=20)
