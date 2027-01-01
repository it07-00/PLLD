import React, { useMemo, useState } from 'react'
import { useToast } from '../components/UI/Toast'
import {Panel,Field,person,Badge} from './ui'
import {buildReport,titles,download} from './reports'
import {downloadBaoChauWord} from '../utils/wordTemplate.mjs'
import {FileText,FileSpreadsheet,FileDown} from 'lucide-react'
export default function Reports({job,wid,project,workers,request,run}){
  const toast = useToast()
  const [id,set]=useState(wid)
  const [approvedOnly,setApprovedOnly]=useState(false)
  const workerOptions = useMemo(() => Object.fromEntries(workers.map(w=>[w.id,person(w)])), [workers])
  const exportBaoChauWord=()=>run(async()=>{
    const data=await request('projectReport',{approvedOnly})
    if(!data.jobs?.length)throw Error(approvedOnly?'Chưa có hồ sơ nghề nào được phê duyệt để xuất bản phát hành.':'Dự án chưa có hồ sơ nghề nào.')
    await downloadBaoChauWord(data)
    toast.success('Đã tạo báo cáo Word chuẩn mẫu Bảo Châu.')
  }, { toastError: true })
  const exportFile=(i,format)=>run(async()=>{
    const result=await request('report',{kind:i,format})
    if(i===0){
      const {worker,inspection}=await request('survey',{worker:Number(id)})
      const w=result.workers.find(x=>x.id===Number(id))
      if(!w||w.revision!==worker.revision)throw Error('Phiếu đã thay đổi, hãy tải lại.')
      Object.assign(w,{payload:worker.payload,inspection})
    }
    if([2,8,10].includes(i)){
      const people=new Map(result.workers.map(w=>[w.id,w]))
      let after=0
      while(true){
        const {rows}=await request('reportPage',{after})
        for(const r of rows){const person=people.get(r.worker);if(person)Object.assign(person,r)}
        if(rows.length<50)break
        after=rows.at(-1).worker
      }
    }
    const report=buildReport(i,{...result,project:result.project ?? project},id)
    await download(report,format,job.id)
    toast.success('Đã tạo báo cáo ' + format.toUpperCase() + '.')
  }, { toastError: true })
  return <Panel title="Xuất báo cáo" action={<Badge state={job.state}/>} sub="Báo cáo trước phê duyệt có nhãn riêng. Phiếu tổng hợp lập riêng cho từng nghề tại từng nơi.">
    <div className="oc-line oc-report" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--surface-2, #f8fafc)', marginBottom: 14 }}>
      <div>
        <h4>Báo cáo Word chuẩn mẫu Bảo Châu (trọn dự án)</h4>
        <small>Khổ ngang A4, Times New Roman, trang mở đầu, phương pháp & thiết bị, cơ sở khoa học, các phiếu Phụ lục II từng nghề và bảng tổng hợp đề xuất phân loại có khung ký tên.</small>
        <div style={{ marginTop: 6 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <input type="checkbox" checked={approvedOnly} onChange={e=>setApprovedOnly(e.target.checked)}/>
            Chỉ xuất các hồ sơ nghề đã phê duyệt (bản phát hành)
          </label>
        </div>
      </div>
      <div className="oc-actions">
        <button className="primary oc-fmt-docx" onClick={exportBaoChauWord}><FileText size={15}/>Xuất Word mẫu</button>
      </div>
    </div>
    <Field label="Người lao động cho phiếu cá nhân" options={workerOptions} value={id} onChange={set}/>
    {titles.map((t,i)=><div className="oc-line oc-report" key={i}><h4>{i+1}. {t}</h4>
      <div className="oc-actions">{[['docx','Word',FileText],['xlsx','Excel',FileSpreadsheet],['pdf','PDF',FileDown]].map(([format,label,Icon])=><button key={format} className={`oc-fmt-${format}`} disabled={!i&&!id} title={`Xuất ${label}`} onClick={()=>exportFile(i,format)}><Icon size={15}/>{label}</button>)}</div>
    </div>)}
  </Panel>
}
