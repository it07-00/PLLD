import assert from 'node:assert/strict'
import test from 'node:test'
import { observationValue, verifySummary } from './observation.mjs'
import { representative, readingText, averageLabel, matchesStandard } from './environment.mjs'

test('three equivalent periods use energy for noise and an arithmetic mean for temperature or concentration', () => {
  const row = {code:'5',pick:'avg',values:['80','80','90']}
  assert.ok(Math.abs(representative(row)-86.02059991328)<1e-9)
  assert.equal(representative({...row,code:'1.1.1a',values:['25,6','25,7','25,8']}),25.7)
  assert.equal(representative({...row,code:'4',values:['0,453','0,454','0,455']}),0.454)
  assert.equal(averageLabel('5','converted'),'')
  assert.equal(averageLabel('7.1','raw'),'')
  const gas = {code:'3',readingMode:'raw',pick:'1',values:['KPH','0','0']}
  assert.match(readingText({code:'3'},gas),/KPH · 0 điểm/)
  assert.equal(representative({...gas,pick:'avg'}),null)
  assert.ok(matchesStandard({id:'qd-218-TWA'},'MEK'))
  assert.ok(matchesStandard({id:'chem-12-TWA'},'CO2'))
})
test('B and C input from observations validates counts, units and duration', () => {
  assert.equal(observationValue('14.3',{affected:2,sample:8}),25)
  assert.equal(observationValue('14.4',{affected:3,sample:2}),'')
  assert.equal(observationValue('16.1',{requiredLux:300,measuredLux:'249,5'}),50.5)
  assert.equal(observationValue('19.1',{events:10,elapsed:300}),30)
  assert.equal(observationValue('20.2',{events:250,elapsed:15}),1000)
  assert.equal(observationValue('18',{events:2,elapsed:0}),'')
})
function scoreLines(scores) {
  return scores.map((score,i) => ({
    code: ['1.1.1a','5','11','12.1','15.2','21.2','22.2'][i],
    group: i < 2 ? 'A' : i < 5 ? 'B' : 'C', base:score, minus:0, score,
  }))
}
test('Thermtrol sheet 139 and Kim Thanh exclude unselected measurements from the denominator', () => {
  const data = {sum:16, counted:6, mean:16/6, level:'III', lines:scoreLines([2,5,2,1,4,2])}
  verifySummary(data)
  assert.throws(()=>verifySummary({...data,mean:3.67}))
  assert.throws(()=>verifySummary({...data,counted:7}))
  verifySummary({sum:21,counted:7,mean:3,level:'III',lines:[...scoreLines([3,5,5,2,2,2,2]),{code:'4',group:'A',base:0,minus:0,score:0,excluded:true}]})
})
test('export rejects conflicting grade, factor, group, adjustment and incomplete totals', () => {
  const data = {sum:18, mean:3, level:'III', lines:scoreLines([3,3,3,3,3,3])}
  verifySummary(data)
  for (const change of [{level:'II'}, {level:null}, {mean:null}, {errors:['incomplete']},
    {sum:15,lines:data.lines.slice(0,5)}, {counted:7}]) {
    assert.throws(()=>verifySummary({...data,...change}))
  }
  for (const change of [{code:'12.2',group:'B'}, {code:'16.2',group:'B'}, {group:'A'}, {minus:1}, {base:7}, {factor:10}]) {
    assert.throws(()=>verifySummary({...data,lines:[...data.lines.slice(0,5),{...data.lines[5],...change}]}))
  }
  verifySummary({mean:null,level:null,lines:[]})
  verifySummary({sum:20,counted:9,mean:20/9,level:'III'})
  assert.throws(()=>verifySummary({sum:20,counted:9,mean:20/9,level:'II'}))
  const lines = scoreLines([1,3,3,3,3,3])
  lines[0] = {...lines[0],minus:1,score:0}
  verifySummary({sum:15,mean:2.5,level:'III',lines})
})
test('choice measurements show a description instead of fabricated units', () => {
  for (const [code,unit,level,label] of [['1.1.2','°C',4,'Ngoài trời'],['9','mSv/năm',6,'Trực tiếp']]) {
    const bands=Array(6).fill('')
    bands[level-1]=label
    assert.equal(readingText({type:'choice',code,unit,bands},{pick:1,values:[level,level,level]}),label)
  }
})
