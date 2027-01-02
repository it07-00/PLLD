import { vietnamDateTime } from './datetime.mjs'
import { factorCount, verifySummary } from './observation.mjs'
import { fmt } from './occupationFormat.mjs'

const JOB_STATES = {
  draft: 'Đang thu thập',
  calculated: 'Đã tính',
  confirmed: 'Đã xác nhận',
  approved: 'Đã phê duyệt',
}

const DEFAULT_AGENCY = '—'

const GROUP_TITLES = {
  A: 'A. Nhóm yếu tố đánh giá về vệ sinh môi trường lao động',
  B: 'B. Nhóm yếu tố đánh giá tác động về tâm sinh lý lao động',
  C: 'C. Nhóm yếu tố đánh giá về Ecgonomic - tổ chức lao động',
}

const xml = s =>
  String(s ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const FONT = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>'
const CELL_MAR = '<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar>'
const BORDERS =
  '<w:tblBorders>' +
  ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map(k => `<w:${k} w:val="single" w:sz="4" w:color="000000"/>`)
    .join('') +
  '</w:tblBorders>'
const NO_BORDERS =
  '<w:tblBorders>' +
  ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="none" w:sz="0" w:color="auto"/>`).join('') +
  '</w:tblBorders>'

const MATH_RPR = '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/><w:color w:val="000000"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr>'

function ommlRun(text, { size = 26, sty = '' } = {}) {
  const mPr = sty ? `<m:rPr><m:sty m:val="${sty}"/></m:rPr>` : ''
  const wPr = `<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/><w:color w:val="000000"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`
  return `<m:r>${mPr}${wPr}<m:t xml:space="preserve">${xml(text)}</m:t></m:r>`
}

function ommlSub(base, subText, opts = {}) {
  return `<m:sSub><m:sSubPr><m:ctrlPr>${MATH_RPR}</m:ctrlPr></m:sSubPr><m:e>${ommlRun(base, opts)}</m:e><m:sub>${ommlRun(subText, opts)}</m:sub></m:sSub>`
}

function ommlXBar(opts = {}) {
  return `<m:acc><m:accPr><m:chr m:val="&#x0305;"/><m:ctrlPr>${MATH_RPR}</m:ctrlPr></m:accPr><m:e>${ommlRun('X', opts)}</m:e></m:acc>`
}

function ommlMeanFormula() {
  const bi = { size: 26, sty: 'bi' }
  const num = ommlSub('X', '1', bi) + ommlRun(' + ', bi) + ommlSub('X', '2', bi) + ommlRun(' + … + ', bi) + ommlSub('X', 'n', bi)
  const frac = `<m:f><m:fPr><m:ctrlPr>${MATH_RPR}</m:ctrlPr></m:fPr><m:num>${num}</m:num><m:den>${ommlRun('n', bi)}</m:den></m:f>`
  return `<m:oMathPara><m:oMath>${ommlXBar(bi)}${ommlRun(' = ', bi)}${frac}</m:oMath></m:oMathPara>`
}

function ommlSumX(size = 26) {
  return (
    `<m:oMath><m:nary><m:naryPr><m:chr m:val="∑"/><m:limLoc m:val="undOvr"/><m:subHide m:val="1"/><m:supHide m:val="1"/><m:ctrlPr>${MATH_RPR}</m:ctrlPr></m:naryPr>` +
    `<m:sub/><m:sup/><m:e>${ommlSub('X', '1→n', { size })}</m:e></m:nary>${ommlRun(' = ', { size })}</m:oMath>`
  )
}

function run(text, { size = 26, bold = false, italic = false, underline = false, color = '000000', vertAlign = '' } = {}) {
  const rPr =
    FONT +
    (bold ? '<w:b/><w:bCs/>' : '') +
    (italic ? '<w:i/><w:iCs/>' : '') +
    (underline ? '<w:u w:val="single"/>' : '') +
    (vertAlign ? `<w:vertAlign w:val="${vertAlign}"/>` : '') +
    `<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`
  const parts = String(text ?? '')
    .split('\n')
    .map(line => `<w:t xml:space="preserve">${xml(line)}</w:t>`)
    .join('<w:br/>')
  return `<w:r><w:rPr>${rPr}</w:rPr>${parts}</w:r>`
}

function sub(text, opts = {}) {
  return run(text, { ...opts, vertAlign: 'subscript' })
}

function para(content, { align = 'left', before = 80, after = 80, line = 312, size = 26, bold = false, italic = false, underline = false, keepNext = false, pageBreakBefore = false, tabs = null, raw = false } = {}) {
  const tabsXml = Array.isArray(tabs) && tabs.length ? `<w:tabs>${tabs.map(pos => `<w:tab w:val="left" w:pos="${pos}"/>`).join('')}</w:tabs>` : ''
  const pPr =
    (pageBreakBefore ? '<w:pageBreakBefore/>' : '') +
    tabsXml +
    `<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>` +
    (align !== 'left' ? `<w:jc w:val="${align}"/>` : '') +
    (keepNext ? '<w:keepNext/>' : '')
  const inner = raw ? content : run(content, { size, bold, italic, underline })
  return `<w:p><w:pPr>${pPr}</w:pPr>${inner}</w:p>`
}

function tabRun(size = 26) {
  return `<w:r><w:rPr>${FONT}<w:color w:val="000000"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:tab/></w:r>`
}

function infoLine(label, value, { tab1 = 2160, tab2 = 7400, extraLabel = '', extraValue = '', boldLabel = false, boldValue = false, before = 80, after = 80, pageBreakBefore = false } = {}) {
  const tabs = extraLabel ? [tab1, tab2] : [tab1]
  let content = run(label, { bold: boldLabel }) + tabRun() + run(': ') + run(value, { bold: boldValue })
  if (extraLabel) {
    content += tabRun() + run(`${extraLabel}: `, { bold: boldLabel }) + run(extraValue)
  }
  return para(content, { raw: true, tabs, before, after, pageBreakBefore })
}

function cell(content, width, { align = 'left', bold = false, italic = false, size = 26, fill = '', gridSpan = 1, vMerge = '', raw = false } = {}) {
  const tcPr =
    `<w:tcW w:w="${width}" w:type="dxa"/>` +
    (gridSpan > 1 ? `<w:gridSpan w:val="${gridSpan}"/>` : '') +
    (vMerge === 'restart' ? '<w:vMerge w:val="restart"/>' : vMerge === 'continue' ? '<w:vMerge/>' : '') +
    (fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : '') +
    '<w:vAlign w:val="center"/>'
  const inner =
    vMerge === 'continue'
      ? '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>'
      : raw
        ? content
        : para(content, { align, before: 80, after: 80, line: 312, size, bold, italic })
  return `<w:tc><w:tcPr>${tcPr}</w:tcPr>${inner}</w:tc>`
}

function fmtNum(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return fmt(n)
}

function fmtDuration(minutes) {
  if (minutes == null || Number.isNaN(Number(minutes))) return '—'
  const m = Number(minutes)
  if (m > 0 && m % 60 === 0) return `${m / 60} giờ`
  return `${m} phút`
}

function lineResultText(line, rule) {
  if (!rule) return line.formula || fmtNum(line.value)
  if (rule.type === 'choice') return line.band || '—'
  if (line.ratio != null || line.input?.[0]?.measure?.payload?.readingMode === 'raw') {
    return line.formula || `${fmtNum(line.value)} ${rule.unit || ''}`.trim()
  }
  const valueText = `${fmtNum(line.value)} ${rule.unit || ''}`.trim()
  return line.formula && line.formula !== 'Đối chiếu trực tiếp' ? `${valueText}\n(${line.formula})` : valueText
}

function formatSurveyDates(project, meta) {
  if (project.survey_dates && String(project.survey_dates).trim()) return String(project.survey_dates).trim()
  if (meta?.startDate && meta?.endDate && meta.startDate !== meta.endDate) return `${meta.startDate} – ${meta.endDate}`
  if (meta?.startDate) return meta.startDate
  return '……/……/……'
}

function nationalHeaderBlock(agency, reportNumber, dateLine) {
  const wLeft = 6658
  const wRight = 7300
  const leftContent =
    para(agency.toUpperCase(), { align: 'center', size: 26, bold: true, before: 0, after: 40, line: 276 }) +
    para(`Số: ${reportNumber || '…… /PLLD - BCE'}`, { align: 'center', size: 26, before: 40, after: 40, line: 276 })
  const rightContent =
    para('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { align: 'center', size: 26, bold: true, before: 0, after: 20, line: 276 }) +
    para('Độc lập – Tự do – Hạnh phúc', { align: 'center', size: 26, bold: true, before: 0, after: 0, line: 240 }) +
    para('————————————', { align: 'center', size: 18, before: 0, after: 40, line: 180 }) +
    para(dateLine, { align: 'center', size: 26, italic: true, before: 20, after: 40, line: 276 })
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="${wLeft + wRight}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${NO_BORDERS}</w:tblPr>` +
    `<w:tblGrid><w:gridCol w:w="${wLeft}"/><w:gridCol w:w="${wRight}"/></w:tblGrid>` +
    `<w:tr>${cell(leftContent, wLeft, { raw: true })}${cell(rightContent, wRight, { raw: true })}</w:tr></w:tbl>`
  )
}

function vnDateLine(value = new Date()) {
  const [year, month, day] = vietnamDateTime(value).date.split('-')
  return `Thành phố Hồ Chí Minh, ngày ${day} tháng ${month} năm ${year}`
}

function buildIntroSection(project, meta, devices) {
  const agency = (project.agency || DEFAULT_AGENCY).trim()
  const agencyRep = (project.agency_rep || '—').trim()
  const agencyTitle = (project.agency_rep_title || '—').trim()
  const agencyAddress = (project.agency_address || '—').trim()
  const agencyPhone = (project.agency_phone || '—').trim()
  const dateLine = vnDateLine()

  let out = nationalHeaderBlock(agency, project.report_number, dateLine)
  out += para('Căn cứ Bộ luật Lao động 2019 số 45/2019/QH14; Luật An toàn Vệ sinh Lao động 2015.', { before: 120, after: 60 })
  out += para('Căn cứ Thông tư số 03/2025/TT-BLĐTBXH ngày 11 tháng 02 năm 2025 của Bộ Lao động - Thương binh và Xã hội.', { before: 40, after: 100 })

  out += para(agency.toUpperCase(), { bold: true, before: 80, after: 60 })
  out += infoLine('Người đại diện', agencyRep, { extraLabel: 'Chức vụ', extraValue: agencyTitle })
  out += infoLine('Địa chỉ', agencyAddress)
  out += infoLine('Điện thoại', agencyPhone)

  out += para('đã tiến hành phân loại lao động theo điều kiện lao động tại:', { italic: true })
  out += para((project.company || '').toUpperCase(), { bold: true })
  if (project.company_rep) {
    out += infoLine('Người đại diện', project.company_rep, project.company_rep_title ? { extraLabel: 'Chức vụ', extraValue: project.company_rep_title } : {})
  }
  if (project.company_address) {
    out += infoLine('Địa chỉ', project.company_address)
  }
  out += infoLine('Ngày thực hiện', formatSurveyDates(project, meta))

  out += para('1. Phương pháp đo, lấy mẫu:', { bold: true, keepNext: true })
  const methods = [
    '- Đo vi khí hậu: TCVN 5508 – 2009: Không khí vùng làm việc - yêu cầu về điều kiện vi khí hậu và phương pháp đo.',
    '- Đo tiếng ồn theo TCVN 9799:2013: Âm học - xác định mức tiếp xúc tiếng ồn nghề nghiệp - phương pháp kỹ thuật.',
    '- Đo bụi theo TCVN 9469:2012: Không khí xung quanh - xác định khối lượng bụi trên vật liệu lọc - phương pháp hấp thụ tia bêta.',
    '- Đo, lấy mẫu phân tích Hơi khí theo QCVN 03:2019/BYT và các quy chuẩn hiện hành về giá trị giới hạn tiếp xúc cho phép các yếu tố hóa học tại nơi làm việc; hướng dẫn của “Thường quy kỹ thuật Sức khỏe nghề nghiệp và môi trường”.',
    '- Đo, đánh giá Nhóm B – Nhóm yếu tố đánh giá tác động về tâm sinh lý lao động (Biến đổi hệ tim mạch khi làm việc; Biến đổi chức năng hệ thần kinh trung ương; Mức hoạt động não lực) theo “Thường quy kỹ thuật Sức khỏe nghề nghiệp và môi trường”.',
    '- Đo, đánh giá Nhóm C – Nhóm yếu tố đánh giá về ergonomics – tổ chức (Chế độ lao động; Vị trí, tư thế lao động và đi lại trong ca làm việc; Nội dung công việc và trách nhiệm) theo “Thường quy kỹ thuật Sức khỏe nghề nghiệp và môi trường”.',
    '- Kỹ thuật phối hợp: Phương pháp chuyên gia (bảng kiểm, điều tra, mô tả, phân tích đặc điểm yêu cầu công việc, điều kiện lao động).',
    '- Đánh giá mức điểm theo phân loại của Hệ thống chỉ tiêu về điều kiện lao động - Ban hành kèm theo Thông tư số 03/2025/TT-BLĐTBXH ngày 11 tháng 02 năm 2025 của Bộ trưởng Bộ Lao động - Thương binh và Xã hội.',
  ]
  for (const m of methods) out += para(m, { align: 'both' })

  out += para('2. Thiết bị đo, tiêu chuẩn áp dụng đánh giá:', { bold: true, keepNext: true })
  const standardDevices = [
    ['2.1. Vi khí hậu (QCVN 26:2016/BYT):', '- Máy đo vi khí hậu đa chỉ tiêu, Hãng sản xuất TSI – Mỹ.'],
    ['2.2. Tiếng ồn tương đương (QCVN 24:2016/BYT):', '- Máy đo tiếng ồn có phân tích dải tần Class 2, Hãng sản xuất Casella – Anh.'],
    ['2.3. Bụi toàn phần (QCVN 02:2019/BYT):', '- Xác định nồng độ bụi hô hấp, toàn phần trong không khí bằng máy lấy mẫu bụi và giấy lọc chuyên dụng.'],
    ['2.4. Các yếu tố tác động về tâm sinh lý lao động (TQKT - SKNN & MT 2015):', '- Máy đo huyết áp, đồng hồ bấm giờ, bảng kiểm theo TT 03/2025/TT-BLĐTBXH, phần mềm kiểm tra trí nhớ và phần mềm test phản xạ thị – thính vận động.'],
    ['2.5. Các yếu tố đánh giá về Ecgônômi - tổ chức lao động (TQKT - SKNN & MT 2015):', '- Đồng hồ bấm giờ, thước đo góc, thước dây, máy ảnh, bảng kiểm theo TT 03/2025/TT-BLĐTBXH.'],
  ]
  for (const [heading, detail] of standardDevices) {
    out += para(heading, { bold: true, keepNext: true })
    out += para(detail, { align: 'both' })
  }
  if (Array.isArray(devices) && devices.length > 0) {
    out += para('2.6. Danh mục thiết bị hiệu chuẩn sử dụng trong đợt khảo sát:', { bold: true, keepNext: true })
    for (const d of devices) {
      const parts = [d.code, d.name, d.serial ? `Serial: ${d.serial}` : '', d.calibrationDate ? `Hiệu lực HC: ${d.calibrationDate}` : ''].filter(Boolean)
      out += para(`- ${parts.join(' · ')}`)
    }
  }

  out += para('3. Cơ sở khoa học để tiến hành khảo sát đánh giá:', { bold: true, keepNext: true })
  out += para('3.1. Phân loại điều kiện lao động:', { bold: true, keepNext: true })
  out += para('- Nghề, công việc đặc biệt nặng nhọc, độc hại, nguy hiểm là nghề, công việc có điều kiện lao động được xếp loại V, VI.', { align: 'both' })
  out += para('- Nghề, công việc nặng nhọc, độc hại, nguy hiểm là nghề, công việc có điều kiện lao động được xếp loại IV.', { align: 'both' })
  out += para('- Nghề, công việc không nặng nhọc, không độc hại, không nguy hiểm là nghề, công việc có điều kiện lao động được xếp loại I, II, III.', { align: 'both' })

  out += para('3.2. Xác định điều kiện lao động:', { bold: true, keepNext: true })
  const steps = [
    para('Bước 1: Xác định các yếu tố có tác động sinh học đến người lao động trong hệ thống chỉ tiêu về điều kiện lao động quy định tại Phụ lục I ban hành kèm theo Thông tư 03/2025/TT-BLĐTBXH.', { align: 'both' }),
    para('Bước 2: Lựa chọn ít nhất 06 (sáu) yếu tố đặc trưng tương ứng với mỗi nghề, công việc. Các yếu tố này phải bảo đảm phản ánh đủ 3 nhóm yếu tố trong hệ thống chỉ tiêu về điều kiện lao động quy định tại Phụ lục I.', { align: 'both' }),
    para('Bước 3: Chọn 01 (một) chỉ tiêu đối với mỗi yếu tố đặc trưng đã chọn để tiến hành đánh giá và cho điểm theo thang điểm 6. Thời gian tiếp xúc dưới 50% thời gian ca làm việc thì hạ xuống 01 điểm (đối với hóa chất độc, điện từ trường, rung, ồn, bức xạ ion hóa, thay đổi áp suất, yếu tố gây bệnh truyền nhiễm thì hạ 01 điểm khi dưới 25% thời gian ca).', { align: 'both' }),
    para('Với yếu tố có quy định thời gian tiếp xúc cho phép, giảm 01 điểm khi thời gian tiếp xúc thực tế dưới 50% thời gian tiếp xúc cho phép.', { align: 'both' }),
    para('Bước 4: Tính điểm trung bình các yếu tố theo công thức:', { align: 'both', keepNext: true }),
    para(ommlMeanFormula(), { align: 'center', raw: true }),
    para('Trong đó:'),
    para(run('- ') + `<m:oMath>${ommlXBar({ size: 26 })}</m:oMath>` + run(': Điểm trung bình cộng của các yếu tố.'), { raw: true }),
    para('- n: Số lượng yếu tố đã tiến hành đánh giá tại Bước 3 (n ≥ 6).'),
    para(run('- X') + sub('1') + run(', X') + sub('2') + run(', …, X') + sub('n') + run(': Điểm của yếu tố thứ nhất, thứ hai, …, thứ n.'), { raw: true }),
    para(run('Bước 5: Tổng hợp kết quả vào phiếu theo mẫu Phụ lục II và phân loại theo điểm trung bình các yếu tố (') + `<m:oMath>${ommlXBar({ size: 26 })}</m:oMath>` + run(') như sau:'), { align: 'both', raw: true }),
  ]
  for (const s of steps) out += s
  const xBarInline = `<m:oMath>${ommlXBar({ size: 26 })}</m:oMath>`
  const gradeLines = [
    run('• ') + xBarInline + run(' ≤ 1,01: Điều kiện lao động loại I;'),
    run('• 1,01 < ') + xBarInline + run(' ≤ 2,22: Điều kiện lao động loại II;'),
    run('• 2,22 < ') + xBarInline + run(' ≤ 3,37: Điều kiện lao động loại III;'),
    run('• 3,37 < ') + xBarInline + run(' ≤ 4,56: Điều kiện lao động loại IV;'),
    run('• 4,56 < ') + xBarInline + run(' ≤ 5,32: Điều kiện lao động loại V;'),
    run('• ') + xBarInline + run(' > 5,32: Điều kiện lao động loại VI.'),
  ]
  for (const g of gradeLines) out += para(g, { before: 10, after: 20, raw: true })
  out += para('Tiêu chuẩn tham chiếu theo các quy định hiện hành và có kết quả đo như sau (Trang sau):', { italic: true, before: 60, after: 40 })

  return out
}

function buildJobSheet(item, index, project) {
  const { job, check, workers } = item
  const agency = (project.agency || DEFAULT_AGENCY).trim()
  const rules = job.rules || {}
  const lines = check?.lines || []
  const workerMap = new Map((workers || []).map(w => [Number(w.id), w]))
  const repNames = [...new Set(lines.map(l => workerMap.get(Number(l.worker))?.name).filter(Boolean))]
  const area = [job.factory, job.department, job.site].filter(Boolean).join(' – ')
  const desc = (job.description || job.basis || '').trim()

  let out = ''
  out += para(run('Tên cơ quan đề xuất: ', { bold: true }) + run(agency.toUpperCase()), { raw: true, before: 0, after: 40, line: 288, pageBreakBefore: true })
  out += para(run('Tên đơn vị nơi đánh giá: ', { bold: true }) + run((project.company || '').toUpperCase()), { raw: true, before: 20, after: 60, line: 288 })
  out += para('PHIẾU GHI TỔNG HỢP KẾT QUẢ ĐO, ĐÁNH GIÁ ĐIỀU KIỆN LAO ĐỘNG', { align: 'center', bold: true, size: 30, before: 60, after: 60, line: 288 })
  if (job.state !== 'approved') {
    out += para(`(Trạng thái: ${JOB_STATES[job.state] || job.state} · CHƯA PHÊ DUYỆT)`, { align: 'center', italic: true, size: 24, before: 0, after: 40 })
  } else if (!job.result?.identity) {
    out += para('Hồ sơ cũ chưa lưu thông tin đơn vị tại thời điểm duyệt. Đối chiếu với bản đã phát hành.', { italic: true })
  }

  out += para(run(`${index + 1}. Tên nghề, công việc được đánh giá: `, { bold: true, italic: true }) + run(job.name, { bold: true }), { raw: true, before: 40, after: 40, line: 288 })
  out += para(run('Khu vực làm việc: ', { bold: true }) + run(area, { bold: true }), { raw: true, before: 20, after: 40, line: 288 })
  if (repNames.length > 0) {
    out += para(run('Tên NLĐ: ', { bold: true }) + run(repNames.join(', '), { bold: true }), { raw: true, before: 20, after: 40, line: 288 })
  }
  out += para('Mô tả nội dung công việc:', { bold: true, before: 20, after: 20, line: 288 })
  for (const line of desc.split('\n').filter(Boolean)) {
    out += para(line, { align: 'both', before: 20, after: 20, line: 288 })
  }
  out += para('Kết quả đo, đánh giá, phân loại điều kiện lao động:', { bold: true, before: 40, after: 40, line: 288, keepNext: true })

  const cols = [780, 4852, 2988, 1439, 1342, 893, 809, 845]
  const totalW = cols.reduce((a, b) => a + b, 0)
  const grid = cols.map(w => `<w:gridCol w:w="${w}"/>`).join('')

  const headerRow1 =
    '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' +
    cell('STT', cols[0], { align: 'center', bold: true, vMerge: 'restart' }) +
    cell('Yếu tố/ Chỉ tiêu\n(n)', cols[1], { align: 'center', bold: true, vMerge: 'restart' }) +
    cell('Kết quả khảo sát', cols[2] + cols[3], { align: 'center', bold: true, gridSpan: 2 }) +
    cell('Điều chỉnh theo thời gian', cols[4] + cols[5], { align: 'center', bold: true, gridSpan: 2 }) +
    cell('Điểm\n(X)', cols[6], { align: 'center', bold: true, vMerge: 'restart' }) +
    cell('Ghi chú', cols[7], { align: 'center', bold: true, vMerge: 'restart' }) +
    '</w:tr>'

  const headerRow2 =
    '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' +
    cell('', cols[0], { vMerge: 'continue' }) +
    cell('', cols[1], { vMerge: 'continue' }) +
    cell('Kết quả đo', cols[2], { align: 'center', bold: true }) +
    cell('Điểm theo kết quả đo', cols[3], { align: 'center', bold: true }) +
    cell('Thời gian tiếp xúc', cols[4], { align: 'center', bold: true }) +
    cell('Điểm trừ', cols[5], { align: 'center', bold: true }) +
    cell('', cols[6], { vMerge: 'continue' }) +
    cell('', cols[7], { vMerge: 'continue' }) +
    '</w:tr>'

  let rowsXml = headerRow1 + headerRow2
  for (const grp of ['A', 'B', 'C']) {
    const groupLines = lines.filter(l => l.group === grp)
    rowsXml += `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(GROUP_TITLES[grp], totalW, { bold: true, size: 26, gridSpan: 8 })}</w:tr>`
    if (groupLines.length === 0) {
      rowsXml += `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell('Chưa có chỉ tiêu đánh giá trong nhóm này.', totalW, { italic: true, size: 26, gridSpan: 8 })}</w:tr>`
    } else {
      groupLines.forEach((line, idx) => {
        const rule = rules[line.code]
        const indicatorTitle = rule ? `${line.code}. ${rule.name}` : line.code
        const noteText = (line.excluded ? 'Không tính vào n' : '(*)') + (line.sourceMode === 'summary' ? ' · Tổng hợp báo cáo' : '')
        rowsXml +=
          '<w:tr><w:trPr><w:cantSplit/></w:trPr>' +
          cell(String(idx + 1), cols[0], { align: 'center' }) +
          cell(indicatorTitle, cols[1]) +
          cell(lineResultText(line, rule), cols[2]) +
          cell(String(line.base ?? '—'), cols[3], { align: 'center' }) +
          cell(fmtDuration(line.minutes), cols[4], { align: 'center' }) +
          cell(String(line.minus ?? 0), cols[5], { align: 'center' }) +
          cell(String(line.score ?? '—'), cols[6], { align: 'center', bold: true }) +
          cell(noteText, cols[7], { align: 'center', bold: !line.excluded }) +
          '</w:tr>'
      })
    }
  }

  out += `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${BORDERS}${CELL_MAR}</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rowsXml}</w:tbl>`

  const sum = check?.sum ?? '—'
  const counted = factorCount(check)
  const meanText = fmtNum(check.mean)
  const levelText = check?.level ? `Loại ${check.level}` : 'Chưa đủ điều kiện phân loại'

  out += para(
    run('Ghi chú: ', { bold: true, italic: true }) +
      run('(*)', { bold: true, italic: true }) +
      run(' Chỉ tiêu lựa chọn để tính điểm', { italic: true }),
    { raw: true, keepNext: true }
  )
  for (const warning of item.warnings || []) out += para('Lưu ý • ' + warning, { italic: true, keepNext: true })
  out += para(ommlSumX(26) + run(` ${sum}`), { raw: true, keepNext: true })
  out += para(`n = ${counted}`, { keepNext: true })
  out += para(`<m:oMath>${ommlXBar({ size: 26 })}</m:oMath>` + run(` = ${meanText}`), { raw: true, keepNext: true })
  out += para(`Xếp loại: ${levelText}`, { bold: true })

  return out
}

function buildSummarySection(jobs, project) {
  const agency = (project.agency || DEFAULT_AGENCY).trim()
  const dateLine = vnDateLine()

  let out = para('', { before: 0, after: 0, line: 20, size: 2, pageBreakBefore: true })
  out += nationalHeaderBlock(agency, project.report_number, dateLine)
  out += para(run('Tên đơn vị nơi đánh giá: ', { bold: true }) + run((project.company || '').toUpperCase()), { raw: true, before: 100, after: 80 })
  out += para(
    'BẢNG TỔNG HỢP ĐỀ XUẤT PHÂN LOẠI\nNGHỀ, CÔNG VIỆC NẶNG NHỌC, ĐỘC HẠI, NGUY HIỂM VÀ NGHỀ, CÔNG VIỆC ĐẶC BIỆT NẶNG NHỌC, ĐỘC HẠI, NGUY HIỂM',
    { align: 'center', bold: true, size: 30, before: 60, after: 100, keepNext: true }
  )

  const cols = [850, 2550, 2350, 5808, 1100, 1300]
  const totalW = cols.reduce((a, b) => a + b, 0)
  const grid = cols.map(w => `<w:gridCol w:w="${w}"/>`).join('')
  const heads = ['STT', 'Tên nghề, công việc', 'Bộ phận / Đại diện NLĐ', 'Đặc điểm điều kiện lao động', 'Điểm', 'ĐKLĐ đã phân loại']

  let rowsXml =
    '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' +
    heads.map((h, i) => cell(h, cols[i], { align: 'center', bold: true })).join('') +
    '</w:tr>'

  jobs.forEach((item, idx) => {
    const { job, check, workers } = item
    const workerMap = new Map((workers || []).map(w => [Number(w.id), w]))
    const repNames = [...new Set((check?.lines || []).map(l => workerMap.get(Number(l.worker))?.name).filter(Boolean))]
    const who = [job.department, repNames.join(', ')].filter(Boolean).join('\n')
    const chars = (job.characteristics || job.description || job.basis || '—').trim()
    const scoreText = fmtNum(check.mean)
    const levelText = check?.level || JOB_STATES[job.state] || '—'
    rowsXml +=
      '<w:tr><w:trPr><w:cantSplit/></w:trPr>' +
      cell(String(idx + 1), cols[0], { align: 'center' }) +
      cell([job.name, item.reportProject?.company, job.site].filter(Boolean).join('\n'), cols[1], { bold: true }) +
      cell(who || '—', cols[2]) +
      cell(chars, cols[3]) +
      cell(scoreText, cols[4], { align: 'center', bold: true }) +
      cell(levelText, cols[5], { align: 'center', bold: true }) +
      '</w:tr>'
  })

  out += `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${BORDERS}${CELL_MAR}</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rowsXml}</w:tbl>`
  out += para('', { before: 120, after: 40, line: 240 })

  const sigW = Math.floor(totalW / 2)
  const sigLeft =
    para('Người chịu trách nhiệm chuyên môn', { align: 'center', bold: true, before: 120, after: 40 }) +
    para('(Ký và ghi rõ họ tên)', { align: 'center', italic: true, before: 0, after: 720 })
  const sigRight =
    para('Lãnh đạo cơ quan đề xuất', { align: 'center', bold: true, before: 120, after: 40 }) +
    para('(Ký tên và đóng dấu)', { align: 'center', italic: true, before: 0, after: 720 })
  out +=
    `<w:tbl><w:tblPr><w:tblW w:w="${sigW * 2}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${NO_BORDERS}</w:tblPr>` +
    `<w:tblGrid><w:gridCol w:w="${sigW}"/><w:gridCol w:w="${sigW}"/></w:tblGrid>` +
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(sigLeft, sigW, { raw: true })}${cell(sigRight, sigW, { raw: true })}</w:tr></w:tbl>`

  out += para('Ghi chú:', { bold: true, italic: true, underline: true, before: 80, after: 40 })
  out += para('1. Kết quả đo chỉ có giá trị tại thời điểm đo.', { italic: true })
  out += para('2. Đính kèm Công văn phê duyệt năng lực đo kiểm MTLĐ của Sở Y Tế Thành phố HCM.', { italic: true })

  return out
}

function buildHeaderXml(isDraft, scope) {
  const prefix = isDraft ? 'BẢN NHÁP (CHƯA PHÁT HÀNH CHÍNH THỨC) — ' : scope
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="000000"/></w:pBdr><w:spacing w:before="0" w:after="60"/><w:jc w:val="center"/></w:pPr>' +
    run(prefix + 'Báo cáo Phân loại lao động theo Điều kiện lao động (theo Thông tư 03/2025/TT-BLĐTBXH)', { size: 22, bold: isDraft, color: '000000' }) +
    '</w:p></w:hdr>'
  )
}

function buildStylesXml() {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    `${FONT}<w:color w:val="000000"/><w:sz w:val="26"/><w:szCs w:val="26"/>` +
    '</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:before="80" w:after="80" w:line="312" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '</w:styles>'
  )
}

function buildFooterXml(agency) {
  const wLeft = 11458
  const wRight = 2500
  const fRPr = `<w:rPr>${FONT}<w:i/><w:iCs/><w:color w:val="000000"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>`
  const pageField =
    run('Trang ', { size: 22, italic: true, color: '000000' }) +
    `<w:r>${fRPr}<w:fldChar w:fldCharType="begin"/></w:r>` +
    `<w:r>${fRPr}<w:instrText xml:space="preserve"> PAGE \\* MERGEFORMAT </w:instrText></w:r>` +
    `<w:r>${fRPr}<w:fldChar w:fldCharType="separate"/></w:r>` +
    `<w:r>${fRPr}<w:t>1</w:t></w:r>` +
    `<w:r>${fRPr}<w:fldChar w:fldCharType="end"/></w:r>`
  const rightPara = `<w:p><w:pPr><w:spacing w:before="40" w:after="40"/><w:jc w:val="right"/>${fRPr}</w:pPr>${pageField}</w:p>`
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:tbl><w:tblPr><w:tblW w:w="${wLeft + wRight}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="000000"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders></w:tblPr>` +
    `<w:tblGrid><w:gridCol w:w="${wLeft}"/><w:gridCol w:w="${wRight}"/></w:tblGrid>` +
    `<w:tr>${cell(agency.toUpperCase(), wLeft, { size: 22, italic: true })}${cell(rightPara, wRight, { raw: true })}</w:tr></w:tbl>` +
    '</w:ftr>'
  )
}

export async function buildBaoChauWordZip(data) {
  const { project: current = {}, meta = {}, devices = [] } = data || {}
  let scope = ''
  if (data?.approvedOnly) {
    const { total, approved } = data.validation?.counts || {}
    if (!Number.isSafeInteger(total) || !approved || total < approved || approved !== data.jobs?.length ||
        data.jobs.some(({job}) => job.state !== 'approved') ||
        new Set(data.jobs.map(({job}) => job.id)).size !== approved ||
        (total === approved && data.validation.readyForRelease !== true)) {
      throw Error('Danh sách phát hành không khớp kết quả kiểm tra. Hãy tải lại dự án.')
    }
    if (approved < total) scope = `TRÍCH XUẤT ${approved}/${total} HỒ SƠ ĐÃ DUYỆT — `
  }
  const jobs = (data?.jobs || []).map(item => {
    verifySummary(item.check, item.job.state)
    const saved = item.job.state === 'approved' && (item.job.result?.identity || item.identity)
    return {...item, reportProject: saved?.project || current}
  })
  const first = jobs[0]?.reportProject || current
  const mixed = jobs.some(item => ['agency','company','report_number','survey_dates','agency_rep','agency_rep_title',
    'agency_address','agency_phone','company_rep','company_rep_title','company_address'].some(key => item.reportProject[key] !== first[key]))
  const project = mixed ? {agency:'Theo từng phiếu',company:'Theo từng phiếu'} : first
  const agency = (project.agency || DEFAULT_AGENCY).trim()
  const { default: JSZip } = await import('jszip')
  const z = new JSZip()

  z.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' +
      '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
      '</Types>'
  )
  z.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>'
  )
  z.file(
    'word/_rels/document.xml.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rIdHeader1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' +
      '<Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
      '</Relationships>'
  )
  const isDraft = !data?.approvedOnly || jobs.some(item => item.job.state !== 'approved')
  z.file('word/styles.xml', buildStylesXml())
  z.file('word/header1.xml', buildHeaderXml(isDraft, scope))
  z.file('word/footer1.xml', buildFooterXml(agency))

  let body = buildIntroSection(project, project === current ? meta : {}, devices)
  jobs.forEach((item, index) => {
    body += buildJobSheet(item, index, item.reportProject)
  })
  body += buildSummarySection(jobs, project)

  z.file(
    'word/document.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">' +
      '<w:body>' +
      body +
      '<w:sectPr>' +
      '<w:headerReference w:type="default" r:id="rIdHeader1"/>' +
      '<w:footerReference w:type="default" r:id="rIdFooter1"/>' +
      '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape" w:code="9"/>' +
      '<w:pgMar w:top="1170" w:right="1440" w:bottom="1080" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/>' +
      '</w:sectPr>' +
      '</w:body></w:document>'
  )

  return z
}

export async function buildBaoChauWordBlob(data) {
  const z = await buildBaoChauWordZip(data)
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}

export async function downloadBaoChauWord(data) {
  const [{ saveAs }, blob] = await Promise.all([import('file-saver'), buildBaoChauWordBlob(data)])
  const company = String(data?.project?.company || 'DU-AN')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .trim()
  const suffix = !data?.approvedOnly ? '-NHAP' :
    data.jobs.length < data.validation.counts.total ? '-TRICH-XUAT-DA-DUYET' : '-DA-DUYET'
  saveAs(blob, `BC-PLLD-${company}${suffix}.docx`)
}
