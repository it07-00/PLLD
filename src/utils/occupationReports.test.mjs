import assert from 'node:assert/strict'
import test from 'node:test'
import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import { buildReport, excel, word } from '../occupation/reports.js'

test('the classification sheet retains the source value and internal decision in both formats', async () => {
  const line = {code:'12.1', group:'B', value:85.5, base:4, minus:0, score:4, minutes:480, worker:1,
    decision:{scope:'case'}, formula:'Duyệt nội bộ · Biên bản QA-12'}
  const report = buildReport(5, {job:{state:'draft', result:{}, rules:{'12.1':{type:'number',name:'Nhịp tim',unit:'nhịp/phút'}}},
    workers:[], project:{}, check:{lines:[line],errors:[],sum:4,mean:null,level:null}})
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(await (await excel(report)).arrayBuffer())
  const zip = await JSZip.loadAsync(await (await word(report)).arrayBuffer())
  for (const output of [await zip.file('word/document.xml').async('string'), JSON.stringify(workbook.worksheets.map(s=>s.getSheetValues()))]) {
    assert.match(output, /85,5 nhịp/)
    assert.match(output, /Biên bản QA-12/)
  }
})

test('Excel and Word preserve approved readings and do not turn choice scores into measurements', async () => {
  const rules = {}
  const measures = []
  for (const [code, unit, value, label] of [['1.1.2','°C',4,'Ngoài trời'],['9','mSv/năm',6,'Trực tiếp']]) {
    const bands = Array(6).fill('')
    bands[value-1] = label
    rules[code] = {type:'choice',code,unit,bands,name:label}
    measures.push({id:value,code,payload:{pick:1,values:Array(3).fill(value),times:['A','B','C']}})
  }
  const report = buildReport(1, {job:{rules,state:'approved'},measures,project:{},workers:[],check:{lines:[]}})
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(await (await excel(report)).arrayBuffer())
  const zip = await JSZip.loadAsync(await (await word(report)).arrayBuffer())
  const xml = await zip.file('word/document.xml').async('string')
  for (const output of [xml,JSON.stringify(workbook.worksheets[0].getSheetValues())]) {
    assert.doesNotMatch(output,/4 °C|6 mSv/)
    assert.match(output,/C · Ngoài trời/)
    assert.match(output,/A · Trực tiếp/)
  }
})

test('archived surveys retain original values even without a separate approved score', () => {
  const rule = {code:'15.2',type:'decrease',group:'B',name:'Trí nhớ',unit:'%'}
  const worker = {id:1, payload:{answers:{'15.2':{value:5,end:'4,5'}}},
    inspection:{answers:{'15.2':{status:'recorded'}}}}
  const lines=['1.1.1a','5','11','12.1','13','14.1','17.2','21.2','22.2'].map((code,i) => ({
    code,group:i<2?'A':i<7?'B':'C',base:i<2?3:2,minus:0,score:i<2?3:2,
  }))
  const report=buildReport(10,{project:{},job:{state:'approved',rules:{'15.2':rule}},
    workers:[worker],exposures:[],check:{lines,sum:20,counted:9,mean:20/9,level:'III'}})
  assert.match(report.sections[0].rows[1][2],/5 → 4,5/)
  assert.equal(report.sections[1].rows[1][3],'2,22222')
})
