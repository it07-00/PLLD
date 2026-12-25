import Occupation from './occupation/Occupation'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, RefreshCw, Server, WifiOff } from 'lucide-react'
import Sidebar from './components/Layout/Sidebar'
import Topbar from './components/Layout/Topbar'
import Dashboard from './components/Dashboard/Dashboard'
import WorkerForm from './components/NewTest/WorkerForm'
import TestRunner from './components/NewTest/TestRunner'
import Summary from './components/NewTest/Summary'
import History from './components/History/History'
import Stats from './components/Stats/Stats'
import Settings from './components/Settings/Settings'
import Login from './components/Auth/Login'
import { useRecords } from './hooks/useRecords'
import { Button, Card } from './components/UI/UI'
import { downloadJSON } from './store/exports'
import { createApi, onSessionChange, readSession, remember } from './store/api.mjs'
import { normalizeRecord, normalizeWorker } from './utils/records.mjs'
import { newId, validateSession } from './utils/session.mjs'
import { vietnamDateTime } from './utils/datetime.mjs'
import styles from './components/Layout/Layout.module.css'
import './App.css'

export default function App() {
  const [auth, setAuth] = useState(readSession)
  const [expired, setExpired] = useState('')
  const api = useMemo(() => auth && createApi(auth, setExpired), [auth])
  useEffect(() => onSessionChange(setAuth), [])
  const login = session => {
    if (session && auth && (session.user.id !== auth.user.id || session.apiUrl !== auth.apiUrl)) {
      throw new Error('Hãy đăng nhập lại đúng tài khoản đang làm việc.')
    }
    remember(session)
    setExpired('')
    setAuth(session)
  }
  if (!auth) return <Login onSuccess={login} />
  const locked = expired === auth.token
  return <>
    {locked && <Login previous={auth} onSuccess={login} onCancel={() => {
      if (confirm('Đăng xuất sẽ mất phần kết quả chưa gửi được lên máy chủ. Tiếp tục?')) login(null)
    }} />}
    <div hidden={locked}>
      <Workspace key={auth.apiUrl + '/' + auth.user.id} auth={auth} api={api} locked={locked} login={login} />
    </div>
  </>
}

function Workspace({ api, auth, locked, login }) {
  const { data, error, loading, load, accept, mutate, saveSettings } = useRecords(api, auth.user.id)
  const occDirty = useRef(false)
  const [page, setPage] = useState(new URLSearchParams(location.search).has('project')?'occupation':'dashboard')
  const [selected, setSelected] = useState(null)
  const [session, setSession] = useState(null)
  const [summary, setSummary] = useState(null)
  const [problem, setProblem] = useState('')
  const [draftError, setDraftError] = useState('')
  const [writing, setWriting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(() => window.innerWidth > 900)
  const [online, setOnline] = useState(navigator.onLine)
  const latest = useRef(null)
  const pending = useRef(false)
  const checkpoint = useRef(0)
  const records = useMemo(() => data?.records.filter(r => !r.deletedAt) || [], [data?.records])
  const immersive = page === 'new-test' && session && !session.record
  const admin = data?.user.role === 'admin'
  const lastToken = useRef(auth.token)
  useEffect(() => {
    if (lastToken.current !== auth.token && !data && !locked) load()
    lastToken.current = auth.token
  }, [auth.token, data, locked, load])

  function updateSession(value) {
    latest.current = value
    setSession(value)
  }

  useEffect(() => {
    if (!data) return
    checkpoint.current++
    updateSession(data.draft)
    setWriting(false)
    setDraftError('')
    setProblem('')
    setSummary(null)
  }, [data?.writer])

  useEffect(() => {
    const connection = () => setOnline(navigator.onLine)
    const resize = () => { if (window.innerWidth <= 900) setOpen(false) }
    const escape = e => { if (e.key === 'Escape' && window.innerWidth <= 900) setOpen(false) }
    window.addEventListener('online', connection)
    window.addEventListener('offline', connection)
    window.addEventListener('resize', resize)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('online', connection)
      window.removeEventListener('offline', connection)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', escape)
    }
  }, [])

  useEffect(() => {
    if (!writing && !busy && !draftError && !session?.record) return
    const warn = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [writing, busy, draftError, session?.record])

  function navigate(next, id = null) {
    if (pending.current || loading || !data) return
    if (occDirty.current && !confirm('Phiếu chưa lưu xong. Vẫn bỏ thay đổi và rời trang?')) return
    if (next==='projects'||next==='admin') {
      run(async()=>{
        const response=await fetch('/phien',{method:'POST',headers:{
          'Authorization':'Bearer '+auth.token,
          'X-CSRF-TOKEN':document.querySelector('meta[name="csrf-token"]').content,
          'Accept':'application/json'
        }})
        if(!response.ok)throw Error('Phiên quản lý hết hạn. Tải lại trang và thử lại.')
        location.assign(next==='admin'?'/admin':'/du-an')
      })
      return
    }
    setPage(next)
    setSelected(next === 'history' ? id : null)
    setSummary(null)
    setProblem('')
    if (window.innerWidth <= 900) setOpen(false)
    window.scrollTo(0, 0)
  }

  const logout = () => {
    if (busy || ((occDirty.current || writing || draftError || session?.record) && !confirm('Còn tiến độ chưa lưu trên máy chủ. Vẫn đăng xuất?'))) return
    api('logout',{}).catch(()=>{})
    login(null)
  }

  async function run(action) {
    if (pending.current) return false
    pending.current = true
    setBusy(true)
    setProblem('')
    try { await action(); return true }
    catch (err) { setProblem(err.message); return false }
    finally { pending.current = false; setBusy(false) }
  }

  function start(worker, autoCode) {
    const draft = validateSession({ id: newId(), worker, results: {}, progress: {}, record: null })
    run(async () => {
      try {
        const reply = await data.writer.save(draft, autoCode)
        if (reply.workerCode) draft.worker.code = reply.workerCode
      }
      catch (err) {
        if (!err.status || err.status === 409) await load()
        throw err
      }
      updateSession(draft)
      window.scrollTo(0, 0)
      try { await document.documentElement.requestFullscreen?.() } catch { /* Fullscreen is optional. */ }
    })
  }

  async function saveProgress(results, progress) {
    const current = latest.current
    if (!current || current.record) return
    const next = { ...current, results, progress }
    const seq = ++checkpoint.current
    updateSession(next)
    setWriting(true)
    try {
      await data.writer.save(next)
      if (checkpoint.current === seq) setDraftError('')
    } catch (err) {
      if (checkpoint.current === seq) setDraftError(err.message)
    } finally {
      if (checkpoint.current === seq) setWriting(false)
    }
  }

  function finish(record) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    run(async () => {
      const saved = normalizeRecord(await data.writer.finish(record))
      accept([saved])
      updateSession(null)
      setSummary(saved)
      setDraftError('')
      window.scrollTo(0, 0)
    })
  }

  function complete(results) {
    const current = latest.current
    if (!current || current.record) return
    const now = new Date()
    const record = normalizeRecord({ id: current.id, ...vietnamDateTime(now), createdAt: now.toISOString(), worker: current.worker, tests: results })
    updateSession({ ...current, results, record })
    finish(record)
  }

  function discard() {
    if (!confirm('Xóa phiên nháp trên máy chủ? Tiến độ của phiên này sẽ mất.')) return
    checkpoint.current++
    run(async () => {
      await data.writer.save(null)
      updateSession(null)
      setWriting(false)
      setDraftError('')
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    })
  }

  function exportDraft() {
    const value = session.record ? { format: 'plld-backup', version: 2, records: [session.record], settings: null }
      : { format: 'plld-draft', version: 1, session }
    downloadJSON(value, 'plld-tam-' + vietnamDateTime().date + '.json')
  }

  async function importBackup({ draft, records, settings, restore, settingsRevision }) {
    if (latest.current) throw new Error('Hoàn tất phiên đang dở trước khi nhập dữ liệu.')
    if (draft) {
      await data.writer.save(draft)
      updateSession(draft)
      return 'Đã khôi phục phiên kiểm tra của ' + draft.worker.name + '.'
    }
    const result = await api('import', { records, settings, restore, settingsRevision })
    await load()
    return 'Đã thêm ' + result.added + ' hồ sơ mới và khôi phục ' + result.restored + ' hồ sơ từ thùng rác.'
      + (result.skipped ? ' Máy chủ bỏ qua ' + result.skipped + ' mã trùng.' : '')
      + (result.settingsRestored ? ' Đã khôi phục cài đặt cá nhân.' : '')
  }

  function renderPage() {
    if (!data) return <Card role="status">{loading ? 'Đang tải hồ sơ từ máy chủ…' : 'Chưa tải được hồ sơ. Kiểm tra kết nối hoặc đăng nhập lại.'}</Card>
    const { settings, user } = data
    if (page === 'new-test') {
      const record = session?.record || summary
      if (record) return <Summary settings={settings} worker={record.worker} testResults={record.tests} record={record}
        saved={!session} saving={busy} onRetrySave={() => finish(record)} onExportTemporary={exportDraft}
        onNewTest={() => setSummary(null)} onNavigate={navigate} />
      if (session) return !locked && <TestRunner key={session.id} selectedTests={session.worker.selectedTests}
        initialResults={session.results} initialProgress={session.progress} onComplete={complete} onProgress={saveProgress} />
      return <WorkerForm settings={settings} records={records} onSubmit={start} busy={busy || !online || loading} />
    }
    if (page === 'occupation') return <Occupation api={api} admin={admin} dirty={occDirty} />
    if (page === 'history') return <History settings={settings} records={records} selectedId={selected}
      onDelete={admin ? r => run(() => mutate('archive', [r])) : null}
      onUpdate={r => mutate('edit', [r], { worker: normalizeWorker(r.worker) })} />
    if (page === 'stats') return <Stats records={records} onNavigate={navigate} />
    if (page === 'settings') return <Settings records={records} authUser={user} onLogout={logout} api={api}
      onToken={token => login({ ...auth, token })} initialSettings={settings} onSaveSettings={saveSettings}
      tools={{ api, admin, records, archived: data.records.filter(r => r.deletedAt), onImport: importBackup,
        mutate, hasSession: !!session, loading, setBusy: value => { pending.current = value; setBusy(value) } }} />
    return <Dashboard records={records} onNavigate={navigate} authUser={user} />
  }

  const refresh = () => {
    if ((draftError || session?.record) && !confirm('Tải lại sẽ bỏ phần chưa lưu. Hãy xuất phiên tạm trước nếu cần. Vẫn tải lại?')) return
    load()
  }
  const currentUser = data?.user || auth.user
  const pageTitle = { occupation: 'Điều kiện lao động', dashboard: 'Tổng quan', 'new-test': 'Kiểm tra mới', history: 'Lịch sử kiểm tra', stats: 'Thống kê', settings: 'Cài đặt' }[page] || 'Tổng quan'
  return <>
    {!immersive && <Sidebar currentPage={page} onNavigate={navigate} isOpen={open} onClose={() => setOpen(false)}
      onToggle={() => setOpen(v => !v)}
      disabled={loading || !data || busy} authUser={currentUser} onLogout={logout}
      portal={!!document.querySelector('meta[name="plld-api"]') && new URL(auth.apiUrl).origin===location.origin} />}
    <div className={styles.mainArea + (!open ? ' ' + styles.mainExpanded : '') + (immersive ? ' ' + styles.mainImmersive : '')}>
      {!immersive && <Topbar currentPage={page} isOpen={open} onToggleSidebar={() => setOpen(v => !v)}
        authUser={currentUser} onLogout={logout}
        onOpenSettings={() => navigate('settings')}
        onQuickSearch={q => navigate('history', { filters: q ? { query: q } : {}, ts: Date.now() })}
        actions={<>
        <button className="server-status" onClick={refresh} disabled={loading || busy || writing}
          title="Tải lại dữ liệu máy chủ" aria-label="Tải lại dữ liệu máy chủ">
          {loading ? <RefreshCw size={16} /> : !online || error ? <WifiOff size={16} /> : <Server size={16} />}
          <span>{loading ? 'Đang tải…' : !online || error ? 'Thử lại' : 'Máy chủ · ' + data?.loaded.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
          <RefreshCw size={14} />
        </button>
        {data && page !== 'new-test' && page !== 'occupation' && <Button onClick={() => navigate('new-test')} disabled={busy || loading}>
          <Plus size={17} />{session ? 'Tiếp tục' : 'Kiểm tra mới'}</Button>}
      </>} />}
      <main className={immersive ? styles.contentImmersive : styles.content}>
        {!immersive && <div className={styles.pageHeaderBar}>
          <h1 className={styles.pageTitle}>{pageTitle}</h1>
          <div className={styles.breadcrumbs} aria-label="Đường dẫn trang">
            <span>Bảo Châu</span><span>›</span><span>Bảng điều khiển</span><span>›</span>
            <span className={styles.crumbCurrent}>{pageTitle}</span>
          </div>
        </div>}
        {!online && <div className="app-notice" role="alert">Mất kết nối mạng. Giữ trang này mở cho đến khi lưu thành công.</div>}
        {(error || problem) && <div className="app-notice" role="alert">{error || problem}
          {error ? <Button size="sm" onClick={refresh}>Thử lại</Button> : <Button variant="ghost" size="sm" onClick={() => setProblem('')}>Đóng</Button>}
        </div>}
        {session && <div className="app-notice">
          <span><strong>{session.worker.name}</strong> · STT {session.worker.code || "—"} · {session.worker.companyName} · {session.record ? 'Chờ lưu kết quả' : writing ? 'Đang lưu nháp…' : draftError ? 'Chưa lưu tiến độ' : 'Đã lưu nháp'}</span>
          <div className="app-notice-actions">
            {immersive && <Button variant="ghost" size="sm" disabled={busy} onClick={() => {
              if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
              navigate('dashboard')
            }}>Tạm dừng</Button>}
            <Button variant="ghost" size="sm" onClick={exportDraft}>Xuất tạm</Button>
            {!immersive && <Button variant="ghost" size="sm" disabled={busy || writing} onClick={discard}>Xóa nháp</Button>}
          </div>
        </div>}
        {draftError && <div className="app-notice" role="alert">{draftError}
          {!session?.record && session && <Button size="sm" disabled={writing} onClick={() => saveProgress(session.results, session.progress)}>Lưu lại tiến độ</Button>}
        </div>}
        {renderPage()}
      </main>
    </div>
  </>
}
