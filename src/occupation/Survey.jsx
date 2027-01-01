import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Modal, ConfirmModal, Button } from '../components/UI/UI'
import { useToast } from '../components/UI/Toast'
import { Field, Panel, Table, Times, Scale, Badge, Values, when, person, fmt, jobTitle, bind } from './ui'
import { Picker } from './Inputs'
import { foldText, plannedFirst, selectionRoles, missingAnswer } from '../utils/assessmentPlan.mjs'
import { DeviceField } from './ui'
import { measuredValue } from '../utils/measurement.mjs'
import { observations, observationValue } from '../utils/observation.mjs'
import TestRunner from '../components/NewTest/TestRunner'

const EMPTY_ANSWER = {}

async function jpeg(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width * scale
  canvas.height = bitmap.height * scale
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.78).split(',')[1]
}

const tests = {
  '14.1': 'visual',
  '14.2': 'sound',
  '15.2': 'memory',
  '17.3': 'attention',
}

const B_SUBFILTERS = [
  ['all', 'Tất cả Nhóm B'],
  ['14.1', 'Phản xạ thị – vận động (14.1)'],
  ['14.2', 'Phản xạ thính – vận động (14.2)'],
  ['15.2', 'Trí nhớ (15.2)'],
  ['17.3', 'Khả năng chú ý (17.3)'],
  ['other', 'Tim mạch & chỉ tiêu khác'],
]

function TrialTrace({ label, data }) {
  if (!data) return null
  const timeStr = data.at ? when(data.at) : ''
  return (
    <div className="oc-trial">
      <b>{label}:</b>{' '}
      {Array.isArray(data.rounds) && (
        <span>
          TB <b>{fmt(data.avg)} ms</b> (Min {data.min} – Max {data.max} ms · 10 lượt: [{data.rounds.join(', ')}])
        </span>
      )}
      {data.score != null && !data.rounds && (
        <span>
          Đúng <b>{data.score}/6</b> hình ({data.pct}%)
        </span>
      )}
      {data.seconds != null && (
        <span>
          Hoàn thành 25 ô trong <b>{data.seconds}s</b> · Bấm nhầm: <b>{data.errors || 0}</b> lần
        </span>
      )}
      {timeStr && <small> · Ghi nhận {timeStr}</small>}
    </div>
  )
}

const Answer = React.memo(function Answer({
  r,
  roleLabel,
  a,
  onAnswerChange,
  x,
  onPhoto,
  onUpload,
  disabled,
  groupDevices,
  shiftMinutes,
  surveyTimes,
}) {
  const [test, start] = useState('')
  const [image, show] = useState('')
  const set = useCallback(next => onAnswerChange(r.code, next), [onAnswerChange, r.code])
  const f = bind(a, set)
  const testName = tests[r.code]
  const method = observations[r.code]
  const derived = method && (a[method[0]] != null || a[method[2]] != null || a.derive)
  const inputObservation = (key, value) => {
    const next = {...a, [key]:value}
    set({...next, value:observationValue(r.code,next)})
  }

  return (
    <div className="oc-item">
      <div className="oc-line">
        <h4>
          {r.code} · {r.name}
          {roleLabel && <span className="oc-indicator-role" data-role={roleLabel}>{roleLabel}</span>}
        </h4>
        <Badge state={x?.status || 'empty'} />
      </div>
      <Scale r={r} />
      <fieldset disabled={disabled}>
        <div className="oc-grid">
          {f('status', 'Đánh giá', {
            empty: 'Nhập kết quả',
            options: { pending: 'Chưa đánh giá', na: 'Không áp dụng' },
          })}
          {['B', 'C'].includes(r.group) && !a.status && <DeviceField devices={groupDevices} times={surveyTimes}
            label={r.group === 'C' ? 'Thiết bị đo Nhóm C' : 'Thiết bị đo Nhóm B'} data={a} set={set} disabled={disabled} />}
        </div>
        {f(
          'note',
          a.status === 'na' ? 'Lý do không áp dụng' : r.evidence || 'Ghi chú / thiết bị / nguồn số liệu',
          { area: true, rows: 2 }
        )}
        {!a.status && (
          <>
            {method && <label className="oc-check-inline"><input type="checkbox" checked={!!derived} onChange={e => {
              const next = {...a, derive:e.target.checked, value:''}
              delete next[method[0]]
              delete next[method[2]]
              set(next)
            }}/> Tính từ số liệu quan sát</label>}
            {derived ? <>
              <div className="oc-grid">
                {!!r.options?.length && f('scope','Điều kiện áp dụng',{options:Object.fromEntries(r.options.map(v=>[v,v]))})}
                {[0,2].map(i => <Field key={method[i]} label={method[i+1]} value={a[method[i]] ?? ''} inputMode="decimal"
                  onChange={v => inputObservation(method[i],v)}/>)}
              </div>
              <p>{a.value === '' ? 'Kiểm tra đủ hai số liệu hợp lệ.' : 'Kết quả '+fmt(a.value)+' '+r.unit}</p>
            </> : <Values
              r={r}
              data={a}
              set={v => {
                if (v.value !== a.value) delete v.valueTest
                if (v.end !== a.end) delete v.endTest
                set(v)
              }}
            />}
            {r.code === '16.1' && <p>Ghi căn cứ độ rọi và lý do công nghệ hoặc kỹ thuật không thể khắc phục. Chỉ tính khi có thiếu sáng.</p>}
            {r.code === '15.2' && f('shapeCount','Số hình của bài thử thủ công (nếu có)',{inputMode:'numeric'})}
            {r.code === '12.1' && <>
              <label className="oc-check-inline"><input type="checkbox" checked={!!a.individual}
                onChange={e => set({...a, individual:e.target.checked})}/> Số đo cá nhân để tính bình quân cùng ca</label>
              <p>{a.individual ? 'Lưu số đo gốc và nguồn đo. Chấm điểm sau khi tính bình quân nhóm.' : 'Nhập bình quân nhóm đã xác định trong biên bản.'}</p>
            </>}
            {r.code === '22.1' && <p>Chọn theo chế độ luân ca và làm đêm. Số giờ của một ca ghi tại 22.2.</p>}
            {r.code === '22.2' && <button type="button" onClick={() => set({...a,value:shiftMinutes/60})}>Dùng thời lượng ca đã khai báo · {shiftMinutes} phút</button>}
            {['17.2','21.4','21.6'].includes(r.code) && <>
              <div className="oc-grid">
                {r.code === '21.4' && f('angle','Góc cúi (độ)',{inputMode:'decimal'})}
                <Field label={r.code === '21.4' ? 'Phút duy trì góc cúi' : r.code === '21.6' ? 'Phút thao tác trong ca' : 'Phút tập trung trong ca'}
                  inputMode="decimal" value={a.observedMinutes ?? ''} onChange={v=>{
                    const n=Number(v.replace(',','.'))
                    set({...a,observedMinutes:v,...(r.code==='17.2'?{value:v.trim() && Number.isFinite(n)?100*n/shiftMinutes:''}:{})})
                  }}/>
              </div>
              {a.observedMinutes && <p>{fmt(100*Number(String(a.observedMinutes).replace(',','.'))/shiftMinutes)}% ca · {shiftMinutes} phút/ca</p>}
              {r.code === '21.4' && <p>Đối chiếu góc cúi và tỷ lệ thời gian với thang điểm trước khi chọn mức tư thế.</p>}
              {r.code === '21.6' && <p>Phải ghi số phút thao tác trên 25% ca (trên {fmt(shiftMinutes / 4)} phút).</p>}
            </>}
            {['value', 'end'].some(k => {
              const trial = a[k + 'Test']
              if (!trial) return false
              const raw = trial.rounds?.length ? trial.rounds.reduce((sum, n) => sum + n, 0) / trial.rounds.length : measuredValue(trial)
              return Math.abs(Number(a[k]) - raw) > 1e-9
            }) && <p role="alert" className="oc-error">Số liệu khác kết quả đo gốc. Hãy đối chiếu trước khi tính điểm.</p>}
            {(a.valueTest || a.endTest) && (
              <div className="oc-trials">
                <TrialTrace label="Phiên đo Đầu ca" data={a.valueTest} />
                <TrialTrace label="Phiên đo Cuối ca" data={a.endTest} />
              </div>
            )}
            {testName && ['increase', 'decrease'].includes(r.type) && (
              <div className="oc-actions" style={{ margin: '10px 0' }}>
                <button type="button" onClick={() => start('value')}>
                  ▶ Đo đầu ca bằng công cụ tích hợp
                </button>
                <button type="button" onClick={() => start('end')}>
                  ▶ Đo cuối ca bằng công cụ tích hợp
                </button>
              </div>
            )}
            {Boolean(test) && (
              <Modal
                open
                onClose={() => start('')}
                title={`${r.code} · ${r.name}`}
                subtitle={
                  test === 'value' ? 'Phiên đo Đầu ca bằng công cụ tích hợp' : 'Phiên đo Cuối ca bằng công cụ tích hợp'
                }
                size="xl"
              >
                <TestRunner
                  key={test}
                  selectedTests={{ [testName]: true }}
                  onComplete={v => {
                    const result = v[testName]
                    const measured = measuredValue(result)
                    set({
                      ...a,
                      [test]: measured,
                      [test + 'Test']: {
                        ...result,
                        at: new Date().toISOString(),
                      },
                    })
                    start('')
                  }}
                />
              </Modal>
            )}
            <div className="oc-grid">
              {f('observations', 'Ghi nhận ba thời điểm hoặc mã biên bản (bắt buộc khi hoàn tất)', {
                area: true,
              })}
              <div className="oc-field">
                <span>Ảnh minh chứng</span>
                <input
                  type="file"
                  accept="image/*"
                  aria-label={'Ảnh minh chứng ' + r.code}
                  style={{ padding: '7px 10px' }}
                  onChange={e => {
                    const file = e.target.files[0]
                    if (file) onUpload(r.code, file)
                    show('')
                    e.target.value = ''
                  }}
                />
              </div>
            </div>
          </>
        )}
      </fieldset>
      {a.photo && (
        <button type="button" onClick={async () => show(await onPhoto(a.photo))}>
          Xem ảnh minh chứng #{a.photo}
        </button>
      )}
      {Boolean(image) && (
        <Modal
          open
          onClose={() => show('')}
          title={`Ảnh minh chứng · ${r.code} — ${r.name}`}
          size="lg"
          footer={
            <Button type="button" variant="ghost" size="sm" onClick={() => show('')}>
              Đóng
            </Button>
          }
        >
          <img src={image} alt={'Minh chứng ' + r.code} style={{ width: '100%', borderRadius: 8 }} />
        </Modal>
      )}
      {x?.error && <p className="oc-error">{x.error}</p>}
      {x?.status === 'expert' && <p className="oc-alert">Đã ghi nhận số liệu. Nếu dùng làm nguồn chính, cần phê duyệt chuyên môn trước khi chấm.</p>}
      {x?.base != null && (
        <p>
          {x.formula} · {r.type === 'choice' ? x.band : fmt(x.value) + ' ' + r.unit} ·{' '}
          <b>{x.base} điểm trước điều chỉnh</b>
        </p>
      )}
    </div>
  )
})

export default function Survey(ctx) {
  const toast = useToast()
  const { wid, request, allow, locked, dirty, job, project, run, fixedGroup, bSub = 'all', onChangeBSub, go } = ctx
  const [data, set] = useState(null)
  const [check, inspect] = useState(null)
  const [status, tell] = useState('')
  const [err, fail] = useState('')
  const [group, select] = useState(fixedGroup || 'B')
  const [query, search] = useState('')
  const [history, list] = useState([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [recoverTarget, setRecoverTarget] = useState(null)
  const [bulkNaOpen, setBulkNaOpen] = useState(false)
  const [confirmOverwrite, setConfirmOverwrite] = useState(false)
  const [remote, compare] = useState(null)
  const [reason, explain] = useState('')
  const [pending, wait] = useState(false)
  const ref = useRef({})
  const worker = Number(wid)
  const edit = allow('surveyor') && !locked && (!ctx.field || !data?.done)
  const q = ref.current

  useEffect(() => {
    if (fixedGroup) {
      select(fixedGroup)
      search(ctx.focus?.code || '')
    }
  }, [fixedGroup, ctx.focus])

  function accept(w, inspection) {
    q.form = { ...w.payload, answers: w.payload.answers || {} }
    q.revision = w.revision
    q.saved = !!w.modified
    q.done = w.done
    dirty.current = false
    inspect(inspection)
    set({ ...w, payload: q.form })
    fail('')
    compare(null)
    tell(w.done ? 'Đã hoàn tất phiếu' : w.modified ? 'Đã lưu nháp' : 'Chưa nhập')
  }

  useEffect(() => {
    if (!wid) return
    let current = true
    q.active = true
    request('survey', { worker })
      .then(v => {
        if (current) accept(v.worker, v.inspection)
      })
      .catch(e => {
        if (current) fail(e.message)
      })
    const warn = e => {
      if (dirty.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    const retry = () => {
      if (dirty.current && !q.conflict) save()
    }
    window.addEventListener('beforeunload', warn)
    window.addEventListener('online', retry)
    return () => {
      current = false
      clearTimeout(q.timer)
      q.active = false
      dirty.current = false
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener('online', retry)
    }
  }, [wid])

  function change(form) {
    q.form = form
    dirty.current = true
    fail('')
    set(v => ({ ...v, payload: form }))
    tell('Đang chờ lưu…')
    clearTimeout(q.timer)
    q.timer = setTimeout(() => save(), 800)
  }

  async function save(mode = 'auto') {
    if (q.sending || !q.active || q.conflict) return
    const done = mode === 'complete'
    clearTimeout(q.timer)
    const form = q.form
    q.sending = true
    wait(true)
    tell('Đang lưu…')
    fail('')
    try {
      const r = await request('save', { worker, form, revision: q.revision, done })
      if (!q.active) return
      q.revision = r.revision
      q.saved = true
      q.done = done
      ctx.markSurveySaved?.()
      inspect(r.inspection)
      if (q.validation) {
        fail(q.validation)
        q.validation = ''
      }
      if (q.form === form) {
        dirty.current = false
        tell(done ? 'Đã hoàn tất phiếu' : 'Đã lưu nháp · v' + r.revision)
        if (mode !== 'auto') toast.success(done ? 'Đã hoàn tất phiếu khảo sát.' : 'Đã lưu bản nháp phiếu khảo sát.')
        if (done) ctx.onDone?.()
      } else q.timer = setTimeout(() => save(), 300)
    } catch (e) {
      if (!q.active) return
      if ([401, 419].includes(e.status)) {
        tell('Chưa lưu')
        fail('Phiên chưa được xác nhận. Phiếu vẫn đang mở, hãy đăng nhập lại rồi lưu.')
        return
      }
      const isValidationOnly = done && e.status >= 400 && e.status < 500 && e.status !== 409 && !dirty.current
      tell(isValidationOnly ? (q.saved ? 'Đã lưu nháp · v' + q.revision : 'Chưa đủ điều kiện hoàn tất') : 'Chưa lưu')
      fail(isValidationOnly ? 'Chưa đủ điều kiện hoàn tất phiếu: ' + e.message : e.message)
      if (e.status === 409) {
        q.conflict = true
        try {
          const v = await request('survey', { worker })
          if (!q.active) return
          if (
            JSON.stringify(v.worker.payload) === JSON.stringify(form) &&
            q.form === form &&
            !!v.worker.done === done
          ) {
            q.conflict = false
            accept(v.worker, v.inspection)
          } else compare(v)
        } catch {
          q.conflict = false
        }
      } else if (!e.status || e.status >= 500) q.timer = setTimeout(() => save(q.form === form ? mode : 'auto'), 5000)
      else if (done && dirty.current) {
        q.validation = e.message
        q.timer = setTimeout(() => save(), 800)
      }
    } finally {
      q.sending = false
      wait(false)
    }
  }

  const deferredQuery = useDeferredValue(query)
  const activeGroup = fixedGroup || group
  const plan = ctx.plan || ctx.check?.plan
  const roles = useMemo(() => selectionRoles(plan), [plan])
  const [scope, setScope] = useState('all')
  useEffect(() => setScope('all'), [activeGroup])
  useEffect(() => { if (bSub !== 'all') setScope('all') }, [bSub])

  const allGroupRules = useMemo(
    () => Object.values(job.rules).filter(r => r.group === activeGroup),
    [job.rules, activeGroup]
  )

  const subFiltered = useMemo(
    () =>
      activeGroup === 'B' && bSub && bSub !== 'all'
        ? allGroupRules.filter(r =>
            bSub === 'other' ? !['14.1', '14.2', '15.2', '17.3'].includes(r.code) : r.code === bSub
          )
        : allGroupRules,
    [allGroupRules, activeGroup, bSub]
  )

  const missing = useMemo(() => new Set(allGroupRules
    .filter(r => missingAnswer(check?.answers[r.code], data?.payload.answers?.[r.code]))
    .map(r => r.code)), [allGroupRules, check, data?.payload.answers])
  const visible = useMemo(() => {
    const keyword = foldText(deferredQuery)
    return (scope === 'all' ? subFiltered : allGroupRules)
      .filter(r => scope === 'all' || (scope === 'plan' ? roles.has(r.code) : missing.has(r.code)))
      .filter(r => !keyword || foldText(r.code + ' ' + r.name).includes(keyword))
      .sort(plannedFirst(roles))
  }, [subFiltered, allGroupRules, scope, roles, missing, deferredQuery])

  const groupDevices = useMemo(() => (ctx.devices || []).filter(d => d.group === activeGroup), [ctx.devices, activeGroup])
  const resolvedCheckAnswers = useMemo(() => {
    const src = check?.answers
    if (!src) return {}
    if (!locked) return src
    const mapped = {}
    for (const [k, val] of Object.entries(src)) {
      mapped[k] = val?.base ? { ...val, status: 'confirmed' } : val
    }
    return mapped
  }, [check?.answers, locked])

  const changeRef = useRef(change)
  changeRef.current = change
  const reqRef = useRef(request)
  reqRef.current = request
  const runRef = useRef(run)
  runRef.current = run
  const markSavedRef = useRef(ctx.markSurveySaved)
  markSavedRef.current = ctx.markSurveySaved

  const handleAnswerChange = useCallback((code, a) => {
    changeRef.current({ ...q.form, answers: { ...q.form.answers, [code]: a } })
  }, [])

  const handleUpload = useCallback(
    (code, file) =>
      runRef.current(async () => {
        const { id } = await reqRef.current('upload', { worker, code, image: await jpeg(file) })
        markSavedRef.current?.()
        if (q.active) {
          changeRef.current({
            ...q.form,
            answers: { ...q.form.answers, [code]: { ...q.form.answers[code], photo: id } },
          })
        }
      }),
    [worker]
  )

  const handlePhoto = useCallback(
    id => runRef.current(async () => (await reqRef.current('photo', { id, worker })).image),
    [worker]
  )

  if (!wid) {
    return (
      <Panel
        title="Chưa có người lao động trong mẫu khảo sát"
        sub="Hãy thêm danh sách người lao động vào nghề này trước khi thực hiện đo Nhóm B hoặc khảo sát Nhóm C."
        action={<button className="primary" onClick={() => go('workers')}>Đi tới Người lao động →</button>}
      />
    )
  }
  if (!data) return <Panel title={err || 'Đang mở phiếu khảo sát…'} />

  const form = data.payload
  const empty = visible.filter(
    r => !form.answers[r.code] || Object.values(form.answers[r.code]).every(v => v === '')
  )
  const bTotalCount = Object.values(job.rules).filter(r => r.group === 'B').length
  const cTotalCount = Object.values(job.rules).filter(r => r.group === 'C').length

  return (
    <>
      <Panel
        title={
          ctx.field ? person(data) : (activeGroup === 'B' ? 'Đo & đánh giá Nhóm B' : 'Khảo sát Ecgônômi Nhóm C') +
          ' · ' +
          person(data)
        }
        sub={project.company + ' / ' + jobTitle(job) + ' · ' + data.shift + ' · ' + data.minutes + ' phút'}
        action={
          <button
            type="button"
            onClick={() => {
              setHistoryOpen(true)
              run(async () => list((await request('history', { worker })).rows))
            }}
          >
            Lịch sử phiên bản
          </button>
        }
      >
        {!ctx.field && <Picker {...ctx} />}
        {!ctx.field && <p>
          {data.username ? 'Cập nhật gần nhất bởi ' + data.username + ' · ' + when(data.modified) : 'Phiếu mới'} ·{' '}
          <b>{status}</b>
        </p>}
        {ctx.field ? <details>
          <summary>Thời điểm khảo sát · {form.times?.filter(Boolean).length || 0}/3</summary>
          <fieldset disabled={!edit}><Times data={form} set={change} /></fieldset>
        </details> : <fieldset disabled={!edit}><Times data={form} set={change} /></fieldset>}
      </Panel>

      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Lịch sử phiên bản & Khôi phục phiếu"
        subtitle={person(data)}
        size="lg"
        className="occ"
        footer={
          <Button type="button" variant="ghost" size="sm" onClick={() => setHistoryOpen(false)}>
            Đóng
          </Button>
        }
      >
        <Table
          heads={['Mã phiên bản', 'Người ghi', 'Thời điểm', 'Thao tác']}
          empty="Chưa có lịch sử phiên bản được ghi nhận cho phiếu này."
          rows={history.map(h => [
            h.id,
            h.username,
            when(h.created),
            edit && (
              <button
                disabled={pending || dirty.current}
                onClick={() => setRecoverTarget(h)}
              >
                Khôi phục
              </button>
            ),
          ])}
        />
      </Modal>

      <ConfirmModal
        open={Boolean(recoverTarget)}
        onClose={() => setRecoverTarget(null)}
        title="Khôi phục phiên bản phiếu"
        message={
          recoverTarget
            ? `Khôi phục phiên bản #${recoverTarget.id} (${when(recoverTarget.created)}) thành bản nháp hiện tại của ${person(data)}?`
            : ''
        }
        confirmLabel="Khôi phục phiên bản"
        variant="primary"
        busy={ctx.busy}
        onConfirm={async () => {
          if (!recoverTarget) return
          await run(async () => {
            await request('recover', { worker, id: recoverTarget.id, revision: q.revision })
            ctx.markSurveySaved?.()
            const x = await request('survey', { worker })
            accept(x.worker, x.inspection)
            toast.success('Đã khôi phục phiên bản phiếu khảo sát.')
          })
          setRecoverTarget(null)
          setHistoryOpen(false)
        }}
      />

      {ctx.field && <div className="oc-field-groups">
        <b>{person(data)}</b>
        {['B','C'].map(g=><button key={g} type="button" aria-pressed={activeGroup===g}
          className={activeGroup===g?'primary':''} onClick={()=>go('group-'+g.toLowerCase(),wid)}>
          Nhóm {g} · {check?.counts[g]||0}/{g==='B'?bTotalCount:cTotalCount}
        </button>)}
      </div>}
      <div className="oc-save">
        {!ctx.field && <>
        <span className="oc-tag ok">
          Nhóm {activeGroup} đã ghi nhận: {check?.counts[activeGroup] || 0}/{allGroupRules.length} chỉ tiêu
        </span>
        {activeGroup === 'B' ? (
          <button type="button" onClick={() => go('group-c', wid)}>
            Chuyển sang Nhóm C ({check?.counts.C || 0}/{cTotalCount}) →
          </button>
        ) : (
          <button type="button" onClick={() => go('group-b', wid)}>
            ← Mở Nhóm B ({check?.counts.B || 0}/{bTotalCount})
          </button>
        )}
        </>}
        <span aria-live="polite">{status}</span>
        {edit && (
          <>
            <button type="button" disabled={pending || !!remote} onClick={() => save('draft')}>
              Lưu nháp
            </button>
            <button
              type="button"
              disabled={pending || !!remote}
              className="primary"
              onClick={() => save('complete')}
            >
              {ctx.field ? 'Hoàn tất phiếu' : 'Hoàn tất phiếu B & C'}
            </button>
          </>
        )}
        {err && (
          <div role="alert" className="oc-save-error">
            {err}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(remote)}
        onClose={() => {}}
        title="Phiếu trên máy chủ đã thay đổi"
        subtitle="Bản bạn đang nhập vẫn được giữ an toàn. Hãy đối chiếu và chọn phiên bản sử dụng."
        size="lg"
        className="occ"
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                if (!remote) return
                q.conflict = false
                accept(remote.worker, remote.inspection)
              }}
            >
              Dùng bản máy chủ
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setConfirmOverwrite(true)}
            >
              Lưu bản của tôi sau đối chiếu
            </Button>
          </>
        }
      >
        {remote && <pre>{JSON.stringify(remote.worker.payload, null, 2)}</pre>}
      </Modal>

      <ConfirmModal
        open={confirmOverwrite}
        onClose={() => setConfirmOverwrite(false)}
        title="Ghi đè bằng bản đang nhập"
        message="Lưu toàn bộ bản bạn đang nhập trên màn hình thay cho phiên bản mới trên máy chủ?"
        confirmLabel="Xác nhận ghi đè"
        variant="primary"
        onConfirm={() => {
          setConfirmOverwrite(false)
          if (!remote) return
          q.conflict = false
          q.revision = remote.worker.revision
          compare(null)
          save('draft')
        }}
      />

      {activeGroup === 'B' && onChangeBSub && (
        <nav aria-label="Công cụ Nhóm B" style={{ marginTop: 0 }}>
          {B_SUBFILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-current={bSub === key ? 'page' : undefined}
              onClick={() => { setScope('all'); onChangeBSub(key) }}
            >
              {label}
            </button>
          ))}
        </nav>
      )}

      <Panel
        title={
          activeGroup === 'B'
            ? 'Danh mục chỉ tiêu Tâm sinh lý lao động (Yếu tố 11 – 17)'
            : 'Phiếu khảo sát Ecgônômi & Tổ chức lao động (Yếu tố 18 – 23)'
        }
        action={
          edit &&
          empty.length > 0 && (
            <button
              type="button"
              onClick={() => {
                explain('')
                setBulkNaOpen(true)
              }}
            >
              Không áp dụng hàng loạt ({empty.length})
            </button>
          )
        }
      >
        <div className="oc-actions oc-survey-filters" role="group" aria-label="Phạm vi chỉ tiêu">
          {[['all', 'Tất cả'], ['plan', 'Theo phương án'], ['missing', 'Còn thiếu (' + missing.size + ')']].map(([key, label]) =>
            <button key={key} type="button" className={scope === key ? 'primary' : ''}
              aria-pressed={scope === key} onClick={() => {
                search('')
                if (activeGroup === 'B' && bSub !== 'all') onChangeBSub?.('all')
                setScope(key)
              }}>{label}</button>
          )}
        </div>
        <Field label="Lọc nhanh theo tên hoặc mã chỉ tiêu" type="search" value={query} onChange={search} />
        <Modal
          open={bulkNaOpen && edit && empty.length > 0}
          onClose={() => setBulkNaOpen(false)}
          title={`Đánh dấu không áp dụng (${empty.length} chỉ tiêu trống)`}
          subtitle={`Áp dụng cho: ${empty.map(r => r.code).join(', ')}`}
          size="md"
          className="occ"
          footer={
            <>
              <Button type="button" variant="ghost" size="sm" onClick={() => setBulkNaOpen(false)}>
                Hủy
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!reason.trim()}
                onClick={() => {
                  const answers = { ...form.answers }
                  empty.forEach(r => {
                    answers[r.code] = { status: 'na', note: reason.trim() }
                  })
                  change({ ...form, answers })
                  explain('')
                  setBulkNaOpen(false)
                }}
              >
                Áp dụng cho {empty.length} mục
              </Button>
            </>
          }
        >
          <Field label="Căn cứ loại trừ / lý do không áp dụng chung *" area value={reason} onChange={explain} />
        </Modal>
        {!visible.length && <p>Không có chỉ tiêu phù hợp trong nhóm {activeGroup}.</p>}
        {visible.map(r => {
          const item = <Answer
            key={r.code}
            r={r}
            roleLabel={roles.get(r.code)}
            disabled={!edit}
            groupDevices={groupDevices}
            surveyTimes={form.times}
            shiftMinutes={data.minutes}
            a={form.answers[r.code] || EMPTY_ANSWER}
            x={resolvedCheckAnswers[r.code]}
            onAnswerChange={handleAnswerChange}
            onUpload={handleUpload}
            onPhoto={handlePhoto}
          />
          return ctx.field && visible.length>1 ? <details key={r.code} className="oc-field-rule">
            <summary>{r.code} · {r.name} {roles.has(r.code) && <span className="oc-indicator-role" data-role={roles.get(r.code)}>{roles.get(r.code)}</span>} <Badge state={resolvedCheckAnswers[r.code]?.status || 'empty'}/></summary>
            {item}
          </details> : item
        })}
        {check?.errors.length > 0 && (
          <details>
            <summary>Các mục còn thiếu để hoàn tất phiếu ({check.errors.length})</summary>
            {check.errors.map(e => (
              <p key={e}>{e}</p>
            ))}
          </details>
        )}
      </Panel>
    </>
  )
}
