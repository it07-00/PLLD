import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Modal, ConfirmModal, Button } from '../components/UI/UI'
import { useToast } from '../components/UI/Toast'
import { Field, Panel, Table, Times, Scale, Badge, Values, when, person, fmt, jobTitle, bind, formatBand, RuleTooltip } from './ui'
import { Picker } from './Inputs'
import { foldText, plannedFirst, selectionRoles, missingAnswer } from '../utils/assessmentPlan.mjs'
import { DeviceField } from './ui'
import { measuredValue } from '../utils/measurement.mjs'
import { matchesBand } from '../utils/environment.mjs'
import { observations, observationValue } from '../utils/observation.mjs'
import TestRunner from '../components/NewTest/TestRunner'

const fmtPct = n => Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 2 })

function answerBadgeState(x) {
  if (!x) return 'empty'
  if (x.status === 'zero' && x.base != null) return 'ok'
  return x.status || 'empty'
}

const EMPTY_ANSWER = {}

function parseDecimal(v) {
  if (v == null || v === '') return NaN
  const s = String(v).trim()
  if (!/^-?\d+(?:[.,]\d+)?$/.test(s)) return NaN
  return Number(s.replace(',', '.'))
}

function livePreview(r, a) {
  if (!a || a.status) return null
  if (r.code === '12.1' && a.individual) {
    const v = parseDecimal(a.value)
    return Number.isFinite(v) ? { text: `Mẫu cá nhân: ${fmt(v)} ${r.unit} (tính bình quân cùng ca)`, tone: 'info' } : null
  }
  if (r.type === 'choice') {
    const score = Number(a.value)
    return score >= 1 && score <= 6 && r.bands?.[score - 1]
      ? { text: `Tạm tính: ${score} điểm`, tone: 'ok' }
      : null
  }
  if (r.type === 'difference') {
    const v1 = parseDecimal(a.value)
    const v2 = parseDecimal(a.end)
    if (!Number.isFinite(v1) || !Number.isFinite(v2)) return null
    const diff = Number((v2 - v1).toPrecision(12))
    const sign = diff > 0 ? '+' : ''
    const hits = (r.bands || []).map((b, i) => (matchesBand(b, diff) ? i + 1 : null)).filter(Boolean)
    return {
      text: `Chênh lệch: ${sign}${fmt(diff)} ${r.unit} → ${hits.length === 1 ? `Tạm tính: ${hits[0]} điểm` : 'Cần đối chiếu thang điểm'}`,
      tone: hits.length === 1 ? 'ok' : 'warn',
    }
  }
  if (r.type === 'increase' || r.type === 'decrease') {
    const v1 = parseDecimal(a.value)
    const v2 = parseDecimal(a.end)
    if (!Number.isFinite(v1) || !Number.isFinite(v2) || v1 <= 0) return null
    const rawPct = r.type === 'increase' ? ((v2 - v1) / v1) * 100 : ((v1 - v2) / v1) * 100
    const evalPct = r.code === '13' ? rawPct : Math.max(0, rawPct)
    const hits = (r.bands || []).map((b, i) => (matchesBand(b, Number(evalPct.toPrecision(12))) ? i + 1 : null)).filter(Boolean)
    const verb = r.type === 'increase' ? 'Tăng' : 'Giảm'
    const delta = rawPct < 0 && r.code !== '13'
      ? `Cải thiện (${fmtPct(Math.abs(rawPct))}%) → 0%`
      : `${verb}: ${fmtPct(rawPct)}%`
    return {
      text: `${delta} → ${hits.length === 1 ? `Tạm tính: ${hits[0]} điểm` : 'Cần đối chiếu thang điểm'}`,
      tone: hits.length === 1 ? 'ok' : 'warn',
    }
  }
  const v = parseDecimal(a.value)
  if (!Number.isFinite(v)) return null
  const hits = (r.bands || []).map((b, i) => (matchesBand(b, v) ? i + 1 : null)).filter(Boolean)
  return {
    text: `${fmt(v)} ${r.unit} → ${hits.length === 1 ? `Tạm tính: ${hits[0]} điểm` : 'Cần đối chiếu thang điểm'}`,
    tone: hits.length === 1 ? 'ok' : 'warn',
  }
}

function summarizeTimes(times) {
  const valid = (times || []).filter(Boolean)
  if (!valid.length) return ''
  const hours = valid.map(t => (t.includes('T') ? t.split('T')[1].slice(0, 5) : t))
  const day = valid[0].includes('T') ? valid[0].split('T')[0].split('-').reverse().join('/') : ''
  return `3 thời điểm (${hours.join(' · ')}${day ? ' ngày ' + day : ''})`
}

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
  defaultObs,
}) {
  const [test, start] = useState('')
  const [image, show] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewName, setPreviewName] = useState('')
  const set = useCallback(next => onAnswerChange(r.code, next), [onAnswerChange, r.code])
  const f = bind(a, set)
  const testName = tests[r.code]
  const method = observations[r.code]
  const derived = method && (a[method[0]] != null || a[method[2]] != null || a.derive)
  const preview = useMemo(() => livePreview(r, a), [r, a])
  const inputObservation = (key, value) => {
    const next = { ...a, [key]: value }
    set({ ...next, value: observationValue(r.code, next) })
  }

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  return (
    <div className="oc-item oc-card-compact">
      <div className="oc-line oc-card-head">
        <h4>
          <RuleTooltip r={r}>{r.code} · {r.name}</RuleTooltip>
          {roleLabel && <span className="oc-indicator-role" data-role={roleLabel}>{roleLabel}</span>}
        </h4>
        <div className="oc-card-head-right">
          <Badge state={answerBadgeState(x)} />
        </div>
      </div>
      <Scale r={r} />
      {Object.entries(x?.warnings || {}).map(([kind, message]) =>
        <p className="oc-alert" key={kind} role="status">{message}</p>
      )}
      <fieldset disabled={disabled}>
        <div className="oc-card-row1">
          {f('status', 'Đánh giá', {
            empty: 'Nhập kết quả',
            options: { pending: 'Chưa đánh giá', na: 'Không áp dụng' },
          })}
          {!a.status && (
            <div className="oc-card-measure">
              {derived ? (
                <div className="oc-grid">
                  {!!r.options?.length && f('scope', 'Điều kiện áp dụng', { options: Object.fromEntries(r.options.map(v => [v, v])) })}
                  {[0, 2].map(i => (
                    <Field
                      key={method[i]}
                      label={method[i + 1]}
                      value={a[method[i]] ?? ''}
                      inputMode="decimal"
                      onChange={v => inputObservation(method[i], v)}
                    />
                  ))}
                </div>
              ) : (
                <Values
                  r={r}
                  data={a}
                  set={v => {
                    if (v.value !== a.value) delete v.valueTest
                    if (v.end !== a.end) delete v.endTest
                    set(v)
                  }}
                />
              )}
            </div>
          )}
          {!a.status && ['increase', 'decrease'].includes(r.type) &&
            f('reportedPercent', 'Tỷ lệ trên biên bản (%)', { type: 'text', inputMode: 'decimal', placeholder: 'Để trống nếu không có' })}
          {!a.status && ['22.1', '22.2'].includes(r.code) &&
            f('sourceCode', 'Chỉ tiêu ghi trên biên bản', { empty: 'Không có biên bản đối chiếu', options: { '22.1': '22.1 · Ca kíp', '22.2': '22.2 · Số giờ mỗi ca' } })}
          {f(
            'note',
            a.status === 'na' ? 'Lý do không áp dụng' : r.evidence || 'Ghi chú / thiết bị / nguồn số liệu',
            { type: 'text', placeholder: a.status === 'na' ? 'Nhập lý do không áp dụng…' : 'Thiết bị, nguồn số liệu, ghi chú…' }
          )}
          {['B', 'C'].includes(r.group) && !a.status && (
            <DeviceField
              devices={groupDevices}
              times={surveyTimes}
              label={r.group === 'C' ? 'Thiết bị đo Nhóm C' : 'Thiết bị đo Nhóm B'}
              data={a}
              set={set}
              disabled={disabled}
            />
          )}
        </div>
        {!a.status && (
          <>
            {(preview || (derived && a.value !== '')) && (
              <div className="oc-live-row">
                {preview && (
                  <span className={`oc-live-pill ${preview.tone}`}>{preview.text}</span>
                )}
                {derived && a.value === '' && (
                  <span className="oc-live-pill warn">Kiểm tra đủ hai số liệu hợp lệ.</span>
                )}
              </div>
            )}
            {method && (
              <label className="oc-check-inline">
                <input
                  type="checkbox"
                  checked={!!derived}
                  onChange={e => {
                    const next = { ...a, derive: e.target.checked, value: '' }
                    delete next[method[0]]
                    delete next[method[2]]
                    set(next)
                  }}
                />{' '}
                Tính từ số liệu quan sát
              </label>
            )}
            {r.code === '16.1' && <p className="oc-hint">Ghi căn cứ độ rọi và lý do công nghệ hoặc kỹ thuật không thể khắc phục. Chỉ tính khi có thiếu sáng.</p>}
            {r.code === '15.2' && f('shapeCount', 'Số hình của bài thử thủ công (nếu có)', { inputMode: 'numeric' })}
            {r.code === '12.1' && (
              <div className="oc-inline-meta">
                <label className="oc-check-inline">
                  <input
                    type="checkbox"
                    checked={!!a.individual}
                    onChange={e => set({ ...a, individual: e.target.checked })}
                  />{' '}
                  Số đo cá nhân để tính bình quân cùng ca
                </label>
                <small>{a.individual ? 'Lưu số đo gốc và nguồn đo. Chấm điểm sau khi tính bình quân nhóm.' : 'Nhập bình quân nhóm đã xác định trong biên bản.'}</small>
              </div>
            )}
            {r.code === '22.1' && <p className="oc-hint">Chọn theo chế độ luân ca và làm đêm. Số giờ của một ca ghi tại 22.2.</p>}
            {r.code === '22.2' && (
              <button type="button" onClick={() => set({ ...a, value: shiftMinutes / 60 })}>
                Dùng thời lượng ca đã khai báo · {shiftMinutes} phút
              </button>
            )}
            {['17.2', '21.4', '21.6'].includes(r.code) && (
              <>
                <div className="oc-grid">
                  {r.code === '21.4' && f('angle', 'Góc cúi (độ)', { inputMode: 'decimal' })}
                  <Field
                    label={r.code === '21.4' ? 'Phút duy trì góc cúi' : r.code === '21.6' ? 'Phút thao tác trong ca' : 'Phút tập trung trong ca'}
                    inputMode="decimal"
                    value={a.observedMinutes ?? ''}
                    onChange={v => {
                      const n = Number(v.replace(',', '.'))
                      set({ ...a, observedMinutes: v, ...(r.code === '17.2' ? { value: v.trim() && Number.isFinite(n) ? (100 * n) / shiftMinutes : '' } : {}) })
                    }}
                  />
                </div>
                {a.observedMinutes && <p className="oc-hint">{fmt((100 * Number(String(a.observedMinutes).replace(',', '.'))) / shiftMinutes)}% ca · {shiftMinutes} phút/ca</p>}
                {r.code === '21.4' && <p className="oc-hint">Đối chiếu góc cúi và tỷ lệ thời gian với thang điểm trước khi chọn mức tư thế.</p>}
                {r.code === '21.6' && <p className="oc-hint">Phải ghi số phút thao tác trên 25% ca (trên {fmt(shiftMinutes / 4)} phút).</p>}
              </>
            )}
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
              <div className="oc-actions" style={{ margin: '8px 0' }}>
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
            <div className="oc-card-row2">
              <div className="oc-obs-cell">
                {f('observations', 'Ghi nhận ba thời điểm hoặc mã biên bản (bắt buộc khi hoàn tất)', {
                  type: 'text',
                  placeholder: defaultObs || 'VD: BB-01/2027 · 3 thời điểm cùng ca',
                })}
                {!disabled && defaultObs && !a.observations && (
                  <button
                    type="button"
                    className="oc-obs-quick"
                    onClick={() => set({ ...a, observations: defaultObs })}
                  >
                    Dùng mã chung
                  </button>
                )}
              </div>
              <div className="oc-field oc-photo-field">
                <span>Ảnh minh chứng</span>
                <div className="oc-photo-row">
                  <input
                    type="file"
                    accept="image/*"
                    aria-label={'Ảnh minh chứng ' + r.code}
                    onChange={e => {
                      const file = e.target.files[0]
                      if (file) {
                        if (previewUrl) URL.revokeObjectURL(previewUrl)
                        setPreviewUrl(URL.createObjectURL(file))
                        setPreviewName(file.name)
                        onUpload(r.code, file)
                      }
                      show('')
                      e.target.value = ''
                    }}
                  />
                  {previewUrl && (
                    <button
                      type="button"
                      className="oc-photo-thumb"
                      title={previewName || 'Xem ảnh vừa chọn'}
                      onClick={() => show(previewUrl)}
                    >
                      <img src={previewUrl} alt={'Xem trước ' + r.code} />
                    </button>
                  )}
                  {a.photo && (
                    <button
                      type="button"
                      aria-label={'Xem ảnh minh chứng #' + a.photo}
                      onClick={async () => show(await onPhoto(a.photo))}
                    >
                      Xem #{a.photo}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </fieldset>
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
        <p className="oc-server-score">
          {x.formula} · {r.type === 'choice' ? formatBand(x.band) : fmt(x.value) + ' ' + r.unit} ·{' '}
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
  const [bulkObs, setBulkObs] = useState('')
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
    const keyword = foldText(query)
    return (scope === 'all' ? subFiltered : allGroupRules)
      .filter(r => scope === 'all' || (scope === 'plan' ? roles.has(r.code) : missing.has(r.code)))
      .filter(r => !keyword || foldText(r.code + ' ' + r.name).includes(keyword))
      .sort(plannedFirst(roles))
  }, [subFiltered, allGroupRules, scope, roles, missing, query])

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
  const defaultObs = bulkObs.trim() || summarizeTimes(form.times)
  const applyBulkObs = overwrite => {
    const text = defaultObs
    if (!text) return
    const answers = { ...form.answers }
    let updated = 0
    for (const r of visible) {
      const cur = answers[r.code] || {}
      if (cur.status) continue
      if (!overwrite && cur.observations && String(cur.observations).trim() !== '') continue
      answers[r.code] = { ...cur, observations: text }
      updated++
    }
    if (updated > 0) {
      change({ ...form, answers })
      toast.success(`Đã áp dụng mã biên bản / thời điểm cho ${updated} chỉ tiêu.`)
    } else {
      toast.info('Tất cả chỉ tiêu đang hiển thị đều đã có ghi nhận thời điểm.')
    }
  }
  const plannedVisible = scope === 'all' ? visible.filter(r => roles.has(r.code)) : []
  const otherVisible = scope === 'all' ? visible.filter(r => !roles.has(r.code)) : []
  const splitSections = scope === 'all' && plannedVisible.length > 0 && otherVisible.length > 0
  const renderRule = r => {
    const item = <Answer
      key={r.code}
      r={r}
      roleLabel={roles.get(r.code)}
      disabled={!edit}
      groupDevices={groupDevices}
      surveyTimes={form.times}
      shiftMinutes={data.minutes}
      defaultObs={defaultObs}
      a={form.answers[r.code] || EMPTY_ANSWER}
      x={resolvedCheckAnswers[r.code]}
      onAnswerChange={handleAnswerChange}
      onUpload={handleUpload}
      onPhoto={handlePhoto}
    />
    return ctx.field && visible.length > 1 ? <details key={r.code} className="oc-field-rule">
      <summary>{r.code} · {r.name} {roles.has(r.code) && <span className="oc-indicator-role" data-role={roles.get(r.code)}>{roles.get(r.code)}</span>} <Badge state={answerBadgeState(resolvedCheckAnswers[r.code])} /></summary>
      {item}
    </details> : item
  }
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
        {form.sourceMode === 'summary' ? <p><b>Số liệu tổng hợp từ báo cáo</b> · Ngày khảo sát {form.surveyDates}</p> : ctx.field ? <details>
          <summary>Thời điểm khảo sát · {form.times?.filter(Boolean).length || 0}/3</summary>
          <fieldset disabled={!edit}><Times data={form} set={change} /></fieldset>
        </details> : <fieldset disabled={!edit}><Times data={form} set={change} /></fieldset>}
        {edit && (
          <div className="oc-obs-bulk">
            <Field
              label="Mã biên bản / ghi nhận thời điểm chung cho phiếu"
              value={bulkObs}
              onChange={setBulkObs}
              placeholder={summarizeTimes(form.times) || 'VD: BB-01/2027 · 3 thời điểm cùng ca'}
            />
            <div className="oc-actions">
              <button type="button" disabled={!defaultObs} onClick={() => applyBulkObs(false)}>
                Áp dụng cho mục trống
              </button>
              <button type="button" disabled={!defaultObs} onClick={() => applyBulkObs(true)}>
                Áp dụng tất cả
              </button>
            </div>
          </div>
        )}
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
        <span className="oc-save-worker" title={person(data) + ' · ' + data.shift}>
          Đang nhập: <b>{person(data)}</b> ({data.shift})
        </span>
        <span className="oc-tag ok">
          Nhóm {activeGroup}: {check?.counts[activeGroup] || 0}/{allGroupRules.length}
        </span>
        {activeGroup === 'B' ? (
          <button type="button" onClick={() => go('group-c', wid)}>
            Nhóm C ({check?.counts.C || 0}/{cTotalCount}) →
          </button>
        ) : (
          <button type="button" onClick={() => go('group-b', wid)}>
            ← Nhóm B ({check?.counts.B || 0}/{bTotalCount})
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
        {splitSections ? (
          <>
            <div className="oc-group-divider">
              <span>Chỉ tiêu theo phương án</span>
              <small>{plannedVisible.length} chỉ tiêu (Chính / Tham khảo)</small>
            </div>
            {plannedVisible.map(renderRule)}
            <div className="oc-group-divider">
              <span>Chỉ tiêu khác trong nhóm {activeGroup}</span>
              <small>{otherVisible.length} chỉ tiêu</small>
            </div>
            {otherVisible.map(renderRule)}
          </>
        ) : (
          visible.map(renderRule)
        )}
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
