import { deviceWarning, deviceText } from '../utils/measurement.mjs'
import React, { useId, useState } from 'react'
import { createPortal } from 'react-dom'

export const roles={admin:'Quản trị viên',manager:'Quản lý dự án',surveyor:'Khảo sát viên',technician:'Kỹ thuật viên',reviewer:'Người soát xét',approver:'Người phê duyệt',viewer:'Người xem'}
import { states } from '../utils/occupationFormat.mjs'
export { states, jobTitle, fmt, when } from '../utils/occupationFormat.mjs'
export const types={number:'Số đo trực tiếp',choice:'Chọn đáp án',increase:'Tăng (%)',decrease:'Giảm (%)',difference:'Cuối ca trừ đầu ca'}
export const person=w=>w.code+' · '+w.name
export const blank=(v)=>v==null||v===''
export const answered=a=>!blank(a?.value)&&!a?.status
export function Badge({state,children}) {
  return <span className={'oc-tag '+state}>{children??states[state]??state}</span>
}
export function Field({label,id,name,value,onChange,options,children,empty='Chọn…',area,...props}){
  const generatedId = useId()
  const fieldId = id || generatedId
  const fieldName = name || fieldId
  const attrs={id:fieldId,name:fieldName,'aria-label':label,...props,value:value??'',onChange:e=>onChange(e.target.value)}
  return <label className="oc-field" htmlFor={fieldId}><span>{label}</span>{options?<select {...attrs}>
    {empty!=null&&<option value="">{empty}</option>}
    {Object.entries(options).map(([v,t])=><option key={v} value={v}>{t}</option>)}
  </select>:area?<textarea {...attrs}/>:<input {...attrs}/>} {children}</label>
}
export function DeviceField({ devices, data, set, times, label, disabled }) {
  const code = data.deviceCode
  if (!devices.length && !code) return label.includes('Nhóm B') || label.includes('Nhóm C') ? null : <small>Chưa có thiết bị trong danh mục. Ghi rõ thiết bị và biên bản gốc khi nhập tay.</small>
  const device = devices.find(d => d.code === code)
  const warning = code && deviceWarning(device, times)
  return <div>
    <Field label={label} disabled={disabled} value={code || ''} empty="Nhập theo biên bản"
      options={Object.fromEntries(devices.map(d => [d.code, d.code + ' · ' + d.name]))}
      onChange={deviceCode => set({ ...data, deviceCode, device: null })} />
    {code && <small>{deviceText(data.device || device) || code}</small>}
    {warning && <p className="oc-error" role="alert">{warning}</p>}
  </div>
}

export function bind(data,set){
  return (key,label,props={})=><Field key={key} label={label} value={data[key]} onChange={v=>set({...data,[key]:v})} {...props}/>
}
export function Panel({title,action,children,sub}){
  return <section className="oc-panel"><div className="oc-line"><h3>{title}</h3>{action}</div>{sub&&<p>{sub}</p>}{children}</section>
}
export function Table({heads,rows,empty='Chưa có dữ liệu',size=25}){
  const [page,set]=useState(0)
  const last=Math.max(0,Math.ceil(rows.length/size)-1), current=Math.min(page,last)
  const slice=rows.slice(current*size,(current+1)*size)
  return !rows.length?<p className="oc-none">{empty}</p>:<>
    <div className="oc-scroll"><table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{slice.map((r,i)=><tr key={i}>{(typeof r==='function'?r():r).map((v,k)=><td key={k}>{v??'—'}</td>)}</tr>)}</tbody></table></div>
    {last>0&&<div className="oc-actions"><button disabled={!current} onClick={()=>set(current-1)}>Trước</button>{current+1} / {last+1} · {rows.length} dòng<button disabled={current===last} onClick={()=>set(current+1)}>Sau</button></div>}</>
}
export function Times({data,set}){
  return <div className="oc-grid">{[0,1,2].map(i=><Field key={i} label={'Thời điểm '+(i+1)} type="datetime-local" value={data.times?.[i]} onChange={v=>{
    const times=[...(data.times||[])]; times[i]=v;set({...data,times})
  }}/>)}</div>
}
export const formatBand=s=>String(s??'').replace(/(\d+)o\b/g,'$1°')
export const choices=r=>Object.fromEntries(r.bands.map((b,i)=>[i+1,b?(i+1)+' điểm · '+formatBand(b):'']).filter(x=>x[1]))
export const Scale = React.memo(function Scale({r}){
  return <details><summary>Thang điểm · {r.unit} · {types[r.type]}</summary>
    <p>{r.method} · {r.condition} · {r.legal} · {r.version}</p>
    {r.bands.map((b,i)=>b&&<div key={i}><b>{i+1} điểm</b> · {formatBand(b)}</div>)}<p>{r.note} {r.evidence} {r.weight}</p></details>
})
export function RuleTooltip({ r, children }) {
  const [pos, setPos] = useState(null)
  if (!r) return children
  const show = e => {
    const rect = e.currentTarget.getBoundingClientRect()
    const width = Math.min(440, window.innerWidth - 24)
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))
    const above = rect.bottom + 300 > window.innerHeight && rect.top > 260
    setPos({
      left,
      width,
      top: above ? undefined : Math.min(rect.bottom + 8, window.innerHeight - 16),
      bottom: above ? window.innerHeight - rect.top + 8 : undefined,
    })
  }
  const hide = () => setPos(null)
  return (
    <span className="oc-rule-trigger" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {children}
      {pos && typeof document !== 'undefined' && createPortal(
        <div
          role="tooltip"
          className="oc-rule-popover"
          style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width }}
        >
          <div className="oc-rule-pop-head">
            <b>{r.code} · {r.name}</b>
            <span>{r.unit} · {types[r.type]}</span>
          </div>
          {(r.method || r.condition || r.legal) && (
            <p className="oc-rule-pop-meta">
              {[r.method, r.condition, r.legal].filter(Boolean).join(' · ')}
            </p>
          )}
          <div className="oc-rule-pop-bands">
            {(r.bands || []).map((b, i) => b && (
              <div key={i}>
                <b>{i + 1} điểm</b>
                <span>{formatBand(b)}</span>
              </div>
            ))}
          </div>
          {(r.note || r.evidence) && (
            <p className="oc-rule-pop-foot">
              {[r.note, r.evidence].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>,
        document.body
      )}
    </span>
  )
}
export function Values({r,data,set,measure=false}){
  const f=bind(data,set)
  const opts=r.type==='choice'?{options:choices(r)}:measure && ['3','4'].includes(String(r.code)) && data.readingMode==='raw'
    ? {inputMode:'text',placeholder:'Số đo hoặc KPH'} : {inputMode:'decimal'}
  const pair=['increase','decrease','difference'].includes(r.type)
  return <div className="oc-grid">
    {!!r.options?.length&&f('scope','Điều kiện áp dụng',{options:Object.fromEntries(r.options.map(x=>[x,x]))})}
    {measure?(data.sourceMode==='summary'?[0]:[0,1,2]).map(i=><Field key={i} label={(data.sourceMode==='summary'?'Kết quả tổng hợp':'Kết quả '+(i+1))+(r.type==='choice'?'':' ('+r.unit+')')} value={data.values?.[i]} {...opts} onChange={v=>{
      const values=[...(data.values||[])]; values[i]=v; set({...data,values})
    }}/>):<>{f('value',pair?'Đầu ca':'Kết quả ('+r.unit+')',opts)}{pair&&f('end','Cuối ca',opts)}</>}
    {/^1\.1\./.test(r.code)&&<>{f('humidity','1.2 · Độ ẩm (%)')}{f('wind','Tốc độ gió (m/s)')}</>}
  </div>
}
