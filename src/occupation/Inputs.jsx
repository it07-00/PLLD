import React, { useDeferredValue, useMemo, useState } from 'react'
import { plannedFirst, selectionRoles } from '../utils/assessmentPlan.mjs'
import { averageLabel, conversionKind, dustCondition, dustOptions, importReading, importStandard, matchesStandard, measurementText, readingFields, readingText, representative, resolveStandard, standardLabel, stripXlsxComments } from '../utils/environment.mjs'
import { Modal, ConfirmModal, Button } from '../components/UI/UI'
import { DeviceField, Panel, Badge, Table, Field, Times, Values, Scale, bind, person, when } from './ui'

const headers = {
  workers: ['Mã', 'Họ tên', 'Ca', 'Phút'],
  measures: [
    'Chỉ tiêu',
    'Vị trí',
    'Ca',
    'Thời điểm 1',
    'Thời điểm 2',
    'Thời điểm 3',
    'Kết quả 1',
    'Kết quả 2',
    'Kết quả 3',
    'Lần đại diện',
    'Căn cứ',
    'Độ ẩm',
    'Tốc độ gió',
    'Điều kiện áp dụng',
    'Chế độ (raw/converted)',
    'Giới hạn áp dụng',
    'Căn cứ giới hạn',
    'Đơn vị nồng độ',
    'Mã điều kiện',
    'Tham số (MHz, phút hoặc giờ)',
    'Điều chỉnh TWA (day/week)',
    'Phân tử lượng nếu đo ppm',
  ],
}

function ExcelImportModal({ open, onClose, op, mutate, run, busy, error, standards }) {
  const [rows, set] = useState([])
  const cols = headers[op]

  async function template() {
    const [{ default: ExcelJS }, { saveAs }] = await Promise.all([import('exceljs'), import('file-saver')])
    const wb = new ExcelJS.Workbook()
    const styleHeader = row => {
      row.height = 30
      row.font = { name: 'Times New Roman', bold: true, size: 11, color: { argb: 'FF000000' } }
      row.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
      row.eachCell(cell => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } }
        cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }
      })
    }
    const sheet = wb.addWorksheet('Nhập liệu')
    styleHeader(sheet.addRow(cols))
    sheet.columns.forEach(c => {
      c.width = 24
      c.numFmt = '@'
      c.font = { name: 'Times New Roman', size: 11 }
    })
    sheet.views = [{ state: 'frozen', ySplit: 1 }]
    if (op === 'measures') {
      for (const n of [16, 17, 18]) sheet.getColumn(n).hidden = true
      sheet.getCell('J1').note = 'Chọn 1, 2, 3 hoặc avg cho nhiệt độ, nồng độ và LAeq khi ba khoảng đo tương đương. KPH chỉ dùng cho nồng độ thực đo, không lấy trung bình.'
      sheet.getCell('S1').note = 'Với chỉ tiêu 4, tra đúng loại bụi, nhóm và phân đoạn ở trang Tra điều kiện. Không suy ra nhóm bụi từ tên “bụi toàn phần”.'
      sheet.getCell('T1').note = 'Với TWA, nhập giờ tiếp xúc khi chọn day hoặc week ở cột U. Với điện từ trường, nhập MHz hoặc phút như trang Tra điều kiện.'
      sheet.getCell('V1').note = 'Chỉ điền khi số đo hơi hoặc khí ở đơn vị ppm, điều kiện 25 °C và 1 atm. Đơn vị phân tử lượng g/mol.'
      const guide = wb.addWorksheet('Tra điều kiện')
      styleHeader(guide.addRow(['Chỉ tiêu', 'Mã điều kiện', 'Điều kiện', 'Căn cứ', 'Từ ngày', 'Tham số', 'Trạng thái',
        'Ngừng từ', 'Giới hạn / hệ số', 'Đơn vị đo', 'CAS', 'Kỳ đo', 'Cho phép đổi ppm']))
      for (const s of standards.rows) {
        const gRow = guide.addRow([s.code, s.id, s.label, s.ref, s.from,
          s.formula === 'frequency' ? 'MHz' : s.formula === 'hours' ? 'Phút' : s.adjustable ? 'Giờ nếu chọn day/week' : '',
          s.disabled ? 'Ngừng' : s.review ? 'Cần soát xét' : 'Theo ngày đo', s.until || '', s.limit, s.unit, s.cas, s.period, s.allowPpm ? 'Hơi, khí' : ''])
        gRow.height = 24
        gRow.font = { name: 'Times New Roman', size: 11, color: { argb: 'FF000000' } }
        gRow.alignment = { vertical: 'middle', wrapText: true }
      }
      guide.columns.forEach((c, i) => { c.width = [14, 22, 60, 54, 18, 26, 18, 18, 18, 14, 40, 12, 20][i] })
      guide.views = [{state: 'frozen', ySplit: 1}]
      guide.autoFilter = 'A1:M1'
    }
    saveAs(new Blob([await wb.xlsx.writeBuffer()]), 'Mau-' + op + '.xlsx')
  }

  async function load(file) {
    set([])
    const { default: ExcelJS } = await import('exceljs')
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(await stripXlsxComments(await file.arrayBuffer()))
    const sheet = wb.worksheets[0]
    const list = []
    const seen = new Set()
    const legacy = op === 'measures' && sheet && sheet.columnCount === 14
    const manual = op === 'measures' && sheet && sheet.columnCount === 18
    const originalAuto = op === 'measures' && sheet && sheet.columnCount === 20
    const expected = legacy || manual || originalAuto ? cols.slice(0, sheet.columnCount) : cols
    if (originalAuto) expected[19] = 'Tần số MHz hoặc số phút'
    if (!sheet || expected.some((c, i) => sheet.getCell(1, i + 1).text.trim() !== c))
      throw Error('Tiêu đề không khớp. Hãy dùng tệp mẫu.')
    sheet.eachRow((row, i) => {
      if (i === 1) return
      const data = cols.map((_, k) => {
        const cell = row.getCell(k + 1)
        if (cell.formula) throw Error('Dòng ' + i + ' chứa công thức. Dán giá trị trước khi nhập.')
        return cell.value instanceof Date ? cell.value.toISOString().slice(0, 16) : cell.text.trim()
      })
      if (!data.some(Boolean)) return
      const [code, name, shift, v] = data
      const key = (op === 'workers' ? code : [...data.slice(0, 4), data[18]].join('|')).toLowerCase()
      if (op === 'measures' && data[9] === 'avg' && (!averageLabel(code, data[14] || (legacy ? 'converted' : 'raw')) || data.slice(6,9).includes('KPH')))
        throw Error('Dòng ' + i + ' không thể lấy trung bình ba lần.')
      if (!code || seen.has(key)) throw Error('Dòng ' + i + ' thiếu hoặc trùng mã / bộ đo.')
      seen.add(key)
      list.push(
        op === 'workers'
          ? { code, name, shift, minutes: v }
          : {
              code,
              position: name,
              shift,
              times: data.slice(3, 6),
              values: data.slice(6, 9),
              pick: data[9],
              basis: data[10],
              humidity: data[11],
              wind: data[12],
              scope: data[13],
              ...(legacy || manual ? importReading(code, data.slice(14), legacy, i)
                : importStandard(standards.rows, code, data.slice(3, 6), data.slice(14), i)),
            }
      )
    })
    if (!list.length || list.length > 5000) throw Error('Chọn tệp chứa từ 1 đến 5.000 dòng.')
    set(list)
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        set([])
        onClose()
      }}
      title={op === 'workers' ? 'Nhập danh sách NLĐ từ Excel' : 'Nhập kết quả đo Nhóm A từ Excel'}
      subtitle="Máy chủ kiểm tra tính hợp lệ toàn bộ các dòng trước khi ghi vào cơ sở dữ liệu dự án."
      size="lg"
      className="occ"
      busy={busy}
      error={error}
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              set([])
              onClose()
            }}
          >
            Đóng
          </Button>
          {rows.length > 0 && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={async () => {
                if (await mutate(op, { rows })) {
                  set([])
                  onClose()
                }
              }}
            >
              {busy ? 'Đang nhập...' : `Nhập ${rows.length} dòng`}
            </Button>
          )}
        </>
      }
    >
      <p style={{ marginTop: 0 }}>
        {op === 'measures'
          ? 'Nhập thời điểm dạng 2026-01-31T08:00. Với đáp án theo mức, nhập số cột điểm (1 – 6).'
          : 'Giữ cột mã NLĐ ở định dạng văn bản để bảo toàn số 0 ở đầu.'}
      </p>
      {op === 'measures' && <p>
        Mẫu mới tự tra giới hạn theo ngày đo và mã ở trang “Tra điều kiện”.
        Tiếng ồn mặc định 8 giờ. Nhập <b>converted</b> nếu số liệu đã quy đổi.
        Khi điều chỉnh TWA, nhập số giờ ở cột T và day hoặc week ở cột U. Chỉ điền cột V nếu kết quả hơi, khí là ppm ở 25 °C và 1 atm.
        Mẫu cũ 14 cột dùng giá trị đã quy đổi. Mã 3, 4 nhập tỷ số C/G, mã 5 nhập phần vượt dBA.
        Không nhập trực tiếp nồng độ hoặc mức ồn tuyệt đối vào mẫu này. Mẫu 18 cột giữ căn cứ nhập tay.
      </p>}
      <div className="oc-actions" style={{ height: 'auto', marginBottom: 12 }}>
        <button type="button" onClick={() => run(template)}>
          Tải tệp Excel mẫu
        </button>
        <input
          type="file"
          accept=".xlsx"
          aria-label="Chọn tệp Excel"
          onChange={e => {
            const file = e.target.files[0]
            e.target.value = ''
            if (file) run(() => load(file))
          }}
        />
      </div>
      {rows.length > 0 && (
        <Table
          heads={op === 'workers' ? cols : [...cols.slice(0, 4), 'Giá trị đại diện', 'Cách nhập']}
          rows={rows.map(r => () => [r.code, r.name || r.position, r.shift, r.minutes || r.times[0],
            ...(op === 'workers' ? [] : [representative(r), r.readingMode === 'raw' ? 'Đo thực tế · GH ' + r.standardLimit : conversionKind(r.code) ? 'Đã quy đổi' : 'Trực tiếp'])])}
          size={5}
        />
      )}
    </Modal>
  )
}

export function Workers(ctx) {
  const { workers, allow, locked, mutate, go, check, busy, error, clearError } = ctx
  const [q, search] = useState('')
  const deferredQ = useDeferredValue(q)
  const [workerModal, setWorkerModal] = useState(null)
  const [removingWorker, setRemovingWorker] = useState(null)
  const [excelOpen, setExcelOpen] = useState(false)
  const f = bind(workerModal || {}, setWorkerModal)
  const edit = allow('manager') && !locked

  const [pending, setPending] = useState(() => new URLSearchParams(location.search).get('pending') === '1')
  const indexedWorkers = useMemo(
    () => workers.map(w => ({ w, hay: person(w).toLowerCase() })),
    [workers]
  )
  const list = useMemo(() => {
    const needle = deferredQ.trim().toLowerCase()
    if (!needle && !pending) return workers
    return indexedWorkers.filter(({ w, hay }) => (!pending || !w.done) && hay.includes(needle)).map(item => item.w)
  }, [workers, indexedWorkers, deferredQ, pending])

  return (
    <Panel
      title={'Danh sách khảo sát · ' + workers.length + ' người'}
      sub={'Cỡ mẫu tối thiểu ' + check.required + ' người. Mỗi người có một phiếu riêng trong dự án.'}
      action={
        edit && (
          <div className="oc-actions">
            <button
              type="button"
              onClick={() => {
                clearError?.()
                setExcelOpen(true)
              }}
            >
              Nhập Excel
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                clearError?.()
                setWorkerModal({ code: '', name: '', shift: 'Ca 1', minutes: 480 })
              }}
            >
              + Thêm người lao động
            </button>
          </div>
        )
      }
    >
      <div className="oc-actions oc-filter">
        {[false, true].map(value => <button key={String(value)} aria-pressed={pending === value}
          className={pending === value ? 'primary' : ''} onClick={() => {
            setPending(value)
            const url = new URL(location.href)
            if (value) url.searchParams.set('pending', '1')
            else url.searchParams.delete('pending')
            history.replaceState(history.state, '', url)
          }}>{value ? 'Chưa hoàn tất · ' + workers.filter(w => !w.done).length : 'Tất cả'}</button>)}
      </div>
      <div className="oc-roster">
      <Field label="Tìm theo mã hoặc họ tên" type="search" value={q} onChange={search} />
      <Table
        heads={['Người lao động', 'Ca', 'Phiếu', 'Người ghi', 'Lần cuối', 'Thao tác']}
        rows={list.map(w => () => [
          person(w),
          w.shift + ' · ' + w.minutes + ' phút',
          <Badge state={w.done ? 'ok' : w.modified ? 'pending' : 'empty'}>
            {w.done ? 'Hoàn tất' : w.modified ? 'Nháp' : 'Chưa khảo sát'}
          </Badge>,
          w.username,
          when(w.modified),
          <div className="oc-actions">
            <button onClick={() => go('group-b', w.id)}>Nhóm B</button>
            <button onClick={() => go('group-c', w.id)}>Nhóm C</button>
            <button onClick={() => go('time', w.id)}>Thời gian</button>
            {edit && (
              <button
                onClick={() => {
                  clearError?.()
                  setWorkerModal({
                    worker: w.id,
                    code: w.code,
                    name: w.name,
                    shift: w.shift,
                    minutes: w.minutes,
                  })
                }}
              >
                Sửa
              </button>
            )}
            {edit && !w.modified && (
              <button
                className="danger"
                onClick={() => {
                  clearError?.()
                  setRemovingWorker(w)
                }}
              >
                Gỡ
              </button>
            )}
          </div>,
        ])}
      />

      </div>
      <Modal
        open={Boolean(workerModal && edit)}
        onClose={() => {
          clearError?.()
          setWorkerModal(null)
        }}
        title={workerModal?.worker ? 'Chỉnh sửa thông tin người lao động' : 'Thêm người lao động vào mẫu'}
        size="md"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setWorkerModal(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={async () => {
                if (!workerModal) return
                const ok = workerModal.worker
                  ? await mutate('editWorker', workerModal)
                  : await mutate('workers', { rows: [workerModal] })
                if (ok) setWorkerModal(null)
              }}
            >
              {busy ? 'Đang lưu...' : workerModal?.worker ? 'Lưu thay đổi' : 'Thêm người'}
            </Button>
          </>
        }
      >
        {workerModal && (
          <fieldset disabled={busy}>
            <div className="oc-grid">
              {f('code', 'Mã người lao động *')}
              {f('name', 'Họ và tên *')}
              {f('shift', 'Ca làm việc *')}
              {f('minutes', 'Tổng phút trong ca *', { type: 'number', min: 1, max: 1440 })}
            </div>
          </fieldset>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(removingWorker && edit)}
        onClose={() => {
          clearError?.()
          setRemovingWorker(null)
        }}
        title="Gỡ người lao động khỏi mẫu"
        message={removingWorker ? `Gỡ "${person(removingWorker)}" khỏi danh sách mẫu khảo sát của nghề này?` : ''}
        confirmLabel="Gỡ khỏi mẫu"
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (!removingWorker) return
          if (await mutate('removeWorker', { worker: removingWorker.id })) {
            setRemovingWorker(null)
          }
        }}
      />

      {edit && (
        <ExcelImportModal
          open={excelOpen}
          onClose={() => {
            clearError?.()
            setExcelOpen(false)
          }}
          op="workers"
          mutate={mutate}
          run={ctx.run}
          busy={busy}
          error={error}
        />
      )}
    </Panel>
  )
}

function DustSelection({items, item, change}) {
  const [selection, select] = useState(() => dustCondition(item?.id))
  const {type, group} = selection
  const {types, groups, limits} = dustOptions(items, type, group)
  const reset = next => {
    select(next)
    change('')
  }
  const fraction = ['dust','silica','coal'].includes(type)
  return <>
    <Field label="Loại bụi *" options={types} value={type} onChange={type => reset({type})}/>
    {type === 'dust' && <Field label="Nhóm bụi theo thành phần *" options={groups} value={group || ''}
      onChange={group => reset({type, group})}/>}
    {type && (type !== 'dust' || group) && <Field label={fraction ? 'Phân đoạn và giới hạn gốc *' : 'Điều kiện và giới hạn gốc *'}
      options={limits} value={item?.id || ''} onChange={change}/>}
  </>
}

function StandardSelection({lookup, data, set}) {
  const [query, search] = useState('')
  const {item, items, data: reading} = lookup
  const chemical = String(data.code) === '3'
  const dust = String(data.code) === '4'
  const visible = chemical ? items.filter(s => s === item || matchesStandard(s, query)).sort((a,b) => a.label.localeCompare(b.label,'vi')) : items
  const change = id => set({...data, standardId: id, standardParameter: '', standardVersion: undefined,
    twaBasis: '', ppmWeight: '', values: conversionKind(data.code) === 'ratio' && data.standardId ? [] : data.values})
  const f = bind(data, set)
  return <>
    <div className="oc-grid">
      {chemical && <Field label="Tìm hóa chất, CAS hoặc mã điều kiện" value={query} placeholder="Ví dụ NaOH, 67-64-1, STEL"
        onChange={search} />}
      {dust ? <DustSelection items={items} item={item} change={change}/> :
      <Field label={chemical ? 'Hóa chất và kỳ đo *' : 'Điều kiện áp dụng *'} value={reading.standardId}
        empty={chemical ? (visible.length ? 'Chọn trong ' + visible.length + ' kết quả' : 'Không có kết quả') : 'Chọn…'}
        options={Object.fromEntries(visible.map(s => [s.id, standardLabel(s) + (chemical ? ' · ' + s.ref.split(' · ')[0] : '') + (s.review ? ' · chỉ tra cứu' : '')]))}
        onChange={change} />}
      {item?.formula && f('standardParameter', item.formula === 'hours'
        ? 'Thời gian tiếp xúc (phút) *' : 'Tần số (MHz) *', {inputMode: 'decimal'})}
      {item?.adjustable && <Field label="Giới hạn tiếp xúc ca (TWA)" empty={null} value={data.twaBasis || 'normal'}
        options={{normal:'Theo bảng',day:'Trên 8 giờ/ngày',week:'Trên 40 giờ/tuần'}}
        onChange={v => set({...data, twaBasis: v === 'normal' ? '' : v, standardParameter:''})}/>}
      {item?.adjustable && data.twaBasis && f('standardParameter', data.twaBasis === 'day' ? 'Giờ tiếp xúc trong ngày *' : 'Giờ tiếp xúc trong tuần *', {inputMode:'decimal'})}
      {chemical && item?.allowPpm && item.unit === 'mg/m³' && !item.review && <Field label="Đơn vị kết quả đo" empty={null}
        options={{mass:'mg/m³', ppm:'ppm · chỉ hơi, khí ở 25 °C, 1 atm'}} value={data.ppmWeight ? 'ppm' : 'mass'}
        onChange={v => set({...data, ppmWeight: v === 'ppm' ? '0' : '', values:[]})}/>}
      {data.ppmWeight && <Field label="Phân tử lượng (g/mol) *" inputMode="decimal" value={data.ppmWeight === '0' ? '' : data.ppmWeight}
        onChange={v => set({...data, ppmWeight:v || '0'})}/>}
    </div>
    {item?.cas && <p>CAS {item.cas} · {item.id}</p>}
    {dust && !item && <p>Xác nhận thành phần bụi theo biên bản. Chỉ biết “bụi toàn phần” chưa đủ để chọn nhóm hoặc giới hạn.</p>}
    {dust && item && dustCondition(item.id).type === 'silica' && <p>Nhập nồng độ silic tự do trong phân đoạn đã chọn.</p>}
    {chemical && !item && <p>Đối chiếu đúng dạng chất và kỳ đo. Với hỗn hợp hoặc chất chưa có trong danh mục, cần xác nhận căn cứ chuyên môn trước khi nhập.</p>}
    {item?.period && !item.review && <p>{item.period === 'STEL'
      ? 'Dùng kết quả tiếp xúc ngắn (STEL) đã xác định theo phương pháp đo.'
      : 'Dùng nồng độ trung bình theo thời gian (TWA) của từng mẫu. Chọn một cơ sở điều chỉnh khi có căn cứ.'}</p>}
  </>
}

export function Measures(ctx) {
  const { allow, locked, job, measures, mutate, exposures, workers, devices = [], busy, error, clearError } = ctx
  const [measureModal, setMeasureModal] = useState(null)
  const standards = ctx.standards || {rows: []}
  const lookup = measureModal && resolveStandard(standards.rows, measureModal)
  const reading = lookup?.data
  const summary = measureModal?.sourceMode === 'summary'
  const [deletingMeasure, setDeletingMeasure] = useState(null)
  const [excelOpen, setExcelOpen] = useState(false)
  const f = bind(measureModal || {}, setMeasureModal)
  const roles = useMemo(() => selectionRoles(ctx.check?.plan), [ctx.check?.plan])
  const [scope, setScope] = useState('all')
  const rules = useMemo(() => Object.values(job.rules).filter(r => r.group === 'A')
    .sort(plannedFirst(roles)), [job.rules, roles])
  const planned = rules.filter(rule => roles.has(rule.code))
  const measured = new Set(measures.map(m => m.code))
  const unmeasured = planned.filter(rule => !measured.has(rule.code))
  const filter = planned.length ? scope : 'all'
  const [focusMeasure, focusOn] = useState(ctx.focus?.measure)
  const visibleMeasures = focusMeasure ? measures.filter(m => m.id === focusMeasure) : filter === 'plan' ? measures.filter(m => roles.has(m.code)) : measures
  const r = measureModal ? job.rules[measureModal.code] : null
  const aDevices = useMemo(() => devices.filter(d => d.group === 'A'), [devices])
  const edit = allow('technician') && !locked

  function addMeasure(code) {
    clearError?.()
    setMeasureModal({ ...readingFields(code), position: '', shift: workers[0]?.shift || 'Ca 1', pick: '1', times: [], basis: '' })
  }

  // O(exposures + workers) precomputed lookup map for position_id|shift -> linked worker count
  const linkedCountMap = useMemo(() => {
    const shiftByWorker = new Map()
    for (const w of workers) shiftByWorker.set(w.id, w.shift)
    const counts = new Map()
    const seen = new Set()
    for (const e of exposures) {
      const sh = shiftByWorker.get(e.worker)
      if (!sh) continue
      const pairKey = `${e.position_id}|${sh}|${e.worker}`
      if (seen.has(pairKey)) continue
      seen.add(pairKey)
      const bucket = `${e.position_id}|${sh}`
      counts.set(bucket, (counts.get(bucket) || 0) + 1)
    }
    return counts
  }, [exposures, workers])

  return (
    <>
      <Panel
        title={'Kết quả đo môi trường Nhóm A · ' + measures.length + ' bộ đo'}
        sub="Mỗi bộ đo ghi nhận 3 thời điểm trong ca, lần đo đại diện, thiết bị đo và căn cứ lựa chọn. Liên kết tự động với NLĐ có cùng vị trí và ca làm việc."
        action={
          edit && (
            <div className="oc-actions">
              <button
                type="button"
                onClick={() => {
                  clearError?.()
                  setExcelOpen(true)
                }}
              >
                Nhập Excel
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => addMeasure(unmeasured[0]?.code || rules[0]?.code || '')}
              >
                + Thêm bộ đo A
              </button>
            </div>
          )
        }
      >
        {focusMeasure && <p>Bộ đo #{focusMeasure} <button type="button" onClick={() => focusOn(null)}>Xem tất cả</button></p>}
        {!!planned.length && <div className="oc-actions oc-survey-filters" role="group" aria-label="Phạm vi bộ đo">
          {[['all', 'Tất cả'], ['plan', 'Theo phương án'], ['missing', 'Chưa đo (' + unmeasured.length + ')']].map(([key, label]) =>
            <button key={key} type="button" className={filter === key ? 'primary' : ''}
              aria-pressed={filter === key} onClick={() => setScope(key)}>{label}</button>
          )}
        </div>}
        {filter === 'missing' ? <>
          <p>Chỉ tiêu trong phương án chưa có bộ đo nào cho nghề này. Kiểm tra riêng từng vị trí và ca ở bước Kiểm tra.</p>
          <Table heads={['Chỉ tiêu', 'Vai trò', 'Thao tác']} empty="Mỗi chỉ tiêu trong phương án đều đã có bộ đo."
            rows={unmeasured.map(rule => () => [
              rule.code + ' · ' + rule.name,
              <span className="oc-indicator-role" data-role={roles.get(rule.code)} style={{ marginLeft: 0 }}>{roles.get(rule.code)}</span>,
              edit && <button type="button" aria-label={'Thêm bộ đo cho ' + rule.code}
                onClick={() => addMeasure(rule.code)}>Thêm bộ đo</button>,
            ])} />
        </> : <Table
          heads={['Mã đo', 'Chỉ tiêu', 'Vị trí / ca', 'Thời điểm và kết quả', 'Liên kết', 'Thao tác']}
          rows={visibleMeasures.map(m => () => {
            const n = linkedCountMap.get(`${m.position_id}|${m.shift}`) || 0
            return [
              '#' + m.id,
              <span>{m.code} · {job.rules[m.code].name}{roles.has(m.code) && <span className="oc-indicator-role" data-role={roles.get(m.code)}>{roles.get(m.code)}</span>}</span>,
              m.positionName + ' / ' + m.shift,
              <details>
                <summary>
                  {readingText(job.rules[m.code], m.payload, {storedOnly:job.state==='approved'})}
                </summary>
                {m.payload.sourceMode === 'summary' ? (
                  <div>
                    <Badge state="draft">Số liệu tổng hợp báo cáo</Badge>{' '}
                    {measurementText(job.rules[m.code], m.payload, m.payload.values?.[0])}
                    {m.payload.surveyDates ? ` · Ngày khảo sát: ${m.payload.surveyDates}` : ''}
                  </div>
                ) : (
                  (m.payload.times || []).map((t, i) => (
                    <div key={t}>
                      {t} · {measurementText(job.rules[m.code], m.payload, m.payload.values[i])}
                    </div>
                  ))
                )}
                {[m.payload.standardRef || m.payload.appliedRef, m.payload.basis].filter(Boolean).join(' · ')}
              </details>,
              <Badge state={n ? 'ok' : 'invalid'}>{n} người</Badge>,
              edit && (
                <div className="oc-actions">
                  <button
                    onClick={() => {
                      clearError?.()
                      setMeasureModal({
                        ...m.payload,
                        position: m.positionName,
                        shift: m.shift,
                        code: m.code,
                        editId: m.id,
                      })
                    }}
                  >
                    Sửa
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      clearError?.()
                      setDeletingMeasure(m)
                    }}
                  >
                    Xóa
                  </button>
                </div>
              ),
            ]
          })}
        />}
      </Panel>

      <Modal
        open={Boolean(measureModal && edit)}
        onClose={() => {
          clearError?.()
          setMeasureModal(null)
        }}
        title={
          measureModal?.editId
            ? `Chỉnh sửa bộ đo #${measureModal.editId} (Nhóm A)`
            : 'Thêm bộ đo môi trường tại vị trí (Nhóm A)'
        }
        subtitle={summary ? `Số liệu tổng hợp từ báo cáo · Ngày khảo sát ${measureModal.surveyDates}` : "Ghi nhận ba thời điểm đo tăng dần trong ca, chỉ rõ lần đại diện và thiết bị hiệu chuẩn."}
        size="xl"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setMeasureModal(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || !r || !!lookup?.error}
              onClick={async () => {
                if (!reading || lookup.error) return
                const ok = measureModal.editId
                  ? await mutate('editMeasure', { id: measureModal.editId, row: reading })
                  : await mutate('measures', { rows: [reading] })
                if (ok) setMeasureModal(null)
              }}
            >
              {busy ? 'Đang lưu...' : measureModal?.editId ? 'Lưu cập nhật bộ đo' : 'Lưu bộ đo'}
            </Button>
          </>
        }
      >
        {measureModal && (
          <fieldset disabled={busy}>
            <div className="oc-grid">
              <label className="oc-field"><span>Chỉ tiêu A *</span>
                <select disabled={summary} aria-label="Chỉ tiêu A *" value={measureModal.code}
                  onChange={e => setMeasureModal({ ...measureModal, ...readingFields(e.target.value), pick:'1', scope: '', humidity: '', wind: '' })}>
                  {rules.map(x => <option key={x.code} value={x.code}>
                    {roles.has(x.code) ? roles.get(x.code) + ' · ' : ''}{x.code} · {x.name}
                  </option>)}
                </select>
              </label>
              {f('position', 'Vị trí làm việc *')}
              {f('shift', 'Ca làm việc *')}
            </div>
            {r && (
              <>
                <Scale r={r} />
                {conversionKind(r.code) && r.type === 'number' && <>
                  <div className="oc-grid">
                    {!summary && <Field label="Dạng kết quả" empty={null} value={measureModal.readingMode || 'converted'}
                      options={{raw: 'Số đo thực tế', converted: 'Giá trị đã quy đổi'}}
                      onChange={mode => setMeasureModal({...measureModal, ...readingFields(r.code, mode), pick:'1'})} />}
                    {measureModal.readingMode === 'raw' && measureModal.standardId == null && <>
                      {conversionKind(r.code) === 'ratio' && f('readingUnit', 'Đơn vị chung của số đo và giới hạn *')}
                      {f('standardLimit', 'Giới hạn áp dụng (' + (measureModal.readingUnit || r.unit) + ') *', {inputMode: 'decimal'})}
                      {f('standardRef', 'Căn cứ giới hạn áp dụng *', {placeholder: 'Quy chuẩn, điều kiện áp dụng'})}
                    </>}
                  </div>
                  <p>{measureModal.readingMode === 'raw'
                    ? (conversionKind(r.code) === 'ratio' ? 'Nếu nồng độ không vượt giới hạn, ghi 0 điểm và bỏ khỏi trung bình. Nếu vượt, tính (nồng độ − giới hạn) / giới hạn.' : 'Mức vượt bằng số đo trừ giới hạn. Kiểm tra giới hạn theo điều kiện đo.')
                    : 'Nhập trực tiếp ' + (conversionKind(r.code) === 'ratio' ? 'tỷ số nồng độ / giới hạn (C/G), chưa trừ 1.' : 'mức vượt giới hạn (' + r.unit + ').')}</p>
                </>}
                {!summary && <>
                <Times data={measureModal} set={v => setMeasureModal({...v, standardVersion: undefined})} />
                {lookup.saved || (measureModal.readingMode === 'raw' && measureModal.standardId == null) ? (
                  <p>Giữ căn cứ đã lưu · <button type="button" onClick={() => setMeasureModal({...measureModal,
                    standardId: measureModal.standardId || '', standardVersion: undefined})}>Tra lại theo ngày đo</button></p>
                ) : measureModal.standardId != null && conversionKind(r.code) &&
                  <StandardSelection key={r.code} lookup={lookup} data={measureModal} set={setMeasureModal} />}
                </>}
                {lookup.error ? <p role="alert">{lookup.error}</p> :
                  (reading.appliedRef || reading.standardRef) && <p role="status">
                    {reading.standardLimit && <b>Giới hạn {Number(reading.standardLimit).toLocaleString('vi-VN', {maximumSignificantDigits: 10})} {reading.readingUnit || r.unit} · </b>}
                    {reading.appliedRef || reading.standardRef}
                  </p>}
                <Values r={reading.readingUnit ? {...r, unit: reading.readingUnit} : r} data={measureModal} set={setMeasureModal} measure />
                {!summary && <div className="oc-grid">
                  {f('pick', 'Kết quả đại diện *', { options: { 1: 'Lần 1', 2: 'Lần 2', 3: 'Lần 3',
                    ...(averageLabel(r.code,reading.readingMode) ? {avg:averageLabel(r.code,reading.readingMode)} : {}) } })}
                  <DeviceField devices={aDevices} times={measureModal.times} label="Thiết bị đo Nhóm A"
                    data={measureModal} set={setMeasureModal} />
                </div>}
                {reading.readingMode === 'raw' && conversionKind(r.code) === 'ratio' && <p>Nhập KPH nếu biên bản ghi không phát hiện. Không quy KPH thành số 0 để lấy trung bình.</p>}
                {(reading.pick === 'avg' || reading.readingMode === 'raw' || conversionKind(r.code) === 'ratio') && !lookup.error && <p role="status"><b>{summary ? 'Tổng hợp' : reading.pick === 'avg' ? averageLabel(r.code,reading.readingMode) : 'Lần '+reading.pick} · {readingText(r, reading)}</b></p>}
                {f('basis', 'Căn cứ chọn kết quả / thiết bị / số biên bản *', { area: true })}
              </>
            )}
          </fieldset>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deletingMeasure && edit)}
        onClose={() => {
          clearError?.()
          setDeletingMeasure(null)
        }}
        title="Xóa bộ đo Nhóm A"
        message={
          deletingMeasure
            ? `Xóa bộ đo #${deletingMeasure.id} (${deletingMeasure.code} tại ${deletingMeasure.positionName} / ${deletingMeasure.shift})? Nếu nghề đã tính điểm, hồ sơ sẽ quay về trạng thái thu thập để tính lại.`
            : ''
        }
        confirmLabel="Xóa bộ đo"
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (!deletingMeasure) return
          if (await mutate('deleteMeasure', { id: deletingMeasure.id })) {
            setDeletingMeasure(null)
          }
        }}
      />

      {edit && (
        <ExcelImportModal
          open={excelOpen}
          onClose={() => {
            clearError?.()
            setExcelOpen(false)
          }}
          op="measures"
          standards={standards}
          mutate={mutate}
          run={ctx.run}
          busy={busy}
          error={error}
        />
      )}
    </>
  )
}

export const Picker = React.memo(
  function Picker({ wid, workers, go, tab }) {
    const options = useMemo(
      () => Object.fromEntries(workers.map(w => [w.id, person(w) + ' · ' + w.shift])),
      [workers]
    )
    return (
      <Field
        label="Người lao động"
        value={wid}
        empty={null}
        options={options}
        onChange={id => go(tab, id)}
      />
    )
  },
  (prev, next) => prev.wid === next.wid && prev.workers === next.workers && prev.tab === next.tab
)

export function Exposure(ctx) {
  const { workers, wid, exposures, measures, allow, locked, mutate, busy, error, clearError } = ctx
  const w = workers.find(x => x.id === +wid)
  const edit = allow('technician') && !locked
  const [posModal, setPosModal] = useState(null)
  const [deletingIdx, setDeletingIdx] = useState(null)
  const f = bind(posModal || {}, setPosModal)

  if (!w) return <Panel title="Chưa có người trong mẫu" />

  const rows = exposures
    .filter(e => e.worker === w.id)
    .map(e => ({ position: e.positionName, minutes: e.minutes, basis: e.basis }))
  const total = rows.reduce((s, r) => s + (parseInt(r.minutes) || 0), 0)
  const knownPositions = [...new Set(measures.filter(m => m.shift === w.shift).map(m => m.positionName))]

  return (
    <Panel
      title="Phân bổ thời gian tiếp xúc theo vị trí trong ca"
      action={
        edit && (
          <button
            type="button"
            className="primary"
            onClick={() => {
              clearError?.()
              setPosModal({
                idx: null,
                position: knownPositions[0] || '',
                minutes: Math.max(1, w.minutes - total),
                basis: '',
              })
            }}
          >
            + Thêm vị trí tiếp xúc
          </button>
        )
      }
    >
      <Picker {...ctx} />
      <p>
        {w.shift} ·{' '}
        <Badge state={total === w.minutes ? 'ok' : 'invalid'}>
          {total} / {w.minutes} phút đã phân bổ
        </Badge>{' '}
        · Mỗi vị trí tự động liên kết các bộ đo Nhóm A cùng ca làm việc.
      </p>

      <Table
        heads={['Vị trí làm việc', 'Thời gian (phút)', 'Bộ đo A liên kết cùng ca', 'Căn cứ áp dụng', 'Thao tác']}
        empty="Chưa phân bổ vị trí làm việc nào cho người lao động này."
        rows={rows.map((row, idx) => {
          const matches = measures.filter(m => m.shift === w.shift && m.positionName === row.position)
          return [
            <b>{row.position}</b>,
            row.minutes + ' phút',
            matches.length ? (
              matches.map(x => '#' + x.id + ' (' + x.code + ')').join(', ')
            ) : (
              <span className="oc-error">Chưa có phép đo trùng vị trí &amp; ca</span>
            ),
            row.basis,
            edit && (
              <div className="oc-actions">
                <button
                  onClick={() => {
                    clearError?.()
                    setPosModal({ idx, ...row })
                  }}
                >
                  Sửa
                </button>
                <button
                  className="danger"
                  onClick={() => {
                    clearError?.()
                    setDeletingIdx(idx)
                  }}
                >
                  Xóa
                </button>
              </div>
            ),
          ]
        })}
      />

      <Modal
        open={Boolean(posModal && edit)}
        onClose={() => {
          clearError?.()
          setPosModal(null)
        }}
        title={posModal?.idx !== null ? 'Chỉnh sửa vị trí tiếp xúc' : 'Thêm vị trí tiếp xúc trong ca'}
        subtitle={`${person(w)} · ${w.shift} (${w.minutes} phút)`}
        size="md"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setPosModal(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={async () => {
                if (!posModal) return
                const entry = {
                  position: posModal.position,
                  minutes: posModal.minutes,
                  basis: posModal.basis,
                }
                const nextRows =
                  posModal.idx !== null ? rows.map((x, k) => (k === posModal.idx ? entry : x)) : [...rows, entry]
                if (await mutate('exposure', { worker: w.id, rows: nextRows })) {
                  setPosModal(null)
                }
              }}
            >
              {busy ? 'Đang lưu...' : 'Lưu phân bổ vị trí'}
            </Button>
          </>
        }
      >
        {posModal && (
          <fieldset disabled={busy}>
            <datalist id="oc-modal-positions">
              {knownPositions.map(x => (
                <option key={x} value={x} />
              ))}
            </datalist>
            <div className="oc-grid">
              {f('position', 'Vị trí làm việc *', { list: 'oc-modal-positions' })}
              {f('minutes', 'Thời gian tiếp xúc (phút) *', { type: 'number', min: 1, max: w.minutes })}
            </div>
            {f('basis', 'Căn cứ áp dụng phép đo tại vị trí *', { area: true })}
          </fieldset>
        )}
      </Modal>

      <ConfirmModal
        open={deletingIdx !== null && edit}
        onClose={() => {
          clearError?.()
          setDeletingIdx(null)
        }}
        title="Xóa vị trí tiếp xúc"
        message={
          deletingIdx !== null && rows[deletingIdx]
            ? `Xóa vị trí "${rows[deletingIdx].position}" (${rows[deletingIdx].minutes} phút) khỏi phân bổ ca làm việc của ${person(w)}?`
            : ''
        }
        confirmLabel="Xóa vị trí"
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (deletingIdx === null) return
          const nextRows = rows.filter((_, k) => k !== deletingIdx)
          if (await mutate('exposure', { worker: w.id, rows: nextRows })) {
            setDeletingIdx(null)
          }
        }}
      />
    </Panel>
  )
}
