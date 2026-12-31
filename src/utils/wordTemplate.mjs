const JOB_STATES = {
  draft: 'Đang thu thập',
  calculated: 'Đã tính',
  confirmed: 'Đã xác nhận',
  approved: 'Đã phê duyệt',
}

const DEFAULT_AGENCY = 'CÔNG TY TNHH DỊCH VỤ VÀ KỸ THUẬT MÔI TRƯỜNG BẢO CHÂU'
const DEFAULT_AGENCY_REP = 'Ông NGUYỄN VĂN THÀNH'
const DEFAULT_AGENCY_TITLE = 'Giám đốc'
const DEFAULT_AGENCY_ADDRESS = '180/40 Nguyễn Hữu Cảnh, Phường Thạnh Mỹ Tây, Thành phố Hồ Chí Minh, Việt Nam.'
const DEFAULT_AGENCY_PHONE = '0915 549 148'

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

const FONT = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'
const CELL_MAR = '<w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar>'
const BORDERS =
  '<w:tblBorders>' +
  ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
    .map(k => `<w:${k} w:val="single" w:sz="4" w:color="334155"/>`)
    .join('') +
  '</w:tblBorders>'
const NO_BORDERS =
  '<w:tblBorders>' +
  ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="none" w:sz="0" w:color="auto"/>`).join('') +
  '</w:tblBorders>'

function run(text, { size = 24, bold = false, italic = false, underline = false, color = '000000' } = {}) {
  const rPr =
    FONT +
    (bold ? '<w:b/><w:bCs/>' : '') +
    (italic ? '<w:i/><w:iCs/>' : '') +
    (underline ? '<w:u w:val="single"/>' : '') +
    `<w:color w:val="${color}"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`
  const parts = String(text ?? '')
    .split('\n')
    .map(line => `<w:t xml:space="preserve">${xml(line)}</w:t>`)
    .join('<w:br/>')
  return `<w:r><w:rPr>${rPr}</w:rPr>${parts}</w:r>`
}

function para(content, { align = 'left', before = 40, after = 60, line = 276, size = 24, bold = false, italic = false, underline = false, keepNext = false, raw = false } = {}) {
  const pPr =
    `<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>` +
    (align !== 'left' ? `<w:jc w:val="${align}"/>` : '') +
    (keepNext ? '<w:keepNext/>' : '')
  const inner = raw ? content : run(content, { size, bold, italic, underline })
  return `<w:p><w:pPr>${pPr}</w:pPr>${inner}</w:p>`
}

function pageBreak() {
  return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
}

function cell(content, width, { align = 'left', bold = false, italic = false, size = 20, fill = '', gridSpan = 1, vMerge = '', raw = false } = {}) {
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
        : para(content, { align, before: 20, after: 20, line: 240, size, bold, italic })
  return `<w:tc><w:tcPr>${tcPr}</w:tcPr>${inner}</w:tc>`
}

function fmtVi(n, decimals = 2) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return Number(n).toLocaleString('vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

function fmtNum(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 4 })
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
  const wLeft = 4454
  const wRight = 4900
  const leftContent =
    para(agency.toUpperCase(), { align: 'center', size: 22, bold: true, before: 0, after: 40, line: 240 }) +
    para(`Số: ${reportNumber || '…… /PLLD - BCE'}`, { align: 'center', size: 22, before: 40, after: 40, line: 240 })
  const rightContent =
    para('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { align: 'center', size: 22, bold: true, before: 0, after: 20, line: 240 }) +
    para('Độc lập – Tự do – Hạnh phúc', { align: 'center', size: 22, bold: true, underline: true, before: 0, after: 60, line: 240 }) +
    para(dateLine, { align: 'center', size: 22, italic: true, before: 40, after: 40, line: 240 })
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="${wLeft + wRight}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${NO_BORDERS}</w:tblPr>` +
    `<w:tblGrid><w:gridCol w:w="${wLeft}"/><w:gridCol w:w="${wRight}"/></w:tblGrid>` +
    `<w:tr>${cell(leftContent, wLeft, { raw: true })}${cell(rightContent, wRight, { raw: true })}</w:tr></w:tbl>`
  )
}

function buildIntroSection(project, meta, devices) {
  const agency = (project.agency || DEFAULT_AGENCY).trim()
  const agencyRep = (project.agency_rep || DEFAULT_AGENCY_REP).trim()
  const agencyTitle = (project.agency_rep_title || DEFAULT_AGENCY_TITLE).trim()
  const agencyAddress = (project.agency_address || DEFAULT_AGENCY_ADDRESS).trim()
  const agencyPhone = (project.agency_phone || DEFAULT_AGENCY_PHONE).trim()
  const now = new Date()
  const dateLine = `Thành phố Hồ Chí Minh, ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`

  let out = nationalHeaderBlock(agency, project.report_number, dateLine)
  out += para('Căn cứ Bộ luật Lao động 2019 số 45/2019/QH14; Luật An toàn Vệ sinh Lao động 2015.', { italic: true, size: 24, before: 120, after: 40 })
  out += para('Căn cứ Thông tư số 03/2025/TT-BLĐTBXH ngày 11 tháng 02 năm 2025 của Bộ Lao động - Thương binh và Xã hội.', { italic: true, size: 24, before: 20, after: 100 })

  out += para(agency.toUpperCase(), { bold: true, size: 24, before: 80, after: 40 })
  out += para(
    run('Người đại diện: ', { bold: true }) +
      run(agencyRep) +
      run('          Chức vụ: ', { bold: true }) +
      run(agencyTitle),
    { raw: true, before: 20, after: 40 }
  )
  out += para(run('Địa chỉ: ', { bold: true }) + run(agencyAddress), { raw: true, before: 20, after: 40 })
  out += para(run('Điện thoại: ', { bold: true }) + run(agencyPhone), { raw: true, before: 20, after: 80 })

  out += para('đã tiến hành phân loại lao động theo điều kiện lao động tại:', { italic: true, before: 40, after: 60 })
  out += para((project.company || '').toUpperCase(), { bold: true, size: 24, before: 40, after: 40 })
  if (project.company_rep) {
    out += para(
      run('Người đại diện: ', { bold: true }) +
        run(project.company_rep) +
        (project.company_rep_title ? run('          Chức vụ: ', { bold: true }) + run(project.company_rep_title) : ''),
      { raw: true, before: 20, after: 40 }
    )
  }
  if (project.company_address) {
    out += para(run('Địa chỉ: ', { bold: true }) + run(project.company_address), { raw: true, before: 20, after: 40 })
  }
  out += para(run('Ngày thực hiện: ', { bold: true }) + run(formatSurveyDates(project, meta)), { raw: true, before: 20, after: 100 })

  out += para('1. Phương pháp đo, lấy mẫu:', { bold: true, before: 100, after: 40, keepNext: true })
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
  for (const m of methods) out += para(m, { align: 'both', before: 20, after: 40 })

  out += para('2. Thiết bị đo, tiêu chuẩn áp dụng đánh giá:', { bold: true, before: 100, after: 40, keepNext: true })
  const standardDevices = [
    ['2.1. Vi khí hậu (QCVN 26:2016/BYT):', '- Máy đo vi khí hậu đa chỉ tiêu, Hãng sản xuất TSI – Mỹ.'],
    ['2.2. Tiếng ồn tương đương (QCVN 24:2016/BYT):', '- Máy đo tiếng ồn có phân tích dải tần Class 2, Hãng sản xuất Casella – Anh.'],
    ['2.3. Bụi toàn phần (QCVN 02:2019/BYT):', '- Xác định nồng độ bụi hô hấp, toàn phần trong không khí bằng máy lấy mẫu bụi và giấy lọc chuyên dụng.'],
    ['2.4. Các yếu tố tác động về tâm sinh lý lao động (TQKT - SKNN & MT 2015):', '- Máy đo huyết áp, đồng hồ bấm giờ, bảng kiểm theo TT 03/2025/TT-BLĐTBXH, phần mềm kiểm tra trí nhớ và phần mềm test phản xạ thị – thính vận động.'],
    ['2.5. Các yếu tố đánh giá về Ecgônômi - tổ chức lao động (TQKT - SKNN & MT 2015):', '- Đồng hồ bấm giờ, thước đo góc, thước dây, máy ảnh, bảng kiểm theo TT 03/2025/TT-BLĐTBXH.'],
  ]
  for (const [heading, detail] of standardDevices) {
    out += para(heading, { bold: true, before: 40, after: 20, keepNext: true })
    out += para(detail, { align: 'both', before: 10, after: 40 })
  }
  if (Array.isArray(devices) && devices.length > 0) {
    out += para('2.6. Danh mục thiết bị hiệu chuẩn sử dụng trong đợt khảo sát:', { bold: true, before: 40, after: 20, keepNext: true })
    for (const d of devices) {
      const parts = [d.code, d.name, d.serial ? `Serial: ${d.serial}` : '', d.validUntil ? `Hiệu lực HC: ${d.validUntil}` : ''].filter(Boolean)
      out += para(`- ${parts.join(' · ')}`, { before: 10, after: 20 })
    }
  }

  out += para('3. Cơ sở khoa học để tiến hành khảo sát đánh giá:', { bold: true, before: 100, after: 40, keepNext: true })
  out += para('3.1. Phân loại điều kiện lao động:', { bold: true, before: 40, after: 20, keepNext: true })
  out += para('- Nghề, công việc đặc biệt nặng nhọc, độc hại, nguy hiểm là nghề, công việc có điều kiện lao động được xếp loại V, VI.', { align: 'both', before: 10, after: 30 })
  out += para('- Nghề, công việc nặng nhọc, độc hại, nguy hiểm là nghề, công việc có điều kiện lao động được xếp loại IV.', { align: 'both', before: 10, after: 30 })
  out += para('- Nghề, công việc không nặng nhọc, không độc hại, không nguy hiểm là nghề, công việc có điều kiện lao động được xếp loại I, II, III.', { align: 'both', before: 10, after: 40 })

  out += para('3.2. Xác định điều kiện lao động:', { bold: true, before: 40, after: 20, keepNext: true })
  const steps = [
    'Bước 1: Xác định các yếu tố có tác động sinh học đến người lao động trong hệ thống chỉ tiêu về điều kiện lao động quy định tại Phụ lục I ban hành kèm theo Thông tư 03/2025/TT-BLĐTBXH.',
    'Bước 2: Lựa chọn ít nhất 06 (sáu) yếu tố đặc trưng tương ứng với mỗi nghề, công việc. Các yếu tố này phải bảo đảm phản ánh đủ 3 nhóm yếu tố trong hệ thống chỉ tiêu về điều kiện lao động quy định tại Phụ lục I.',
    'Bước 3: Chọn 01 (một) chỉ tiêu đối với mỗi yếu tố đặc trưng đã chọn để tiến hành đánh giá và cho điểm theo thang điểm 6. Thời gian tiếp xúc dưới 50% thời gian ca làm việc thì hạ xuống 01 điểm (đối với hóa chất độc, điện từ trường, rung, ồn, bức xạ ion hóa, thay đổi áp suất, yếu tố gây bệnh truyền nhiễm thì hạ 01 điểm khi dưới 25% thời gian ca).',
    'Bước 4: Tính điểm trung bình các yếu tố theo công thức: X̄ = (X₁ + X₂ + … + Xₙ) / n (trong đó n ≥ 6 là số lượng yếu tố đã đánh giá).',
    'Bước 5: Tổng hợp kết quả vào phiếu theo mẫu Phụ lục II và phân loại theo điểm trung bình X̄:',
  ]
  for (const s of steps) out += para(s, { align: 'both', before: 20, after: 40 })
  const gradeLines = [
    '• X̄ ≤ 1,01: Điều kiện lao động loại I;',
    '• 1,01 < X̄ ≤ 2,22: Điều kiện lao động loại II;',
    '• 2,22 < X̄ ≤ 3,37: Điều kiện lao động loại III;',
    '• 3,37 < X̄ ≤ 4,56: Điều kiện lao động loại IV;',
    '• 4,56 < X̄ ≤ 5,32: Điều kiện lao động loại V;',
    '• X̄ > 5,32: Điều kiện lao động loại VI.',
  ]
  for (const g of gradeLines) out += para(g, { before: 10, after: 20 })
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

  let out = pageBreak()
  out += para(run('Tên cơ quan đề xuất: ', { bold: true, size: 22 }) + run(agency.toUpperCase(), { bold: true, size: 22 }), { raw: true, before: 0, after: 20 })
  out += para(run('Tên đơn vị nơi đánh giá: ', { bold: true, size: 22 }) + run((project.company || '').toUpperCase(), { bold: true, size: 22 }), { raw: true, before: 0, after: 80 })
  out += para('PHIẾU GHI TỔNG HỢP KẾT QUẢ ĐO, ĐÁNH GIÁ ĐIỀU KIỆN LAO ĐỘNG', { align: 'center', bold: true, size: 26, before: 60, after: 40 })
  if (job.state !== 'approved') {
    out += para(`(Trạng thái: ${JOB_STATES[job.state] || job.state} · CHƯA PHÊ DUYỆT)`, { align: 'center', italic: true, size: 20, before: 0, after: 60 })
  }

  out += para(run(`${index + 1}. Tên nghề, công việc được đánh giá: `, { bold: true }) + run(job.name, { bold: true }), { raw: true, before: 40, after: 30 })
  out += para(run('Khu vực làm việc: ', { bold: true }) + run(area), { raw: true, before: 10, after: 30 })
  if (repNames.length > 0) {
    out += para(run('Người lao động đại diện: ', { bold: true }) + run(repNames.join(', ')), { raw: true, before: 10, after: 30 })
  }
  out += para('Mô tả nội dung công việc:', { bold: true, before: 30, after: 20 })
  for (const line of desc.split('\n').filter(Boolean)) {
    out += para(line, { align: 'both', before: 10, after: 20 })
  }
  out += para('Kết quả đo, đánh giá, phân loại điều kiện lao động:', { bold: true, before: 50, after: 40, keepNext: true })

  const cols = [520, 2600, 2254, 780, 900, 700, 750, 850]
  const totalW = cols.reduce((a, b) => a + b, 0)
  const grid = cols.map(w => `<w:gridCol w:w="${w}"/>`).join('')

  const headerRow1 =
    '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' +
    cell('STT', cols[0], { align: 'center', bold: true, fill: 'FFFF00', vMerge: 'restart' }) +
    cell('Yếu tố/ Chỉ tiêu\n(n)', cols[1], { align: 'center', bold: true, fill: 'FFFF00', vMerge: 'restart' }) +
    cell('Kết quả khảo sát', cols[2] + cols[3], { align: 'center', bold: true, fill: 'FFFF00', gridSpan: 2 }) +
    cell('Điều chỉnh theo thời gian', cols[4] + cols[5], { align: 'center', bold: true, fill: 'FFFF00', gridSpan: 2 }) +
    cell('Điểm\n(X)', cols[6], { align: 'center', bold: true, fill: 'FFFF00', vMerge: 'restart' }) +
    cell('Ghi chú', cols[7], { align: 'center', bold: true, fill: 'FFFF00', vMerge: 'restart' }) +
    '</w:tr>'

  const headerRow2 =
    '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' +
    cell('', cols[0], { fill: 'FFFF00', vMerge: 'continue' }) +
    cell('', cols[1], { fill: 'FFFF00', vMerge: 'continue' }) +
    cell('Kết quả đo', cols[2], { align: 'center', bold: true, fill: 'FFFF00' }) +
    cell('Điểm theo kết quả đo', cols[3], { align: 'center', bold: true, fill: 'FFFF00' }) +
    cell('Thời gian tiếp xúc', cols[4], { align: 'center', bold: true, fill: 'FFFF00' }) +
    cell('Điểm trừ', cols[5], { align: 'center', bold: true, fill: 'FFFF00' }) +
    cell('', cols[6], { fill: 'FFFF00', vMerge: 'continue' }) +
    cell('', cols[7], { fill: 'FFFF00', vMerge: 'continue' }) +
    '</w:tr>'

  let rowsXml = headerRow1 + headerRow2
  for (const grp of ['A', 'B', 'C']) {
    const groupLines = lines.filter(l => l.group === grp)
    rowsXml += `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(GROUP_TITLES[grp], totalW, { bold: true, size: 20, fill: 'F1F5F9', gridSpan: 8 })}</w:tr>`
    if (groupLines.length === 0) {
      rowsXml += `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell('Chưa có chỉ tiêu đánh giá trong nhóm này.', totalW, { italic: true, size: 20, gridSpan: 8 })}</w:tr>`
    } else {
      groupLines.forEach((line, idx) => {
        const rule = rules[line.code]
        const indicatorTitle = rule ? `${line.code}. ${rule.name}` : line.code
        const noteText = line.excluded ? 'Không tính TB' : '(*)'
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
  const counted = check?.counted ?? lines.filter(l => !l.excluded).length
  const meanText = check?.mean != null ? fmtVi(check.mean, 2) : '—'
  const levelText = check?.level ? `Loại ${check.level}` : 'Chưa đủ điều kiện phân loại'

  out += para('❖ Ghi chú: (*) Chỉ tiêu lựa chọn để tính điểm', { italic: true, size: 22, before: 80, after: 40 })
  out += para(`∑ X₁→ₙ = ${sum}`, { bold: true, size: 22, before: 20, after: 20 })
  out += para(`n = ${counted}`, { bold: true, size: 22, before: 10, after: 20 })
  out += para(`X̄ = ${meanText}`, { bold: true, size: 22, before: 10, after: 20 })
  out += para(`Xếp loại: ${levelText}`, { bold: true, size: 24, before: 20, after: 40 })

  return out
}

function buildSummarySection(jobs, project) {
  const agency = (project.agency || DEFAULT_AGENCY).trim()
  const now = new Date()
  const dateLine = `Thành phố Hồ Chí Minh, ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`

  let out = pageBreak()
  out += nationalHeaderBlock(agency, project.report_number, dateLine)
  out += para(run('Tên đơn vị nơi đánh giá: ', { bold: true, size: 22 }) + run((project.company || '').toUpperCase(), { bold: true, size: 22 }), { raw: true, before: 100, after: 60 })
  out += para(
    'BẢNG TỔNG HỢP ĐỀ XUẤT PHÂN LOẠI\nNGHỀ, CÔNG VIỆC NẶNG NHỌC, ĐỘC HẠI, NGUY HIỂM VÀ NGHỀ, CÔNG VIỆC ĐẶC BIỆT NẶNG NHỌC, ĐỘC HẠI, NGUY HIỂM',
    { align: 'center', bold: true, size: 24, before: 40, after: 100, keepNext: true }
  )

  const cols = [550, 1750, 1550, 3554, 900, 1050]
  const totalW = cols.reduce((a, b) => a + b, 0)
  const grid = cols.map(w => `<w:gridCol w:w="${w}"/>`).join('')
  const heads = ['STT', 'Tên nghề, công việc', 'Bộ phận / Đại diện NLĐ', 'Đặc điểm điều kiện lao động', 'Điểm', 'ĐKLĐ đã phân loại']

  let rowsXml =
    '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' +
    heads.map((h, i) => cell(h, cols[i], { align: 'center', bold: true, fill: 'FFFF00' })).join('') +
    '</w:tr>'

  jobs.forEach((item, idx) => {
    const { job, check, workers } = item
    const workerMap = new Map((workers || []).map(w => [Number(w.id), w]))
    const repNames = [...new Set((check?.lines || []).map(l => workerMap.get(Number(l.worker))?.name).filter(Boolean))]
    const who = [job.department, repNames.join(', ')].filter(Boolean).join('\n')
    const chars = (job.characteristics || job.description || job.basis || '—').trim()
    const scoreText = check?.mean != null ? fmtVi(check.mean, 2) : '—'
    const levelText = check?.level || JOB_STATES[job.state] || '—'
    rowsXml +=
      '<w:tr><w:trPr><w:cantSplit/></w:trPr>' +
      cell(String(idx + 1), cols[0], { align: 'center' }) +
      cell(job.name, cols[1], { bold: true }) +
      cell(who || '—', cols[2]) +
      cell(chars, cols[3]) +
      cell(scoreText, cols[4], { align: 'center', bold: true }) +
      cell(levelText, cols[5], { align: 'center', bold: true }) +
      '</w:tr>'
  })

  out += `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${BORDERS}${CELL_MAR}</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rowsXml}</w:tbl>`

  const sigW = Math.floor(totalW / 2)
  const sigLeft =
    para('Người chịu trách nhiệm chuyên môn', { align: 'center', bold: true, size: 22, before: 160, after: 20 }) +
    para('(Ký và ghi rõ họ tên)', { align: 'center', italic: true, size: 20, before: 0, after: 720 })
  const sigRight =
    para('Lãnh đạo cơ quan đề xuất', { align: 'center', bold: true, size: 22, before: 160, after: 20 }) +
    para('(Ký tên và đóng dấu)', { align: 'center', italic: true, size: 20, before: 0, after: 720 })
  out +=
    `<w:tbl><w:tblPr><w:tblW w:w="${sigW * 2}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${NO_BORDERS}</w:tblPr>` +
    `<w:tblGrid><w:gridCol w:w="${sigW}"/><w:gridCol w:w="${sigW}"/></w:tblGrid>` +
    `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(sigLeft, sigW, { raw: true })}${cell(sigRight, sigW, { raw: true })}</w:tr></w:tbl>`

  out += para('Ghi chú:', { bold: true, italic: true, size: 20, before: 80, after: 20 })
  out += para('1. Kết quả đo chỉ có giá trị tại thời điểm đo.', { italic: true, size: 20, before: 10, after: 20 })
  out += para('2. Đính kèm Công văn phê duyệt năng lực đo kiểm MTLĐ của Sở Y Tế Thành phố HCM.', { italic: true, size: 20, before: 10, after: 20 })

  return out
}

function buildHeaderXml() {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="4" w:color="64748B"/></w:pBdr><w:spacing w:before="0" w:after="60"/></w:pPr>' +
    run('Báo cáo Phân loại lao động theo Điều kiện lao động (theo Thông tư 03/2025/TT-BLĐTBXH)', { size: 18, italic: true, color: '334155' }) +
    '</w:p></w:hdr>'
  )
}

function buildFooterXml(agency) {
  const wLeft = 7200
  const wRight = 2154
  const pageField =
    run('Trang ', { size: 18, color: '334155' }) +
    `<w:fldSimple w:instr="PAGE"><w:r><w:rPr>${FONT}<w:color w:val="334155"/><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>`
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:tbl><w:tblPr><w:tblW w:w="${wLeft + wRight}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="64748B"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders></w:tblPr>` +
    `<w:tblGrid><w:gridCol w:w="${wLeft}"/><w:gridCol w:w="${wRight}"/></w:tblGrid>` +
    `<w:tr>${cell(agency.toUpperCase(), wLeft, { size: 18 })}${cell(para(pageField, { align: 'right', before: 20, after: 20, raw: true }), wRight, { raw: true })}</w:tr></w:tbl>` +
    '</w:ftr>'
  )
}

export async function buildBaoChauWordZip(data) {
  const { project = {}, meta = {}, devices = [], jobs = [] } = data || {}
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
      '<Relationship Id="rIdHeader1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' +
      '<Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
      '</Relationships>'
  )
  z.file('word/header1.xml', buildHeaderXml())
  z.file('word/footer1.xml', buildFooterXml(agency))

  let body = buildIntroSection(project, meta, devices)
  jobs.forEach((item, index) => {
    body += buildJobSheet(item, index, project)
  })
  body += buildSummarySection(jobs, project)

  z.file(
    'word/document.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<w:body>' +
      body +
      '<w:sectPr>' +
      '<w:headerReference w:type="default" r:id="rIdHeader1"/>' +
      '<w:footerReference w:type="default" r:id="rIdFooter1"/>' +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1418" w:header="567" w:footer="567" w:gutter="0"/>' +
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
  const suffix = data?.approvedOnly ? '-DA-DUYET' : ''
  saveAs(blob, `BC-PLLD-${company}${suffix}.docx`)
}
