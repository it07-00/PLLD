import React, { useEffect, useRef, useState } from 'react'
import { Button, Modal } from '../components/UI/UI'
import { jobTitle, states } from './ui'
import { planSummary } from '../utils/assessmentPlan.mjs'
import usePlanFocus from './usePlanFocus'
import './plan.css'

const labels = {
  ready: 'Có thể thêm',
  duplicate: 'Trùng yếu tố',
  missing: 'Thiếu mã',
  changed: 'Khác quy tắc',
  ambiguous: 'Cần rà soát',
}

function CopyRow({ row, checked, onChange }) {
  const { code, group, factor, supplementaryCodes, status } = row
  return <label className="oc-copy-row" data-checked={checked}>
    <input type="checkbox" aria-label={'Sao chép ' + code} disabled={status !== 'ready'}
      checked={checked} onChange={onChange} />
    <span className="oc-copy-group">{group && group + ' · ' + factor}</span>
    <span className="oc-copy-info">
      <span><b>{code}</b> · {row.name}</span>
      {!!supplementaryCodes?.length && <small>Tham khảo · {supplementaryCodes.join(', ')}</small>}
      {(row.limit || row.reference) && <small>
        {[row.limit && 'Giới hạn ' + row.limit + ' phút', row.reference].filter(Boolean).join(' · ')}
      </small>}
    </span>
    <span className="oc-copy-state">
      <b data-status={status}>{labels[status]}</b>
      {row.targetCode && <small>Đích đã có {row.targetCode}</small>}
      {!!row.missingCodes.length && <small>{row.missingCodes.join(', ')}</small>}
      {row.changes.map(({ code, from, to }) =>
        <small key={code}>{code} · {from === to ? 'Khác nội dung' : from + ' → ' + to}</small>)}
      {status === 'ambiguous' && <small>Kiểm tra lại nghề nguồn</small>}
    </span>
  </label>
}

export default function PlanCopy({ job, plan, sources, request, busy, onSave, onClose, error, clearError, sync }) {
  const [sourceId, setSourceId] = useState(sources[0]?.id)
  const [preview, setPreview] = useState(null)
  const [codes, setCodes] = useState([])
  const [problem, setProblem] = useState('')
  const [conflict, setConflict] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const saving = useRef(false)
  const content = useRef(null)
  const picker = useRef(null)
  const selectAll = useRef(null)
  usePlanFocus(content, picker)
  const source = sources.find(item => item.id === sourceId)
  const sourceJob = source?.id
  const revision = job.revision

  useEffect(() => {
    if (!sourceJob || saving.current || refreshing) return
    let active = true
    setPreview(null)
    setCodes([])
    setProblem('')
    setConflict(false)
    request('previewPlanCopy', { sourceJob, revision }).then(data => {
      if (active) setPreview({ ...data, sourceJob, revision })
    }).catch(err => {
      if (!active) return
      setProblem(err.message)
      setConflict([404, 409].includes(err.status))
    })
    return () => { active = false }
  }, [sourceJob, revision, refreshing])

  const current = preview?.sourceJob === sourceJob && preview?.revision === revision && !refreshing
  const rows = current ? preview.rows : []
  const ready = rows.filter(row => row.status === 'ready')
  const chosen = ready.filter(row => codes.includes(row.code))
  const summary = planSummary([...plan, ...chosen], job.rules)
  const blocked = busy || refreshing
  const allChecked = ready.length > 0 && ready.length === chosen.length
  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = chosen.length > 0 && !allChecked
  }, [chosen.length, allChecked])

  async function refresh() {
    clearError()
    setRefreshing(true)
    setCodes([])
    await sync()
    setRefreshing(false)
  }

  async function save() {
    if (saving.current || conflict || blocked || !chosen.length) return
    saving.current = true
    try {
      const saved = await onSave({ sourceJob, revision, sourceRevision: preview.sourceRevision,
        codes: chosen.map(row => row.code) }, () => setConflict(true))
      if (saved) onClose()
    } finally {
      saving.current = false
    }
  }

  return <Modal open title="Lấy phương án từ nghề khác" subtitle={'Nghề đích · ' + jobTitle(job)}
    size="plan" className="occ oc-copy-modal" busy={blocked} onClose={onClose}
    footer={<div className="oc-plan-footer">
      <div aria-live="polite">
        <b>Đã chọn {chosen.length} yếu tố · Tổng mới {summary.total} yếu tố</b>
        <div className={summary.ready ? 'oc-plan-ok' : ''}>
          A {summary.counts.A} · B {summary.counts.B} · C {summary.counts.C} · {summary.supplements} tham khảo
        </div>
      </div>
      <div className="oc-actions">
        <Button variant="ghost" size="sm" disabled={blocked} onClick={onClose}>Hủy</Button>
        {conflict || problem
          ? <Button size="sm" disabled={blocked} onClick={refresh}>Tải lại để đối chiếu</Button>
          : <Button size="sm" disabled={blocked || !chosen.length} onClick={save}>
              {busy ? 'Đang thêm…' : chosen.length ? 'Thêm ' + chosen.length + ' yếu tố' : 'Thêm vào phương án'}
            </Button>}
      </div>
    </div>}>
    <div ref={content} className="oc-plan-layout">
      <div className="oc-copy-source">
        <label className="oc-field">
          <span>Nghề nguồn</span>
          <select ref={picker} aria-label="Nghề nguồn" value={sourceJob || ''} disabled={blocked || !sources.length}
            aria-describedby={source ? 'copy-source-info' : undefined}
            onChange={e => { clearError(); setSourceId(Number(e.target.value)) }}>
            {!sourceJob && <option value="">Chọn nghề khác…</option>}
            {sources.map(item => <option key={item.id} value={item.id}>
              {item.name} · {item.site} · {item.factory} / {item.department} · #{item.id}
            </option>)}
          </select>
        </label>
        {source && <div id="copy-source-info" className="oc-copy-context">
          <span>{jobTitle(source)}</span>
          <b>{states[source.state]}</b> · {current ? new Set(rows.map(row => row.factor || row.code)).size : source.planCount} yếu tố
        </div>}
        <p>Giữ nguyên các yếu tố đã có. Chỉ thêm mã chính, mã tham khảo, giới hạn và căn cứ thời gian. Chọn lại nguồn đại diện ở bước Phân loại.</p>
      </div>
      {(problem || error) && <div className="oc-plan-warning" role="alert">{problem || error}</div>}
      {!sourceJob ? <p className="oc-copy-empty">Nghề nguồn không còn phương án. Hãy chọn nghề khác.</p>
        : !current ? !problem && <p className="oc-copy-empty" role="status">Đang đối chiếu hai nghề…</p>
        : <>
          <div className="oc-copy-bar">
            <label>
              <input type="checkbox" ref={selectAll} checked={allChecked}
                disabled={blocked || conflict || !ready.length} aria-label="Chọn tất cả yếu tố hợp lệ"
                onChange={() => setCodes(allChecked ? [] : ready.map(row => row.code))} />
              Chọn tất cả yếu tố hợp lệ ({ready.length})
            </label>
            <span>Bỏ qua {rows.length - ready.length} dòng</span>
          </div>
          {!ready.length && <div className="oc-plan-warning">Không có yếu tố mới phù hợp. Hãy chọn nghề nguồn khác.</div>}
          <fieldset key={sourceJob} className="oc-copy-list" disabled={blocked || conflict}>
            {rows.map((row, index) =>
              <CopyRow key={index} row={row} checked={codes.includes(row.code)} onChange={() => {
                clearError()
                setCodes(old => old.includes(row.code) ? old.filter(c => c !== row.code) : [...old, row.code])
              }} />)}
          </fieldset>
        </>}
    </div>
  </Modal>
}
