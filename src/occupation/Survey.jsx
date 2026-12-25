import React, { useState, useRef, useEffect } from 'react'
import { Field, Panel, Table, Times, Scale, Badge, Values, when, person, fmt, jobTitle, bind } from './ui'
import { Picker } from './Inputs'
import TestRunner from '../components/NewTest/TestRunner'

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

function Answer({ r, a, set, x, photo, upload, disabled }) {
  const [test, start] = useState('')
  const [image, show] = useState('')
  const f = bind(a, set)
  const testName = tests[r.code]

  return (
    <div className="oc-item">
      <div className="oc-line">
        <h4>
          {r.code} · {r.name}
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
          {f(
            'note',
            a.status === 'na' ? 'Lý do không áp dụng' : r.evidence || 'Ghi chú / thiết bị / nguồn số liệu',
            { area: true }
          )}
        </div>
        {!a.status && (
          <>
            <Values
              r={r}
              data={a}
              set={v => {
                if (v.value !== a.value) delete v.valueTest
                if (v.end !== a.end) delete v.endTest
                set(v)
              }}
            />
            {testName && ['increase', 'decrease'].includes(r.type) && (
              <div className="oc-actions" style={{ margin: '10px 0' }}>
                <button type="button" className={test === 'value' ? 'primary' : ''} onClick={() => start('value')}>
                  ▶ Đo đầu ca bằng công cụ tích hợp
                </button>
                <button type="button" className={test === 'end' ? 'primary' : ''} onClick={() => start('end')}>
                  ▶ Đo cuối ca bằng công cụ tích hợp
                </button>
                {test && (
                  <button type="button" onClick={() => start('')}>
                    Hủy đo
                  </button>
                )}
              </div>
            )}
            {test && (
              <TestRunner
                key={test}
                selectedTests={{ [testName]: true }}
                onComplete={v => {
                  const result = v[testName]
                  set({
                    ...a,
                    [test]: result.avg ?? result.score,
                    [test + 'Test']: { ...result, at: new Date().toISOString() },
                  })
                  start('')
                }}
              />
            )}
            <div className="oc-grid">
              {f('observations', 'Ghi nhận ba thời điểm hoặc mã biên bản (bắt buộc khi hoàn tất)', {
                area: true,
              })}
              <label className="oc-field">
                Ảnh minh chứng
                <input
                  type="file"
                  accept="image/*"
                  onChange={e => {
                    const file = e.target.files[0]
                    if (file) upload(file)
                    show('')
                    e.target.value = ''
                  }}
                />
              </label>
            </div>
          </>
        )}
      </fieldset>
      {a.photo && (
        <button type="button" onClick={async () => show(image ? '' : await photo(a.photo))}>
          {image ? 'Ẩn ảnh' : 'Xem ảnh #' + a.photo}
        </button>
      )}
      {image && <img src={image} alt={'Minh chứng ' + r.code} />}
      {x?.error && <p className="oc-error">{x.error}</p>}
      {x?.base != null && (
        <p>
          {x.formula} · {r.type === 'choice' ? x.band : fmt(x.value) + ' ' + r.unit} ·{' '}
          <b>{x.base} điểm trước điều chỉnh</b>
        </p>
      )}
    </div>
  )
}

export default function Survey(ctx) {
  const { wid, request, allow, locked, dirty, job, project, run, fixedGroup, bSub = 'all', onChangeBSub, go } = ctx
  const [data, set] = useState(null)
  const [check, inspect] = useState(null)
  const [status, tell] = useState('')
  const [err, fail] = useState('')
  const [group, select] = useState(fixedGroup || 'B')
  const [query, search] = useState('')
  const [history, list] = useState([])
  const [remote, compare] = useState(null)
  const [reason, explain] = useState('')
  const [pending, wait] = useState(false)
  const ref = useRef({})
  const worker = Number(wid)
  const edit = allow('surveyor') && !locked
  const q = ref.current

  useEffect(() => {
    if (fixedGroup) select(fixedGroup)
  }, [fixedGroup])

  function accept(w, inspection) {
    q.form = { ...w.payload, answers: w.payload.answers || {} }
    q.revision = w.revision
    q.done = w.done
    dirty.current = false
    inspect(inspection)
    set({ ...w, payload: q.form })
    fail('')
    compare(null)
    tell(w.done ? 'Đã hoàn tất phiếu' : w.revision ? 'Đã lưu nháp' : 'Chưa nhập')
  }

  useEffect(() => {
    if (!wid) return
    q.active = true
    request('survey', { worker })
      .then(v => {
        if (q.active) accept(v.worker, v.inspection)
      })
      .catch(e => fail(e.message))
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

  async function save(done = false) {
    if (q.sending || !q.active || q.conflict) return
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
      q.done = done
      inspect(r.inspection)
      if (q.validation) {
        fail(q.validation)
        q.validation = ''
      }
      if (q.form === form) {
        dirty.current = false
        tell(done ? 'Đã hoàn tất phiếu' : 'Đã lưu nháp · v' + r.revision)
      } else q.timer = setTimeout(() => save(), 300)
    } catch (e) {
      if (!q.active) return
      tell('Chưa lưu')
      fail(e.message)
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
      } else if (!e.status || e.status >= 500) q.timer = setTimeout(() => save(done && q.form === form), 5000)
      else if (done && dirty.current) {
        q.validation = e.message
        q.timer = setTimeout(() => save(), 800)
      }
    } finally {
      q.sending = false
      wait(false)
    }
  }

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

  const activeGroup = fixedGroup || group
  const form = data.payload
  const allGroupRules = Object.values(job.rules).filter(r => r.group === activeGroup)
  const subFiltered =
    activeGroup === 'B' && bSub && bSub !== 'all'
      ? allGroupRules.filter(r =>
          bSub === 'other' ? !['14.1', '14.2', '15.2', '17.3'].includes(r.code) : r.code === bSub
        )
      : allGroupRules

  const visible = subFiltered.filter(r =>
    (r.code + ' ' + r.name).toLowerCase().includes(query.trim().toLowerCase())
  )
  const empty = visible.filter(
    r => !form.answers[r.code] || Object.values(form.answers[r.code]).every(v => v === '')
  )
  const answer = (code, a) => change({ ...q.form, answers: { ...q.form.answers, [code]: a } })

  return (
    <>
      <Panel
        title={
          (activeGroup === 'B' ? 'Đo & đánh giá Nhóm B' : 'Khảo sát Ecgônômi Nhóm C') +
          ' · ' +
          person(data)
        }
        sub={project.company + ' / ' + jobTitle(job) + ' · ' + data.shift + ' · ' + data.minutes + ' phút'}
      >
        <Picker {...ctx} />
        <p>
          {data.username ? 'Cập nhật gần nhất bởi ' + data.username + ' · ' + when(data.modified) : 'Phiếu mới'} ·{' '}
          <b>{status}</b>
        </p>
        <fieldset disabled={!edit}>
          <Times data={form} set={change} />
        </fieldset>
        <details>
          <summary onClick={() => run(async () => list((await request('history', { worker })).rows))}>
            Lịch sử phiên bản &amp; Khôi phục phiếu
          </summary>
          <Table
            heads={['Mã', 'Người ghi', 'Thời điểm', '']}
            rows={history.map(h => [
              h.id,
              h.username,
              when(h.created),
              edit && (
                <button
                  disabled={pending || dirty.current}
                  onClick={() =>
                    confirm('Khôi phục thành bản nháp mới?') &&
                    run(async () => {
                      await request('recover', { worker, id: h.id, revision: q.revision })
                      const x = await request('survey', { worker })
                      accept(x.worker, x.inspection)
                    })
                  }
                >
                  Khôi phục
                </button>
              ),
            ])}
          />
        </details>
      </Panel>

      <div className="oc-save">
        <span className="oc-tag ok">
          Nhóm {activeGroup} đã ghi nhận: {check?.counts[activeGroup] || 0}/{allGroupRules.length} chỉ tiêu
        </span>
        {activeGroup === 'B' ? (
          <button type="button" onClick={() => go('group-c', wid)}>
            Chuyển sang Nhóm C ({check?.counts.C || 0}/{Object.values(job.rules).filter(r => r.group === 'C').length}) →
          </button>
        ) : (
          <button type="button" onClick={() => go('group-b', wid)}>
            ← Mở Nhóm B ({check?.counts.B || 0}/{Object.values(job.rules).filter(r => r.group === 'B').length})
          </button>
        )}
        <span aria-live="polite">{status}</span>
        {edit && (
          <>
            <button type="button" disabled={pending || !!remote} onClick={() => save()}>
              Lưu nháp
            </button>
            <button
              type="button"
              disabled={pending || !!remote}
              className="primary"
              onClick={() => save(true)}
            >
              Hoàn tất phiếu B &amp; C
            </button>
          </>
        )}
        {err && (
          <span role="alert" className="oc-error">
            {err}
          </span>
        )}
      </div>

      {remote && (
        <Panel title="Phiếu trên máy chủ đã thay đổi">
          <p>Bản đang nhập vẫn còn trên màn hình. Đối chiếu trước khi chọn phiên bản.</p>
          <pre>{JSON.stringify(remote.worker.payload, null, 2)}</pre>
          <div className="oc-actions">
            <button
              onClick={() => {
                q.conflict = false
                accept(remote.worker, remote.inspection)
              }}
            >
              Dùng bản máy chủ
            </button>
            <button
              onClick={() => {
                if (confirm('Lưu toàn bộ bản đang nhập thay cho bản vừa xem?')) {
                  q.conflict = false
                  q.revision = remote.worker.revision
                  compare(null)
                  save()
                }
              }}
            >
              Lưu bản của tôi sau đối chiếu
            </button>
          </div>
        </Panel>
      )}

      {activeGroup === 'B' && onChangeBSub && (
        <nav aria-label="Công cụ Nhóm B" style={{ marginTop: 0 }}>
          {B_SUBFILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-current={bSub === key ? 'page' : undefined}
              onClick={() => onChangeBSub(key)}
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
      >
        <Field label="Lọc nhanh theo tên hoặc mã chỉ tiêu" type="search" value={query} onChange={search} />
        {edit && !!empty.length && (
          <details>
            <summary>Đánh dấu không áp dụng cho {empty.length} mục trống đang hiển thị</summary>
            <div className="oc-grid">
              <Field label="Căn cứ loại trừ chung" value={reason} onChange={explain} />
              <button
                type="button"
                disabled={!reason.trim()}
                onClick={() => {
                  const answers = { ...form.answers }
                  empty.forEach(r => {
                    answers[r.code] = { status: 'na', note: reason }
                  })
                  change({ ...form, answers })
                  explain('')
                }}
              >
                Áp dụng cho {empty.map(r => r.code).join(', ')}
              </button>
            </div>
          </details>
        )}
        {visible.map(r => (
          <Answer
            key={r.code}
            r={r}
            disabled={!edit}
            a={form.answers[r.code] || {}}
            x={
              locked && check?.answers[r.code]?.base
                ? { ...check.answers[r.code], status: 'confirmed' }
                : check?.answers[r.code]
            }
            set={a => answer(r.code, a)}
            upload={file =>
              run(async () => {
                const { id } = await request('upload', { worker, code: r.code, image: await jpeg(file) })
                if (q.active) answer(r.code, { ...q.form.answers[r.code], photo: id })
              })
            }
            photo={id => run(async () => (await request('photo', { id, worker })).image)}
          />
        ))}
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
