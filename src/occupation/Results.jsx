import React, { useEffect, useMemo, useState } from 'react'
import { readingText } from '../utils/environment.mjs'
import { factorCount } from '../utils/observation.mjs'
import { Modal, ConfirmModal, Button } from '../components/UI/UI'
import { Panel, Table, Field, bind, Badge, Scale, person, when, fmt, RuleTooltip } from './ui'
import { Rules, Audit } from './Projects'
import PlanPicker, { PlanStats } from './PlanPicker'
import PlanCopy from './PlanCopy'
import ExpertReview from './ExpertReview'
import QualityAudit from './QualityAudit'
import { Copy } from 'lucide-react'
import { planSummary } from '../utils/assessmentPlan.mjs'

function AdditionalCodes({ item, rules }) {
  if (!item.supplementaryCodes?.length) return null
  return <small className="oc-plan-extra">Tham khảo · {item.supplementaryCodes.map(code =>
    <span key={code} title={rules[code]?.name}>{code}</span>)}</small>
}

const staleMessage = 'Hồ sơ đã thay đổi. Giữ lại nội dung cần dùng và mở lại đúng chỉ tiêu để đối chiếu.'
const staleRow = (draft, job, plan) => !!draft && (
  draft.revision !== job.revision || plan[draft.idx]?.code !== draft.code
)

function EvidenceNotes({ check, rules }) {
  const { origin, findings = [], suggestions = [], differences = [] } = check
  return <>
    {origin && <p className="oc-hint">
      {origin.correction ? 'Hiệu chỉnh' : 'Tạo mới'} từ hồ sơ #{origin.fromJob} v{origin.fromRevision} · {origin.by} · {when(origin.at)}
      {origin.basis && ' · ' + origin.basis}
    </p>}
    {!!(findings.length || differences.length) && <div className="oc-alert">
      <strong>Đối chiếu biên bản trước khi ký</strong>
      {findings.map(({code, kind, message}) => <p key={code+kind}>{code} · {message}</p>)}
      {differences.map(({code, word, engine}) => <p key={code}>
        {code} · Gốc {word ? `${word.base} − ${word.minus} = ${word.score}` : 'không chọn'}
        {' · '}Hiện tại {engine ? `${engine.base} − ${engine.minus} = ${engine.score}` : 'không chọn'}
      </p>)}
    </div>}
    {!!suggestions.length && <details className="oc-alert" open>
      <summary>Yếu tố độc lập có dữ liệu để xem xét ({suggestions.length})</summary>
      <p>Kiểm tra tính đại diện trước khi chọn. Mỗi yếu tố chỉ chọn một chỉ tiêu chính.</p>
      {suggestions.map(s => <div key={s.factor}>
        Nhóm {s.group} · Yếu tố {s.factor} · {s.codes.map(code => code + ' ' + (rules[code]?.name || '')).join(' hoặc ')} {s.missingGroup && <b>· Nhóm còn thiếu</b>}
      </div>)}
    </details>}
  </>
}

export function AssessmentPlan(ctx) {
  const { job, check, allow, locked, mutate, go, busy, error, clearError } = ctx
  const canEditSample = allow('manager') && job.state === 'draft'
  const canEditPlan = (allow('manager') || allow('reviewer')) && !locked && job.state === 'draft'

  const [sampleModal, setSampleModal] = useState(null)
  const sm = bind(sampleModal || {}, setSampleModal)

  const plan = check.plan || []
  const [planModal, setPlanModal] = useState(null)
  const pm = bind(planModal || {}, setPlanModal)
  const [deletingPlan, setDeletingPlan] = useState(null)

  const timeChanged = staleRow(planModal, job, plan)
  const deleteChanged = staleRow(deletingPlan, job, plan)
  const [selecting, setSelecting] = useState(false)
  const [copying, setCopying] = useState(false)
  const sources = ctx.jobs.filter(source => source.id !== job.id && source.planCount > 0)
  const summary = planSummary(plan, job.rules)

  const currentN = Number(job.population) || 0
  const currentE = Number(String(job.margin).replace(',', '.')) || 0
  const currentRequired = check.required

  // Live preview inside Sample Modal
  const modalN = Number(sampleModal?.population) || 0
  const modalE = Number(String(sampleModal?.margin ?? 0).replace(',', '.')) || 0
  const previewSample =
    modalN > 0 ? (modalE === 0 ? modalN : Math.min(modalN, Math.ceil(modalN / (1 + modalN * (modalE / 100) ** 2)))) : 0

  return (
    <>
      <EvidenceNotes check={check} rules={job.rules} />
      <Panel
        title="1. Cỡ mẫu đại diện theo Điều 4 Thông tư 03/2025/TT-BLĐTBXH"
        sub="Công thức: n = N / (1 + N × e²). Doanh nghiệp < 1.000 NLĐ làm nghề: e ≤ 20%; từ 1.000 NLĐ trở lên: e ≤ 10%."
        action={
          canEditSample && (
            <button
              onClick={() => {
                clearError?.()
                setSampleModal({
                  revision: job.revision,
                  population: job.population,
                  margin: job.margin,
                  basis: job.basis,
                })
              }}
            >
              Chỉnh sửa cỡ mẫu
            </button>
          )
        }
      >
        <div className="oc-stats">
          <div>
            <strong>{currentN}</strong>Tổng số NLĐ làm nghề (N)
          </div>
          <div>
            <strong>{currentE}%</strong>Sai số chọn mẫu (e)
          </div>
          <div className="ok">
            <strong>{currentRequired}</strong>Cỡ mẫu tối thiểu (n)
          </div>
          <div>
            <strong>{ctx.workers.length}</strong>Đã đưa vào danh sách mẫu
          </div>
        </div>
        <p>Căn cứ lấy mẫu &amp; mô tả nghề: {job.basis}</p>
      </Panel>

      <Modal
        open={Boolean(sampleModal && canEditSample)}
        onClose={() => {
          clearError?.()
          setSampleModal(null)
        }}
        title="Chỉnh sửa cỡ mẫu đại diện nghề"
        subtitle={`${job.name} · ${job.site}`}
        size="md"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setSampleModal(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={async () => {
                if (!sampleModal) return
                if (
                  await mutate('editJob', {
                    revision: sampleModal.revision,
                    population: sampleModal.population,
                    margin: sampleModal.margin,
                    basis: sampleModal.basis,
                  })
                ) {
                  setSampleModal(null)
                }
              }}
            >
              {busy ? 'Đang lưu...' : 'Lưu cập nhật cỡ mẫu'}
            </Button>
          </>
        }
      >
        {sampleModal && (
          <fieldset disabled={busy}>
            <div className="oc-grid">
              {sm('population', 'Tổng số người làm nghề (N) *', { type: 'number', min: 1 })}
              {sm('margin', 'Sai số e (%) · điều tra toàn bộ nhập 0 *')}
            </div>
            <p style={{ margin: '6px 0 12px' }}>
              Cỡ mẫu tối thiểu tương ứng (n): <b>{previewSample} người</b>
            </p>
            {sm('basis', 'Căn cứ lựa chọn mẫu đại diện & ca đánh giá *', { area: true })}
          </fieldset>
        )}
      </Modal>

      <Panel
        title="2. Lựa chọn yếu tố đặc trưng & lập phương án đánh giá"
        sub="Chọn ít nhất 6 yếu tố thuộc đủ A, B, C. Mỗi yếu tố có một chỉ tiêu chính để tính điểm và có thể kèm các chỉ tiêu tham khảo."
        action={
          canEditPlan && (
            <div className="oc-actions">
              {sources.length > 0 && (
                <button type="button" disabled={busy} onClick={() => { clearError(); setCopying(true) }}>
                  <Copy size={15} aria-hidden="true" /> Lấy phương án từ nghề khác
                </button>
              )}
              <button className="primary" disabled={busy} onClick={() => { clearError(); setSelecting(true) }}>
                {plan.length ? 'Chỉnh phương án' : 'Chọn chỉ tiêu'}
              </button>
            </div>
          )
        }
      >
        <PlanStats summary={summary} />
        {copying && canEditPlan && <PlanCopy job={job} plan={plan} sources={sources} request={ctx.request}
          busy={busy} error={error} clearError={clearError} sync={ctx.sync}
          onClose={() => { clearError(); setCopying(false) }}
          onSave={(body, onConflict) => mutate('copyPlan', body, 'plan', onConflict)}
        />}
        {selecting && canEditPlan && <PlanPicker job={job} plan={plan} request={ctx.request}
          busy={busy} error={error} clearError={clearError}
          onClose={refresh => {
            clearError()
            setSelecting(false)
            if (refresh) ctx.sync()
          }}
          onSave={(rows, revision, onConflict) => mutate('savePlan', { plan: rows, revision }, 'plan', onConflict)}
        />}

        <Table
          heads={['Nhóm', 'Yếu tố', 'Chỉ tiêu chính đánh giá', 'Đơn vị', 'Giới hạn TG cho phép', 'Căn cứ TG', 'Thao tác']}
          empty="Chưa có phương án. Dùng Chọn chỉ tiêu để thêm nhiều yếu tố cùng lúc."
          rows={plan.map((item, idx) => {
            const r = job.rules[item.code]
            if (!r) return ['—', '—', item.code, '—', '—', '—', 'Cần đối chiếu danh mục']
            return [
              <span className="oc-tag">Nhóm {r.group}</span>,
              'Yếu tố ' + r.factor,
              <span>
                <RuleTooltip r={r}><b>{r.code}</b> — {r.name}</RuleTooltip>
                <AdditionalCodes item={item} rules={job.rules} />
              </span>,
              r.unit,
              item.limit ? `${item.limit} phút` : 'Theo ca',
              item.reference || '—',
              canEditPlan && (
                <div className="oc-actions">
                  <button
                    type="button"
                    onClick={() => {
                      clearError?.()
                      setPlanModal({
                        revision: job.revision, idx,
                        code: item.code,
                        limit: item.limit || '',
                        reference: item.reference || '',
                      })
                    }}
                  >
                    Thời gian
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      clearError?.()
                      setDeletingPlan({ idx, code: item.code, revision: job.revision })
                    }}
                  >
                    Xóa
                  </button>
                </div>
              ),
            ]
          })}
        />

        <div className="oc-actions" style={{ marginTop: 14 }}>
          <button type="button" onClick={() => go('group-a')}>
            Nhập Nhóm A →
          </button>
          <button type="button" onClick={() => go('group-b')}>
            Đo Nhóm B →
          </button>
          <button type="button" onClick={() => go('group-c')}>
            Khảo sát Nhóm C →
          </button>
          {summary.ready && (
            <button type="button" className="primary" onClick={() => go('score')}>
              Sang Tính điểm →
            </button>
          )}
        </div>
      </Panel>

      <Modal
        open={Boolean(planModal && canEditPlan)}
        onClose={() => {
          clearError?.()
          setPlanModal(null)
        }}
        title="Giới hạn thời gian tiếp xúc"
        subtitle={planModal && planModal.code + ' · ' + job.rules[planModal.code]?.name}
        size="lg"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setPlanModal(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || timeChanged || !planModal?.code}
              onClick={async () => {
                if (timeChanged || !planModal?.code) return
                const nextPlan = plan.map((row, index) => index === planModal.idx
                  ? { ...row, limit: planModal.limit, reference: planModal.reference } : row)
                if (await mutate('savePlan', { plan: nextPlan, revision: planModal.revision })) {
                  setPlanModal(null)
                }
              }}
            >
              {busy ? 'Đang lưu...' : 'Lưu vào phương án'}
            </Button>
          </>
        }
      >
        {planModal && (
          <fieldset disabled={busy}>
            {timeChanged && <p role="alert" className="oc-error">{staleMessage}</p>}
            {job.rules[planModal.code] && <Scale r={job.rules[planModal.code]} />}
            <div className="oc-grid">
              {pm('limit', 'Thời gian tiếp xúc tối đa cho phép (phút · nếu có quy định riêng)', {
                type: 'number',
                min: 0.01,
                max: 1440,
                step: 'any',
                placeholder: 'VD: 240 hoặc 0.5 (để trống nếu theo ca)',
              })}
              {pm('reference', 'Căn cứ pháp lý về giới hạn thời gian', {
                placeholder: 'VD: QCVN 24:2016/BYT Bảng 1 · 91 dBA tối đa 120 phút',
              })}
            </div>
          </fieldset>
        )}
      </Modal>

      <ConfirmModal
        open={deletingPlan !== null && canEditPlan}
        onClose={() => {
          clearError?.()
          setDeletingPlan(null)
        }}
        title="Gỡ yếu tố khỏi phương án đánh giá"
        message={
          deleteChanged ? staleMessage : deletingPlan
            ? `Gỡ yếu tố ${deletingPlan.code} cùng các mã tham khảo và liên kết nguồn khỏi phương án? Phiếu và bộ đo gốc vẫn được giữ.`
            : ''
        }
        confirmLabel={deleteChanged ? 'Đóng để đối chiếu' : 'Xóa khỏi phương án'}
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (deletingPlan === null) return
          if (deleteChanged) return setDeletingPlan(null)
          const nextPlan = plan.filter((_, k) => k !== deletingPlan.idx)
          if (await mutate('savePlan', { plan: nextPlan, revision: deletingPlan.revision })) {
            setDeletingPlan(null)
          }
        }}
      />
    </>
  )
}

export function Check({ workers, measures, exposures, check, go, job, openIssue }) {
  const done = useMemo(() => workers.filter(w => w.done).length, [workers])
  const exposureMinutesByWorker = useMemo(() => {
    const map = new Map()
    for (const e of exposures) {
      map.set(e.worker, (map.get(e.worker) || 0) + e.minutes)
    }
    return map
  }, [exposures])
  return (
    <>
      <Panel
        title="Kiểm tra tính đầy đủ & hợp lệ của hồ sơ"
        sub={job.name + ' · ' + job.site}
        action={<button onClick={() => go('score')}>Mở bảng tính điểm</button>}
      >
        <div className="oc-stats">
          {[
            ['Mẫu tối thiểu', check.required],
            ['Trong danh sách', workers.length],
            ['Phiếu B & C hoàn tất', done],
            ['Bộ đo Nhóm A', measures.length],
            ['Vấn đề cần xử lý', check.errors.length],
          ].map(([k, v]) => (
            <div key={k}>
              <strong>{v}</strong>
              {k}
            </div>
          ))}
        </div>
        <p>
          Cỡ mẫu theo N / (1 + N × e²) · N = {job.population} · e = {job.margin}% · {job.basis}
        </p>
        <EvidenceNotes check={check} rules={job.rules} />
        {check.errors.length ? (
          <Table
            heads={['Các mục chưa đủ điều kiện phê duyệt', 'Thao tác']}
            rows={check.errors.map((e, i) => {
              const target = check.targets?.[i]
              return [<span className="oc-error">{e}</span>, target &&
                <button type="button" onClick={() => openIssue(target)}>Mở {target.code || 'mục này'}</button>]
            })}
          />
        ) : (
          <Badge state="ok">Hồ sơ đã đủ điều kiện chấm điểm &amp; soát xét</Badge>
        )}
      </Panel>
      <Panel title="Đối chiếu chi tiết từng người lao động trong mẫu">
        <Table
          heads={['Người lao động', 'Phiếu B, C', 'Phút tiếp xúc / ca', 'Chỉ tiêu còn thiếu', 'Thao tác']}
          rows={workers.map(w => () => {
            const t = exposureMinutesByWorker.get(w.id) || 0
            return [
              person(w),
              <Badge state={w.done ? 'ok' : w.modified ? 'pending' : 'empty'} />,
              <Badge state={t === w.minutes ? 'ok' : 'invalid'}>
                {t} / {w.minutes}
              </Badge>,
              w.missing.length ? (
                <details>
                  <summary>{w.missing.length} mục</summary>
                  {w.missing.map((issue, i) => {
                    const code = issue.split(' · ')[0]
                    const group = job.rules[code]?.group
                    return <div key={i}>{group && <button type="button" onClick={() =>
                      openIssue({ tab: group === 'C' ? 'group-c' : 'group-b', worker: w.id, code })}>Mở {code}</button>} {issue}</div>
                  })}
                </details>
              ) : (
                'Đã đủ'
              ),
              <div className="oc-actions">
                <button onClick={() => go('group-b', w.id)}>Nhóm B</button>
                <button onClick={() => go('group-c', w.id)}>Nhóm C</button>
                <button onClick={() => go('time', w.id)}>Thời gian</button>
              </div>,
            ]
          })}
        />
      </Panel>
    </>
  )
}

export function Trace({ job, check }) {
  return (
    <Panel title="Bảng tính theo nghề" action={<Badge state={job.state} />}>
      <p>
        Điều 4 khoản 1 · Điểm sau điều chỉnh = Điểm gốc − Điểm trừ thời gian. Trung bình X = Tổng điểm / Số yếu tố đánh giá (so sánh trước làm tròn với các mốc 1,01 · 2,22 · 3,37 · 4,56 · 5,32).
      </p>
      <Table
        heads={['Chỉ tiêu', 'Nguồn', 'Giá trị', 'Điểm gốc', 'Phút / ngưỡng', 'Trừ', 'Điểm sau ĐC', 'Chi tiết']}
        rows={check.lines.map(x => [
          x.group + ' · ' + x.code,
          x.samples ? 'Cùng ca · '+x.samples.length+' người' : x.workerCode,
          x.excluded ? x.band+' · Loại khỏi trung bình' : x.ratio != null ? 'Vượt ' + fmt(x.value) + ' lần' : job.rules[x.code].type === 'choice' ? x.band : fmt(x.value) + ' ' + job.rules[x.code].unit,
          x.base,
          x.minutes + ' / ' + fmt(x.threshold),
          x.minus,
          <b>{x.score}</b>,
          <details>
            <summary>Truy vết</summary>
            {job.rules[x.code].name}
            <p>
              {x.formula} · {x.band} · {x.version}
            </p>
            <p>{x.selection.reason}</p>
            {x.samples && <p>{x.samples.map(s => '#'+s.worker+' v'+s.revision+' · '+s.value).join(' / ')}</p>}
            <pre>{JSON.stringify(x.input, null, 2)}</pre>
          </details>,
        ])}
      />
      {check.errors.length ? (
        <>
          <p className="oc-error">Chưa đủ điều kiện phân loại · {check.errors.length} vấn đề</p>
          {check.errors.slice(0, 8).map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </>
      ) : (
        <div className="oc-result">
          Tổng điểm {check.sum} / {factorCount(check)} yếu tố = X: {fmt(check.mean)} · Xếp loại điều kiện lao động: Loại {check.level}
        </div>
      )}
    </Panel>
  )
}

export function Calculation(ctx) {
  const { job, check, allow, locked, workers, measures, exposures, mutate, go, busy, error, clearError } = ctx
  const [plan, set] = useState(check.plan || [])
  const [factorModal, setFactorModal] = useState(null)
  const summary = planSummary(plan, job.rules)
  const [focusCode, focusOn] = useState(ctx.focus?.code)

  useEffect(() => {
    set(check.plan || [])
  }, [job.id, job.revision])

  const sourceChanged = staleRow(factorModal, job, plan)
  const modalRule = factorModal ? job.rules[factorModal.code] : null
  const modalWorker = factorModal ? workers.find(x => x.id === +factorModal.worker) : null
  const modalRelated = exposures.filter(x => x.worker === modalWorker?.id)
  const modalLinks = modalRule
    ? measures.filter(
        m =>
          m.code === modalRule.code &&
          m.shift === modalWorker?.shift &&
          modalRelated.some(e => e.position_id === m.position_id)
      )
    : []
  const fm = bind(factorModal || {}, setFactorModal)

  const persistOrSetPlan = async nextPlan => {
    if (job.state === 'draft') {
      const ok = await mutate('savePlan', { plan: nextPlan, revision: factorModal.revision })
      if (ok) set(nextPlan)
      return ok
    }
    set(nextPlan)
    return true
  }

  return (
    <>
      <EvidenceNotes check={check} rules={job.rules} />
      {job.result.returned && (
        <p className="oc-alert">
          Hồ sơ được trả về sửa · {job.result.returned.by} · {job.result.returned.note}
        </p>
      )}
      {check.targets?.some(t => t.tab === 'review') && <p className="oc-alert">
        Có chỉ tiêu chờ quyết định chuyên môn.
        <button type="button" onClick={() => go('review')}>Phê duyệt chuyên môn</button>
      </p>}
      {allow('reviewer') && !locked && (
        <Panel
          title="Tổng hợp nguồn đại diện & tính điểm phân loại"
          sub="Đối với mỗi chỉ tiêu chính trong phương án (≥ 6 yếu tố, đủ A/B/C), bấm “Sửa” để chỉ định phiếu NLĐ đại diện, thời gian tiếp xúc và căn cứ tính điểm nghề."
          action={
            <div className="oc-actions">
              <button type="button" onClick={() => go('plan')}>Mở phương án</button>
              <button
                type="button"
                className="primary"
                disabled={!summary.ready || busy}
                onClick={() => mutate('calculate', { plan })}
              >
                Tính điểm phân loại ({summary.total} yếu tố)
              </button>
            </div>
          }
        >
          {focusCode && <p>Đang xem chỉ tiêu {focusCode} <button type="button" onClick={() => focusOn(null)}>Xem tất cả</button></p>}
          {!summary.ready && <PlanStats summary={summary} />}
          <Table
            heads={['Nhóm', 'Chỉ tiêu chính', 'Phiếu đại diện', 'Nguồn đo / Phút tiếp xúc', 'Căn cứ đại diện', 'Thao tác']}
            empty="Mở phương án để chọn các yếu tố đặc trưng trước khi cấu hình nguồn."
            rows={plan.filter(row => !focusCode || row.code === focusCode).map(a => {
              const i = plan.indexOf(a)
              const r = job.rules[a.code]
              if (!r) return []
              const w = workers.find(x => x.id === +a.worker)
              const srcSummary =
                r.group === 'A'
                  ? a.sources?.length
                    ? a.sources.map(id => '#' + id).join(', ')
                    : 'Tất cả bộ đo liên kết'
                  : a.minutes != null && a.minutes !== ''
                    ? `${a.minutes} phút`
                    : 'Chưa nhập phút'
              return [
                <span className="oc-tag">Nhóm {r.group}</span>,
                <span>
                  <RuleTooltip r={r}><b>{r.code}</b> · {r.name}</RuleTooltip>
                  <AdditionalCodes item={a} rules={job.rules} />
                </span>,
                w ? (a.pulseMode === 'shift' && a.code === '12.1' ? 'Bình quân ca '+w.shift : person(w)) : <span className="oc-error">Chưa chọn phiếu</span>,
                srcSummary,
                a.reason || <span className="oc-error">Chưa ghi căn cứ</span>,
                <div className="oc-actions">
                  <button
                    type="button"
                    onClick={() => {
                      clearError?.()
                      setFactorModal({
                        revision: job.revision, idx: i,
                        code: a.code,
                        worker: a.worker ? String(a.worker) : '',
                        pulseMode: a.pulseMode || 'record',
                        sources: a.sources || [],
                        minutes: a.minutes ?? '',
                        reason: a.reason || '',
                        limit: a.limit || '',
                        reference: a.reference || '',
                      })
                    }}
                  >
                    Sửa
                  </button>
                </div>,
              ]
            })}
          />
          <div className="oc-actions" style={{ marginTop: 12 }}>
            <button type="button" onClick={() => go('review')}>
              Kiểm tra &amp; Soát xét →
            </button>
          </div>
        </Panel>
      )}

      <Modal
        open={Boolean(factorModal && allow('reviewer') && !locked)}
        onClose={() => {
          clearError?.()
          setFactorModal(null)
        }}
        title="Cấu hình nguồn đại diện và thời gian tiếp xúc"
        size="lg"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setFactorModal(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || sourceChanged || !factorModal?.code}
              onClick={async () => {
                if (sourceChanged || !factorModal?.code) return
                const entry = {
                  ...plan[factorModal.idx],
                  worker: factorModal.worker,
                  ...(factorModal.code === '12.1' ? {pulseMode:factorModal.pulseMode} : {}),
                  sources: factorModal.sources || [],
                  minutes: factorModal.minutes,
                  reason: factorModal.reason,
                  limit: factorModal.limit,
                  reference: factorModal.reference,
                }
                const nextPlan = plan.map((x, k) => k === factorModal.idx ? entry : x)
                if (await persistOrSetPlan(nextPlan)) {
                  setFactorModal(null)
                }
              }}
            >
              {busy ? 'Đang lưu...' : 'Lưu cấu hình yếu tố'}
            </Button>
          </>
        }
      >
        {factorModal && (
          <fieldset disabled={busy}>
            {sourceChanged && <p role="alert" className="oc-error">{staleMessage}</p>}
            <h4>{factorModal.code} · {modalRule?.name}</h4>
            {modalRule && <Scale r={modalRule} />}
            <div className="oc-grid">
              <Field
                label="Phiếu người lao động đại diện *"
                value={factorModal.worker}
                onChange={v => setFactorModal({ ...factorModal, worker: v, sources: [],
                  minutes: ['22.1','22.2'].includes(factorModal.code) ? workers.find(w=>w.id===+v)?.minutes ?? '' : factorModal.minutes })}
                options={Object.fromEntries(workers.map(w => [w.id, person(w)]))}
              />
              {modalRule &&
                modalRule.group !== 'A' &&
                fm('minutes', 'Thời gian tiếp xúc trong ca (phút) *', {
                  type: 'number',
                  min: 0,
                  max: modalWorker?.minutes,
                })}
            </div>

            {modalRule?.code === '12.1' && <>
              {fm('pulseMode','Nguồn nhịp tim',{empty:null,options:{record:'Bình quân nhóm đã ghi trên phiếu',shift:'Tính từ từng người cùng ca với phiếu đã chọn'}})}
              {factorModal.pulseMode === 'shift' && <p>Dùng tất cả phiếu cùng ca trong nghề, cùng thời lượng và trọng số bằng nhau. Chỉ chọn khi mỗi phiếu ghi nhịp tim cá nhân. Ghi căn cứ ở dưới.</p>}
            </>}
            {modalRule?.group === 'A' && (
              <>
                <p>
                  Để trống để dùng toàn bộ bộ đo A đã liên kết với ca &amp; vị trí của phiếu đại diện, hoặc tích chọn cụ thể bộ đo đại diện:
                </p>
                {modalLinks.length === 0 ? (
                  <p className="oc-error">
                    Chưa có bộ đo {modalRule.code} nào khớp với vị trí tiếp xúc và ca làm việc của phiếu đại diện này.
                  </p>
                ) : (
                  <div className="oc-checks">
                    {modalLinks.map(m => (
                      <label key={m.id} className="oc-checkrow">
                        <input
                          type="checkbox"
                          checked={factorModal.sources?.includes(m.id) || false}
                          onChange={e =>
                            setFactorModal({
                              ...factorModal,
                              sources: e.target.checked
                                ? [...(factorModal.sources || []), m.id]
                                : factorModal.sources.filter(id => id !== m.id),
                            })
                          }
                        />
                        <span>
                          <b>#{m.id}</b> · {m.positionName} · {m.payload.sourceMode === 'summary' ? `Tổng hợp · ${m.payload.surveyDates}` : m.measured} ·{' '}
                          <b>
                            {readingText(modalRule, m.payload, {storedOnly:job.state==='approved'})}
                          </b>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </>
            )}

            {fm('reason', 'Căn cứ đại diện và điều kiện áp dụng *', { area: true })}

            <div className="oc-grid">
              {fm('limit', 'Thời gian cho phép tối đa (phút · nếu có)', {
                inputMode: 'decimal',
                placeholder: 'VD: 240 hoặc 0.5 (để trống nếu theo ca)',
              })}
              {fm('reference', 'Căn cứ quy định thời gian cho phép', {
                placeholder: 'VD: QCVN 24:2016/BYT Bảng 1',
              })}
            </div>
          </fieldset>
        )}
      </Modal>

      <Trace {...ctx} />
      {job.state === 'calculated' && (
        <button className="primary" onClick={() => go('review')}>
          Chuyển đến soát xét &amp; phê duyệt →
        </button>
      )}
    </>
  )
}

export function Review(ctx) {
  const { allow, job, mutate, go, busy, error, clearError } = ctx
  const [subTab, setSubTab] = useState(
    ctx.focus?.tab === 'review' && ctx.focus?.view
      ? ctx.focus.view
      : ctx.check.targets?.some(t => t.tab === 'review')
        ? 'expert'
        : 'approval'
  )
  useEffect(() => {
    if (ctx.focus?.tab === 'review') setSubTab(ctx.focus.view || 'expert')
  }, [ctx.focus])
  const [reviewModal, setReviewModal] = useState(null)
  const next =
    job.state === 'calculated' && allow('reviewer')
      ? 'confirm'
      : job.state === 'confirmed' && allow('approver')
        ? 'approve'
        : null

  return (
    <>
      <nav aria-label="Phân mục soát xét" style={{ marginTop: 0 }}>
        {[
          ['approval', 'Soát xét & Phê duyệt'],
          ['expert', 'Phê duyệt chuyên môn'],
          ['reconciliation', 'Đối chiếu & Chất lượng'],
          ['score-audit', 'Nhật ký giải trình điểm'],
          ['check', 'Kiểm tra dữ liệu mẫu'],
          ['rules', 'Phiên bản quy tắc pháp lý'],
          ['audit', 'Nhật ký truy vết'],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-current={subTab === k ? 'page' : undefined}
            onClick={() => setSubTab(k)}
          >
            {label}
          </button>
        ))}
      </nav>

      {subTab === 'check' && <Check {...ctx} />}
      {subTab === 'expert' && <ExpertReview {...ctx} />}
      {subTab === 'reconciliation' && <QualityAudit {...ctx} initialView="reconciliation" />}
      {subTab === 'score-audit' && <QualityAudit {...ctx} initialView="audit" />}
      {subTab === 'rules' && <Rules {...ctx} />}
      {subTab === 'audit' && <Audit {...ctx} />}

      {subTab === 'approval' && (
        <>
          <EvidenceNotes check={ctx.check} rules={job.rules} />
          <Trace {...ctx} />
          <Panel
            title="Soát xét nội bộ và phê duyệt hồ sơ"
            action={
              job.state !== 'approved' &&
              job.state !== 'draft' &&
              (allow('reviewer') || allow('approver')) && (
                <div className="oc-actions">
                  <button
                    type="button"
                    onClick={() => {
                      clearError?.()
                      setReviewModal({ revision: job.revision, mode: 'return', note: '', verified: false })
                    }}
                  >
                    Trả về sửa
                  </button>
                  {next && (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => {
                        clearError?.()
                        setReviewModal({ revision: job.revision, mode: next, note: '', verified: false })
                      }}
                    >
                      {next === 'approve' ? 'Phê duyệt và khóa hồ sơ' : 'Xác nhận kết quả soát xét'}
                    </button>
                  )}
                </div>
              )
            }
          >
            {Object.entries(job.result.signatures || {}).map(([state, v]) => (
              <p key={state}>
                <Badge state={state} /> {v.by} · {when(v.at)} · {v.note}
              </p>
            ))}
            {job.state === 'approved' ? (
              <p>Hồ sơ đã phê duyệt và khóa. Các phiên bản dữ liệu nguồn được giữ nguyên để truy xuất và xuất báo cáo.</p>
            ) : job.state === 'draft' ? (
              <div className="oc-actions">
                <button onClick={() => setSubTab('check')}>Xem mục còn thiếu</button>
                <button className="primary" onClick={() => go('score')}>
                  Mở bảng tính điểm →
                </button>
              </div>
            ) : (
              <p>
                Hồ sơ đang ở trạng thái <Badge state={job.state} />. Sử dụng nút thao tác góc trên để ký xác nhận soát xét, phê duyệt khóa hồ sơ hoặc trả về bổ sung dữ liệu.
              </p>
            )}
          </Panel>

          <Modal
            open={Boolean(reviewModal)}
            onClose={() => {
              clearError?.()
              setReviewModal(null)
            }}
            title={
              reviewModal?.mode === 'approve'
                ? 'Phê duyệt và khóa hồ sơ nghề'
                : reviewModal?.mode === 'confirm'
                  ? 'Xác nhận kết quả soát xét nội bộ'
                  : 'Trả hồ sơ về chỉnh sửa'
            }
            subtitle={`${job.name} · ${job.site}`}
            size="md"
            className="occ"
            busy={busy}
            error={error}
            footer={
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    clearError?.()
                    setReviewModal(null)
                  }}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  variant={reviewModal?.mode === 'return' ? 'danger' : 'primary'}
                  size="sm"
                  disabled={
                    busy ||
                    !reviewModal?.note?.trim() ||
                    (reviewModal?.mode !== 'return' && !reviewModal?.verified)
                  }
                  onClick={async () => {
                    if (!reviewModal) return
                    const payload =
                      reviewModal.mode === 'return'
                        ? { note: reviewModal.note }
                        : { note: reviewModal.note, verified: reviewModal.verified }
                    if (await mutate(reviewModal.mode, { ...payload, revision: reviewModal.revision })) {
                      setReviewModal(null)
                    }
                  }}
                >
                  {busy
                    ? 'Đang xử lý...'
                    : reviewModal?.mode === 'approve'
                      ? 'Ký phê duyệt & Khóa hồ sơ'
                      : reviewModal?.mode === 'confirm'
                        ? 'Ký xác nhận soát xét'
                        : 'Xác nhận trả về sửa'}
                </Button>
              </>
            }
          >
            {reviewModal && (
              <fieldset disabled={busy}>
                {reviewModal.mode !== 'return' && (
                  <label className="oc-verify-check">
                    <input
                      type="checkbox"
                      checked={reviewModal.verified}
                      onChange={e => setReviewModal(s => ({ ...s, verified: e.target.checked }))}
                    />
                    <span>
                      Đã đối chiếu quy mô mẫu, ba thời điểm, thiết bị, nguồn đại diện, mức tiếp xúc và điều kiện áp dụng phương pháp tính điểm tại khoản 1 Điều 4 Thông tư 03/2025/TT-BLĐTBXH.
                    </span>
                  </label>
                )}
                <Field
                  label={
                    reviewModal.mode === 'return'
                      ? 'Lý do trả hồ sơ về chỉnh sửa *'
                      : 'Nhận xét soát xét và căn cứ quyết định *'
                  }
                  area
                  value={reviewModal.note}
                  onChange={v => setReviewModal(s => ({ ...s, note: v }))}
                />
              </fieldset>
            )}
          </Modal>
        </>
      )}
    </>
  )
}
