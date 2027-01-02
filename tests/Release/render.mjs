import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import JSZip from 'jszip'
import ExcelJS from 'exceljs'
import { buildBaoChauWordBlob } from '../../src/utils/wordTemplate.mjs'
import { buildReport, excel, pdf, word } from '../../src/occupation/reports.js'

const data = JSON.parse(readFileSync(0, 'utf8'))
const n = data.jobs.length
const unzip = async blob => JSZip.loadAsync(await blob.arrayBuffer(), {checkCRC32:true})
const doc = await unzip(await buildBaoChauWordBlob(data))
assert.match(await doc.file('word/header1.xml').async('string'), /BẢN NHÁP/)
const xml = await doc.file('word/document.xml').async('string')
assert.equal(xml.split('PHIẾU GHI TỔNG HỢP KẾT QUẢ ĐO').length - 1, n)
assert.equal(xml.split('CHƯA PHÊ DUYỆT').length - 1, n)
assert.ok(xml.split('<w:pageBreakBefore/>').length > n)
const jobs = data.jobs.map(({job,check})=>({...job,...check}))
const overview = buildReport(6,{...data,...data.jobs[0],jobs})
assert.equal(overview.sections[0].rows.length, n+1)
const summary = await unzip(await word(overview))
assert.match(await summary.file('word/document.xml').async('string'), /BẢN NHÁP/)
const book = new ExcelJS.Workbook()
await book.xlsx.load(await (await excel(overview)).arrayBuffer())
assert.equal(book.worksheets.length, overview.sections.length)
const sheet = book.worksheets[0]
assert.equal(sheet.rowCount, n+overview.description.length+3)
assert.equal(sheet.pageSetup.paperSize,9)
assert.match(sheet.getCell('A4').text,/BẢN NHÁP/)
const bytes = Buffer.from(await (await pdf(overview)).arrayBuffer())
assert.equal(bytes.subarray(0,5).toString(),'%PDF-')
assert.ok(bytes.toString('latin1').split('/Type /Page\n').length > 2)
console.log(n)
