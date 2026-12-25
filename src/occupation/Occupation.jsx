import React,{useEffect,useState,useRef} from 'react'
import {BriefcaseBusiness,RefreshCw,ChartNoAxesColumn,Users,ClipboardList,FlaskConical,Timer,ScanLine,Calculator,ShieldCheck,FileDown,BookOpen,History} from 'lucide-react'
import {Field,Panel,jobTitle,roles,Badge,bind} from './ui'
import {Projects,Dashboard,Rules,Audit} from './Projects'
import {Workers,Measures,Exposure} from './Inputs'
import Survey from './Survey'
import {Check,Calculation,Review} from './Results'
import Reports from './Reports.jsx'
import './occupation.css'

const pages=[
  ['Tổng quan',ChartNoAxesColumn,Dashboard],['Dự án',BriefcaseBusiness,Projects],
  ['Người lao động',Users,Workers],['Phiếu B và C',ClipboardList,Survey],
  ['Đo nhóm A',FlaskConical,Measures],['Tiếp xúc',Timer,Exposure],
  ['Kiểm tra',ScanLine,Check],['Phân loại',Calculator,Calculation],
  ['Phê duyệt',ShieldCheck,Review],['Báo cáo',FileDown,Reports],
  ['Chỉ tiêu',BookOpen,Rules],['Nhật ký',History,Audit]
]
export default function Occupation({api,admin,dirty}){
  const [projects,setProjects]=useState([]),[home,setHome]=useState(null),[detail,setDetail]=useState(null)
  const [tab,setTab]=useState(0),[wid,setWid]=useState(''),[busy,setBusy]=useState(true),[error,setError]=useState('')
  const [newProject,setNew]=useState(false),[draft,setDraft]=useState({})
  const seq=useRef(0)
  const project=home?.project,job=detail?.job
  const f=bind(draft,setDraft)
  const allow=role=>admin||project?.role===role
  const locked=['approved','confirmed'].includes(job?.state)
  const request=(op,body={})=>api('occupation',{op,project:project?.id,job:job?.id,revision:job?.revision,...body})
  const safe=()=>!dirty.current||window.confirm('Có thay đổi chưa lưu. Vẫn rời phiếu?')
  async function sync(pid=project?.id,jid=job?.id,target=tab,worker=wid){
    const key=++seq.current
    setBusy(true);setError('')
    try{
      const {projects:items}=await request('list')
      const id=items.find(x=>x.id===Number(pid))?.id||items[0]?.id
      const h=id?await request('home',{project:id}):null
      const j=h?.jobs.find(x=>x.id===Number(jid))||h?.jobs[0]
      const d=j?await request('open',{project:id,job:j.id}):null
      if(key!==seq.current)return
      setProjects(items);setHome(h);setDetail(d)
      setWid(String(d?.workers.find(w=>w.id===Number(worker))?.id||d?.workers[0]?.id||''))
      setTab(!j&&target!==10&&target!==11?1:target)
    }catch(e){if(key===seq.current)setError(e.message)}
    finally{if(key===seq.current)setBusy(false)}
  }
  useEffect(()=>{const search=new URLSearchParams(location.search);sync(search.get('project'),search.get('job'),Number(search.get('report'))===1?9:0);return()=>{seq.current++}},[])
  function go(i,worker=wid,jid=job?.id){
    if(!safe())return
    if(jid!==job?.id||tab===3||i===0||i===6||i===7||i===8||i===9) sync(project?.id,jid,i,worker)
    else {setTab(i);setWid(String(worker));setError('')}
    window.scrollTo(0,0)
  }
  async function run(fn){
    setBusy(true);setError('')
    try{return await fn()}catch(e){setError(e.message);window.scrollTo(0,0);return false}
    finally{setBusy(false)}
  }
  const mutate=(op,body={},target=tab)=>run(async()=>{
    const r=await request(op,{...(['member','rule','job'].includes(op)?{revision:project.revision}:{}),...body})
    await sync(op==='create'?r.id:project.id,op==='job'?r.id:job?.id,target,wid)
    return true
  })
  const Page=pages[tab][2]
  const ctx={...home,allWorkers:home?.workers,...detail,request,admin,allow,locked,dirty,wid,go,mutate,run,sync,tab,projects}
  return <div className="occ">
    {error&&<div role="alert" className="oc-alert">{error}<button onClick={()=>setError('')}>Đóng</button></div>}
    <fieldset disabled={busy}>
      <div className="oc-head">
        <Field label="Doanh nghiệp · Dự án" empty={projects.length?null:'— Chưa có dự án nào —'} options={Object.fromEntries(projects.map(p=>[p.id,p.company+' · '+p.name]))}
          value={project?.id??''} onChange={id=>id&&safe()&&sync(Number(id),null,0)}/>
        {job&&<Field label="Nơi đánh giá · Nghề" empty={null} value={job.id} options={Object.fromEntries(home.jobs.map(j=>[j.id,jobTitle(j)]))} onChange={id=>safe()&&sync(project.id,Number(id),tab)}/>}
        <div className="oc-actions">{admin&&<button className={newProject?'':'primary'} onClick={()=>setNew(!newProject)}>{newProject?'Đóng':'+ Dự án'}</button>}
        <button title="Tải lại dự án" aria-label="Tải lại dự án" onClick={()=>safe()&&sync()}><RefreshCw size={15}/></button></div>
      </div>
      {(newProject||(!project&&!busy))&&admin&&<Panel title="Khởi tạo dự án">
        <div className="oc-grid">{f('company','Doanh nghiệp')}{f('name','Tên dự án')}{f('agency','Đơn vị đánh giá')}</div>
        <button className="primary" onClick={async()=>{if(safe()&&await mutate('create',draft,1)){setDraft({});setNew(false)}}}>Tạo dự án</button>
      </Panel>}
      {!project&&!busy&&!admin&&<Panel title="Chưa có dự án">Liên hệ quản lý để được phân công.</Panel>}
      {project&&<>
        <div className="oc-meta">{roles[project.role]} {job&&<><span>·</span>{job.name} <Badge state={job.state}/></>}</div>
        <nav aria-label="Quy trình phân loại">{pages.map(([name,Icon],i)=><button key={name} aria-current={tab===i?'page':undefined}
          disabled={!job&&![1,10,11].includes(i)} onClick={()=>go(i)}><Icon size={16}/>{name}</button>)}</nav>
        <Page key={[project.id,job?.id,tab,tab===3?wid:'',job?.revision].join('/')} {...ctx}/>
      </>}
    </fieldset>
    {busy&&<div role="status" className="oc-busy">Đang xử lý…</div>}
  </div>
}
