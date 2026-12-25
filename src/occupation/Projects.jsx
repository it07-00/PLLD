import React,{useState,useEffect} from 'react'
import {roles,states,types,Badge,Field,Panel,Table,Scale,bind,jobTitle,when} from './ui'
export function Projects({members,allow,admin,jobs,job,mutate,go}){
  const [member,setMember]=useState({role:'surveyor'}), m=bind(member,setMember)
  const [draft,set]=useState({}), f=bind(draft,set)
  const [sample,setSample]=useState(job||{}), s=bind(sample,setSample)
  const inputs=(fn)=><>{fn('population','Tổng số người làm nghề (N)',{type:'number',min:1})}{fn('margin','Sai số e (%) · điều tra toàn bộ nhập 0')}{fn('basis','Căn cứ và phương án lấy mẫu',{area:true})}</>
  return <>
    <Panel title="Nghề và nơi đánh giá" sub="Mỗi nghề tại một nơi có phiếu phân loại riêng. Thêm người và đo môi trường theo hai luồng độc lập.">
      <Table heads={['Nhà máy','Bộ phận','Nghề','Nơi đánh giá','Mẫu tối thiểu','Trạng thái','']} rows={jobs.map(j=>[j.factory,j.department,j.name,j.site,j.required+' / '+j.population,<Badge state={j.state}/>,<button onClick={()=>go(2,'',j.id)}>Danh sách</button>])}/>
      {allow('manager')&&<details open={!jobs.length}><summary>Thêm nghề và nơi đánh giá</summary>
        <div className="oc-grid">{f('factory','Nhà máy')}{f('department','Phòng ban / bộ phận')}{f('name','Nghề, công việc')}{f('site','Nơi đánh giá')}{inputs(f)}</div>
        <button className="primary" onClick={()=>mutate('job',draft,2)}>Thêm nghề</button></details>}
      {job&&allow('manager')&&job.state==='draft'&&<details><summary>Sửa phương án mẫu của nghề đang chọn</summary><div className="oc-grid">{inputs(s)}</div>
        <button onClick={()=>mutate('editJob',{population:sample.population,margin:sample.margin,basis:sample.basis})}>Lưu phương án</button></details>}
    </Panel>
    {allow('manager')&&<Panel title="Nhân sự dự án" sub="Dùng tên đăng nhập của tài khoản nhân viên đã tạo trong Cài đặt. Mỗi tài khoản có một vai trò trong dự án.">
      <div className="oc-grid">{m('username','Tên đăng nhập')}{m('role','Vai trò',{options:Object.fromEntries(Object.entries(roles).filter(([k])=>k!=='admin'&&(admin||k!=='manager'))),empty:null})}
        <button className="primary" onClick={()=>mutate('member',member)}>Phân công</button></div>
      <Table heads={['Tài khoản','Họ tên','Vai trò','']} rows={members.map(x=>[x.username,x.full_name,roles[x.role],(admin||x.role!=='manager')&&<button className="danger" onClick={()=>confirm('Gỡ quyền của '+x.username+'?')&&mutate('member',{username:x.username,role:'remove'})}>Gỡ quyền</button>])}/>
    </Panel>}
  </>
}

export function Dashboard({jobs,allWorkers,go}){
  const [filters,set]=useState({}), f=bind(filters,set)
  const options=(items,k)=>Object.fromEntries(items.filter(x=>x[k]).map(x=>[x[k],x[k]]))
  const selected=jobs.filter(j=>['factory','department','name','state'].every(k=>!filters[k]||filters[k]===j[k]))
  const ids=new Set(selected.map(j=>j.id))
  const workers=allWorkers.filter(w=>ids.has(w.job)&&(!filters.username||filters.username===w.username))
  const matching=new Set(workers.map(w=>w.job))
  const list=selected.filter(j=>!filters.username||matching.has(j.id))
  const done=workers.filter(w=>w.done).length, started=workers.filter(w=>w.revision&&!w.done).length
  const count=workers.length, ready=list.filter(j=>j.ready).length
  const stats=[['Người lao động',count],['Nghề, công việc',new Set(list.map(x=>x.name)).size],['Đã khảo sát',done,'ok'],['Đang khảo sát',started,'pending'],['Chưa khảo sát',count-started-done],['Đủ điều kiện tính',ready,'ok'],['Thiếu dữ liệu hoặc lựa chọn',list.length-ready,'invalid'],['Đã phân loại',list.filter(j=>j.level).length],['Đã phê duyệt',list.filter(j=>j.state==='approved').length,'ok']]
  return <>
    <Panel title="Tiến độ dự án" action={<button className="primary" onClick={()=>go(2)}>Mở danh sách</button>} sub="Chọn doanh nghiệp và dự án ở đầu trang. Hồ sơ phân loại được tính theo nghề tại từng nơi đánh giá.">
      <div className="oc-grid">{[['factory','Nhà máy'],['department','Bộ phận'],['name','Nghề'],['username','Khảo sát viên'],['state','Hồ sơ']].map(([k,l])=>f(k,l,{empty:'Tất cả',options:k==='state'?Object.fromEntries(Object.entries(states).slice(0,4)):options(k==='username'?allWorkers:jobs,k)}))}</div>
      <div className="oc-stats">{stats.map(([label,n,status])=><div key={label} className={status}><strong>{n}</strong>{label}</div>)}</div>
      {[['Hoàn thành khảo sát',done],['A · Có liên kết đo',workers.filter(w=>w.linked).length],['B · Đã nhập',workers.filter(w=>w.b_count).length],['C · Đã nhập',workers.filter(w=>w.c_count).length]].map(([l,n])=><div className="oc-progress" key={l}><span>{l}</span><progress max={count||1} value={n}/><b>{n} / {count} · {count?(n/count*100).toLocaleString('vi-VN',{maximumFractionDigits:2}):0}%</b></div>)}
    </Panel>
    <Panel title="Phân bố điều kiện lao động">
      <div className="oc-levels">{['I','II','III','IV','V','VI'].map(l=><div key={l}>Loại {l}<strong>{list.filter(j=>j.level===l).length}</strong></div>)}</div>
      <Table heads={['Phạm vi','Mẫu cần','Đã xong / danh sách','Loại','Hồ sơ','']} rows={list.map(j=>()=>{const ws=workers.filter(w=>w.job===j.id);return [jobTitle(j),j.required,ws.filter(w=>w.done).length+' / '+ws.length,j.level,<Badge state={j.state}/>,<button onClick={()=>go(6,'',j.id)}>Kiểm tra</button>]})}/>
    </Panel>
  </>
}
export function Rules({project,admin,mutate,job,workers,measures}){
  const [code,select]=useState('14.1'), [edit,set]=useState(null),[pinned,pin]=useState(false)
  const rules=pinned&&job?job.rules:project.rules, f=bind(edit||{},set)
  return <Panel title="Danh mục chỉ tiêu" sub="Nghề giữ nguyên phiên bản tại ngày tạo để bảo toàn lịch sử. Thay đổi áp dụng cho nghề tạo sau đó. Có thể cập nhật nghề chưa nhập người và phép đo.">
    <div className="oc-grid">
      <Field label="Phiên bản" empty={null} options={{project:'Danh mục dự án',...(job&&{job:'Bản dùng cho nghề đang chọn'})}} value={pinned?'job':'project'} onChange={v=>{pin(v==='job');set(null);select('14.1')}}/>
      <Field label="Chỉ tiêu" empty={null} options={Object.fromEntries(Object.values(rules).map(r=>[r.code,r.group+' · '+r.code+' · '+r.name]))} value={code} onChange={v=>{select(v);set(null)}}/>
    </div>
    {admin&&job&&job.state==='draft'&&!workers.length&&!measures.length&&<button onClick={()=>confirm('Áp dụng toàn bộ danh mục dự án cho '+job.name+'?')&&mutate('applyRules',{projectRevision:project.revision})}>Áp dụng danh mục cho nghề đang chọn</button>}
    <h4>{rules[code].name}</h4><Scale r={rules[code]}/>
    {admin&&!pinned&&<div className="oc-actions"><button onClick={()=>set({...rules[code],version:''})}>Tạo phiên bản mới</button>
      <button onClick={()=>set({bands:Array(6).fill(''),type:'number',method:'Đối chiếu sáu mức điểm'})}>Thêm chỉ tiêu</button></div>}
    {edit&&<>
      <div className="oc-grid">{f('code','Mã · bắt đầu bằng số yếu tố')}{f('name','Tên chỉ tiêu')}{f('version','Phiên bản mới')}{f('unit','Đơn vị')}{f('type','Kiểu và công thức',{options:types,empty:null})}
        {f('condition','Điều kiện áp dụng')}{f('method','Phương pháp')}{f('legal','Căn cứ pháp lý')}{f('min','Đầu vào tối thiểu')}{f('max','Đầu vào tối đa')}{f('weight','Căn cứ tính bình quân theo phút (chỉ A tuyến tính)')}{f('note','Ghi chú')}{f('evidence','Yêu cầu ghi nguồn (để trống nếu tùy chọn)')}
      <Field label="Phạm vi được chọn (mỗi dòng một lựa chọn)" area value={(edit.options||[]).join('\n')} onChange={v=>set({...edit,options:v?v.split('\n'):[]})}/></div>
      <p>Nhóm xác định theo yếu tố 1–10, 11–17, 18–23. Nhập đáp án hoặc khoảng như ≤ 10, &gt; 10 - 20, &gt; 20. Để trống mức không có trong văn bản.</p>
      <div className="oc-grid">{edit.bands.map((b,i)=><Field key={i} label={i+1+' điểm'} area value={b} onChange={v=>set({...edit,bands:edit.bands.map((x,k)=>i===k?v:x)})}/>)}</div>
      <button className="primary" onClick={async()=>{if(await mutate('rule',{rule:{...edit,options:(edit.options||[]).map(x=>x.trim()).filter(Boolean)}})){select(edit.code);set(null)}}}>Lưu quy tắc</button>
    </>}
  </Panel>
}
const events={applyRules:'Cập nhật quy tắc nghề',create:'Khởi tạo',member:'Phân quyền',rule:'Danh mục',job:'Thêm nghề',editJob:'Sửa mẫu',workers:'Nhập người',save:'Lưu phiếu',upload:'Ảnh',recover:'Khôi phục',measures:'Đo A',exposure:'Tiếp xúc',deleteMeasure:'Xóa đo',removeWorker:'Gỡ người',editWorker:'Sửa người',calculate:'Tính điểm',confirm:'Xác nhận',approve:'Phê duyệt',return:'Trả về sửa',report:'Báo cáo'}
export function Audit({request,run}){
  const [rows,set]=useState([]),[log,show]=useState(null)
  const load=before=>run(async()=>set((await request('audit',{before})).rows))
  useEffect(()=>{load()},[])
  return <Panel title="Nhật ký dự án" action={<button onClick={()=>load()}>Mới nhất</button>}>
    {log&&<><button onClick={()=>show(null)}>Đóng chi tiết</button><pre>{JSON.stringify(log,null,2)}</pre></>}
    <Table heads={['Mã','Thời gian','Người dùng','Thao tác','Nghề','Phiếu','']} rows={rows.map(x=>[x.id,when(x.created),x.username,events[x.op],x.job,x.worker,<button onClick={()=>run(async()=>show((await request('detail',{id:x.id})).data))}>Chi tiết</button>])}/>
    {rows.length===80&&<button onClick={()=>load(rows.at(-1).id)}>Nhật ký cũ hơn</button>}
  </Panel>
}
