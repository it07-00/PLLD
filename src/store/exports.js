import { LOGO_BASE64 } from './logo'
import { excelIdentity, compareExcelRecords } from '../utils/records.mjs'
import { vietnamDateTime } from '../utils/datetime.mjs'

export function downloadJSON(value, filename) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function exportExcel(records) {
  try {
    const ExcelJS = (await import('exceljs')).default
    const { saveAs } = await import('file-saver')


    const data = [...records].sort(compareExcelRecords)
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('KẾT QUẢ')

    const imageId = workbook.addImage({
      base64: 'data:image/png;base64,' + LOGO_BASE64,
      extension: 'png',
    })

    sheet.mergeCells('B2:B6')
    sheet.addImage(imageId, {
      tl: { col: 1.1, row: 1.1 }, // Column B, Row 2 (index 1)
      ext: { width: 100, height: 100 }
    })

    sheet.mergeCells('C2:J6')
    const infoCell = sheet.getCell('C2')
    infoCell.value = {
      richText: [
        { font: { name: 'Times New Roman', bold: true, size: 14 }, text: 'CÔNG TY TNHH DỊCH VỤ VÀ KỸ THUẬT MÔI TRƯỜNG BẢO CHÂU\n' },
        { font: { name: 'Times New Roman', size: 13 }, text: 'Đ/c: 180/40 Nguyễn Hữu Cảnh, Phường Thạnh Mỹ Tây, Thành phố Hồ Chí Minh, Việt Nam\n' },
        { font: { name: 'Times New Roman', size: 13 }, text: 'Tel: +84 915 449 148\n' },
        { font: { name: 'Times New Roman', size: 13 }, text: 'Email: info@baochauenvir.com' }
      ]
    }
    infoCell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true }

    sheet.mergeCells('A8:V8')
    const titleCell = sheet.getCell('A8')
    titleCell.value = 'KẾT QUẢ BÀI TEST'
    sheet.getRow(8).height = 38
    titleCell.font = { name: 'Times New Roman', bold: true, size: 15, color: { argb: 'FF000000' } }
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } }
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' }

    const headers = [
      'STT', 'Họ và tên', 'Chức danh', 'Ngày test', 'Tuổi', 'Giới',
      'Thâm niên ', 'Trình độ văn hoá', 'Bộ phận làm việc', 'Thời điểm test',
      'Lần 1', 'Lần 2', 'Lần 3', 'Lần 4', 'Lần 5', 'Lần 6', 'Lần 7', 'Lần 8', 'Lần 9', 'Lần 10',
      'Kết quả trung bình (ms)', 'Tên công ty'
    ]

    // Format header row (Row 10)
    const headerRow = sheet.getRow(10)
    headerRow.values = headers
    headerRow.font = { name: 'Times New Roman', bold: true, size: 11, color: { argb: 'FF000000' } }
    headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    headerRow.height = 64
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFFF00' }
      }
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      }
    })

    const mergeData = []
    let currentRow = 11

    data.forEach((r, idx) => {
      const startRow = currentRow
      const baseInfo = [
        r.worker.code, r.worker.name, r.worker.position || '', r.date, r.worker.age,
        r.worker.gender === 'female' ? 'Nữ' : 'Nam',
        r.worker.seniority, r.worker.education, r.worker.unit, ''
      ]

      // Apply the same styling to every exported column.
      const styleRow = (row) => {
        row.height = 24
        for (let i = 1; i <= headers.length; i++) {
          const cell = row.getCell(i)
          cell.font = { name: 'Times New Roman', size: 11, color: { argb: 'FF000000' } }
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          }
          // Alignments
          if (i === 2 || i === 3 || i === 8 || i === 9 || i === 10 || i === 22) {
            cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true }
          } else {
            cell.alignment = { vertical: 'middle', horizontal: 'center' }
          }
        }
      }

      if (r.tests.visual) {
        const vRounds = r.tests.visual.rounds || []
        const vAvg = r.tests.visual.avg || 0
        const vArr = Array.from({length: 10}, (_, i) => vRounds[i] !== undefined ? vRounds[i] : '')
        const vRow = sheet.getRow(currentRow++)
        vRow.values = [...baseInfo, ...vArr, vAvg, r.worker.companyName || '']
        vRow.getCell(10).value = `Phản xạ thị vận động - ${r.worker.timeline}`
        styleRow(vRow)
      }

      if (r.tests.sound) {
        const sRounds = r.tests.sound.rounds || []
        const sAvg = r.tests.sound.avg || 0
        const sArr = Array.from({length: 10}, (_, i) => sRounds[i] !== undefined ? sRounds[i] : '')
        const sRow = sheet.getRow(currentRow++)
        sRow.values = [...baseInfo, ...sArr, sAvg, r.worker.companyName || '']
        sRow.getCell(10).value = `Phản xạ thính vận động - ${r.worker.timeline}`
        styleRow(sRow)
      }

      if (r.tests.memory) {
        const mScore = r.tests.memory.score || 0
        const mArr = [mScore, '', '', '', '', '', '', '', '', '']
        const mRow = sheet.getRow(currentRow++)
        mRow.values = [...baseInfo, ...mArr, '', r.worker.companyName || '']
        mRow.getCell(10).value = `Trí nhớ - ${r.worker.timeline}`
        styleRow(mRow)
      }

      const endRow = currentRow - 1
      if (endRow >= startRow) {
        mergeData.push({ identity: excelIdentity(r), start: startRow, end: endRow })
      }
    })

    // Perform Vertical Merging for identical workers
    const finalMergeGroups = []
    if (mergeData.length > 0) {
      let currentGroup = { ...mergeData[0] }
      for (let i = 1; i < mergeData.length; i++) {
        if (mergeData[i].identity === currentGroup.identity) {
          currentGroup.end = mergeData[i].end
        } else {
          finalMergeGroups.push(currentGroup)
          currentGroup = { ...mergeData[i] }
        }
      }
      finalMergeGroups.push(currentGroup)
    }

    finalMergeGroups.forEach(g => {
      if (g.start < g.end) {
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 22].forEach(col => {
          sheet.mergeCells(g.start, col, g.end, col)
        })
      }
    })

    // Set optimized Column Widths (1-based)
    sheet.getColumn(1).width = 6    // STT
    sheet.getColumn(2).width = 24   // Họ tên
    sheet.getColumn(3).width = 18   // Chức danh
    sheet.getColumn(4).width = 13   // Ngày
    sheet.getColumn(5).width = 7    // Tuổi
    sheet.getColumn(6).width = 7    // Giới
    sheet.getColumn(7).width = 9    // Thâm niên
    sheet.getColumn(8).width = 15   // Học vấn (wrap)
    sheet.getColumn(9).width = 16   // Bộ phận (wrap)
    sheet.getColumn(10).width = 24  // Thời điểm test
    for (let i = 11; i <= 20; i++) {
      sheet.getColumn(i).width = 8  // Lần 1-10
    }
    sheet.getColumn(21).width = 14  // Avg
    sheet.getColumn(22).width = 30  // Tên công ty

    sheet.views = [{ state: 'frozen', ySplit: 10, xSplit: 2 }]
    sheet.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '10:10' }
    const summary = workbook.addWorksheet('TỔNG HỢP', { views: [{ state: 'frozen', ySplit: 1 }] })
    summary.columns = ['STT', 'Họ tên', 'Công ty', 'Đơn vị', 'Ngày', 'Giờ', 'Thời điểm', 'Thính (ms)', 'Thị (ms)', 'Trí nhớ / 6', 'Xếp loại'].map((header, i) => ({
      header, width: [10, 28, 36, 22, 15, 11, 16, 15, 15, 15, 18][i],
    }))
    for (const { worker, tests, date, time, overall } of data) {
      const sRow = summary.addRow([worker.code, worker.name, worker.companyName, worker.unit, date, time, worker.timeline,
        tests.sound?.avg, tests.visual?.avg, tests.memory?.score, overall?.rank])
      sRow.height = 24
      sRow.font = { name: 'Times New Roman', size: 11, color: { argb: 'FF000000' } }
      sRow.alignment = { vertical: 'middle', wrapText: true }
      sRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        if (colNumber <= 11) {
          cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }
        }
      })
    }
    summary.autoFilter = 'A1:K1'
    const sumHeader = summary.getRow(1)
    sumHeader.font = { name: 'Times New Roman', bold: true, size: 11, color: { argb: 'FF000000' } }
    sumHeader.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    sumHeader.height = 30
    sumHeader.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } }
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }
    })
    summary.getColumn(8).numFmt = summary.getColumn(9).numFmt = '0.0'
    const buffer = await workbook.xlsx.writeBuffer()
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const dateStr = vietnamDateTime().date.split('-').reverse().join('-')
    saveAs(blob, `KẾT QUẢ PHÂN LOẠI LAO ĐỘNG ${dateStr}.xlsx`)
  } catch (err) {
    throw new Error('Không thể xuất Excel. ' + err.message, { cause: err })
  }
}
