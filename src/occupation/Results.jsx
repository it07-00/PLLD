import React, { useEffect, useMemo, useState } from 'react'
import { Modal, ConfirmModal, Button } from '../components/UI/UI'
import { Panel, Table, Field, bind, Badge, Scale, person, when, fmt } from './ui'
import { Rules, Audit } from './Projects'

export function AssessmentPlan(ctx) {
  const { job, check, allow, locked, mutate, go, busy, error, clearError } = ctx
  const canEditSample = allow('manager') && job.state === 'draft'
  const canEditPlan = (allow('manager') || allow('reviewer')) && !locked && job.state === 'draft'

  const [sampleModal, setSampleModal] = useState(null)
  const sm = bind(sampleModal || {}, setSampleModal)

  const plan = check.plan || []
  const [planModal, setPlanModal] = useState(null)
  const pm = bind(planModal || {}, setPlanModal)
  const [deletingPlanIdx, setDeletingPlanIdx] = useState(null)

  const rules = Object.values(job.rules)

  const groupCounts = { A: 0, B: 0, C: 0 }
  for (const item of plan) {
    const g = job.rules[item.code]?.group
    if (g) groupCounts[g]++
  }
  const planValid = plan.length >= 6 && groupCounts.A > 0 && groupCounts.B > 0 && groupCounts.C > 0

  const currentN = Number(job.population) || 0
  const currentE = Number(String(job.margin).replace(',', '.')) || 0
  const currentRequired = check.required

  // Live preview inside Sample Modal
  const modalN = Number(sampleModal?.population) || 0
  const modalE = Number(String(sampleModal?.margin ?? 0).replace(',', '.')) || 0
  const previewSample =
    modalN > 0 ? (modalE === 0 ? modalN : Math.min(modalN, Math.ceil(modalN / (1 + modalN * (modalE / 100) ** 2)))) : 0

  // Available indicators for Plan Modal (excludes factors used by other plan rows)
  const usedFactorsOtherRows = new Set(
    plan
      .filter((_, k) => k !== planModal?.idx)
      .map(x => job.rules[x.code]?.factor)
      .filter(Boolean)
  )
  const modalRuleOptions = Object.fromEntries(
    rules
      .filter(r => !usedFactorsOtherRows.has(r.factor))
      .map(r => [r.code, `Nhóm ${r.group} · Yếu tố ${r.factor} · ${r.code} — ${r.name}`])
  )

  return (
    <>
      <Panel
        title="1. Cỡ mẫu đại diện theo Điều 4 Thông tư 03/2025/TT-BLĐTBXH"
        sub="Công thức: n = N / (1 + N × e²). Doanh nghiệp < 1.000 NLĐ làm nghề: e ≤ 20%; từ 1.000 NLĐ trở lên: e ≤ 10%."
        action={
          canEditSample && (
            <button
              onClick={() => {
                clearError?.()
                setSampleModal({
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
        sub="Chọn tối thiểu 6 yếu tố đặc trưng thuộc đủ cả ba nhóm A, B, C; mỗi yếu tố chỉ chọn một chỉ tiêu chính để tính điểm. Sau khi lưu phương án, các nhóm A, B, C triển khai đo song song."
        action={
          canEditPlan && (
            <button
              className="primary"
              onClick={() => {
                clearError?.()
                const used = new Set(plan.map(x => job.rules[x.code]?.factor).filter(Boolean))
                const firstAvail = rules.find(r => !used.has(r.factor))
                setPlanModal({
                  idx: null,
                  code: firstAvail?.code || '',
                  limit: '',
                  reference: '',
                })
              }}
            >
              + Thêm yếu tố phương án
            </button>
          )
        }
      >
        <div className="oc-stats">
          <div className={plan.length >= 6 ? 'ok' : 'pending'}>
            <strong>{plan.length} / ≥6</strong>Tổng yếu tố đặc trưng
          </div>
          <div className={groupCounts.A > 0 ? 'ok' : 'invalid'}>
            <strong>{groupCounts.A}</strong>Nhóm A (Môi trường)
          </div>
          <div className={groupCounts.B > 0 ? 'ok' : 'invalid'}>
            <strong>{groupCounts.B}</strong>Nhóm B (Tâm sinh lý)
          </div>
          <div className={groupCounts.C > 0 ? 'ok' : 'invalid'}>
            <strong>{groupCounts.C}</strong>Nhóm C (Ecgônômi)
          </div>
        </div>

        <Table
          heads={['Nhóm', 'Yếu tố', 'Chỉ tiêu chính đánh giá', 'Đơn vị', 'Giới hạn TG cho phép', 'Căn cứ TG', 'Thao tác']}
          empty="Chưa chọn yếu tố nào cho phương án đánh giá nghề này. Bấm “+ Thêm yếu tố phương án” để bắt đầu."
          rows={plan.map((item, idx) => {
            const r = job.rules[item.code]
            if (!r) return []
            return [
              <span className="oc-tag">Nhóm {r.group}</span>,
              'Yếu tố ' + r.factor,
              <span>
                <b>{r.code}</b> — {r.name}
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
                        idx,
                        code: item.code,
                        limit: item.limit || '',
                        reference: item.reference || '',
                      })
                    }}
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      clearError?.()
                      setDeletingPlanIdx(idx)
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
          {planValid && (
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
        title={planModal?.idx !== null ? 'Chỉnh sửa yếu tố trong phương án' : 'Thêm yếu tố đặc trưng vào phương án'}
        subtitle="Mỗi yếu tố (1 – 23) chỉ chọn một chỉ tiêu chính đại diện để chấm điểm nghề."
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
              disabled={busy || !planModal?.code}
              onClick={async () => {
                if (!planModal?.code) return
                const existing = planModal.idx !== null ? plan[planModal.idx] || {} : {}
                const entry = {
                  ...existing,
                  code: planModal.code,
                  ...(existing.code !== planModal.code ? { sources: [] } : {}),
                  limit: planModal.limit,
                  reference: planModal.reference,
                }
                const nextPlan =
                  planModal.idx !== null ? plan.map((x, k) => (k === planModal.idx ? entry : x)) : [...plan, entry]
                if (await mutate('savePlan', { plan: nextPlan })) {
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
            {pm('code', 'Chỉ tiêu chính đánh giá *', { options: modalRuleOptions, empty: null })}
            {job.rules[planModal.code] && <Scale r={job.rules[planModal.code]} />}
            <div className="oc-grid">
              {pm('limit', 'Thời gian tiếp xúc tối đa cho phép (phút · nếu có quy định riêng)', {
                type: 'number',
                min: 1,
                max: 1440,
              })}
              {pm('reference', 'Căn cứ pháp lý về giới hạn thời gian')}
            </div>
          </fieldset>
        )}
      </Modal>

      <ConfirmModal
        open={deletingPlanIdx !== null && canEditPlan}
        onClose={() => {
          clearError?.()
          setDeletingPlanIdx(null)
        }}
        title="Gỡ yếu tố khỏi phương án đánh giá"
        message={
          deletingPlanIdx !== null && plan[deletingPlanIdx]
            ? `Gỡ chỉ tiêu "${plan[deletingPlanIdx].code} — ${job.rules[plan[deletingPlanIdx].code]?.name || ''}" khỏi phương án đánh giá nghề này?`
            : ''
        }
        confirmLabel="Xóa khỏi phương án"
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (deletingPlanIdx === null) return
          const nextPlan = plan.filter((_, k) => k !== deletingPlanIdx)
          if (await mutate('savePlan', { plan: nextPlan })) {
            setDeletingPlanIdx(null)
          }
        }}
      />
    </>
  )
}

export function Check({ workers, measures, exposures, check, go, job }) {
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
        {check.errors.length ? (
          <Table
            heads={['Các mục chưa đủ điều kiện phê duyệt']}
            rows={check.errors.map(e => [<span className="oc-error">{e}</span>])}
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
              <Badge state={w.done ? 'ok' : w.revision ? 'pending' : 'empty'} />,
              <Badge state={t === w.minutes ? 'ok' : 'invalid'}>
                {t} / {w.minutes}
              </Badge>,
              w.missing.length ? (
                <details>
                  <summary>{w.missing.length} mục</summary>
                  {w.missing.join(' · ')}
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
          x.workerCode,
          job.rules[x.code].type === 'choice' ? x.band : fmt(x.value) + ' ' + job.rules[x.code].unit,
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
          Tổng điểm {check.sum} / {check.lines.length} yếu tố = X: {fmt(check.mean)} · Xếp loại điều kiện lao động: Loại {check.level}
        </div>
      )}
    </Panel>
  )
}

export function Calculation(ctx) {
  const { job, check, allow, locked, workers, measures, exposures, mutate, go, busy, error, clearError } = ctx
  const [plan, set] = useState(check.plan || [])
  const [factorModal, setFactorModal] = useState(null)
  const [deletingIdx, setDeletingIdx] = useState(null)

  useEffect(() => {
    set(check.plan || [])
  }, [job.id, job.revision])

  const rules = Object.values(job.rules)
  const usedOtherFactors = new Set(
    plan
      .filter((_, k) => k !== factorModal?.idx)
      .map(x => job.rules[x.code]?.factor)
      .filter(Boolean)
  )
  const modalOptions = Object.fromEntries(
    rules
      .filter(x => !usedOtherFactors.has(x.factor))
      .map(r => [r.code, `Nhóm ${r.group} · Yếu tố ${r.factor} · ${r.code} — ${r.name}`])
  )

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
      const ok = await mutate('savePlan', { plan: nextPlan })
      if (ok) set(nextPlan)
      return ok
    }
    set(nextPlan)
    return true
  }

  return (
    <>
      {job.result.returned && (
        <p className="oc-alert">
          Hồ sơ được trả về sửa · {job.result.returned.by} · {job.result.returned.note}
        </p>
      )}
      {allow('reviewer') && !locked && (
        <Panel
          title="Tổng hợp nguồn đại diện & tính điểm phân loại"
          sub="Đối với mỗi chỉ tiêu chính trong phương án (≥ 6 yếu tố, đủ A/B/C), bấm “Sửa” để chỉ định phiếu NLĐ đại diện, thời gian tiếp xúc và căn cứ tính điểm nghề."
          action={
            <div className="oc-actions">
              <button
                type="button"
                onClick={() => {
                  clearError?.()
                  const used = new Set(plan.map(x => job.rules[x.code]?.factor).filter(Boolean))
                  const firstAvail = rules.find(r => !used.has(r.factor))
                  setFactorModal({
                    idx: null,
                    code: firstAvail?.code || '',
                    worker: String(workers[0]?.id || ''),
                    sources: [],
                    minutes: '',
                    reason: '',
                    limit: '',
                    reference: '',
                  })
                }}
              >
                + Thêm yếu tố
              </button>
              <button
                type="button"
                className="primary"
                disabled={!plan.length}
                onClick={() => mutate('calculate', { plan })}
              >
                Tính điểm phân loại ({plan.length} yếu tố)
              </button>
            </div>
          }
        >
          <Table
            heads={['Nhóm', 'Chỉ tiêu chính', 'Phiếu đại diện', 'Nguồn đo / Phút tiếp xúc', 'Căn cứ đại diện', 'Thao tác']}
            empty="Chưa có yếu tố nào trong bảng tính. Hãy lập Phương án đánh giá hoặc bấm “+ Thêm yếu tố”."
            rows={plan.map((a, i) => {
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
                  <b>{r.code}</b> · {r.name}
                </span>,
                w ? person(w) : <span className="oc-error">Chưa chọn phiếu</span>,
                srcSummary,
                a.reason || <span className="oc-error">Chưa ghi căn cứ</span>,
                <div className="oc-actions">
                  <button
                    type="button"
                    onClick={() => {
                      clearError?.()
                      setFactorModal({
                        idx: i,
                        code: a.code,
                        worker: a.worker ? String(a.worker) : '',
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
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      clearError?.()
                      setDeletingIdx(i)
                    }}
                  >
                    Xóa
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
        title={
          factorModal?.idx !== null
            ? 'Cấu hình nguồn đại diện & thời gian tiếp xúc'
            : 'Thêm yếu tố & nguồn đại diện tính điểm'
        }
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
              disabled={busy || !factorModal?.code}
              onClick={async () => {
                if (!factorModal?.code) return
                const entry = {
                  code: factorModal.code,
                  worker: factorModal.worker,
                  sources: factorModal.sources || [],
                  minutes: factorModal.minutes,
                  reason: factorModal.reason,
                  limit: factorModal.limit,
                  reference: factorModal.reference,
                }
                const nextPlan =
                  factorModal.idx !== null
                    ? plan.map((x, k) => (k === factorModal.idx ? entry : x))
                    : [...plan, entry]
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
            <Field
              label="Chỉ tiêu chính *"
              value={factorModal.code}
              empty={null}
              options={modalOptions}
              onChange={v => setFactorModal({ ...factorModal, code: v, sources: [] })}
            />
            {modalRule && <Scale r={modalRule} />}
            <div className="oc-grid">
              <Field
                label="Phiếu người lao động đại diện *"
                value={factorModal.worker}
                onChange={v => setFactorModal({ ...factorModal, worker: v, sources: [] })}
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
                          <b>#{m.id}</b> · {m.positionName} · {m.measured} ·{' '}
                          <b>
                            {m.payload.values[m.payload.pick - 1]} {modalRule.unit}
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
              {fm('limit', 'Thời gian cho phép tối đa (phút · nếu có)')}
              {fm('reference', 'Căn cứ quy định thời gian cho phép')}
            </div>
          </fieldset>
        )}
      </Modal>

      <ConfirmModal
        open={deletingIdx !== null && allow('reviewer') && !locked}
        onClose={() => {
          clearError?.()
          setDeletingIdx(null)
        }}
        title="Xóa yếu tố khỏi bảng tính"
        message={
          deletingIdx !== null && plan[deletingIdx]
            ? `Xóa chỉ tiêu "${plan[deletingIdx].code} — ${job.rules[plan[deletingIdx].code]?.name || ''}" khỏi phương án & bảng tính nghề này?`
            : ''
        }
        confirmLabel="Xóa yếu tố"
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (deletingIdx === null) return
          const nextPlan = plan.filter((_, k) => k !== deletingIdx)
          if (await persistOrSetPlan(nextPlan)) {
            setDeletingIdx(null)
          }
        }}
      />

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
  const [subTab, setSubTab] = useState('approval')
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
      {subTab === 'rules' && <Rules {...ctx} />}
      {subTab === 'audit' && <Audit {...ctx} />}

      {subTab === 'approval' && (
        <>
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
                      setReviewModal({ mode: 'return', note: '', verified: false })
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
                        setReviewModal({ mode: next, note: '', verified: false })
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
                    if (await mutate(reviewModal.mode, payload)) {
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
                  <label
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      marginBottom: 14,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={reviewModal.verified}
                      onChange={e => setReviewModal(s => ({ ...s, verified: e.target.checked }))}
                      style={{ marginTop: 3 }}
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
