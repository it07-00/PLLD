import React, { useState } from 'react'
import { Card, Modal, Button } from '../components/UI/UI'
import { Field, Table, bind } from '../occupation/ui'
import { activeStandards, matchesStandard, measurementDate, standardLabel } from '../utils/environment.mjs'
import '../occupation/occupation.css'

function limitText(s, rule) {
  if (s.disabled) return 'Ngừng áp dụng'
  if (s.limit == null) return 'Theo thang điểm'
  const divisor = s.formula === 'frequency' ? ' / f (MHz)' : s.formula === 'hours' ? ' / (t giờ + 2)' : ''
  return String(s.limit).replace('.', ',') + divisor + ' ' + (s.unit || rule.unit)
}

export default function EnvironmentCatalog({catalog, rules, admin, save}) {
  const [code, select] = useState('5')
  const [date, setDate] = useState(() => measurementDate({}))
  const [history, setHistory] = useState(false)
  const [query, search] = useState('')
  const [draft, edit] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, fail] = useState('')
  if (!catalog) return <Card>Đang tải quy chuẩn…</Card>
  const options = Object.values(rules).filter(r => r.group === 'A' && catalog.rows.some(s => s.code === String(r.code)))
    .sort((a,b) => String(a.code).localeCompare(String(b.code), 'vi', {numeric:true}))
  const rule = rules[code]
  if (!rule) return <Card>Thiếu chỉ tiêu trong danh mục chuẩn.</Card>
  const versions = catalog.rows.filter(s => s.code === code)
  const rows = (history ? versions.slice().reverse() : activeStandards(versions, code, date, true))
    .filter(s => matchesStandard(s, query))
  const field = bind(draft || {}, edit)
  const start = item => {
    fail('')
    edit(item ? {...item, from: history ? item.from : date} : {
      code, label: '', ref: '', from: date, id: '', unit: versions[0].unit, formula: '', limit: '', creating: true,
      period: code === '4' ? 'TWA' : '', cas: '', adjustable: false,
    })
  }
  async function submit() {
    try {
      setBusy(true)
      fail('')
      await save(draft, catalog.revision)
      setDate(draft.from)
      setHistory(false)
      search('')
      edit(null)
    } catch (e) {
      fail(e.message)
    } finally {
      setBusy(false)
    }
  }
  return <Card>
    <div className="section-head">
      <h2>Quy chuẩn nhóm A</h2>
      {admin && versions[0].limit != null && <Button size="sm" onClick={() => start()}>Thêm điều kiện</Button>}
    </div>
    <div className="occ">
      <p>Tra theo ngày đo đầu tiên. Các phiên bản mới giữ nguyên số liệu và căn cứ của bộ đo đã lưu.</p>
      <div className="oc-grid">
        <label className="oc-field"><span>Chỉ tiêu</span>
          <select value={code} onChange={e => {select(e.target.value); search('')}}>
            {options.map(r => <option key={r.code} value={r.code}>{r.code} · {r.name}</option>)}
          </select>
        </label>
        <Field label="Ngày tra cứu" type="date" disabled={history} value={date} onChange={setDate} />
        <Field label={code === '3' ? 'Tên hóa chất, CAS, TWA, STEL hoặc mã' : 'Tìm điều kiện, mã hoặc quy chuẩn'} value={query} onChange={search} />
      </div>
      <label className="oc-check-inline"><input type="checkbox" checked={history} onChange={e => setHistory(e.target.checked)} /> Xem mọi phiên bản, kể cả các lần cập nhật đã lên lịch</label>
      <Table key={code+date+query+history} size={12} heads={['Điều kiện', 'Căn cứ', 'Giới hạn', 'Hiệu lực từ', ...(admin ? ['Thao tác'] : [])]}
        rows={rows.map(s => [<span>{standardLabel(s)}<br/><small>{s.id}{s.cas && ' · CAS ' + s.cas}</small></span>, s.ref,
          <span>{limitText(s, rule)}{s.review && <><br/><small>{s.review}</small></>}</span>,
          <span>{s.from}{s.version && <small> · v{s.version}</small>}{s.until && <><br/>Ngừng từ {s.until}</>}</span>,
          ...(admin ? [s.review ? 'Chỉ tra cứu' : <button type="button" onClick={() => start(s)}>Cập nhật</button>] : [])])} />
    </div>
    <Modal className="occ" open={!!draft} onClose={() => edit(null)} title={draft?.creating ? 'Thêm điều kiện đo' : 'Cập nhật quy chuẩn'}
      subtitle={code+' · '+rule.name} busy={busy} error={error}
      footer={<><Button variant="ghost" disabled={busy} onClick={() => edit(null)}>Hủy</Button>
        <Button disabled={busy} onClick={submit}>Lưu phiên bản</Button></>}>
      {draft && <fieldset disabled={busy}>
        <div className="oc-grid">
          {field('id', 'Mã điều kiện dùng cho Excel', {disabled: !draft.creating, maxLength:48})}
          {field('from', 'Ngày hiệu lực', {type:'date'})}
          {field('label', 'Điều kiện áp dụng', {maxLength:140})}
          {field('ref', 'Quy chuẩn và mục áp dụng', {maxLength:240})}
          {draft.limit != null && field('limit', draft.formula ? 'Hệ số trong công thức' : 'Giới hạn (' + (draft.unit || rule.unit) + ')', {inputMode:'decimal'})}
          {['3','4'].includes(code) && field('unit', 'Đơn vị nồng độ')}
          {code === '3' && field('cas', 'Số CAS (nếu có)', {maxLength:140})}
          {['3','4'].includes(code) && field('period', 'Kỳ đo', {
            options:{TWA:'TWA · Trung bình ca', STEL:'STEL · Ngắn hạn'},
            disabled: !draft.creating && !!versions.find(s => s.id === draft.id && s.period),
          })}
          {((code === '8.1') || (['7.1','7.2'].includes(code) && ['mid','high'].includes(draft.id))) &&
            <Field label="Cách tính" value={draft.formula || 'fixed'} empty={null}
              options={{fixed:'Giới hạn cố định', ...(code === '8.1' ? {hours:'Hệ số / (số giờ + 2)'} : {frequency:'Hệ số / tần số MHz'})}}
              onChange={v => edit({...draft, formula:v === 'fixed' ? '' : v})}/>}
        </div>
        {draft.period === 'TWA' && <label className="oc-check-inline"><input type="checkbox" checked={!!draft.adjustable}
          onChange={e => edit({...draft, adjustable:e.target.checked})}/> Cho phép điều chỉnh TWA theo giờ tiếp xúc khi quy chuẩn có công thức</label>}
        {code === '3' && draft.unit === 'mg/m³' && <label className="oc-check-inline"><input type="checkbox" checked={!!draft.allowPpm}
          onChange={e => edit({...draft, allowPpm:e.target.checked})}/> Cho phép đổi giới hạn sang ppm với hơi, khí đã xác định phân tử lượng</label>}
        {!draft.creating && <label className="oc-check-inline"><input type="checkbox" checked={draft.disabled} onChange={e => edit({...draft, disabled:e.target.checked})}/> Ngừng áp dụng từ ngày hiệu lực</label>}
        <p>Phiên bản này áp dụng đến khi có phiên bản tiếp theo của cùng mã. Nếu trùng ngày hiệu lực, lần lưu sau được ưu tiên.</p>
      </fieldset>}
    </Modal>
  </Card>
}
