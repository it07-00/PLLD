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
test('Thermtrol sheet 139 and Kim Thanh exclude unselected measurements from the denominator', () => {
  const data = {sum:16, counted:6, mean:16/6, lines:[2,5,2,1,4,2].map(score=>({score}))}
  verifySummary(data)
  assert.throws(()=>verifySummary({...data,mean:3.67}))
  assert.throws(()=>verifySummary({...data,counted:7}))
  verifySummary({sum:21,counted:7,mean:3,lines:[...[3,5,5,2,2,2,2].map(score=>({score})),{score:0,excluded:true}]})
})
