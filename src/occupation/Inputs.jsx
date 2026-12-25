import React,{useState} from 'react'
import ExcelJS from 'exceljs'
import {saveAs} from 'file-saver'
import {Panel,Badge,Table,Field,Times,Values,Scale,bind,person,when} from './ui'

const headers={workers:['Mã','Họ tên','Ca','Phút'],measures:['Chỉ tiêu','Vị trí','Ca','Thời điểm 1','Thời điểm 2','Thời điểm 3','Kết quả 1','Kết quả 2','Kết quả 3','Lần đại diện','Căn cứ','Độ ẩm','Tốc độ gió','Điều kiện áp dụng']}
function ExcelInput({op,mutate,run}){
  const [rows,set]=useState([])
  const cols=headers[op]
  async function template(){
    const wb=new ExcelJS.Workbook(), sheet=wb.addWorksheet('Nhập liệu')
    sheet.addRow(cols).font={bold:true}
    sheet.columns.forEach(c=>{c.width=24;c.numFmt='@'})
    sheet.views=[{state:'frozen',ySplit:1}]
    saveAs(new Blob([await wb.xlsx.writeBuffer()]),'Mau-'+op+'.xlsx')
  }
  async function load(file){
    set([])
    const wb=new ExcelJS.Workbook()
    await wb.xlsx.load(await file.arrayBuffer())
    const sheet=wb.worksheets[0], list=[], seen=new Set()
    if(!sheet||cols.some((c,i)=>sheet.getCell(1,i+1).text.trim()!==c))throw Error('Tiêu đề không khớp. Hãy dùng tệp mẫu.')
    sheet.eachRow((row,i)=>{
      if(i===1)return
      const data=cols.map((_,k)=>{
        const cell=row.getCell(k+1)
        if(cell.formula)throw Error('Dòng '+i+' chứa công thức. Dán giá trị trước khi nhập.')
        return cell.value instanceof Date?cell.value.toISOString().slice(0,16):cell.text.trim()
      })
      if(!data.some(Boolean))return
      const [code,name,shift,v]=data
      const key=(op==='workers'?code:data.slice(0,4).join('|')).toLowerCase()
      if(!code||seen.has(key))throw Error('Dòng '+i+' thiếu hoặc trùng mã / bộ đo.')
      seen.add(key)
      list.push(op==='workers'?{code,name,shift,minutes:v}:{code,position:name,shift,times:data.slice(3,6),values:data.slice(6,9),pick:data[9],basis:data[10],humidity:data[11],wind:data[12],scope:data[13]})
    })
    if(!list.length||list.length>5000)throw Error('Chọn tệp chứa từ 1 đến 5.000 dòng.')
    set(list)
  }
  return <details><summary>Nhập Excel · Tải mẫu</summary>
    <p>{op==='measures'?'Nhập thời điểm dạng 2026-01-31T08:00. Với đáp án theo mức, nhập số cột điểm. ':'Giữ cột mã ở định dạng văn bản. '}Máy chủ kiểm tra toàn bộ trước khi lưu.</p>
    <div className="oc-actions"><button onClick={()=>run(template)}>Tải mẫu Excel</button><input type="file" accept=".xlsx" aria-label="Chọn tệp Excel" onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)run(()=>load(file))}}/></div>
    {!!rows.length&&<><Table heads={cols.slice(0,4)} rows={rows.map(r=>()=>[r.code,r.name||r.position,r.shift,r.minutes||r.times[0]])} size={5}/>
      <button className="primary" onClick={()=>mutate(op,{rows})}>Nhập {rows.length} dòng</button></>}
  </details>
}
export function Workers(ctx){
  const {workers,allow,locked,mutate,go,check}=ctx
  const [q,search]=useState(''),[data,set]=useState({}), f=bind(data,set)
  const edit=allow('manager')&&!locked
  const list=workers.filter(w=>person(w).toLowerCase().includes(q.trim().toLowerCase()))
  return <Panel title={'Danh sách khảo sát · '+workers.length+' người'} sub={'Cỡ mẫu tối thiểu '+check.required+' người. Mỗi người có một phiếu riêng trong dự án.'}>
    {edit&&<><div className="oc-grid">{f('code','Mã người lao động')}{f('name','Họ và tên')}{f('shift','Ca làm việc')}{f('minutes','Tổng phút trong ca',{type:'number',min:1,max:1440})}
      <button className="primary" onClick={()=>data.worker?mutate('editWorker',data):mutate('workers',{rows:[data]})}>{data.worker?'Lưu thay đổi':'Thêm người'}</button>
      {data.worker&&<button onClick={()=>set({})}>Hủy sửa</button>}</div>
      <ExcelInput {...ctx} op="workers"/></>}
    <Field label="Tìm theo mã hoặc họ tên" type="search" value={q} onChange={search}/>
    <Table heads={['Người lao động','Ca','Phiếu','Người ghi','Lần cuối','Thao tác']} rows={list.map(w=>()=>[
      person(w),w.shift+' · '+w.minutes+' phút',<Badge state={w.done?'ok':w.revision?'pending':'empty'}>{w.done?'Hoàn tất':w.revision?'Nháp':'Chưa khảo sát'}</Badge>,w.username,when(w.modified),
      <div className="oc-actions"><button onClick={()=>go('group-b',w.id)}>Nhóm B</button><button onClick={()=>go('group-c',w.id)}>Nhóm C</button><button onClick={()=>go('time',w.id)}>Thời gian</button>
      {edit&&!w.revision&&<><button onClick={()=>set({worker:w.id,code:w.code,name:w.name,shift:w.shift,minutes:w.minutes})}>Sửa</button>
      <button className="danger" onClick={()=>confirm('Gỡ '+person(w)+' khỏi mẫu?')&&mutate('removeWorker',{worker:w.id})}>Gỡ</button></>}</div>
    ])}/>
  </Panel>
}
export function Measures(ctx){
  const {allow,locked,job,measures,mutate,exposures,workers}=ctx
  const [data,set]=useState({}), f=bind(data,set)
  const rules=Object.values(job.rules).filter(r=>r.group==='A'),r=job.rules[data.code]
  const edit=allow('technician')&&!locked
  return <>
    {edit&&<Panel title="Đo môi trường tại vị trí" sub="Ghi ba thời điểm. Chỉ rõ lần đo dùng để đối chiếu và căn cứ lựa chọn. Dùng cùng tên ca, vị trí khi phân bổ thời gian.">
      <div className="oc-grid">{f('code','Chỉ tiêu A',{options:Object.fromEntries(rules.map(x=>[x.code,x.code+' · '+x.name]))})}{f('position','Vị trí làm việc')}{f('shift','Ca làm việc')}</div>
      {r&&<><Scale r={r}/><Times data={data} set={set}/><Values r={r} data={data} set={set} measure/>
        <div className="oc-grid">{f('pick','Lần đo đại diện',{options:{1:'Lần 1',2:'Lần 2',3:'Lần 3'}})}{f('basis','Căn cứ chọn kết quả / số biên bản',{area:true})}
        <button className="primary" onClick={()=>mutate('measures',{rows:[data]})}>Lưu bộ đo</button></div></>}
      <ExcelInput {...ctx} op="measures"/>
    </Panel>}
    <Panel title={'Kết quả đo A · '+measures.length}>
      <Table heads={['Mã đo','Chỉ tiêu','Vị trí / ca','Thời điểm và kết quả','Liên kết','']} rows={measures.map(m=>()=>{
        const related=new Set(exposures.filter(e=>e.position_id===m.position_id).map(e=>e.worker))
        const n=workers.filter(w=>related.has(w.id)&&w.shift===m.shift).length
        return ['#'+m.id,m.code+' · '+job.rules[m.code].name,m.positionName+' / '+m.shift,<details><summary>{m.payload.values[m.payload.pick-1]} {job.rules[m.code].unit}</summary>{m.payload.times.map((t,i)=><div key={t}>{t} · {m.payload.values[i]}</div>)}{m.payload.basis}</details>,<Badge state={n?'ok':'invalid'}>{n} người</Badge>,edit&&<button className="danger" onClick={()=>confirm('Xóa bộ đo #'+m.id+'? Kết quả tính sẽ hết hiệu lực.')&&mutate('deleteMeasure',{id:m.id})}>Xóa</button>]
      })}/>
    </Panel>
  </>
}
export function Picker({wid,workers,go,tab}){
  return <Field label="Người lao động" value={wid} empty={null} options={Object.fromEntries(workers.map(w=>[w.id,person(w)+' · '+w.shift]))} onChange={id=>go(tab,id)}/>
}
export function Exposure(ctx){
  const {workers,wid,exposures,measures,allow,locked,mutate}=ctx
  const w=workers.find(w=>w.id===+wid)
  return !w?<Panel title="Chưa có người trong mẫu"/>:<Panel title="Phân bổ thời gian tiếp xúc">
    <Picker {...ctx}/><Allocation key={wid} {...{w,exposures,measures,mutate}} edit={allow('technician')&&!locked}/>
  </Panel>
}
function Allocation({w,exposures,measures,mutate,edit}){
  const [rows,set]=useState(()=>exposures.filter(e=>e.worker===w.id).map(e=>({position:e.positionName,minutes:e.minutes,basis:e.basis})))
  const total=rows.reduce((s,r)=>s+(parseInt(r.minutes)||0),0)
  return <>
    <p>{w.shift} · <Badge state={total===w.minutes?'ok':'invalid'}>{total} / {w.minutes} phút</Badge> · Mỗi vị trí liên kết các bộ đo cùng ca. Chỉ lưu khi đã kiểm tra điều kiện tương ứng.</p>
    <datalist id="oc-positions">{[...new Set(measures.filter(m=>m.shift===w.shift).map(m=>m.positionName))].map(x=><option key={x}>{x}</option>)}</datalist>
    <fieldset disabled={!edit}>{rows.map((row,i)=>{
      const f=bind(row,v=>set(rows.map((x,k)=>i===k?v:x)))
      const matches=measures.filter(m=>m.shift===w.shift&&m.positionName===row.position)
      return <div key={i} className="oc-item"><div className="oc-grid">{f('position','Vị trí',{list:'oc-positions'})}{f('minutes','Phút',{type:'number'})}{f('basis','Căn cứ áp dụng phép đo',{area:true})}
        <button className="danger" onClick={()=>set(rows.filter((_,k)=>i!==k))}>Bỏ vị trí</button></div>
        {matches.length?'Bộ đo liên kết '+matches.map(x=>'#'+x.id+' ('+x.code+')').join(', '):'Chưa có phép đo trùng vị trí và ca'}</div>
    })}
    {edit&&<div className="oc-actions"><button onClick={()=>set([...rows,{}])}>Thêm vị trí</button>
      <button className="primary" onClick={()=>mutate('exposure',{worker:w.id,rows})}>Lưu phân bổ</button></div>}</fieldset>
  </>
}
