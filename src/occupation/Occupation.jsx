import React, { useEffect, useState, useRef } from 'react'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { Field, Panel, jobTitle, roles, Badge } from './ui'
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
  activeTab = 'overview',
  onTabChange,
  bSub = 'all',
  onChangeBSub,
  onExitProject,
  onProjectLoaded,
}) {
  const [home, setHome] = useState(null)
  const [detail, setDetail] = useState(null)
  const [wid, setWid] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const seq = useRef(0)

  const project = home?.project
  const meta = home?.meta
  const job = detail?.job
  const allow = role => admin || project?.role === role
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

  async function sync(pid = projectId, jid = job?.id, target = activeTab, worker = wid) {
    if (!pid) return
    const key = ++seq.current
    setBusy(true)
    setError('')
    try {
      const h = await api('occupation', { op: 'home', project: Number(pid) })
      const j = h?.jobs.find(x => x.id === Number(jid)) || h?.jobs[0]
      const d = j ? await api('occupation', { op: 'open', project: Number(pid), job: j.id }) : null
      if (key !== seq.current) return
      setHome(h)
      setDetail(d)
      setWid(String(d?.workers.find(w => w.id === Number(worker))?.id || d?.workers[0]?.id || ''))
      const resolvedTab = LEGACY_INDEX[target] || (TAB_KEYS.includes(target) ? target : 'overview')
      const finalTab = !j && !['overview', 'survey-jobs', 'review'].includes(resolvedTab) ? 'survey-jobs' : resolvedTab
      onTabChange?.(finalTab)
      onProjectLoaded?.({ project: h.project, meta: h.meta, jobsCount: h.jobs.length })
    } catch (e) {
      if (key === seq.current) setError(e.message)
    } finally {
      if (key === seq.current) setBusy(false)
    }
  }

  useEffect(() => {
    const search = new URLSearchParams(location.search)
    const initialJob = search.get('job')
    const initialTab = Number(search.get('report')) === 1 ? 'reports' : activeTab
    sync(projectId, initialJob, initialTab)
    return () => {
      seq.current++
    }
  }, [projectId])

  function go(nextTab, worker = wid, jid = job?.id) {
    if (!safe()) return
    const resolved = LEGACY_INDEX[nextTab] || nextTab
    if (
      jid !== job?.id ||
      ['group-b', 'group-c'].includes(activeTab) ||
      ['overview', 'plan', 'score', 'review', 'reports'].includes(resolved)
    ) {
      sync(projectId, jid, resolved, worker)
    } else {
      onTabChange?.(resolved)
      setWid(String(worker))
      setError('')
    }
    window.scrollTo(0, 0)
  }

  // Respond when parent Sidebar switches activeTab
  const prevTabRef = useRef(activeTab)
  useEffect(() => {
    if (prevTabRef.current === activeTab) return
    prevTabRef.current = activeTab
    if (!home) return
    if (!job && !['overview', 'survey-jobs', 'review'].includes(activeTab)) {
      onTabChange?.('survey-jobs')
      return
    }
    if (['overview', 'plan', 'score', 'review', 'reports'].includes(activeTab)) {
      sync(projectId, job?.id, activeTab, wid)
    }
  }, [activeTab])

  async function run(fn) {
    setBusy(true)
    setError('')
    try {
      return await fn()
    } catch (e) {
      setError(e.message)
      window.scrollTo(0, 0)
      return false
    } finally {
      setBusy(false)
    }
  }

  const mutate = (op, body = {}, target = activeTab) =>
    run(async () => {
      const r = await request(op, {
        ...(['member', 'rule', 'job', 'editProject'].includes(op) ? { revision: project.revision } : {}),
        ...body,
      })
      const resolved = LEGACY_INDEX[target] || target
      const nextJobId = op === 'deleteJob' ? null : ['job', 'forkJob'].includes(op) ? r.id : body.job || job?.id
      await sync(projectId, nextJobId, resolved, wid)
      return true
    })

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
    busy,
    error,
    clearError: () => setError(''),
    go,
    mutate,
    run,
    sync,
    tab: activeTab,
    bSub,
    onChangeBSub,
  }

  const renderTab = () => {
    if (!project) return null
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
    if (activeTab === 'group-b') return <Survey key={`B-${job.id}-${wid}`} {...ctx} fixedGroup="B" />
    if (activeTab === 'group-c') return <Survey key={`C-${job.id}-${wid}`} {...ctx} fixedGroup="C" />
    if (activeTab === 'score') return <Calculation {...ctx} />
    if (activeTab === 'review') return <Review {...ctx} />
    if (activeTab === 'reports') return <Reports {...ctx} />
    return <Dashboard {...ctx} />
  }

  const allApproved = home?.jobs?.length > 0 && home.jobs.every(j => j.state === 'approved')

  return (
    <div className="occ">
      {error && (
        <div role="alert" className="oc-alert">
          {error}
          <button onClick={() => setError('')}>Đóng</button>
        </div>
      )}

      {/* Top Project Context Bar matching Image 3 */}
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
            {project && (
              <span style={{ color: '#181c29' }}>
                / {project.company} / {project.name}
              </span>
            )}
          </button>

          {project && (
            <div className="oc-actions" style={{ height: 'auto' }}>
              <span className={`oc-tag ${allApproved ? 'ok' : 'pending'}`}>
                {allApproved ? 'Đã hoàn thành' : 'Đang thực hiện'}
              </span>
              <button
                type="button"
                title="Đồng bộ dữ liệu dự án"
                aria-label="Tải lại dự án"
                style={{ height: 32, minHeight: 32, padding: '0 10px' }}
                onClick={() => safe() && sync()}
              >
                <RefreshCw size={14} /> Làm mới
              </button>
            </div>
          )}
        </div>

        {project && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: home?.jobs?.length ? 'minmax(0, 1.2fr) minmax(260px, 1fr)' : '1fr',
              gap: 16,
              alignItems: 'center',
            }}
          >
            <div>
              <h2 style={{ fontSize: 17.5, fontWeight: 700, color: '#181c29', margin: 0, letterSpacing: '-0.01em', lineHeight: 1.35 }}>
                {project.company.toUpperCase()} – {project.name.toUpperCase()}
              </h2>
              <div style={{ fontSize: 13.5, color: '#5b6475', marginTop: 4 }}>
                Mã dự án: <strong style={{ color: '#181c29' }}>{meta?.projectCode || `PLLD-${project.id}`}</strong> · Đơn vị đánh giá:{' '}
                {project.agency} · Quyền của bạn: <strong style={{ color: '#181c29' }}>{roles[project.role]}</strong>
              </div>
            </div>

            {home?.jobs?.length > 0 && job && (
              <Field
                label="Nghề, công việc · Nơi đánh giá đang thao tác"
                empty={null}
                value={job.id}
                options={Object.fromEntries(
                  home.jobs.map(j => [j.id, `${jobTitle(j)} (${j.level ? 'Loại ' + j.level : 'Nháp'})`])
                )}
                onChange={id => safe() && sync(project.id, Number(id), activeTab)}
              />
            )}
          </div>
        )}
      </div>

      <fieldset disabled={busy}>{renderTab()}</fieldset>
      {busy && (
        <div role="status" className="oc-busy">
          Đang đồng bộ dữ liệu dự án…
        </div>
      )}
    </div>
  )
}
