import React, { useEffect, useMemo, useState } from 'react'
import { useToast } from '../components/UI/Toast'
import {Panel,Field,person,Badge} from './ui'
import {buildReport,titles,download} from './reports'
import {downloadBaoChauWord} from '../utils/wordTemplate.mjs'
import {FileText,FileSpreadsheet,FileDown,ShieldAlert,CheckCircle2} from 'lucide-react'
export default function Reports({job,wid,project,workers,request,run,openIssue}){
  const toast = useToast()
  const [id,set]=useState(wid)
  const [approvedOnly,setApprovedOnly]=useState(false)
  const [quality,setQuality]=useState(null)
  const [qualityError,setQualityError]=useState('')
  const [retry,setRetry]=useState(0)
  const workerOptions = useMemo(() => Object.fromEntries(workers.map(w=>[w.id,person(w)])), [workers])

  useEffect(() => {
    let alive = true
    setQuality(null)
    setQualityError('')
    request('projectQuality').then(res => { if (alive) setQuality(res) }).catch(e => {
      if (alive) setQualityError(e.message || 'Không thể kiểm tra chất lượng.')
    })
    return () => { alive = false }
  }, [project?.id, job?.id, job?.revision,retry])

  const exportBaoChauWord=()=>run(async()=>{
    if (approvedOnly && !quality) throw Error('Chưa kiểm tra được chất lượng dự án.')
    const data=await request('projectReport',{approvedOnly})
    if(!data.jobs?.length)throw Error(approvedOnly?'Chưa có hồ sơ nghề nào được phê duyệt để xuất bản phát hành.':'Dự án chưa có hồ sơ nghề nào.')
    if (approvedOnly && !data.validation) throw Error('Chưa nhận được kết quả kiểm tra phát hành.')
    if (data.validation) {
      const v=data.validation
      setQuality(v)
      if (approvedOnly && (v.blockerCount || v.warningCount) && !window.confirm(
        `Chỉ xuất ${data.jobs.length}/${v.counts.total} hồ sơ đã duyệt. Toàn dự án còn ${v.blockerCount} hồ sơ bị chặn, ${v.warningCount} hồ sơ có cảnh báo, ${v.counts.referenceMismatch} hồ sơ lệch điểm gốc. Tiếp tục?`
      )) return
    }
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
    {qualityError && <div role="alert" className="oc-alert">{qualityError} <button onClick={()=>setRetry(n=>n+1)}>Thử lại</button></div>}
    {!quality && !qualityError && <p role="status">Đang kiểm tra hồ sơ…</p>}
    {quality && (
      <div className={quality.readyForRelease && !quality.warningCount ? 'oc-result' : 'oc-alert'} style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {quality.readyForRelease ? <CheckCircle2 size={16}/> : <ShieldAlert size={16}/>}
            <strong>
              {quality.counts.approved}/{quality.counts.total} hồ sơ đã duyệt · {quality.blockerCount} chưa thể phát hành · {quality.counts.pendingExpertGap} chờ chuyên môn · {quality.counts.duplicateFactor} trùng yếu tố · {quality.counts.referenceMismatch} lệch báo cáo gốc · {quality.warningCount} hồ sơ có cảnh báo
            </strong>
          </div>
          {openIssue && <button type="button" onClick={() => openIssue({tab:'review',view:'reconciliation'})}>Xem đối chiếu & chất lượng</button>}
        </div>
      </div>
    )}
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
        <button className="primary oc-fmt-docx" disabled={approvedOnly && (!quality || quality.counts.approved === 0)} onClick={exportBaoChauWord}><FileText size={15}/>Xuất Word mẫu</button>
      </div>
    </div>
    <Field label="Người lao động cho phiếu cá nhân" options={workerOptions} value={id} onChange={set}/>
    {titles.map((t,i)=><div className="oc-line oc-report" key={i}><h4>{i+1}. {t}</h4>
      <div className="oc-actions">{[['docx','Word',FileText],['xlsx','Excel',FileSpreadsheet],['pdf','PDF',FileDown]].map(([format,label,Icon])=><button key={format} className={`oc-fmt-${format}`} disabled={!i&&!id} title={`Xuất ${label}`} onClick={()=>exportFile(i,format)}><Icon size={15}/>{label}</button>)}</div>
    </div>)}
  </Panel>
}
