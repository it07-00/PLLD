import { deviceText } from '../utils/measurement.mjs'
import { measurementText, readingText } from '../utils/environment.mjs'
import {fmt,states,when,jobTitle} from '../utils/occupationFormat.mjs'
import { factorCount, verifySummary } from '../utils/observation.mjs'

export const titles=['Phiếu khảo sát cá nhân','Kết quả đo nhóm A','Kết quả khảo sát B và C','Phân bổ thời gian tiếp xúc','Lựa chọn yếu tố đặc trưng','Phiếu ghi tổng hợp kết quả đo, đánh giá điều kiện lao động','Tổng hợp nghề và nơi đánh giá','Danh sách người lao động','Phụ lục kết quả đánh giá','Báo cáo phân loại điều kiện lao động']
titles.push('Phiếu đối chiếu A, B, C theo từng người lao động')
const text=v=>v==null||v===''?'—':String(v)
const surveyInput = (rule, answer) => answer?.status ? states[answer.status]
  : rule.type === 'choice' ? rule.bands[Number(answer?.value)-1]
  : [answer?.value,answer?.end].filter(x=>x!=null&&x!=='').join(' → ')
const section=(name,heads,rows)=>({name,rows:[heads,...(rows.length?rows:[heads.map(()=>null)])].map(row=>row.map(text))})
function trialNote(label, t) {
  if (!t) return null
  if (Array.isArray(t.rounds)) return `${label}: [${t.rounds.join(', ')}] ms`
  if (t.seconds != null) return `${label}: ${t.seconds}s (${t.errors || 0} lỗi)`
  if (t.score != null) return `${label}: ${t.score}/6 (${t.pct}%)`
  return null
}
export function buildReport(i,ctx,wid){
  const {job:j,workers:ws,exposures:es,measures:ms,check:c,project:p,jobs,meta}=ctx
  const rules=j.rules, workers=new Map(ws.map(w=>[w.id,w]))
  const subject=workers.get(+wid)
  const title=titles[i], lines=c.lines
  const sections=[]
  const projCode=meta?.projectCode||('PLLD-'+p.id)
  const description=[p.agency,p.company+' · '+p.name+' · Mã dự án: '+projCode]
  if ((i === 6 || i === 9) && jobs.some(x => x.state !== 'approved')) {
    description.push('BẢN NHÁP · Dự án còn hồ sơ chưa phê duyệt')
  }
  if(i!==6)description.push(jobTitle(j)+' · Hồ sơ #'+j.id+' · v'+j.revision,states[j.state]+(j.state==='approved'?'':' · CHƯA PHÊ DUYỆT'))
  if(meta?.legacyApproval)description.push('Hồ sơ cũ chưa lưu thông tin đơn vị khi duyệt. Đối chiếu với bản đã phát hành trước khi sử dụng.')
  const add=(...a)=>sections.push(section(...a))
  if([5,8,9,10].includes(i))verifySummary(c,j.state)
  const source = data => data?.sourceMode === 'summary' ? 'Tổng hợp báo cáo · ' : ''
  const reading = m => source(m.payload) + readingText(rules[m.code],m.payload,{storedOnly:j.state==='approved'})
  if(i===10){
    description.push('(*) Nguồn được chọn để tính điểm nghề. Các dòng khác dùng để đối chiếu. Điểm nhóm cùng ca chỉ tính một lần cho nghề.')
    for(const w of ws){
      const rows=[]
      for(const e of es.filter(e=>e.worker===w.id)){
        for(const m of ms.filter(m=>m.position_id===e.position_id&&m.shift===w.shift)){
          const chosen=lines.find(x=>x.worker===w.id&&x.sources?.includes(m.id))
          rows.push(['A · '+m.code,rules[m.code].name,m.positionName+' · '+reading(m),e.minutes,
            chosen?.excluded?chosen.band:chosen?'(*)':'',m.payload.standardRef||m.payload.appliedRef||m.payload.basis])
        }
      }
      for(const r of Object.values(rules).filter(r=>r.group!=='A').sort((a,b)=>a.code.localeCompare(b.code,'vi',{numeric:true}))){
        const x=w.inspection?.answers?.[r.code], a=w.payload?.answers?.[r.code]
        if(!a||a.status==='na')continue
        const chosen=lines.find(l=>l.code===r.code&&(l.samples?l.samples.some(s=>s.worker===w.id):l.worker===w.id))
        const result=x?.status==='recorded' ? surveyInput(r,a)+' · '+states.recorded :
          x?.status==='sample' ? text(x.value)+' '+r.unit+' · Mẫu cá nhân' :
          x?.base!=null?[x.formula,r.type==='choice'?x.band:fmt(x.value)+' '+r.unit,x.base+' điểm'].filter(Boolean).join(' · '):x?.error||states[x?.status]||'Chưa đánh giá'
        rows.push([r.group+' · '+r.code,r.name,source(w.payload)+result,chosen?.minutes,chosen?.samples?'(*) Mẫu cùng ca':chosen?'(*)':'',[a.observations,a.note].filter(Boolean).join(' · ')])
      }
      add(w.code+' · '+w.name+' · Ca '+w.shift+' · '+w.minutes+' phút',['Mã','Chỉ tiêu','Kết quả khảo sát','Phút','Lựa chọn','Căn cứ'],rows)
    }
    add('Tổng hợp theo nghề',['Nghề','Tổng điểm','Số yếu tố','Trung bình','Loại'],[[j.name,c.sum,factorCount(c),fmt(c.mean),c.level]])
  }
  if(i===0){
    if(!subject)throw Error('Chọn một người lao động.')
    description.push(subject.name+' · '+subject.code+' · Ca '+subject.shift+' · '+subject.minutes+' phút', 'Phiếu #'+wid+' v'+subject.revision+' · '+text(subject.username)+' · '+when(subject.modified))
  }
  if([7,9].includes(i))add('Danh sách mẫu',['Phiếu','Mã','Họ tên','Ca','Phút','Trạng thái','Người ghi','Thời gian'],ws.map(w=>[w.id+' v'+w.revision,w.code,w.name,w.shift,w.minutes,w.done?'Hoàn tất':w.modified?'Nháp':'Chưa nhập',w.username,when(w.modified)]))
  if([1,8].includes(i))add('Số liệu môi trường',['Mã đo','Chỉ tiêu','Vị trí / ca','Nguồn và kết quả đo','Đại diện','Căn cứ'],ms.map(m=>[
    '#'+m.id,m.code+' '+rules[m.code].name,m.positionName+' / '+m.shift,m.payload.sourceMode==='summary'?'Số liệu tổng hợp: '+measurementText(rules[m.code],m.payload,m.payload.values?.[0]):(m.payload.times||[]).map((t,k)=>t+' · '+measurementText(rules[m.code],m.payload,m.payload.values[k])).join('\n'),reading(m),[m.payload.standardRef || m.payload.appliedRef,m.payload.scope,m.payload.basis,deviceText(m.payload.device)].filter(Boolean).join(' · ')]))
  if([0,2,8].includes(i)){
    const rows=[]
    for(const w of i===0?[subject]:ws)for(const r of Object.values(rules)){
      if(r.group==='A')continue
      const a=w.payload.answers?.[r.code],x=w.inspection?.answers?.[r.code]
      if(!a&&i!==0)continue
      const data=surveyInput(r,a)
      rows.push([w.code+' #'+w.id+' v'+w.revision,r.group+' '+r.code+' · '+r.name,w.payload.sourceMode==='summary'?source(w.payload)+(w.payload.surveyDates||''):(w.payload.times||[]).join('\n'),data, x?.base?fmt(x.value)+' '+r.unit+' · '+x.base+' điểm':states[x?.status||'empty'],[a?.scope,a?.observations,a?.note,deviceText(a?.device),a?.photo?'Ảnh #'+a.photo:null,trialNote('Đầu ca',a?.valueTest),trialNote('Cuối ca',a?.endTest)].filter(Boolean).join('\n')])
    }
    add('Khảo sát cá nhân',['Mã / phiếu','Chỉ tiêu','Thời điểm','Đầu vào','Kết quả đo','Ghi chú / minh chứng'],rows)
  }
  if([0,3,8,9].includes(i))add('Thời gian và nguồn đo',['Mã / phiếu','Ca','Vị trí','Phút','Bộ đo A','Căn cứ'],es.filter(e=>i!==0||e.worker===+wid).map(e=>{
    const w=workers.get(e.worker)
    return [w.code+' #'+w.id,w.shift,e.positionName,e.minutes,ms.filter(m=>m.position_id===e.position_id&&m.shift===w.shift).map(m=>'#'+m.id).join(', '),e.basis]
  }))
  if([4,8,9].includes(i)){
    add('Nguồn đại diện',['Yếu tố','Chỉ tiêu','Phiếu','Bộ đo','Căn cứ lựa chọn','Quy tắc'],c.plan.map(a=>{
    const r=rules[a.code],x=lines.find(l=>l.code===a.code)
    if(!r)return ['—',a.code,'—','—','Cần đối chiếu mã','—']
    return [r.group+' '+r.factor,r.code+' '+r.name,a.worker?'#'+a.worker:'—',x?.sources?.join(', '),a.reason,r.legal+' v'+r.version]
  }))
    const extra=c.plan.flatMap(a=>(a.supplementaryCodes||[]).map(code=>{
      const r=rules[code]
      return [r ? r.group+' '+r.factor : '—',a.code,code+' · '+(r?.name||'Cần đối chiếu mã'),r?.unit||'—',r?.version||'—']
    }))
    if(extra.length)add('Chỉ tiêu tham khảo (không tính điểm)',['Yếu tố','Mã chính','Mã và tên chỉ tiêu','Đơn vị','Phiên bản'],extra)
  }
  if([5,8,9].includes(i)){
    description.push('Thông tư 03/2025/TT-BLĐTBXH · Điều 4 khoản 1 · N = '+j.population+' · e = '+j.margin+'% · Mẫu '+ws.length+' / tối thiểu '+c.required,j.basis)
    add('Phụ lục II · '+j.name,['STT','Yếu tố / chỉ tiêu','Kết quả đo','Điểm đo','Tiếp xúc (phút)','Điểm trừ','Điểm','Ghi chú'],lines.map((x,k)=>[
      k+1,x.code+' '+rules[x.code].name,x.sourceMode==='summary'&&x.group==='A'?x.formula:rules[x.code].type==='choice'?x.band:x.ratio!=null||x.input?.[0]?.measure?.payload?.readingMode==='raw'?x.formula:fmt(x.value)+' '+rules[x.code].unit,x.base,x.minutes,x.minus,x.score,source(x)+(x.excluded?'Không tính vào trung bình · ':'(*) ')+(x.samples?'Cùng ca · '+x.samples.map(s=>'#'+s.worker+' v'+s.revision).join(', '):'Phiếu #'+x.worker+' v'+x.revision+' · '+x.workerCode)+(x.sources?' · Đo #'+x.sources.join(', #'):'')]))
    add('Tổng hợp',['Tổng điểm','Số yếu tố','Trung bình','Xếp loại','Trạng thái'],[[c.sum,factorCount(c),fmt(c.mean),c.level,states[j.state]]])
    const decisions = lines.filter(x => x.decision)
    if (decisions.length) add('Phê duyệt chuyên môn nội bộ',['Mã','Giá trị đối chiếu','Quyết định và căn cứ'],
      decisions.map(x => [x.code,fmt(x.value)+' '+rules[x.code].unit,x.formula]))
    if(i!==5)add('Diễn giải từng yếu tố',['Mã','Công thức','Khoảng điểm','Trừ 1 khi dưới','Căn cứ thời gian'],lines.map(x=>[x.code,x.formula,x.band,fmt(x.threshold)+' phút',x.selection.reference||'Theo ca '+x.shift+' phút']))
    if(c.errors.length)add('Chưa đủ dữ liệu',['Vấn đề'],c.errors.map(e=>[e]))
    add('Xác nhận',['Bước','Người thực hiện','Ngày giờ','Nhận xét'],Object.entries(j.result.signatures||{}).map(([k,v])=>[states[k],v.by,when(v.at),v.note]))
    add('Ký tên, đóng dấu',['Ngày, tháng, năm','Tên cơ quan'],[[(j.result.signatures?.approved?.at ? new Date(j.result.signatures.approved.at) : new Date()).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),p.agency]])
  }
  if(i===6||i===9){
    if(i===9)description.push('Tổng hợp dự án phản ánh các nghề tại thời điểm xuất tệp.')
    add('Tổng hợp dự án',['Mã','Nhà máy','Bộ phận','Nghề','Nơi','Điểm / số yếu tố','Trung bình','Loại','Trạng thái'],jobs.map(x=>{
      verifySummary(x,x.state)
      return [x.id+' v'+x.revision,x.factory,x.department,x.name,x.site,x.mean==null?'':x.sum+' / '+x.counted,fmt(x.mean),x.level,states[x.state]]
    }))
    for(const [key,label] of [['factory','Nhà máy'],['department','Bộ phận'],['name','Nghề']]){
      const by=new Map()
      for(const x of jobs){
        const id=key==='department'?x.factory+' / '+x.department:x[key]
        if(!by.has(id))by.set(id,[])
        by.get(id).push(x)
      }
      const levels=['I','II','III','IV','V','VI']
      add('Phân bố theo '+label.toLowerCase(),[label,...levels,'Chưa tính','Đã duyệt'],[...by].map(([name,items])=>[name,...levels.map(l=>items.filter(x=>x.level===l).length),items.filter(x=>!x.level).length,items.filter(x=>x.state==='approved').length]))
    }
  }
  return {title,description,sections}
}

const xml=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
export async function word({title,description,sections}){
  const { default: JSZip } = await import('jszip')
  const z=new JSZip()
  z.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>')
  z.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  z.file('word/_rels/document.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')
  const font='<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>'
  z.file('word/styles.xml','<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr>'+font+'<w:color w:val="000000"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>')
  const para=(s,size=22,bold=false)=>'<w:p><w:pPr><w:spacing w:before="40" w:after="60" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr>'+font+(bold?'<w:b/>':'')+'<w:color w:val="000000"/><w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+xml(s).replace(/\n/g,'</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r></w:p>'
  const cellMar='<w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:left w:w="130" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="130" w:type="dxa"/></w:tblCellMar>'
  let body=para(title,32,true)+description.map(s=>para(s,22)).join('')
  for(const {name,rows} of sections){
    if(title===titles[10] && name!==sections[0].name)body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
    const w=Math.floor(15100/rows[0].length)
    body+=para(name,24,true)+'<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="94A3B8"/>').join('')+'</w:tblBorders>'+cellMar+'</w:tblPr><w:tblGrid>'+rows[0].map(()=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'
    body+=rows.map((row,i)=>'<w:tr>'+(i?'':'<w:trPr><w:tblHeader/></w:trPr>')+row.map(s=>'<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'+para(s,20,!i)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>'
  }
  z.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="850" w:left="850" w:bottom="850" w:right="850"/></w:sectPr></w:body></w:document>')
  return z.generateAsync({type:'blob',compression:'DEFLATE'})
}
export async function excel({title,description,sections}){
  const { default: ExcelJS } = await import('exceljs')
  const wb=new ExcelJS.Workbook()
  const thin={top:{style:'thin'},left:{style:'thin'},bottom:{style:'thin'},right:{style:'thin'}}
  sections.forEach(({name,rows},i)=>{
    const s=wb.addWorksheet((i+1+' '+name).replace(/[\\/?:*\[\]]/g,' ').slice(0,31))
    const width=rows[0].length
    s.columns=rows[0].map((_,j)=>({width:Math.max(18,Math.min(54,...rows.slice(0,40).map(r=>r[j].length+4)))}))
    for(const line of [title,...description,name]){
      const row=s.addRow([line])
      if(width>1)s.mergeCells(row.number,1,row.number,width)
      const isTitle=row.number===1
      const isSectionTitle=line===name
      row.font={name:'Times New Roman',bold:isTitle||isSectionTitle,color:{argb:'FF000000'},size:isTitle?14:11}
      if(isTitle)row.getCell(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFFFFF00'}}
      row.alignment={wrapText:true,vertical:'middle',horizontal:isTitle?'center':'left'};row.height=isTitle?34:28
    }
    s.views=[{state:'frozen',ySplit:s.rowCount+1}]
    rows.forEach((data,k)=>{
      const row=s.addRow(data)
      row.alignment={vertical:'middle',wrapText:true}
      row.font={name:'Times New Roman',bold:!k,size:11,color:{argb:'FF000000'}}
      row.eachCell({includeEmpty:true},(cell,col)=>{
        if(col<=width){
          cell.border=thin
          if(!k){
            cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFFFFF00'}}
            cell.alignment={vertical:'middle',horizontal:'center',wrapText:true}
          }
        }
      })
      row.height=Math.min(405,Math.max(!k?30:26,...data.map((v,j)=>18*(Math.ceil(v.length/(s.columns[j].width-3))+v.split('\n').length-1))))
    })
    s.pageSetup={paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,
      printTitlesRow:`1:${description.length+3}`}
  })
  return new Blob([await wb.xlsx.writeBuffer()])
}
export async function pdf({title,description,sections}){
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
    import('pdfmake/build/pdfmake.js'),
    import('pdfmake/build/vfs_fonts.js'),
  ])
  const content=[{text:title,fontSize:16,bold:true,color:'#000000',margin:[0,0,0,7]},...description]
  for(const {name,rows} of sections){
    content.push({text:name,fontSize:12,bold:true,margin:[0,12,0,5],color:'#000000'},{
      table:{headerRows:1,widths:rows[0].map(()=>'*'),body:rows.map((r,i)=>r.map(text=>i?text:{text,bold:true,color:'#000000',fillColor:'#ffff00'}))},
      layout:{
        hLineColor:()=>'#cbd5e1',
        vLineColor:()=>'#cbd5e1',
        paddingLeft:()=>6,
        paddingRight:()=>6,
        paddingTop:()=>5,
        paddingBottom:()=>5,
      }})
  }
  return new Promise(resolve=>pdfMake.createPdf({pageSize:'A4',pageOrientation:'landscape',pageMargins:[40,52,40,40],
    header:description.some(s=>/BẢN NHÁP|CHƯA PHÊ DUYỆT/.test(s)) ? {text:'BẢN NHÁP',alignment:'right',margin:[0,20,40,0],bold:true} : undefined,
    defaultStyle:{font:'Roboto',fontSize:9,color:'#000000'},content,
    footer:(n,total)=>({text:n+' / '+total,alignment:'center',fontSize:8})},null,null,fonts.pdfMake?.vfs||fonts).getBlob(resolve))
}
export async function download(report,format,id){
  const [{ saveAs }, blob] = await Promise.all([
    import('file-saver'),
    ({pdf,docx:word,xlsx:excel})[format](report),
  ])
  saveAs(blob,'DKLD-'+id+'-'+report.title+'.'+format)
}
