import React, { useEffect, useRef, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { Button, Modal } from '../components/UI/UI'
import { Scale, jobTitle, RuleTooltip } from './ui'
import { changedPlanCodes, foldText, planSummary, selectionRoles, selectCode, setPrimary } from '../utils/assessmentPlan.mjs'
import usePlanFocus from './usePlanFocus'
import './plan.css'

const groups = { A: 'Môi trường', B: 'Tâm sinh lý', C: 'Ecgônômi và tổ chức lao động' }
const compareCodes = new Intl.Collator('vi', { numeric: true }).compare

function statusText(summary) {
  if (!summary.valid) return 'Cần xử lý mã trùng hoặc thiếu trong danh mục'
  const messages = []
  if (summary.total < 6) messages.push('Cần thêm ' + (6 - summary.total) + ' yếu tố')
  if (summary.missing.length) messages.push('Thiếu nhóm ' + summary.missing.join(', '))
  return messages.join(' · ') || 'Đủ số yếu tố và 3 nhóm'
}

export function PlanStats({ summary }) {
  const { total, counts, supplements, ready } = summary
  return <>
    <div className="oc-stats">
      <div className={ready ? 'ok' : 'pending'}><strong>{total} / ≥6</strong>Yếu tố · {supplements} tham khảo</div>
      {Object.entries(groups).map(([key, label]) => (
        <div key={key} className={counts[key] ? 'ok' : 'pending'}>
          <strong>{counts[key]}</strong>{key} · {label}
        </div>
      ))}
    </div>
    {!ready && <p>{statusText(summary)}</p>}
  </>
}

function describe(row) {
  return [row.code, row.supplementaryCodes?.length && 'Tham khảo ' + row.supplementaryCodes.join(', '),
    row.worker && 'Phiếu #' + row.worker, row.sources?.length && 'Bộ đo ' + row.sources.join(', '),
    row.minutes != null && row.minutes !== '' && row.minutes + ' phút', row.reason,
    row.limit && 'Giới hạn ' + row.limit + ' phút', row.reference].filter(Boolean).join(' · ')
}

function ComparePlans({ remote, draft, rules, onUseRemote, onKeep }) {
  const changed = changedPlanCodes(draft, rules, remote.job.rules)
  return <div className="oc-plan-compare">
    <h4>Đối chiếu trước khi lưu lại</h4>
    <p>Chọn bản cần giữ. Dùng bản đang soạn sẽ thay thế phương án trên máy chủ khi bạn bấm lưu lần nữa.</p>
    <div className="oc-grid">
      {[[remote.check.plan, 'Máy chủ · v' + remote.job.revision], [draft, 'Đang soạn']].map(([list, label]) =>
        <div key={label} className="oc-plan-compare-card"><b>{label}</b>
          {list.length ? list.map((row, i) => <p key={i}>{describe(row)}</p>) : <p>Chưa chọn yếu tố</p>}
        </div>)}
    </div>
    {remote.job.state !== 'draft' && <p role="alert">Hồ sơ không còn ở trạng thái nháp.</p>}
    {!!changed.length && <p role="alert">Quy tắc đã đổi cho mã {changed.join(', ')}. Mở lại phương án theo danh mục mới để rà soát.</p>}
    <div className="oc-actions">
      <button type="button" onClick={onUseRemote}>Dùng bản máy chủ</button>
      {remote.job.state === 'draft' && !changed.length &&
        <button type="button" onClick={onKeep}>Giữ bản đang soạn</button>}
    </div>
  </div>
}

export default function PlanPicker({ job, plan, busy, request, onSave, onClose, error, clearError }) {
  const [base, setBase] = useState({ plan, revision: job.revision, rules: job.rules })
  const [draft, setDraft] = useState(plan)
  const [group, setGroup] = useState('all')
  const [query, setQuery] = useState('')
  const [removing, setRemoving] = useState(null)
  const [conflict, setConflict] = useState(false)
  const [remote, setRemote] = useState(null)
  const [comparing, setComparing] = useState(false)
  const [warning, setWarning] = useState('')
  const content = useRef(null)
  const saving = useRef(false)
  const search = useRef(null)
  const { rules } = base
  const sorted = Object.values(rules).sort((a, b) => compareCodes(a.code, b.code))
  const summary = planSummary(draft, rules)
  const roles = selectionRoles(draft)
  const keyword = foldText(query)
  const visible = sorted.filter(r =>
    (group === 'all' || group === r.group || (group === 'selected' && roles.has(r.code))) &&
    foldText(r.code + ' ' + r.name + ' ' + r.unit).includes(keyword))
  const factors = new Map()
  for (const rule of visible) {
    if (!factors.has(rule.factor)) factors.set(rule.factor, [])
    factors.get(rule.factor).push(rule)
  }
  const blocks = [...factors.values()]
  const touched = JSON.stringify(draft) !== JSON.stringify(base.plan)
  const blocked = busy || comparing

  usePlanFocus(content, search)
  useEffect(() => {
    const warn = e => { e.preventDefault(); e.returnValue = '' }
    if (touched) window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [touched])

  function close() {
    if (!blocked && (!touched || window.confirm('Bỏ các thay đổi chưa lưu trong phương án?'))) {
      onClose(conflict || base.revision !== job.revision)
    }
  }

  function change(rows) {
    setDraft(rows)
    setRemoving(null)
    setWarning('')
    if (!conflict) clearError()
  }

  function toggle(code) {
    const row = draft.find(item => item.code === code)
    if (row) {
      if (row.supplementaryCodes?.length) return setRemoving(row)
      change(draft.filter(item => item !== row))
    } else if (roles.has(code)) {
      change(draft.map(item => item.supplementaryCodes?.includes(code)
        ? { ...item, supplementaryCodes: item.supplementaryCodes.filter(c => c !== code) } : item))
    } else {
      const original = base.plan.find(item => item.code === code)
      const next = selectCode(draft, rules, code)
      if (original && next.length > draft.length) next[next.length - 1] = { ...original, supplementaryCodes: [] }
      change(next)
    }
  }

  function promote(code, removeOld = false) {
    const next = setPrimary(draft, rules, code)
    const original = base.plan.find(item => item.code === code)
    change(next.map(item => item.code === code
      ? { ...original, ...item, supplementaryCodes: item.supplementaryCodes.filter(c => !removeOld || c !== removing.code) }
      : item))
  }

  async function compare() {
    setComparing(true)
    setWarning('')
    try {
      const latest = await request('open')
      setRemote(latest)
      clearError()
    } catch (err) {
      setWarning(err.message)
    } finally {
      setComparing(false)
    }
  }

  function keepDraft() {
    setBase({ plan: remote.check.plan, revision: remote.job.revision, rules: remote.job.rules })
    setRemote(null)
    setConflict(false)
    setWarning('')
  }

  const lostSources = base.plan.filter(old =>
    !draft.some(row => row.code === old.code) &&
    (old.worker || old.sources?.length || old.minutes != null || old.reason || old.limit || old.reference))

  async function save() {
    if (saving.current || !touched || !summary.valid || conflict || removing) return
    saving.current = true
    try {
      if (await onSave(draft, base.revision, () => setConflict(true))) onClose()
    } finally {
      saving.current = false
    }
  }

  return <Modal open onClose={close} title="Chọn chỉ tiêu đánh giá" subtitle={jobTitle(job)}
    className="occ oc-plan-modal" size="plan" busy={blocked}
    footer={<div className="oc-plan-footer">
      <div aria-live="polite">
        <b>{roles.size} chỉ tiêu · {summary.total} yếu tố · {summary.supplements} tham khảo</b>
        <div className={summary.ready ? 'oc-plan-ok' : ''}>
          A {summary.counts.A} · B {summary.counts.B} · C {summary.counts.C} · {statusText(summary)}
        </div>
      </div>
      <div className="oc-actions">
        <Button variant="ghost" size="sm" onClick={close} disabled={blocked}>Hủy</Button>
        {!remote && (conflict
          ? <Button variant="primary" size="sm" disabled={blocked} onClick={compare}>Đối chiếu phiên bản</Button>
          : <Button variant="primary" size="sm" disabled={blocked || !summary.valid || !touched || !!removing} onClick={save}>
              {busy ? 'Đang lưu…' : summary.ready ? 'Lưu phương án' : 'Lưu nháp'}
            </Button>)}
      </div>
    </div>}>
    <div ref={content} className="oc-plan-layout">
      {(error || warning) && <div role="alert" className="oc-plan-warning">{warning || error}</div>}
      {remote ? <ComparePlans remote={remote} draft={draft} rules={rules}
        onUseRemote={() => onClose(true)} onKeep={keepDraft} /> : <>
        <div className="oc-plan-tools">
          <label><Search size={16} aria-hidden="true" />
            <input ref={search} type="search" aria-label="Tìm mã hoặc tên chỉ tiêu" placeholder="Tìm mã hoặc tên chỉ tiêu"
              value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <div role="group" aria-label="Lọc chỉ tiêu">
            {['all', 'A', 'B', 'C', 'selected'].map(key =>
              <button key={key} type="button" aria-pressed={group === key}
                onClick={() => { setGroup(key); setQuery('') }}>
                {key === 'all' ? 'Tất cả' : key === 'selected' ? 'Đã chọn' : key}
                <span>{key === 'all' ? sorted.length : key === 'selected' ? roles.size : sorted.filter(r => r.group === key).length}</span>
              </button>)}
          </div>
        </div>
        {!summary.valid && <div className="oc-plan-warning" role="alert">
          {summary.conflicts.length > 0 && <>Nhiều mã chính ở yếu tố {summary.conflicts.join(', ')}. Bỏ mã trùng trước khi lưu. </>}
          {summary.unknown.map(c => <button key={c} onClick={() => toggle(c)}>Gỡ mã ngoài danh mục {c}</button>)}
        </div>}
        {removing && <div className="oc-plan-warning" role="alert">
          Bỏ {removing.code}. Chọn mã chính thay thế hoặc gỡ cả yếu tố.
          <div className="oc-actions">
            {removing.supplementaryCodes.map(c => <button key={c} onClick={() => promote(c, true)}>Chọn {c}</button>)}
            <button className="danger" onClick={() => change(draft.filter(row => row !== removing))}>Gỡ cả yếu tố</button>
            <button onClick={() => setRemoving(null)}>Quay lại</button>
          </div>
        </div>}
        {lostSources.length > 0 && <div role="alert" className="oc-plan-warning">
          Cần chọn lại nguồn và thời gian nếu thay mã chính. Các liên kết sẽ được gỡ khi lưu
          {lostSources.map(row => <div key={row.code}>{describe(row)}</div>)}
        </div>}
        <div className="oc-plan-columns">
          <details className="oc-mobile-summary">
            <summary>Tóm tắt phương án · {summary.total} yếu tố</summary>
            {draft.map((row, i) => <p key={i}>{row.code} · {rules[row.code]?.name}
              {!!row.supplementaryCodes?.length && <small> · Tham khảo {row.supplementaryCodes.join(', ')}</small>}</p>)}
          </details>
          <fieldset disabled={blocked || !!removing || conflict} className="oc-plan-list" key={group}>
            {!visible.length && <p>Không có chỉ tiêu phù hợp.</p>}
            {blocks.map((block, i) => <React.Fragment key={block[0].factor}>
              {block[0].group !== blocks[i - 1]?.[0].group && <h4>{block[0].group} · {groups[block[0].group]}</h4>}
              <section className="oc-factor">
                <b className="oc-factor-title">Yếu tố {block[0].factor}</b>
                {block.map(r => {
                  const role = roles.get(r.code)
                  return <div key={r.code} className="oc-plan-row" data-selected={!!role}>
                  <label>
                    <input type="checkbox" aria-label={'Chọn ' + r.code} checked={!!role} onChange={() => toggle(r.code)} />
                    <strong>{r.code}</strong>
                    <RuleTooltip r={r}>{r.name}</RuleTooltip>
                  </label>
                  <div className="oc-plan-row-tools">
                    <Scale r={r} />
                    {role === 'Chính' && <span className="oc-plan-main"><Check size={13} /> Chính</span>}
                    {role === 'Tham khảo' && <button type="button" aria-label={'Đặt ' + r.code + ' làm chính'}
                      onClick={() => promote(r.code)}>Tham khảo · Đặt làm chính</button>}
                  </div>
                </div>
                })}
              </section>
            </React.Fragment>)}
          </fieldset>
          <aside className="oc-plan-selected" aria-label="Tóm tắt phương án">
            <h4>Tóm tắt phương án</h4>
            <p>Mỗi yếu tố có một mã chính. Mã tham khảo không tính điểm.</p>
            {Object.entries(groups).map(([key, label]) => <section key={key}>
              <b>{key} · {label} ({summary.counts[key]})</b>
              {draft.filter(row => rules[row.code]?.group === key).map(row =>
                <button key={row.code} onClick={() => { setGroup('all'); setQuery(row.code) }}>
                  <strong>{row.code}</strong> {rules[row.code].name}
                  {!!row.supplementaryCodes?.length && <small>Tham khảo · {row.supplementaryCodes.join(', ')}</small>}
                </button>)}
            </section>)}
          </aside>
        </div>
      </>}
    </div>
  </Modal>
}
