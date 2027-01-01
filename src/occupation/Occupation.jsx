import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { useToast } from '../components/UI/Toast'
import { Field, Panel, jobTitle, roles } from './ui'
import { Projects, Dashboard } from './Projects'
import { Workers, Measures, Exposure } from './Inputs'
import Survey from './Survey'
import { AssessmentPlan, Calculation, Check, Review } from './Results'
import Reports from './Reports.jsx'
import './occupation.css'

const savedMessages = {
  expertGrant: 'Đã cập nhật quyền duyệt quy tắc chung.',
  expertPropose: 'Đã gửi đề xuất chuyên môn.',
  expertReview: 'Đã lưu kết quả soát xét.',
  expertDecide: 'Đã lưu quyết định chuyên môn.',
  editProject: 'Đã cập nhật dự án.',
  member: 'Đã cập nhật phân công trong dự án.',
  rule: 'Đã lưu quy tắc của dự án.',
  applyRules: 'Đã áp dụng quy tắc cho nghề.',
  job: 'Đã thêm nghề và nơi đánh giá.',
  editJob: 'Đã cập nhật thông tin nghề.',
  deleteJob: 'Đã xóa nghề khỏi dự án.',
  forkJob: 'Đã tạo phiên bản đánh giá mới.',
  workers: 'Đã thêm người lao động vào danh sách mẫu.',
  editWorker: 'Đã cập nhật thông tin người lao động.',
  removeWorker: 'Đã gỡ người lao động khỏi danh sách mẫu.',
  measures: 'Đã lưu kết quả đo nhóm A.',
  editMeasure: 'Đã cập nhật kết quả đo nhóm A.',
  deleteMeasure: 'Đã xóa kết quả đo nhóm A.',
  exposure: 'Đã cập nhật thời gian tiếp xúc.',
  savePlan: 'Đã lưu phương án đánh giá.',
  copyPlan: 'Đã thêm các yếu tố đã chọn vào phương án.',
  calculate: 'Đã tính điểm phân loại.',
  confirm: 'Đã xác nhận kết quả soát xét.',
  approve: 'Đã phê duyệt và khóa hồ sơ.',
  return: 'Đã trả hồ sơ để chỉnh sửa.',
}

const TAB_KEYS = [
  'overview',
  'survey-jobs',
  'workers',
  'time',
  'plan',
  'group-a',
  'group-b',
  'group-c',
  'check',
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
  6: 'check',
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
  onAccessLost,
  onProjectLoaded,
}) {
  const toast = useToast()
  const [home, setHome] = useState(() => {
    if (!cachedBoot) return null
    const { detail: _d, ...rest } = cachedBoot
    return rest
  })
  const [detail, setDetail] = useState(() => cachedBoot?.detail || null)
  const [wid, setWid] = useState(() => String(cachedBoot?.detail?.workers?.[0]?.id || ''))
  const [loading, setLoading] = useState(() => !cachedBoot)
  const [syncing, setSyncing] = useState(false)
  const [focus, setFocus] = useState(null)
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
      if (key === seq.current) {
        if (e.status === 403 || (e.status === 404 && !jobOnly)) {
          onAccessLost(e.message)
          return false
        }
        setError(e.message)
        return false
      }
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
    const initialWorker = search.get('worker')
    const initialTab = Number(search.get('report')) === 1 ? 'reports' : activeTab
    sync(projectId, initialJob, initialTab, initialWorker || wid, {
      silent: Boolean(cachedBoot && !initialJob && !initialWorker),
    })
    return () => {
      seq.current++
    }
  }, [projectId])

  useEffect(() => {
    if (!project || loading || syncing) return
    const url = new URL(location.href)
    if (Number(url.searchParams.get('project')) !== Number(projectId)) return
    url.searchParams.set('tab', activeTab)
    for (const key of ['step', 'report']) url.searchParams.delete(key)
    if (activeTab !== 'workers') url.searchParams.delete('pending')
    if (job) url.searchParams.set('job', job.id)
    else url.searchParams.delete('job')
    if (job && wid) url.searchParams.set('worker', wid)
    else url.searchParams.delete('worker')
    history.replaceState(history.state, '', url)
  }, [activeTab, job?.id, wid, project, projectId, loading, syncing])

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

  async function run(fn, { mutation = false, toastError = false, onConflict } = {}) {
    if (mutation) setMutating(true)
    setError('')
    try {
      return await fn()
    } catch (e) {
      if (e.status === 409) onConflict?.()
      if (toastError) toast.error(e.message)
      else setError(e.message)
      return false
    } finally {
      if (mutation) setMutating(false)
    }
  }

  const mutate = (op, body = {}, target = activeTab, onConflict) =>
    run(
      async () => {
        const r = await request(op, {
          ...(['savePlan', 'calculate'].includes(op) ? { planVersion: 2 } : {}),
          ...(['member', 'rule', 'job', 'editProject'].includes(op) ? { revision: project.revision } : {}),
          ...body,
        })
        const resolved = LEGACY_INDEX[target] || target
        const nextJobId = op === 'deleteJob' ? null : ['job', 'forkJob'].includes(op) ? r.id : body.job || job?.id
        jobCacheRef.current.clear()
        const refreshed = await sync(projectId, nextJobId, resolved, wid, { silent: true })
        if (refreshed === false) {
          toast.error('Đã lưu thay đổi nhưng chưa tải được dữ liệu mới. Hãy làm mới dự án.')
        } else if (op === 'calculate' && r.state === 'draft') {
          toast.error('Đã lưu nháp. Chưa thể phân loại, hãy xem các lỗi ở bước Kiểm tra.')
        } else {
          toast.success(savedMessages[op])
        }
        return true
      },
      { mutation: true, toastError: op === 'calculate', onConflict }
    )

  const markSurveySaved = useCallback(() => {
    surveyChangedRef.current = true
  }, [])

  const clearError = useCallback(() => setError(''), [])

  const jobSelectorOptions = useMemo(
    () =>
      home?.jobs?.length
        ? Object.fromEntries(
            home.jobs.map(j => [
              j.id,
              `${j.name}${j.site ? ' · ' + j.site : ''}${j.department ? ' · ' + j.department : ''} (${j.level ? 'Loại ' + j.level : 'Nháp'})`,
            ])
          )
        : {},
    [home?.jobs]
  )

  const sectionsNavRef = useRef(null)

  useEffect(() => {
    const activeBtn = sectionsNavRef.current?.querySelector('[aria-current="page"]')
    activeBtn?.scrollIntoView?.({ inline: 'center', block: 'nearest' })
  }, [activeTab])

  useEffect(() => {
    if (!focus) return
    if (focus.pendingJob) {
      if (focus.job === job?.id) setFocus(f => (f ? { ...f, pendingJob: false } : null))
      return
    }
    if (focus.tab !== activeTab || focus.job !== job?.id ||
        (focus.worker && String(focus.worker) !== wid)) setFocus(null)
  }, [activeTab, job?.id, wid, focus])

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
    focus: focus?.tab === activeTab && focus.job === job?.id ? focus : null,
    openIssue: target => {
      const targetJob = Number(target.job || job?.id)
      if (target.tab === 'group-b') onChangeBSub?.('all')
      setFocus({ ...target, job: targetJob, pendingJob: Boolean(targetJob && targetJob !== job?.id) })
      go(target.tab, target.worker ?? (targetJob === job?.id ? wid : ''), targetJob)
    },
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
    if (activeTab === 'plan') return <AssessmentPlan key={job.id} {...ctx} />
    if (activeTab === 'group-a') return <Measures key={job.id} {...ctx} />
    if (activeTab === 'group-b' || activeTab === 'group-c') {
      return <Survey key={`survey-${job.id}-${wid}`} {...ctx} fixedGroup={activeTab === 'group-b' ? 'B' : 'C'} />
    }
    if (activeTab === 'check') return <Check {...ctx} />
    if (activeTab === 'score') return <Calculation key={job.id} {...ctx} />
    if (activeTab === 'review') return <Review key={job.id} {...ctx} />
    if (activeTab === 'reports') return <Reports key={job.id} {...ctx} />
    return <Dashboard {...ctx} />
  }

  const headerProject = project || initialProject
  const allApproved = home?.jobs?.length > 0 && home.jobs.every(j => j.state === 'approved')

  const people = detail?.workers || []
  const stages = [
    ['Khởi tạo', 'survey-jobs', (home?.jobs.length || 0) + ' nghề', [['survey-jobs', 'Nghề và nơi đánh giá'], ['plan', 'Phương án đánh giá']]],
    ['Thu thập', 'workers', people.filter(w => w.done).length + '/' + people.length + ' phiếu', [
      ['workers', 'Người lao động'], ['time', 'Thời gian'], ['group-a', 'Nhóm A'], ['group-b', 'Nhóm B'], ['group-c', 'Nhóm C'],
    ]],
    ['Kiểm tra', 'check', detail?.check?.errors.length ? detail.check.errors.length + ' vấn đề' : 'Đủ dữ liệu'],
    ['Phân loại', 'score', job?.result?.level ? 'Loại ' + job.result.level : 'Tính điểm'],
    ['Phê duyệt', 'review', allApproved || job?.state === 'approved' ? 'Đã duyệt' : 'Soát xét'],
    ['Báo cáo', 'reports', 'Xuất hồ sơ'],
  ]
  const current = stages.find(([, key, , tabs]) => key === activeTab || tabs?.some(([id]) => id === activeTab))
  const sections = current?.[3]
  return (
    <div className="occ">
      {error && (
        <div role="alert" className="oc-alert">
          {error}
          <button onClick={clearError}>Đóng</button>
        </div>
      )}

      {headerProject && <section className="oc-panel oc-project-context">
        <div className="oc-line">
          <button onClick={() => onExitProject?.()}><ArrowLeft size={15} /> Tất cả dự án</button>
          <span className="oc-tag">{meta?.projectCode || 'PLLD-' + headerProject.id}</span>
          <span className={allApproved ? 'oc-tag ok' : 'oc-tag pending'}>{allApproved ? 'Đã hoàn thành' : 'Đang thực hiện'}</span>
          <button aria-label="Tải lại dự án" disabled={loading || syncing} onClick={() => {
            if (!safe()) return
            jobCacheRef.current.clear()
            sync()
          }}><RefreshCw size={14} /> {syncing ? 'Đang tải…' : 'Làm mới'}</button>
        </div>
        <div className="oc-context-body">
          <div>
            <h2>{headerProject.name}</h2>
            {headerProject.company} · {headerProject.agency} {project?.role && <>· {roles[project.role]}</>}
          </div>
          {job && <Field label="Nghề, công việc và nơi đánh giá" empty={null}
            value={job.id} options={jobSelectorOptions} onChange={id => switchJob(Number(id), activeTab)} />}
        </div>
      </section>}
      {project && <nav className="oc-process" aria-label="Quy trình dự án">
        {stages.map(([label, key, hint], i) => (
          <button key={key} disabled={(!job && i > 0) || loading || mutating}
            aria-current={current?.[1] === key ? 'step' : undefined} onClick={() => go(key)}>
            <span>{i + 1}. {label}</span><small>{job || !i ? hint : 'Chưa có nghề'}</small>
          </button>
        ))}
      </nav>}
      {sections && job && <nav ref={sectionsNavRef} className="oc-sections" aria-label={current[0]}>
        {sections.map(([key, label]) => <button key={key} aria-current={activeTab === key ? 'page' : undefined}
          disabled={loading || mutating} onClick={() => go(key)}>{label}</button>)}
      </nav>}

      {renderTab()}
      {loading && (
        <div role="status" className="oc-busy">
          Đang tải không gian dự án…
        </div>
      )}
    </div>
  )
}
