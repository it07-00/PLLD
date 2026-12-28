import React, { useMemo, useState } from 'react'
import { useToast } from '../components/UI/Toast'
import {Panel,Field,person,Badge} from './ui'
import {buildReport,titles,download} from './reports'
import {FileText,FileSpreadsheet,FileDown} from 'lucide-react'
export default function Reports({job,wid,project,workers,request,run}){
  const toast = useToast()
  const [id,set]=useState(wid)
  const workerOptions = useMemo(() => Object.fromEntries(workers.map(w=>[w.id,person(w)])), [workers])
  const exportFile=(i,format)=>run(async()=>{
    const result=await request('report',{kind:i,format})
    if(i===0){
      const {worker,inspection}=await request('survey',{worker:Number(id)})
      const w=result.workers.find(x=>x.id===Number(id))
      if(!w||w.revision!==worker.revision)throw Error('Phiếu đã thay đổi, hãy tải lại.')
      Object.assign(w,{payload:worker.payload,inspection})
    }
    if([2,8].includes(i)){
      const people=new Map(result.workers.map(w=>[w.id,w]))
      let after=0
      while(true){
        const {rows}=await request('reportPage',{after})
        for(const r of rows)Object.assign(people.get(r.worker),r)
        if(rows.length<50)break
        after=rows.at(-1).worker
      }
    }
    const report=buildReport(i,{...result,project:result.project ?? project},id)
    await download(report,format,job.id)
    toast.success('Đã tạo báo cáo ' + format.toUpperCase() + '.')
  }, { toastError: true })
  return <Panel title="Xuất báo cáo" action={<Badge state={job.state}/>} sub="Báo cáo trước phê duyệt có nhãn riêng. Phiếu tổng hợp lập riêng cho từng nghề tại từng nơi.">
    <Field label="Người lao động cho phiếu cá nhân" options={workerOptions} value={id} onChange={set}/>
    {titles.map((t,i)=><div className="oc-line oc-report" key={i}><h4>{i+1}. {t}</h4>
      <div className="oc-actions">{[['docx','Word',FileText,'#1d4ed8','#eff6ff','#bfdbfe'],['xlsx','Excel',FileSpreadsheet,'#15803d','#ecfdf5','#bbf7d0'],['pdf','PDF',FileDown,'#dc2626','#fef2f2','#fecaca']].map(([format,label,Icon,fg,bg,bd])=><button key={format} disabled={!i&&!id} title={`Xuất ${label}`} style={{color:fg,background:bg,borderColor:bd}} onClick={()=>exportFile(i,format)}><Icon size={15}/>{label}</button>)}</div>
    </div>)}
  </Panel>
}
