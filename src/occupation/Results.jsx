import React,{useState} from 'react'
import {Panel,Table,Field,bind,Badge,Scale,person,when,fmt} from './ui'
export function Check({workers,measures,exposures,check,go,job}){
  const done=workers.filter(w=>w.done).length
  return <>
    <Panel title="Kiểm tra dữ liệu" sub={job.name+' · '+job.site} action={<button onClick={()=>go(7)}>Chọn yếu tố</button>}>
      <div className="oc-stats">{[['Mẫu tối thiểu',check.required],['Trong danh sách',workers.length],['Phiếu hoàn tất',done],['Bộ đo A',measures.length],['Cần xử lý',check.errors.length]].map(([k,v])=><div key={k}><strong>{v}</strong>{k}</div>)}</div>
      <p>Cỡ mẫu theo N / (1 + N × e²) · N = {job.population} · e = {job.margin}% · {job.basis}</p>
      {check.errors.length?<Table heads={['Chưa đủ điều kiện']} rows={check.errors.map(e=>[<span className="oc-error">{e}</span>])}/>:<Badge state="ok">Đủ điều kiện</Badge>}
    </Panel>
    <Panel title="Đối chiếu từng người">
      <Table heads={['Người lao động','Phiếu B, C','Phút / ca','Chỉ tiêu cần kiểm tra','']} rows={workers.map(w=>()=>{
        const t=exposures.filter(e=>e.worker===w.id).reduce((s,e)=>s+e.minutes,0)
        return [person(w),<Badge state={w.done?'ok':w.revision?'pending':'empty'}/>,<Badge state={t===w.minutes?'ok':'invalid'}>{t} / {w.minutes}</Badge>,w.missing.length?<details><summary>{w.missing.length} mục</summary>{w.missing.join(' · ')}</details>:'Đã đủ',<div className="oc-actions"><button onClick={()=>go(3,w.id)}>Phiếu</button><button onClick={()=>go(5,w.id)}>Phân bổ</button></div>]
      })}/>
    </Panel>
  </>
}
export function Trace({job,check}){
  return <Panel title="Bảng tính theo nghề" action={<Badge state={job.state}/>}>
    <p>Điều 4 khoản 1 · Điểm mỗi yếu tố bằng điểm đo trừ điều chỉnh. So sánh trung bình chưa làm tròn với các mốc 1,01 · 2,22 · 3,37 · 4,56 · 5,32.</p>
    <Table heads={['Chỉ tiêu','Nguồn','Giá trị','Điểm đo','Phút / ngưỡng','Trừ','Điểm','Chi tiết']} rows={check.lines.map(x=>[
      x.group+' · '+x.code,x.workerCode,job.rules[x.code].type==='choice'?x.band:fmt(x.value)+' '+job.rules[x.code].unit,x.base,x.minutes+' / '+fmt(x.threshold),x.minus,x.score,
      <details><summary>Truy vết</summary>{job.rules[x.code].name}<p>{x.formula} · {x.band} · {x.version}</p><p>{x.selection.reason}</p><pre>{JSON.stringify(x.input,null,2)}</pre></details>
    ])}/>
    {check.errors.length?<><p className="oc-error">Chưa đủ điều kiện · {check.errors.length} vấn đề</p>{check.errors.slice(0,8).map((e,i)=><p key={i}>{e}</p>)}</>:<div className="oc-result">{check.sum} / {check.lines.length} = {fmt(check.mean)} · Loại {check.level}</div>}
  </Panel>
}
export function Calculation(ctx){
  const {job,check,allow,locked,workers,measures,exposures,mutate,go}=ctx
  const [plan,set]=useState(check.plan||[]),[code,choose]=useState('')
  const rules=Object.values(job.rules)
  const selected=new Set(plan.map(x=>job.rules[x.code].factor))
  const options=Object.fromEntries(rules.filter(x=>!selected.has(x.factor)).map(r=>[r.code,r.group+' · '+r.code+' · '+r.name]))
  return <>
    {job.result.returned&&<p className="oc-alert">Trả về sửa · {job.result.returned.by} · {job.result.returned.note}</p>}
    {allow('reviewer')&&!locked&&<Panel title="Chọn yếu tố đặc trưng" sub="Chọn ít nhất 6 yếu tố thuộc đủ ba nhóm. Mỗi yếu tố dùng một chỉ tiêu chính. Cần ghi căn cứ chọn nguồn đại diện cho nghề.">
      <div className="oc-grid"><Field label="Chỉ tiêu chính" value={code} onChange={choose} options={options}/>
        <button disabled={!code} onClick={()=>{set([...plan,{code}]);choose('')}}>Thêm yếu tố</button></div>
      {plan.map((a,i)=>{
        const r=job.rules[a.code],w=workers.find(x=>x.id===+a.worker)
        const update=v=>set(plan.map((x,j)=>i===j?v:x))
        const f=bind(a,update)
        const related=exposures.filter(x=>x.worker===w?.id)
        const links=measures.filter(m=>m.code===r.code&&m.shift===w?.shift&&related.some(e=>e.position_id===m.position_id))
        return <div className="oc-item" key={a.code}>
          <div className="oc-line"><h4>{r.group} · {r.code} · {r.name}</h4><button className="danger" onClick={()=>set(plan.filter((_,k)=>k!==i))}>Bỏ</button></div>
          <Scale r={r}/>
          <div className="oc-grid">
            <Field label="Phiếu đại diện" value={a.worker} onChange={v=>update({...a,worker:v,sources:[]})} options={Object.fromEntries(workers.map(w=>[w.id,person(w)]))}/>
            {r.group!=='A'&&f('minutes','Thời gian tiếp xúc (phút)',{type:'number',min:0,max:w?.minutes})}
            {f('reason','Căn cứ đại diện và điều kiện áp dụng',{area:true})}
          </div>
          {r.group==='A'&&<><p>Để trống để dùng toàn bộ bộ đo đã liên kết. Nếu có nhiều vị trí, cần căn cứ tổng hợp tuyến tính trong quy tắc hoặc chọn một nguồn đại diện.</p>
            {links.map(m=><label key={m.id}><input type="checkbox" checked={a.sources?.includes(m.id)||false} onChange={e=>update({...a,sources:e.target.checked?[...(a.sources||[]),m.id]:a.sources.filter(id=>id!==m.id)})}/> #{m.id} · {m.positionName} · {m.measured} · {m.payload.values[m.payload.pick-1]} {r.unit} </label>)}</>}
          <details open={!!a.limit}><summary>Có quy định thời gian tiếp xúc cho phép</summary><div className="oc-grid">{f('limit','Thời gian cho phép (phút)')}{f('reference','Căn cứ quy định')}</div></details>
        </div>
      })}
      <div className="oc-actions"><button className="primary" onClick={()=>mutate('calculate',{plan})}>Lưu và tính {plan.length} yếu tố</button><button onClick={()=>go(6)}>Kiểm tra hồ sơ</button></div>
    </Panel>}
    <Trace {...ctx}/>
    {job.state==='calculated'&&<button className="primary" onClick={()=>go(8)}>Chuyển đến soát xét</button>}
  </>
}
export function Review(ctx){
  const {allow,job,mutate,go}=ctx
  const [note,set]=useState(''),[verified,verify]=useState(false)
  const next=job.state==='calculated'&&allow('reviewer')?'confirm':job.state==='confirmed'&&allow('approver')?'approve':null
  return <><Trace {...ctx}/><Panel title="Soát xét và phê duyệt">
    {Object.entries(job.result.signatures||{}).map(([state,v])=><p key={state}><Badge state={state}/> {v.by} · {when(v.at)} · {v.note}</p>)}
    {job.state==='approved'?<p>Hồ sơ đã khóa. Các phiên bản nguồn được giữ để truy xuất.</p>:job.state==='draft'?<button onClick={()=>go(7)}>Mở bảng phân loại</button>:
      (allow('reviewer')||allow('approver'))&&<>
        {next&&<label><input type="checkbox" checked={verified} onChange={e=>verify(e.target.checked)}/> Đã đối chiếu quy mô mẫu, ba thời điểm, thiết bị, nguồn đại diện, mức tiếp xúc và điều kiện áp dụng phương pháp tính điểm tại khoản 1 Điều 4. Trường hợp thuộc khoản 2 phải chuyển xử lý riêng.</label>}
        <Field label="Nhận xét và căn cứ quyết định" area value={note} onChange={set}/>
        <div className="oc-actions">
          {next&&<button disabled={!verified||!note.trim()} className="primary" onClick={()=>confirm(next==='approve'?'Phê duyệt sẽ khóa hồ sơ vĩnh viễn. Tiếp tục?':'Xác nhận đã kiểm tra mẫu, phép đo, thời gian và điểm?')&&mutate(next,{note,verified})}>{next==='approve'?'Phê duyệt và khóa':'Xác nhận kết quả'}</button>}
          <button disabled={!note.trim()} onClick={()=>mutate('return',{note})}>Trả về sửa</button>
        </div>
      </>}
  </Panel></>
}
