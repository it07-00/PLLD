import Occupation from './occupation/Occupation'
import FieldTask from './occupation/FieldTask'
import SystemPortal from './workspace/SystemPortal'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FolderKanban, RefreshCw, Server, WifiOff } from 'lucide-react'
import Sidebar, { ADMIN_ONLY_SECTIONS, PROJECT_NAV, SYSTEM_NAV } from './components/Layout/Sidebar'
import Topbar from './components/Layout/Topbar'
import Settings from './components/Settings/Settings'
import Login from './components/Auth/Login'
import { useRecords } from './hooks/useRecords'
import { draftWriter } from './store/drafts.mjs'
import { Button, Card } from './components/UI/UI'
import { ToastProvider } from './components/UI/Toast'
import { webPortal, createApi, onSessionChange, readSession, remember } from '@plld/session'
import styles from './components/Layout/Layout.module.css'
import './App.css'

export default function App() {
  const [auth, setAuth] = useState(readSession)
  const [expired, setExpired] = useState('')
  const waiting = useRef(null)
  const api = useMemo(() => auth && createApi(auth, session => {
    setExpired(session)
    if (!webPortal) return
    if (!waiting.current) {
      let finish
      const promise = new Promise(resolve => { finish = resolve })
      waiting.current = { promise, finish }
    }
    return waiting.current.promise
  }), [auth])
  useEffect(() => onSessionChange(setAuth), [])
  const login = session => {
    if (session && auth && session.user.id !== auth.user.id) {
      throw new Error('Hãy đăng nhập lại đúng tài khoản đang làm việc.')
    }
    waiting.current?.finish(!!session)
    waiting.current = null
    if (!session && webPortal) return location.replace('/')
    remember(session)
    setExpired('')
    setAuth(session)
  }
  const params = new URLSearchParams(location.search)
  async function startSession(session) {
    if (!webPortal) return login(session)
    const { home } = session
    if (!location.search && home !== '/') location.replace(home)
    else location.reload()
  }
  if (!auth) return <Login onSuccess={startSession} />
  const locked = expired === auth
  return (
    <>
      {locked && (
        <Login
          previous={auth}
          onSuccess={login}
          onCancel={async () => {
            if (!confirm('Đăng xuất sẽ mất phần kết quả chưa gửi được lên máy chủ. Tiếp tục?')) return
            if (webPortal && api) await api('logout', {}).catch(() => {})
            login(null)
          }}
        />
      )}
      <div hidden={locked}>
        <ToastProvider key={auth.user.id}>
          {webPortal && params.has('task') ? (
            <FieldTask params={params} api={api} />
          ) : <Workspace auth={auth} api={api} locked={locked} login={login} />}
        </ToastProvider>
      </div>
    </>
  )
}

function setSystemUrl(section) {
  const url = new URL(location.href)
  url.search = ''
  if (section !== 'overview') url.searchParams.set('page', section)
  history.replaceState(null, '', url)
}

function Workspace({ api, auth, locked, login }) {
  const { data, error, loading, load, mutate, saveSettings } = useRecords(api, auth.user.id)
  const occDirty = useRef(false)

  // Two-tier Project-based Workspace state
  const urlParams = useMemo(() => new URLSearchParams(location.search), [])
  const initialPid = urlParams.get('project') ? Number(urlParams.get('project')) : null
  const [returnSection, setReturnSection] = useState(() =>
    urlParams.get('return') === 'tasks' ? 'tasks' : 'projects'
  )
  const [systemSection, setSystemSection] = useState(() => {
    const page = urlParams.get('page')
    if (page === 'data') return 'settings'
    return SYSTEM_NAV.some(item => item.key === page) ? page : 'overview'
  })
  const [activeProjectId, setActiveProjectId] = useState(initialPid)
  const [activeProjectInfo, setActiveProjectInfo] = useState(null)
  const [projectTab, setProjectTab] = useState(() => {
    if (urlParams.get('report') === '1') return 'reports'
    const tab = urlParams.get('tab')
    if (PROJECT_NAV.some(item => item.key === tab)) return tab
    return ({2:'workers',6:'check',8:'review',9:'reports'})[urlParams.get('step')] || 'overview'
  })
  const [bSub, setBSub] = useState('all')
  const [quickQuery, setQuickQuery] = useState('')

  // Global project directory cache
  const [projects, setProjects] = useState([])
  const [assignments, setAssignments] = useState([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [occRefreshKey, setOccRefreshKey] = useState(0)
  const [open, setOpen] = useState(() => window.innerWidth > 900)
  const [online, setOnline] = useState(navigator.onLine)
  const pending = useRef(false)
  const busyRef = useRef(false)
  busyRef.current = busy
  const records = useMemo(() => data?.records.filter(r => !r.deletedAt) || [], [data?.records])
  const admin = (data?.user || auth.user)?.role === 'admin'

  // Reuse a pending request only until the directory is refreshed.
  const projectCacheRef = useRef(new Map())
  const projectInFlightRef = useRef(new Map())

  const fetchProjectBoot = useCallback(
    (pid, jid) => {
      const numPid = Number(pid)
      const flightKey = `${numPid}:${jid ? Number(jid) : 0}`
      const existing = projectInFlightRef.current.get(flightKey)
      if (existing) return existing

      const promise = api('occupation', {
        op: 'home',
        project: numPid,
        job: jid ? Number(jid) : undefined,
        withOpen: true,
      })
        .then(res => {
          if (!jid && projectInFlightRef.current.get(flightKey) === promise) {
            projectCacheRef.current.set(numPid, res)
          }
          return res
        })
        .finally(() => {
          if (projectInFlightRef.current.get(flightKey) === promise) {
            projectInFlightRef.current.delete(flightKey)
          }
        })

      projectInFlightRef.current.set(flightKey, promise)
      return promise
    },
    [api]
  )

  const prefetchProject = useCallback(
    pid => {
      const numPid = Number(pid)
      if (!numPid || projectCacheRef.current.has(numPid) || projectInFlightRef.current.size > 0) return
      fetchProjectBoot(numPid).catch(() => {})
    },
    [fetchProjectBoot]
  )

  const updateProjectCache = useCallback((pid, snapshot) => {
    if (!pid) return
    if (!snapshot) projectCacheRef.current.delete(Number(pid))
    else projectCacheRef.current.set(Number(pid), snapshot)
  }, [])

  const loadProjects = useCallback(async () => {
    projectCacheRef.current.clear()
    projectInFlightRef.current.clear()
    setProjectsLoading(true)
    try {
      const res = await api('occupation', { op: 'list' })
      setProjects(res.projects || [])
      setAssignments(res.assignments || [])
    } catch (e) {
      setProblem(e.message)
    } finally {
      setProjectsLoading(false)
    }
  }, [api])

  // Hydrate projects & assignments directly from the single /workspace boot payload when available
  useEffect(() => {
    if (!data) return
    if (Array.isArray(data.projects)) {
      setProjects(data.projects)
      setAssignments(data.assignments || [])
    } else {
      loadProjects()
    }
  }, [data?.loaded, data?.projects, data?.assignments, loadProjects])

  const lastSession = useRef(auth)
  useEffect(() => {
    if (lastSession.current !== auth && !data && !locked) {
      load()
    }
    lastSession.current = auth
  }, [auth, data, locked, load])

  useEffect(() => {
    const connection = () => setOnline(navigator.onLine)
    const resize = () => {
      if (window.innerWidth <= 900) setOpen(false)
    }
    const escape = e => {
      if (e.key === 'Escape' && window.innerWidth <= 900) setOpen(false)
    }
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
    const warn = e => {
      if (!busyRef.current && !occDirty.current) return
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  async function run(action) {
    if (pending.current) return false
    pending.current = true
    setBusy(true)
    setProblem('')
    try {
      await action()
      return true
    } catch (err) {
      setProblem(err.message)
      return false
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function openProject(pid, tab = 'overview', opts = {}) {
    if (occDirty.current && !confirm('Phiếu chưa lưu xong. Vẫn bỏ thay đổi và chuyển dự án?')) return
    occDirty.current = false
    const found = projects.find(p => Number(p.id) === Number(pid))
    const backTarget = opts.returnTo || 'projects'
    setReturnSection(backTarget)
    setActiveProjectId(Number(pid))
    setActiveProjectInfo(found || null)
    setProjectTab(tab)
    setBSub('all')
    setProblem('')
    const url = new URL(location.href)
    url.search = ''
    url.searchParams.set('project', String(pid))
    if (tab && tab !== 'overview') url.searchParams.set('tab', tab)
    if (opts.job) url.searchParams.set('job', String(opts.job))
    if (opts.worker) url.searchParams.set('worker', String(opts.worker))
    if (opts.pending) url.searchParams.set('pending', '1')
    if (backTarget === 'tasks') url.searchParams.set('return', 'tasks')
    history.replaceState(null, '', url)
    if (window.innerWidth <= 900) setOpen(false)
    window.scrollTo(0, 0)
  }

  function exitProject(nextSection, accessError = '') {
    if (!accessError && occDirty.current && !confirm('Phiếu chưa lưu xong. Vẫn bỏ thay đổi và rời không gian dự án?')) return
    const targetSection = nextSection || returnSection || 'projects'
    occDirty.current = false
    setActiveProjectId(null)
    setActiveProjectInfo(null)
    setSystemSection(targetSection)
    setReturnSection('projects')
    setProblem(accessError)
    if (accessError) {
      setProjects(list => list.filter(p => p.id !== activeProjectId))
      setAssignments(list => list.filter(a => a.project !== activeProjectId))
    }
    setSystemUrl(targetSection)
    loadProjects()
    if (window.innerWidth <= 900) setOpen(false)
    window.scrollTo(0, 0)
  }

  function navigateSystem(next) {
    if (pending.current || loading) return
    if (occDirty.current && !confirm('Phiếu chưa lưu xong. Vẫn bỏ thay đổi và rời trang?')) return
    occDirty.current = false
    if (next === 'admin-console') {
      if (admin) location.assign('/admin')
      return
    }
    const safeNext = !admin && ADMIN_ONLY_SECTIONS.includes(next) ? 'overview' : next
    setSystemUrl(safeNext)
    setActiveProjectId(null)
    setActiveProjectInfo(null)
    setSystemSection(safeNext)
    setProblem('')
    if (window.innerWidth <= 900) setOpen(false)
    window.scrollTo(0, 0)
  }

  const logout = async () => {
    if (busy || (occDirty.current && !confirm('Còn tiến độ chưa lưu trên máy chủ. Vẫn đăng xuất?'))) return
    try {
      await api('logout', {})
    } catch (e) {
      if (webPortal && ![401, 419].includes(e.status)) {
        setProblem('Chưa đăng xuất được. Kiểm tra kết nối và thử lại.')
        return
      }
    }
    login(null)
  }

  async function importBackup({ draft, draftRevision, records: recs, settings: st, restore, settingsRevision }) {
    if (draft) {
      await draftWriter(draftRevision, api).save(draft)
      await load()
      return 'Đã khôi phục phiên nháp trên máy chủ.'
    }
    const result = await api('import', { records: recs, settings: st, restore, settingsRevision })
    await load()
    return (
      'Đã thêm ' +
      result.added +
      ' hồ sơ mới và khôi phục ' +
      result.restored +
      ' hồ sơ từ thùng rác.' +
      (result.skipped ? ' Máy chủ bỏ qua ' + result.skipped + ' mã trùng.' : '') +
      (result.settingsRestored ? ' Đã khôi phục cài đặt cá nhân.' : '')
    )
  }

  const refresh = () => {
    if (occDirty.current && !confirm('Tải lại sẽ bỏ phần phiếu chưa lưu. Vẫn tải lại?')) return
    occDirty.current = false
    if (activeProjectId) {
      projectCacheRef.current.delete(Number(activeProjectId))
      setOccRefreshKey(k => k + 1)
    }
    load()
  }

  const currentUser = data?.user || auth.user
  const effectiveSection =
    !admin && ADMIN_ONLY_SECTIONS.includes(systemSection) ? 'overview' : systemSection
  const currentProjectSummary =
    activeProjectInfo || projects.find(p => Number(p.id) === Number(activeProjectId)) || null

  const activeNavEntry = SYSTEM_NAV.find(x => x.key === effectiveSection)
  const pageTitle = activeProjectId
    ? PROJECT_NAV.find(x => x.key === projectTab)?.label || 'Không gian dự án'
    : (!admin && activeNavEntry?.staffLabel ? activeNavEntry.staffLabel : activeNavEntry?.label) || 'Tổng quan'

  return (
    <>
      <Sidebar
        mode={activeProjectId ? 'project' : 'system'}
        currentPage={effectiveSection}
        onNavigate={navigateSystem}
        activeProject={currentProjectSummary}
        projectTab={projectTab}
        onProjectTab={tab => {
          if (
            tab !== projectTab &&
            ['group-b', 'group-c'].includes(projectTab) &&
            !['group-b', 'group-c'].includes(tab) &&
            occDirty.current &&
            !confirm('Có thay đổi chưa lưu trong phiếu. Vẫn rời màn hình?')
          ) {
            return
          }
          if (!['group-b', 'group-c'].includes(tab)) {
            occDirty.current = false
          }
          setProjectTab(tab)
          if (window.innerWidth <= 900) setOpen(false)
        }}
        bSub={bSub}
        onSelectBSub={sub => {
          setBSub(sub)
          if (window.innerWidth <= 900) setOpen(false)
        }}
        onExitProject={() => exitProject()}
        returnLabel={returnSection === 'tasks' ? 'Việc của tôi' : 'Tất cả dự án'}
        isOpen={open}
        onClose={() => setOpen(false)}
        onToggle={() => setOpen(v => !v)}
        disabled={busy}
        authUser={currentUser}
        onLogout={logout}
        portal={webPortal}
      />

      <div className={styles.mainArea + (!open ? ' ' + styles.mainExpanded : '')}>
        <Topbar
          currentPage={activeProjectId ? projectTab : effectiveSection}
          isOpen={open}
          onToggleSidebar={() => setOpen(v => !v)}
          authUser={currentUser}
          onLogout={logout}
          onOpenSettings={() => navigateSystem('settings')}
          onQuickSearch={q => {
            setQuickQuery(q || '')
            if (activeProjectId) exitProject('projects')
            else if (!['projects', 'customers'].includes(effectiveSection)) navigateSystem('projects')
          }}
          actions={
            <>
              <button
                className="server-status"
                onClick={refresh}
                disabled={loading || projectsLoading || busy}
                title="Tải lại dữ liệu máy chủ"
                aria-label="Tải lại dữ liệu máy chủ"
              >
                {loading || projectsLoading ? (
                  <RefreshCw size={16} />
                ) : !online || error ? (
                  <WifiOff size={16} />
                ) : (
                  <Server size={16} />
                )}
                <span>
                  {loading || projectsLoading
                    ? 'Đang tải…'
                    : !online || error
                      ? 'Thử lại'
                      : 'Máy chủ · ' +
                        (data?.loaded
                          ? data.loaded.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                          : 'Trực tuyến')}
                </span>
                <RefreshCw size={14} />
              </button>

              {!activeProjectId && effectiveSection !== 'projects' && (
                <Button onClick={() => navigateSystem('projects')} disabled={busy || loading}>
                  <FolderKanban size={16} /> Chọn dự án ({projects.length})
                </Button>
              )}
            </>
          }
        />

        <main className={styles.content}>
          <div className={styles.pageHeaderBar}>
            <h1 className={styles.pageTitle}>{pageTitle}</h1>
            <div className={styles.breadcrumbs} aria-label="Đường dẫn trang">
              <span>Bảo Châu PLLĐ</span>
              <span>›</span>
              {activeProjectId ? (
                <>
                  <span>{currentProjectSummary?.company || 'Dự án'}</span>
                  <span>›</span>
                  <span>{currentProjectSummary?.name || `#${activeProjectId}`}</span>
                  <span>›</span>
                  <span className={styles.crumbCurrent}>{pageTitle}</span>
                </>
              ) : (
                <>
                  <span>Quản lý hệ thống</span>
                  <span>›</span>
                  <span className={styles.crumbCurrent}>{pageTitle}</span>
                </>
              )}
            </div>
          </div>

          {!online && (
            <div className="app-notice" role="alert">
              Mất kết nối mạng. Giữ trang này mở cho đến khi lưu thành công.
            </div>
          )}
          {(error || problem) && (
            <div className="app-notice" role="alert">
              {error || problem}
              {error ? (
                <Button size="sm" onClick={refresh}>
                  Thử lại
                </Button>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => setProblem('')}>
                  Đóng
                </Button>
              )}
            </div>
          )}

          {!data ? (
            <Card role="status">
              {loading
                ? 'Đang kết nối không gian làm việc từ máy chủ…'
                : 'Chưa tải được dữ liệu. Kiểm tra kết nối hoặc đăng nhập lại.'}
            </Card>
          ) : activeProjectId ? (
            <Occupation
              key={`${activeProjectId}-${occRefreshKey}`}
              api={api}
              admin={admin}
              dirty={occDirty}
              projectId={activeProjectId}
              initialProject={currentProjectSummary}
              cachedBoot={projectCacheRef.current.get(Number(activeProjectId)) || null}
              fetchProjectBoot={fetchProjectBoot}
              onCacheProject={updateProjectCache}
              activeTab={projectTab}
              onTabChange={setProjectTab}
              bSub={bSub}
              onChangeBSub={setBSub}
              onExitProject={() => exitProject()}
              onAccessLost={message => exitProject('projects', message)}
              onProjectLoaded={({ project, meta }) =>
                setActiveProjectInfo(prev => ({ ...(prev || {}), ...project, meta }))
              }
            />
          ) : effectiveSection === 'settings' ? (
            <Settings
              records={records}
              authUser={data.user}
              onLogout={logout}
              onOpenStaff={() => navigateSystem('staff')}
              api={api}
              onToken={token => { if (token) login({ ...auth, token }) }}
              initialSettings={data.settings}
              onSaveSettings={saveSettings}
              tools={{
                api,
                admin,
                records,
                archived: data.records.filter(r => r.deletedAt),
                onImport: importBackup,
                mutate,
                draft: data.draft,
                writer: data.writer,
                reload: load,
                loading,
                setBusy: value => {
                  pending.current = value
                  setBusy(value)
                },
              }}
            />
          ) : (
            <SystemPortal
              section={effectiveSection}
              api={api}
              authUser={data.user}
              defaultAgency={data.settings?.companyName || 'Môi Trường Bảo Châu'}
              externalSearch={quickQuery}
              projects={projects}
              assignments={assignments}
              onReloadProjects={loadProjects}
              onOpenProject={openProject}
              onPrefetchProject={prefetchProject}
              onNavigateSection={navigateSystem}
            />
          )}
        </main>
      </div>
    </>
  )
}
