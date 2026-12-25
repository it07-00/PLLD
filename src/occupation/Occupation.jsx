import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { Field, Panel, jobTitle, roles } from './ui'
import { Projects, Dashboard } from './Projects'
import { Workers, Measures, Exposure } from './Inputs'
import Survey from './Survey'
import { AssessmentPlan, Calculation, Review } from './Results'
import Reports from './Reports.jsx'
import './occupation.css'

const TAB_KEYS = [
  'overview',
  'survey-jobs',
  'workers',
  'time',
  'plan',
  'group-a',
  'group-b',
  'group-c',
  'score',
  'review',
  'reports',
]

// Backwards-compatible numeric index alias if called internally
const LEGACY_INDEX = {
  0: 'overview',
  1: 'survey-jobs',
  2: 'workers',
  3: 'group-b',
  4: 'group-a',
  5: 'time',
  6: 'review',
  7: 'score',
  8: 'review',
  9: 'reports',
}

export default function Occupation({
  api,
  admin,
  dirty,
  projectId,
  initialProject = null,
  cachedBoot = null,
  fetchProjectBoot = null,
  onCacheProject = null,
  activeTab = 'overview',
  onTabChange,
  bSub = 'all',
  onChangeBSub,
  onExitProject,
  onProjectLoaded,
}) {
  const [home, setHome] = useState(() => {
    if (!cachedBoot) return null
    const { detail: _d, ...rest } = cachedBoot
    return rest
  })
  const [detail, setDetail] = useState(() => cachedBoot?.detail || null)
  const [wid, setWid] = useState(() => String(cachedBoot?.detail?.workers?.[0]?.id || ''))
  const [loading, setLoading] = useState(() => !cachedBoot)
  const [syncing, setSyncing] = useState(false)
  const [mutating, setMutating] = useState(false)
  const [error, setError] = useState('')

  const seq = useRef(0)
  const jobCacheRef = useRef(new Map())
  const surveyChangedRef = useRef(false)

  const project = home?.project
  const meta = home?.meta || initialProject?.meta
  const job = detail?.job
  const allow = useCallback(role => admin || project?.role === role, [admin, project?.role])
  const locked = ['approved', 'confirmed'].includes(job?.state)

  const request = (op, body = {}) =>
    api('occupation', {
      op,
      project: projectId || project?.id,
      job: job?.id,
      revision: job?.revision,
      ...body,
    })

  const safe = () => !dirty.current || window.confirm('Có thay đổi chưa lưu trong phiếu. Vẫn rời màn hình?')

  async function sync(pid = projectId, jid = job?.id, target = activeTab, worker = wid, opts = {}) {
    if (!pid) return
    const { silent = false, jobOnly = false } = opts
    const key = ++seq.current

    if (!home && !silent) setLoading(true)
    else setSyncing(true)
    if (!silent) setError('')

    try {
      if (jobOnly && home && jid) {
        const d = await api('occupation', { op: 'open', project: Number(pid), job: Number(jid) })
        if (key !== seq.current) return
        jobCacheRef.current.set(d.job.id, d)
        setDetail(d)
        setWid(String(d?.workers.find(w => w.id === Number(worker))?.id || d?.workers[0]?.id || ''))
        return
      }

      const h =
        fetchProjectBoot && !jid
          ? await fetchProjectBoot(Number(pid))
          : await api('occupation', {
              op: 'home',
              project: Number(pid),
              job: jid ? Number(jid) : undefined,
              withOpen: true,
            })
      const targetJob = h?.jobs.find(x => x.id === Number(jid)) || h?.jobs[0]
      let d = h?.detail
      if (d === undefined) {
        d = targetJob ? await api('occupation', { op: 'open', project: Number(pid), job: targetJob.id }) : null
      }
      if (key !== seq.current) return

      const { detail: _ignoredDetail, ...homeClean } = h
      if (d?.job) {
        jobCacheRef.current.set(d.job.id, d)
      }
      if (d?.job?.id === h?.jobs?.[0]?.id) {
        onCacheProject?.(Number(pid), { ...homeClean, detail: d })
      }
      surveyChangedRef.current = false
      setHome(homeClean)
      setDetail(d || null)
      setWid(prev => {
        const candidate = worker || prev
        return String(d?.workers.find(w => w.id === Number(candidate))?.id || d?.workers[0]?.id || '')
      })

      if (target != null) {
        const resolvedTab = LEGACY_INDEX[target] || (TAB_KEYS.includes(target) ? target : 'overview')
        const finalTab =
          !targetJob && !['overview', 'survey-jobs', 'review'].includes(resolvedTab) ? 'survey-jobs' : resolvedTab
        if (finalTab !== activeTab) {
          onTabChange?.(finalTab)
        }
      }
      onProjectLoaded?.({ project: homeClean.project, meta: homeClean.meta, jobsCount: homeClean.jobs.length })
    } catch (e) {
      if (key === seq.current) setError(e.message)
    } finally {
      if (key === seq.current) {
        setLoading(false)
        setSyncing(false)
      }
    }
  }

  useEffect(() => {
    jobCacheRef.current.clear()
    if (cachedBoot?.detail?.job) {
      jobCacheRef.current.set(cachedBoot.detail.job.id, cachedBoot.detail)
    }
    surveyChangedRef.current = false
    const search = new URLSearchParams(location.search)
    const initialJob = search.get('job')
    const initialTab = Number(search.get('report')) === 1 ? 'reports' : activeTab
    sync(projectId, initialJob, initialTab, wid, { silent: Boolean(cachedBoot && !initialJob) })
    return () => {
      seq.current++
    }
  }, [projectId])

  function switchJob(nextJobId, nextTab = activeTab, nextWorker = '') {
    if (!safe()) return
    const numId = Number(nextJobId)
    if (!numId || numId === job?.id) return
    setError('')
    const cached = jobCacheRef.current.get(numId)
    if (cached) {
      setDetail(cached)
      setWid(String(cached.workers.find(w => w.id === Number(nextWorker))?.id || cached.workers[0]?.id || ''))
      if (nextTab !== activeTab) onTabChange?.(nextTab)
      if (surveyChangedRef.current) {
        sync(projectId, numId, null, nextWorker, { silent: true })
      } else {
        sync(projectId, numId, null, nextWorker, { silent: true, jobOnly: true })
      }
    } else {
      if (nextTab !== activeTab) onTabChange?.(nextTab)
      sync(projectId, numId, null, nextWorker, { jobOnly: !surveyChangedRef.current })
    }
  }

  function go(nextTab, worker = wid, jid = job?.id) {
    const resolved = LEGACY_INDEX[nextTab] || nextTab
    const sameWorkerAndJob =
      (!jid || Number(jid) === job?.id) && (worker === undefined || String(worker) === String(wid))
    const stayingInSurvey =
      sameWorkerAndJob && ['group-b', 'group-c'].includes(activeTab) && ['group-b', 'group-c'].includes(resolved)

    if (!stayingInSurvey && !safe()) return
    setError('')

    if (jid && Number(jid) !== job?.id) {
      switchJob(Number(jid), resolved, worker)
      window.scrollTo(0, 0)
      return
    }

    // Instant 0ms in-memory tab switch!
    if (worker !== undefined && String(worker) !== wid) {
      setWid(String(worker))
    }
    if (resolved !== activeTab) {
      onTabChange?.(resolved)
    }

    // Only refresh silently in background if leaving Survey after saving draft/completed changes
    if (surveyChangedRef.current && !['group-b', 'group-c'].includes(resolved)) {
      sync(projectId, job?.id, null, worker, { silent: true })
    }
    window.scrollTo(0, 0)
  }

  // Respond when parent Sidebar switches activeTab
  const prevTabRef = useRef(activeTab)
  useEffect(() => {
    const prev = prevTabRef.current
    if (prev === activeTab) return
    prevTabRef.current = activeTab
    if (!home) return
    if (!job && !['overview', 'survey-jobs', 'review'].includes(activeTab)) {
      onTabChange?.('survey-jobs')
      return
    }
    if (surveyChangedRef.current && ['group-b', 'group-c'].includes(prev) && !['group-b', 'group-c'].includes(activeTab)) {
      sync(projectId, job?.id, null, wid, { silent: true })
    }
  }, [activeTab, home, job])

  async function run(fn, { mutation = false } = {}) {
    if (mutation) setMutating(true)
    setError('')
    try {
      return await fn()
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      if (mutation) setMutating(false)
    }
  }

  const mutate = (op, body = {}, target = activeTab) =>
    run(
      async () => {
        const r = await request(op, {
          ...(['member', 'rule', 'job', 'editProject'].includes(op) ? { revision: project.revision } : {}),
          ...body,
        })
        const resolved = LEGACY_INDEX[target] || target
        const nextJobId = op === 'deleteJob' ? null : ['job', 'forkJob'].includes(op) ? r.id : body.job || job?.id
        jobCacheRef.current.clear()
        await sync(projectId, nextJobId, resolved, wid, { silent: true })
        return true
      },
      { mutation: true }
    )

  const markSurveySaved = useCallback(() => {
    surveyChangedRef.current = true
  }, [])

  const clearError = useCallback(() => setError(''), [])

  const jobSelectorOptions = useMemo(
    () =>
      home?.jobs?.length
        ? Object.fromEntries(
            home.jobs.map(j => [j.id, `${jobTitle(j)} (${j.level ? 'Loại ' + j.level : 'Nháp'})`])
          )
        : {},
    [home?.jobs]
  )

  const ctx = {
    ...home,
    allWorkers: home?.workers || [],
    ...detail,
    request,
    admin,
    allow,
    locked,
    dirty,
    wid,
    busy: mutating,
    error,
    clearError,
    markSurveySaved,
    go,
    mutate,
    run,
    sync,
    tab: activeTab,
    bSub,
    onChangeBSub,
  }

  const renderTab = () => {
    if (!project) {
      return (
        <Panel
          title="Đang mở không gian dự án…"
          sub="Hệ thống đang tải danh mục nghề, mẫu đại diện và phương án đánh giá từ máy chủ."
        />
      )
    }
    if (activeTab === 'overview') return <Dashboard {...ctx} />
    if (activeTab === 'survey-jobs') return <Projects {...ctx} />
    if (!job) {
      return (
        <Panel
          title="Dự án chưa khai báo nghề đánh giá"
          sub="Hãy thêm ít nhất một nghề và nơi đánh giá tại mục Khảo sát trước khi nhập danh sách NLĐ hoặc kết quả đo A, B, C."
          action={
            <button className="primary" onClick={() => go('survey-jobs')}>
              Mở Khảo sát để thêm nghề →
            </button>
          }
        />
      )
    }
    if (activeTab === 'workers') return <Workers {...ctx} />
    if (activeTab === 'time') return <Exposure {...ctx} />
    if (activeTab === 'plan') return <AssessmentPlan {...ctx} />
    if (activeTab === 'group-a') return <Measures {...ctx} />
    if (activeTab === 'group-b' || activeTab === 'group-c') {
      return <Survey key={`survey-${job.id}-${wid}`} {...ctx} fixedGroup={activeTab === 'group-b' ? 'B' : 'C'} />
    }
    if (activeTab === 'score') return <Calculation {...ctx} />
    if (activeTab === 'review') return <Review {...ctx} />
    if (activeTab === 'reports') return <Reports {...ctx} />
    return <Dashboard {...ctx} />
  }

  const headerProject = project || initialProject
  const allApproved = home?.jobs?.length > 0 && home.jobs.every(j => j.state === 'approved')

  return (
    <div className="occ">
      {error && (
        <div role="alert" className="oc-alert">
          {error}
          <button onClick={clearError}>Đóng</button>
        </div>
      )}

      {/* Top Project Context Bar */}
      <div className="oc-panel" style={{ padding: '16px 20px', marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingBottom: 12,
            marginBottom: 12,
            borderBottom: '1px solid #f0f2f6',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={() => safe() && onExitProject?.()}
            style={{
              border: 'none',
              background: 'none',
              padding: 0,
              height: 'auto',
              minHeight: 0,
              color: '#5b6475',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <ArrowLeft size={15} /> Tất cả dự án{' '}
            {headerProject && (
              <span style={{ color: '#181c29' }}>
                / {headerProject.company} / {headerProject.name}
              </span>
            )}
          </button>

          {headerProject && (
            <div className="oc-actions" style={{ height: 'auto' }}>
              <span className={`oc-tag ${allApproved ? 'ok' : 'pending'}`}>
                {allApproved ? 'Đã hoàn thành' : 'Đang thực hiện'}
              </span>
              <button
                type="button"
                title="Đồng bộ dữ liệu dự án"
                aria-label="Tải lại dự án"
                disabled={loading || syncing}
                style={{ height: 32, minHeight: 32, padding: '0 10px' }}
                onClick={() => {
                  if (!safe()) return
                  jobCacheRef.current.clear()
                  sync()
                }}
              >
                <RefreshCw size={14} /> {syncing ? 'Đang tải…' : 'Làm mới'}
              </button>
            </div>
          )}
        </div>

        {headerProject && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: home?.jobs?.length ? 'minmax(0, 1.2fr) minmax(260px, 1fr)' : '1fr',
              gap: 16,
              alignItems: 'center',
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: 17.5,
                  fontWeight: 700,
                  color: '#181c29',
                  margin: 0,
                  letterSpacing: '-0.01em',
                  lineHeight: 1.35,
                }}
              >
                {(headerProject.company || '').toUpperCase()} – {(headerProject.name || '').toUpperCase()}
              </h2>
              <div style={{ fontSize: 13.5, color: '#5b6475', marginTop: 4 }}>
                Mã dự án:{' '}
                <strong style={{ color: '#181c29' }}>
                  {meta?.projectCode || `PLLD-${headerProject.id}`}
                </strong>{' '}
                · Đơn vị đánh giá: {headerProject.agency}
                {project?.role && (
                  <>
                    {' '}
                    · Quyền của bạn: <strong style={{ color: '#181c29' }}>{roles[project.role]}</strong>
                  </>
                )}
              </div>
            </div>

            {home?.jobs?.length > 0 && job && (
              <Field
                label="Nghề, công việc · Nơi đánh giá đang thao tác"
                empty={null}
                value={job.id}
                options={jobSelectorOptions}
                onChange={id => switchJob(Number(id), activeTab)}
              />
            )}
          </div>
        )}
      </div>

      {renderTab()}
      {loading && (
        <div role="status" className="oc-busy">
          Đang tải không gian dự án…
        </div>
      )}
    </div>
  )
}
