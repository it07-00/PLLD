import React,{useEffect,useRef,useState} from 'react'
import Survey from './Survey'
import {Panel} from './ui'
import './occupation.css'

export default function FieldTask({api,params}) {
  const [task,setTask]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [group,setGroup]=useState('B')
  const [finished,setFinished]=useState(false)
  const dirty=useRef(false)
  const project=Number(params.get('project')), job=Number(params.get('job')), worker=Number(params.get('task'))
  const legacyQueue=params.get('from')==='queue' || document.referrer.includes('/viec-cua-toi')
  const back=new URL(legacyQueue?'/viec-cua-toi':'/',location.origin)
  if(!legacyQueue)back.searchParams.set('page','tasks')
  if(legacyQueue){
    back.searchParams.set('project',project)
    if(Number(params.get('scope')))back.searchParams.set('job',job)
    for(const key of ['shift','all','page'])if(params.get(key))back.searchParams.set(key,params.get(key))
  }

  const request=(op,body={})=>api('occupation',{op,project,job,worker,...body})
  async function run(fn){
    setBusy(true);setError('')
    try{return await fn()}catch(e){setError(e.message);window.scrollTo(0,0)}
    finally{setBusy(false)}
  }
  useEffect(()=>{
    let active=true
    request('task').then(value=>{if(active)setTask(value)}).catch(e=>{if(active)setError(e.message)})
    return()=>{active=false}
  },[api,project,job,worker])
  const next=new URL(location.href)
  if(legacyQueue)next.searchParams.set('from','queue')
  if(task?.next)next.searchParams.set('task',task.next)

  return <main className="occ field-task">
    <div className="oc-line field-top"><a href={back.href}>← Việc của tôi</a><b>Phiếu B và C</b></div>
    {error&&<p role="alert" className="oc-alert">{error}</p>}
    {!error&&!task&&<p role="status">Đang mở phiếu…</p>}
    {finished ? <Panel title="Đã hoàn tất phiếu" sub="Kết quả đã được lưu trên máy chủ.">
      <div className="oc-actions">
        {task.next&&<a className="field-next" href={next.href}>Người tiếp theo cùng ca →</a>}
        <a className="field-back" href={back.href}>Về danh sách</a>
      </div>
    </Panel> : task&&<fieldset disabled={busy}>
      <Survey key={worker} field fixedGroup={group} plan={task.plan} devices={task.devices} busy={busy}
        go={tab=>{setGroup(tab==='group-c'?'C':'B');window.scrollTo(0,0)}} wid={worker} job={task.job} project={task.project}
        allow={role=>['admin',role].includes(task.project.role)}
        locked={['confirmed','approved'].includes(task.job.state)}
        dirty={dirty} request={request} run={run} onDone={()=>{setFinished(true);window.scrollTo(0,0)}}/>
    </fieldset>}
  </main>
}
