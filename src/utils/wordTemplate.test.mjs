 import assert from 'node:assert/strict'
import test from 'node:test'
import { buildBaoChauWordZip } from './wordTemplate.mjs'

test('buildBaoChauWordZip generates Bao Chau Word report matching template structure', async () => {
  const zip = await buildBaoChauWordZip({
    project: {
      company: 'Công ty TNHH Kim Thành',
      agency: 'CÔNG TY TNHH DỊCH VỤ VÀ KỸ THUẬT MÔI TRƯỜNG BẢO CHÂU',
      report_number: '25/PLLD - BCE',
      company_rep: 'Ông TRẦN TÍN THÂM',
      company_rep_title: 'Giám đốc',
      company_address: '107/1, Tỉnh lộ 830, ấp 3, xã Bến Lức, tỉnh Tây Ninh',
      survey_dates: '13/11/2026',
      agency_rep: 'Ông NGUYỄN VĂN THÀNH',
      agency_rep_title: 'Giám đốc',
      agency_address: '180/40 Nguyễn Hữu Cảnh, TP.HCM',
      agency_phone: '0915 549 148',
    },
    meta: { projectCode: 'PLLD-2026-001' },
    devices: [{ code: 'TSI-01', name: 'Máy đo vi khí hậu TSI', serial: 'SN-123', calibrationDate: '2027-01-01' }],
    jobs: [
      {
        job: {
          id: 1,
          factory: 'Nhà máy 1',
          department: 'Bộ phận Tạo sóng',
          name: 'Công nhân chạy đầu máy tạo sóng',
          site: 'Chuyền 1',
          state: 'approved',
          basis: 'Căn cứ khảo sát',
          description: '- Chuẩn bị cuộn giấy và vận hành đầu máy tạo sóng.\n- Kiểm tra chất lượng thành phẩm.',
          characteristics: 'Thao tác lặp lại, đứng vận hành máy trong ca 8 giờ.',
          rules: {
            '1.1.1a': { code: '1.1.1a', name: 'Vi khí hậu nóng', type: 'number', unit: '°C' },
            '12.1': { code: '12.1', name: 'Tần số nhịp tim trung bình', type: 'number', unit: 'nhịp/phút' },
            '22.2': { code: '22.2', name: 'Thời gian lao động mỗi ca', type: 'number', unit: 'giờ' },
          },
        },
        workers: [{ id: 10, code: 'KT01', name: 'Nguyễn Văn Dững', shift: 'Ca 1', minutes: 480 }],
        check: {
          sum: 20,
          mean: 20/9,
          level: 'III',
          lines: [
            { code: '1.1.1a', group: 'A', worker: 10, value: 29.5, base: 3, minutes: 480, minus: 0, score: 3, formula: 'Đối chiếu trực tiếp' },
            { code: '12.1', group: 'B', sourceMode: 'summary', worker: 10, value: 93.5, base: 5, minutes: 480, minus: 0, score: 5, formula: 'Đối chiếu trực tiếp' },
            { code: '4', group: 'A', value: 0, base: 0, excluded: true, minutes: 480, minus: 0, score: 0 },
            ...['11','13','14.1','15.2','17.2','21.2'].map((code,i) => ({
              code, group: i===5 ? 'C' : 'B', value:[800,10,15,10,30,5][i],
              minutes:480, minus:0, base:i<2 ? 1 : 2, score:i<2 ? 1 : 2,
            })),
            { code: '22.2', group: 'C', worker: 10, value: 8, base: 2, minutes: 480, minus: 0, score: 2, formula: 'Đối chiếu trực tiếp' },
          ],
        },
      },
    ],
  })

  assert.ok(zip.file('[Content_Types].xml'))
  assert.ok(zip.file('_rels/.rels'))
  assert.ok(zip.file('word/_rels/document.xml.rels'))
  assert.ok(zip.file('word/styles.xml'))
  assert.ok(zip.file('word/header1.xml'))
  assert.ok(zip.file('word/footer1.xml'))
  assert.ok(zip.file('word/document.xml'))

  const docXml = await zip.file('word/document.xml').async('string')
  const stylesXml = await zip.file('word/styles.xml').async('string')
  const hdrXml = await zip.file('word/header1.xml').async('string')
  assert.match(hdrXml, /BẢN NHÁP/)
  assert.match(docXml, /Tổng hợp báo cáo/)
  const ftrXml = await zip.file('word/footer1.xml').async('string')

  assert.match(stylesXml, /Times New Roman/)
  assert.match(hdrXml, /Thông tư 03\/2025\/TT-BLĐTBXH/)
  assert.match(ftrXml, /PAGE \\\* MERGEFORMAT/)
  assert.match(docXml, /Times New Roman/)
  assert.doesNotMatch(docXml, /<w:shd\b/)
  assert.match(docXml, /<m:oMathPara><m:oMath>/)
  assert.match(docXml, /<m:nary>/)
  assert.match(docXml, /w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/)
  assert.match(docXml, /25\/PLLD - BCE/)
  assert.match(docXml, /Ông TRẦN TÍN THÂM/)
  assert.match(docXml, /1\. Phương pháp đo, lấy mẫu:/)
  assert.match(docXml, /TSI-01/)
  assert.match(docXml, /Hiệu lực HC: 2027-01-01/)
  assert.match(docXml, /PHIẾU GHI TỔNG HỢP KẾT QUẢ ĐO, ĐÁNH GIÁ ĐIỀU KIỆN LAO ĐỘNG/)
  assert.match(docXml, /w:gridSpan w:val="2"/)
  assert.match(docXml, /w:vMerge w:val="restart"/)
  assert.match(docXml, /A\. Nhóm yếu tố đánh giá về vệ sinh môi trường lao động/)
  assert.match(docXml, /B\. Nhóm yếu tố đánh giá tác động về tâm sinh lý lao động/)
  assert.match(docXml, /C\. Nhóm yếu tố đánh giá về Ecgonomic - tổ chức lao động/)
  assert.match(docXml, /Nguyễn Văn Dững/)
  assert.match(docXml, /Xếp loại: Loại III/)
  assert.match(docXml, /n = 9/)
  assert.equal(docXml.match(/2,22222/g)?.length,2)
  assert.match(docXml, /Không tính vào n/)
  assert.match(docXml, /50% thời gian tiếp xúc cho phép/)
  assert.match(docXml, /BẢNG TỔNG HỢP ĐỀ XUẤT PHÂN LOẠI/)
  assert.match(docXml, /Người chịu trách nhiệm chuyên môn/)
  assert.match(docXml, /Lãnh đạo cơ quan đề xuất/)
})

test('Word checks final summaries before rendering and uses the approved employer', async () => {
  const project = {company:'NEWQA',agency:'New Agency'}
  const identity = {project:{company:'OLDQA',agency:'Old Agency'}}
  const job = {state:'approved', name:'QA', result:{identity}}
  const lines = ['1.1.1a','5','11','12.1','15.2','22.2'].map((code,i)=>({
    code, group:i<2?'A':i<5?'B':'C', base:3,minus:0,score:3,
  }))
  Object.assign(lines[3], { value:85.5, decision:{scope:'case'}, formula:'Duyệt nội bộ · Biên bản QA-12' })
  const check={lines,mean:3,sum:18,level:'III'}
  const render = c=>buildBaoChauWordZip({project,jobs:[{job,check:c}]})
  await assert.rejects(render({...check,level:'II'}))
  await assert.rejects(render({...check,lines:lines.slice(0,3),sum:9}))
  const zip=await render(check)
  const doc=await zip.file('word/document.xml').async('string')
  const draftHdr=await zip.file('word/header1.xml').async('string')
  assert.match(draftHdr,/BẢN NHÁP/)
  const release={project,approvedOnly:true,jobs:[{job:{...job,id:1},check}]}
  const counts={total:1,approved:1}
  await assert.rejects(buildBaoChauWordZip(release),/không khớp/)
  await assert.rejects(buildBaoChauWordZip({...release,validation:{counts,readyForRelease:false}}),/không khớp/)
  const partial=await buildBaoChauWordZip({...release,validation:{counts:{...counts,total:3},readyForRelease:false}})
  assert.match(await partial.file('word/header1.xml').async('string'),/TRÍCH XUẤT 1\/3/)
  const officialZip=await buildBaoChauWordZip({...release,validation:{counts,readyForRelease:true}})
  const officialHdr=await officialZip.file('word/header1.xml').async('string')
  assert.doesNotMatch(officialHdr,/BẢN NHÁP/)
  assert.match(doc,/OLDQA/)
  assert.match(doc,/Biên bản QA-12/)
  assert.doesNotMatch(doc,/NEWQA/)
  assert.doesNotMatch(doc,/NGUYỄN VĂN THÀNH/)
})
