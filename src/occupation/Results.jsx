import React, { useState } from 'react'
import { Panel, Table, Field, bind, Badge, Scale, person, when, fmt } from './ui'
import { Rules, Audit } from './Projects'

export function AssessmentPlan(ctx) {
  const { job, check, allow, locked, mutate, go } = ctx
  const canEditSample = allow('manager') && job.state === 'draft'
  const canEditPlan = (allow('manager') || allow('reviewer')) && !locked
  const [sample, setSample] = useState({
    population: job.population,
    margin: job.margin,
    basis: job.basis,
  })
  const s = bind(sample, setSample)
  const [plan, setPlan] = useState(check.plan || [])
  const [code, choose] = useState('')

  const rules = Object.values(job.rules)
  const selectedFactors = new Set(plan.map(x => job.rules[x.code]?.factor).filter(Boolean))
  const options = Object.fromEntries(
    rules
      .filter(r => !selectedFactors.has(r.factor))
      .map(r => [r.code, `Nhóm ${r.group} · Yếu tố ${r.factor} · ${r.code} — ${r.name}`])
  )

  const groupCounts = { A: 0, B: 0, C: 0 }
  for (const item of plan) {
    const g = job.rules[item.code]?.group
    if (g) groupCounts[g]++
  }
  const planValid = plan.length >= 6 && groupCounts.A > 0 && groupCounts.B > 0 && groupCounts.C > 0

  // Live preview of sample formula n = ceil(N / (1 + N*e^2))
  const nVal = Number(sample.population) || 0
  const eVal = Number(String(sample.margin).replace(',', '.')) || 0
  const previewSample =
    nVal > 0 ? (eVal === 0 ? nVal : Math.min(nVal, Math.ceil(nVal / (1 + nVal * (eVal / 100) ** 2)))) : 0

  return (
    <>
      <Panel
        title="1. Cỡ mẫu đại diện theo Điều 4 Thông tư 03/2025/TT-BLĐTBXH"
        sub={`Công thức: n = N / (1 + N × e²). Doanh nghiệp < 1.000 NLĐ làm nghề: e ≤ 20%; từ 1.000 NLĐ trở lên: e ≤ 10%.`}
      >
        <div className="oc-stats">
          <div>
            <strong>{nVal}</strong>Tổng số NLĐ làm nghề (N)
          </div>
          <div>
            <strong>{eVal}%</strong>Sai số chọn mẫu (e)
          </div>
          <div className="ok">
            <strong>{previewSample}</strong>Cỡ mẫu tối thiểu (n)
          </div>
          <div>
            <strong>{ctx.workers.length}</strong>Đã đưa vào danh sách mẫu
          </div>
        </div>

        {canEditSample ? (
          <>
            <div className="oc-grid">
              {s('population', 'Tổng số người làm nghề (N)', { type: 'number', min: 1 })}
              {s('margin', 'Sai số e (%) · điều tra toàn bộ nhập 0')}
              {s('basis', 'Căn cứ lựa chọn mẫu đại diện & ca đánh giá', { area: true })}
            </div>
            <button
              onClick={() =>
                mutate('editJob', {
                  population: sample.population,
                  margin: sample.margin,
                  basis: sample.basis,
                })
              }
            >
              Cập nhật cỡ mẫu nghề
            </button>
          </>
        ) : (
          <p>Căn cứ lấy mẫu: {job.basis}</p>
        )}
      </Panel>

      <Panel
        title="2. Lựa chọn yếu tố đặc trưng & lập phương án đánh giá"
        sub="Chọn tối thiểu 6 yếu tố đặc trưng thuộc đủ cả ba nhóm A, B, C; mỗi yếu tố chỉ chọn một chỉ tiêu chính để tính điểm. Sau khi lưu phương án, các nhóm A, B, C triển khai đo song song."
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

        {canEditPlan && (
          <div className="oc-grid">
            <Field label="Chọn chỉ tiêu chính đưa vào phương án" value={code} onChange={choose} options={options} />
            <button
              type="button"
              disabled={!code}
              onClick={() => {
                setPlan([...plan, { code }])
                choose('')
              }}
            >
              + Thêm vào phương án
            </button>
          </div>
        )}

        {plan.length === 0 ? (
          <div className="oc-none">Chưa chọn yếu tố nào cho phương án đánh giá nghề này.</div>
        ) : (
          <Table
            heads={['Nhóm', 'Yếu tố', 'Mã', 'Chỉ tiêu chính đánh giá', 'Đơn vị', 'Giới hạn TG cho phép (nếu có)', '']}
            rows={plan.map((item, idx) => {
              const r = job.rules[item.code]
              if (!r) return []
              return [
                <span className="oc-tag">Nhóm {r.group}</span>,
                'Yếu tố ' + r.factor,
                <b>{r.code}</b>,
                r.name,
                r.unit,
                canEditPlan ? (
                  <input
                    type="number"
                    placeholder="Phút cho phép"
                    value={item.limit || ''}
                    style={{ width: 120, height: 34, padding: '0 8px', border: '1px solid #dfe3ec', borderRadius: 6 }}
                    onChange={e =>
                      setPlan(plan.map((x, k) => (k === idx ? { ...x, limit: e.target.value } : x)))
                    }
                  />
                ) : (
                  item.limit || 'Theo ca'
                ),
                canEditPlan && (
                  <button
                    type="button"
                    className="danger"
                    onClick={() => setPlan(plan.filter((_, k) => k !== idx))}
                  >
                    Bỏ
                  </button>
                ),
              ]
            })}
          />
        )}

        <div className="oc-actions" style={{ marginTop: 14 }}>
          {canEditPlan && (
            <button className="primary" onClick={() => mutate('savePlan', { plan })}>
              Lưu phương án ({plan.length} yếu tố)
            </button>
          )}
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
            <button type="button" onClick={() => go('score')}>
              Sang Tính điểm →
            </button>
          )}
        </div>
      </Panel>
    </>
  )
}

export function Check({ workers, measures, exposures, check, go, job }) {
  const done = workers.filter(w => w.done).length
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
            const t = exposures.filter(e => e.worker === w.id).reduce((s, e) => s + e.minutes, 0)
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
  const { job, check, allow, locked, workers, measures, exposures, mutate, go } = ctx
  const [plan, set] = useState(check.plan || [])
  const [code, choose] = useState('')
  const rules = Object.values(job.rules)
  const selected = new Set(plan.map(x => job.rules[x.code]?.factor).filter(Boolean))
  const options = Object.fromEntries(
    rules.filter(x => !selected.has(x.factor)).map(r => [r.code, r.group + ' · ' + r.code + ' · ' + r.name])
  )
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
          sub="Đối với mỗi chỉ tiêu chính trong phương án (≥ 6 yếu tố, đủ A/B/C), chỉ định nguồn đại diện và thời gian tiếp xúc để tính điểm nghề."
        >
          <div className="oc-grid">
            <Field label="Bổ sung chỉ tiêu chính" value={code} onChange={choose} options={options} />
            <button
              disabled={!code}
              onClick={() => {
                set([...plan, { code }])
                choose('')
              }}
            >
              Thêm yếu tố
            </button>
          </div>
          {plan.map((a, i) => {
            const r = job.rules[a.code]
            if (!r) return null
            const w = workers.find(x => x.id === +a.worker)
            const update = v => set(plan.map((x, j) => (i === j ? v : x)))
            const f = bind(a, update)
            const related = exposures.filter(x => x.worker === w?.id)
            const links = measures.filter(
              m => m.code === r.code && m.shift === w?.shift && related.some(e => e.position_id === m.position_id)
            )
            return (
              <div className="oc-item" key={a.code}>
                <div className="oc-line">
                  <h4>
                    {r.group} · {r.code} · {r.name}
                  </h4>
                  <button className="danger" onClick={() => set(plan.filter((_, k) => k !== i))}>
                    Bỏ
                  </button>
                </div>
                <Scale r={r} />
                <div className="oc-grid">
                  <Field
                    label="Phiếu đại diện"
                    value={a.worker}
                    onChange={v => update({ ...a, worker: v, sources: [] })}
                    options={Object.fromEntries(workers.map(w => [w.id, person(w)]))}
                  />
                  {r.group !== 'A' && f('minutes', 'Thời gian tiếp xúc (phút)', { type: 'number', min: 0, max: w?.minutes })}
                  {f('reason', 'Căn cứ đại diện và điều kiện áp dụng', { area: true })}
                </div>
                {r.group === 'A' && (
                  <>
                    <p>
                      Để trống để dùng toàn bộ bộ đo đã liên kết. Nếu có nhiều vị trí, cần căn cứ tổng hợp tuyến tính trong quy tắc hoặc chọn một nguồn đại diện.
                    </p>
                    {links.map(m => (
                      <label key={m.id}>
                        <input
                          type="checkbox"
                          checked={a.sources?.includes(m.id) || false}
                          onChange={e =>
                            update({
                              ...a,
                              sources: e.target.checked
                                ? [...(a.sources || []), m.id]
                                : a.sources.filter(id => id !== m.id),
                            })
                          }
                        />{' '}
                        #{m.id} · {m.positionName} · {m.measured} · {m.payload.values[m.payload.pick - 1]} {r.unit}{' '}
                      </label>
                    ))}
                  </>
                )}
                <details open={!!a.limit}>
                  <summary>Có quy định thời gian tiếp xúc cho phép</summary>
                  <div className="oc-grid">
                    {f('limit', 'Thời gian cho phép (phút)')}
                    {f('reference', 'Căn cứ quy định')}
                  </div>
                </details>
              </div>
            )
          })}
          <div className="oc-actions">
            <button className="primary" onClick={() => mutate('calculate', { plan })}>
              Lưu và tính {plan.length} yếu tố
            </button>
            <button onClick={() => go('review')}>Kiểm tra &amp; Soát xét →</button>
          </div>
        </Panel>
      )}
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
  const { allow, job, mutate, go } = ctx
  const [subTab, setSubTab] = useState('approval')
  const [note, set] = useState('')
  const [verified, verify] = useState(false)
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
          <Panel title="Soát xét nội bộ và phê duyệt hồ sơ">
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
              (allow('reviewer') || allow('approver')) && (
                <>
                  {next && (
                    <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', margin: '10px 0', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={verified}
                        onChange={e => verify(e.target.checked)}
                        style={{ marginTop: 3 }}
                      />
                      <span>
                        Đã đối chiếu quy mô mẫu, ba thời điểm, thiết bị, nguồn đại diện, mức tiếp xúc và điều kiện áp dụng phương pháp tính điểm tại khoản 1 Điều 4 Thông tư 03/2025/TT-BLĐTBXH. Trường hợp thuộc khoản 2 chuyển xử lý riêng theo thẩm quyền.
                      </span>
                    </label>
                  )}
                  <Field label="Nhận xét soát xét và căn cứ quyết định" area value={note} onChange={set} />
                  <div className="oc-actions" style={{ marginTop: 10 }}>
                    {next && (
                      <button
                        disabled={!verified || !note.trim()}
                        className="primary"
                        onClick={() =>
                          confirm(
                            next === 'approve'
                              ? 'Phê duyệt sẽ khóa hồ sơ nghề này. Tiếp tục?'
                              : 'Xác nhận đã kiểm tra mẫu, phép đo, thời gian và điểm?'
                          ) && mutate(next, { note, verified })
                        }
                      >
                        {next === 'approve' ? 'Phê duyệt và khóa hồ sơ' : 'Xác nhận kết quả soát xét'}
                      </button>
                    )}
                    <button disabled={!note.trim()} onClick={() => mutate('return', { note })}>
                      Trả về sửa
                    </button>
                  </div>
                </>
              )
            )}
          </Panel>
        </>
      )}
    </>
  )
}
