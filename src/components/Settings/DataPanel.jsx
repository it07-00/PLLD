import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ArchiveRestore, CircleAlert, DatabaseBackup, Download, FileJson, FolderOpen, HardDrive, RefreshCw, Trash2, Upload, X } from 'lucide-react'
import { Button, Card } from '../UI/UI'
import TestRunner from '../NewTest/TestRunner'
import { useToast } from '../UI/Toast'
import { downloadJSON } from '../../store/exports'
import { newId } from '../../utils/session.mjs'
import { formatTime, parseBackup, previewBackup, readBackup, references } from '../../utils/backup.mjs'
import { displayDate } from '../../utils/analysis.mjs'
import RecordManager, { Scope } from './RecordManager'
import styles from './DataPanel.module.css'

const size = bytes => bytes < 1024 * 1024 ? Math.ceil(bytes / 1024) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB'

function saveFile(value) {
  const suffix = value.exportedAt.replace(/[^0-9]/g, '').slice(0, 17)
  downloadJSON(value, 'PLLD-' + suffix + '.json')
  return 'Đã tạo tệp JSON gồm ' + value.records.length + ' hồ sơ. Kiểm tra mục tải xuống của trình duyệt.'
}

function Dialog({ title, busy, close, children, problem }) {
  const ref = useRef(null)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog ref={ref} className={styles.modal} aria-labelledby="action-title"
    onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <div className={styles.head}>
      <h2 id="action-title">{title}</h2>
      <button className={styles.icon} onClick={close} disabled={busy} aria-label="Đóng"><X size={18} /></button>
    </div>
    {problem && <div role="alert" className={styles.error}>{problem}</div>}
    {children}
  </dialog>
}

function Confirmation({ action, close, run, busy }) {
  const [text, setText] = useState('')
  return <>
    <p>{action.description}</p>
    {action.names && <div className={styles.names}>{action.names}</div>}
    {action.phrase && <label className={styles.verify}>Nhập <strong>{action.phrase}</strong> để xác nhận
      <input value={text} onChange={e => setText(e.target.value)} autoComplete="off" /></label>}
    <footer>
      <Button variant="ghost" onClick={close} disabled={busy}>Hủy</Button>
      <Button variant={action.danger ? 'danger' : 'primary'} disabled={busy || Boolean(action.phrase && text.trim() !== action.phrase)}
        onClick={() => run('Đang xử lý…', action.apply, true)}>{busy || action.label}</Button>
    </footer>
  </>
}

function Preview({ action, close, run, busy, onImport }) {
  const { source, current, name, settingsRevision } = action
  const [filters, setFilters] = useState({})
  const [preferences, setPreferences] = useState(false)
  const [restore, setRestore] = useState(false)
  const summary = useMemo(() => !source.draft && previewBackup(source.records, current, filters), [source, current, filters])
  const count = source.draft ? 1 : summary.added.length + (restore ? summary.trash.length : 0)
  const invalid = filters.from && filters.to && filters.from > filters.to
  const apply = () => onImport(source.draft ? { draft: source.draft, draftRevision: action.draftRevision } : {
    records: summary.added, restore: restore ? references(summary.trash) : [],
    settings: preferences ? source.settings : null, settingsRevision,
  })
  return <>
    <div className={styles.fileInfo}><FileJson size={20} /><div><strong>{name}</strong>
      {source.exportedAt && <p>{formatTime(source.exportedAt)}</p>}</div></div>
    {source.draft ? <p>Tiếp tục phiên của <strong>{source.draft.worker.name}</strong> · {source.draft.worker.companyName} · {source.draft.worker.timeline}</p> : <>
      <Scope records={source.records} filters={filters} change={value => { setFilters(value); setRestore(false) }} />
      {invalid && <p role="alert">Khoảng ngày không hợp lệ.</p>}
      <div className={styles.breakdown} aria-live="polite">
        {[[summary.added, 'Hồ sơ mới'], [summary.existing, 'Đã có'], [summary.trash, 'Trong thùng rác'], [summary.ignored, 'Bỏ qua']].map(([list, label]) =>
          <div key={label}><strong>{list.length}</strong>{label}</div>)}
      </div>
      <p>Hồ sơ đang hoạt động được giữ nguyên. Mã lặp, xung đột trong tệp và dòng đã đánh dấu xóa sẽ được bỏ qua.</p>
      {summary.added.length > 0 && <details><summary>Xem hồ sơ sẽ thêm ({summary.added.length})</summary>
        <div className={styles.previewList}>{summary.added.map(r => <div key={r.id}>{r.worker.name} · {r.worker.companyName || 'Chưa gán'} · {displayDate(r.date)} {r.time}</div>)}</div>
      </details>}
      {summary.trash.length > 0 && <details><summary>Xem hồ sơ trong thùng rác ({summary.trash.length})</summary>
        <div className={styles.previewList}>{summary.trash.map(r => <div key={r.id}>{r.worker.name} · {r.worker.companyName || 'Chưa gán'} · {displayDate(r.date)} {r.time}</div>)}</div>
      </details>}
      {summary.trash.length > 0 && <label className={styles.option}>
        <input type="checkbox" checked={restore} onChange={e => setRestore(e.target.checked)} />
        <span>Khôi phục thêm {summary.trash.length} hồ sơ từ thùng rác theo phiên bản hiện có trên máy chủ.</span>
      </label>}
      {source.settings && <label className={styles.option}><input type="checkbox" checked={preferences} onChange={e => setPreferences(e.target.checked)} />
        <span>Thay cài đặt cá nhân và logo bằng dữ liệu trong bản sao.</span></label>}
    </>}
    <footer>
      <Button variant="ghost" disabled={busy} onClick={close}>Hủy</Button>
      <Button disabled={busy || invalid || (!count && !preferences)} onClick={() => run('Đang khôi phục…', apply, true)}>
        {busy || (source.draft ? 'Khôi phục phiên' : count ? 'Khôi phục ' + count + ' hồ sơ' : preferences ? 'Thay cài đặt' : 'Không có hồ sơ mới')}
      </Button>
    </footer>
  </>
}

function Backups({ api, admin, busy, run, ask, hasSession }) {
  const [copies, setCopies] = useState([])
  const [loading, setLoading] = useState(admin)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [drag, setDrag] = useState(false)
  const input = useRef(null)
  const createId = useRef(null)
  useEffect(() => {
    if (!admin) return
    let active = true
    setLoading(true)
    api('backups').then(result => {
      if (active) { setCopies(result.backups); setError('') }
    }).catch(e => { if (active) setError(e.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [admin, api, revision])

  async function create() {
    createId.current ??= newId()
    const { backup } = await api('backup_create', { id: createId.current }).catch(error => {
      if (error.status === 409) createId.current = null
      throw error
    })
    createId.current = null
    setCopies(list => [backup, ...list.filter(item => item.id !== backup.id)])
    return 'Đã sao lưu ' + backup.count + ' hồ sơ trên máy chủ lúc ' + formatTime(backup.exportedAt) + '.'
  }

  async function preview(source, name) {
    if (hasSession) throw new Error('Hãy hoàn tất phiên đang dở trước khi khôi phục.')
    const current = await api('workspace')
    if (current.draft.value) throw new Error('Tài khoản đang có phiên nháp trên máy chủ. Hãy tải lại và hoàn tất phiên trước.')
    if (source.draft && current.records.some(r => String(r.id) === source.draft.id)) throw new Error('Mã phiên này đã có hồ sơ trên máy chủ.')
    ask({ title: 'Xem trước khôi phục', source, current: current.records, settingsRevision: current.settings.revision,
      draftRevision: current.draft.revision, name })
  }

  function openFile(file) {
    if (file && !busy) run('Đang kiểm tra tệp…', async () => preview(await readBackup(file, admin), file.name))
  }

  const readCopy = async id => (await api('backup_read', { id })).backup
  const latest = copies[0]
  return <div className={styles.stack}>
    <div className={admin ? styles.grid : ''}>
      {admin && <Card className={styles.primary}>
        <div className={styles.title}><HardDrive size={20} /><h2>Sao lưu trên máy chủ</h2></div>
        <p>Lưu hồ sơ đo lẻ đang hoạt động và cài đặt cá nhân. Bản JSON không gồm dự án, phiếu nghề, ảnh, thùng rác và phiên nháp. Để lưu toàn bộ, quản trị máy chủ chạy php artisan plld:backup.</p>
        <div className={styles.actions}>
          <Button disabled={busy || loading} onClick={() => run('Đang tạo bản sao…', create)}><DatabaseBackup size={17} />Tạo bản sao</Button>
          <Button variant="ghost" disabled={busy} onClick={() => run('Đang tạo tệp…', async () => {
            const fresh = await api('workspace')
            return saveFile({ format: 'plld-backup', version: 2, exportedAt: new Date().toISOString(),
              records: fresh.records.filter(r => !r.deletedAt), settings: fresh.settings.value })
          })}><Download size={16} />Tải JSON</Button>
        </div>
        <small>{loading ? 'Đang tải lịch sử…' : error ? 'Không tải được lịch sử' : latest ? 'Lần gần nhất · ' + formatTime(latest.exportedAt) : 'Chưa có bản sao trên máy chủ'}</small>
      </Card>}
      <Card className={styles.primary}>
        <div className={styles.title}><ArchiveRestore size={20} /><h2>{admin ? 'Khôi phục từ tệp' : 'Khôi phục phiên nháp'}</h2></div>
        <p>{admin ? 'Chọn tệp JSON để kiểm tra nội dung và mã trùng trước khi khôi phục.' : 'Chọn tệp JSON của phiên đã xuất tạm. Chỉ quản trị viên được nhập hồ sơ.'}</p>
        <input type="file" accept=".json,application/json" ref={input} hidden onChange={e => { openFile(e.target.files[0]); e.target.value = '' }} />
        <button type="button" className={styles.drop} data-drag={drag} disabled={busy}
          onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); openFile(e.dataTransfer.files[0]) }} onClick={() => input.current.click()}>
          <Upload size={20} /><span>Chọn tệp JSON</span> hoặc kéo thả vào đây
        </button>
      </Card>
    </div>
    {admin && <Card>
      <div className={styles.head}>
        <div><h2>Lịch sử sao lưu</h2><p>Các bản sao của tài khoản này trên máy chủ.</p></div>
        <button className={styles.icon} title="Tải lại lịch sử" aria-label="Tải lại lịch sử" disabled={busy || loading} onClick={() => setRevision(v => v + 1)}><RefreshCw size={17} /></button>
      </div>
      {error ? <div role="alert" className={styles.error}>{error}</div> :
        !copies.length && <div className={styles.empty}>{loading ? 'Đang tải…' : 'Chọn “Tạo bản sao” để lưu bản đầu tiên. Tệp tải riêng không xuất hiện ở đây.'}</div>}
      {copies.map(item => <div key={item.id} className={styles.copy}>
        <div><strong>{formatTime(item.exportedAt)}</strong>
          <p>{item.count} hồ sơ · {size(item.bytes)}{item.hasSettings ? ' · Có cài đặt' : ''}</p></div>
        <div className={styles.actions}>
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => run('Đang đối chiếu…', async () =>
            preview(parseBackup(await readCopy(item.id), admin), 'Bản sao trên máy chủ'))}>Xem và khôi phục</Button>
          <button className={styles.icon} aria-label="Tải bản sao" title="Tải bản sao" disabled={busy}
            onClick={() => run('Đang tải…', async () => saveFile(await readCopy(item.id)))}><Download size={17} /></button>
          <button className={styles.icon} aria-label="Xóa bản sao" title="Xóa bản sao" disabled={busy}
            onClick={() => ask({ title: 'Xóa bản sao?', label: 'Xóa bản sao', danger: true,
              description: 'Bản sao lúc ' + formatTime(item.exportedAt) + ' sẽ bị xóa vĩnh viễn. Hồ sơ trong lịch sử kiểm tra vẫn được giữ nguyên.',
              apply: async () => {
                await api('backup_remove', { id: item.id, confirm: 'remove_backup' })
                setCopies(list => list.filter(c => c.id !== item.id))
                return 'Đã xóa bản sao.'
              } })}><Trash2 size={17} /></button>
        </div>
      </div>)}
    </Card>}
  </div>
}

export default function DataPanel({ api, admin, records, archived, onImport, mutate, draft, writer, reload, loading, onBusy }) {
  const [tab, setTab] = useState('backups')
  const [pending, setPending] = useState('')
  const [action, setAction] = useState(null)
  const toast = useToast()
  const [problem, setProblem] = useState('')
  const lock = useRef(false)
  const busy = pending || (loading ? 'Đang tải…' : '')
  const close = () => { setAction(null); setProblem('') }
  const ask = next => { setProblem(''); setAction(next) }
  const hasSession = !!draft

  const saveProgress = (results, progress) => {
    writer.save({ ...draft, results, progress }).catch(err => setProblem(err.message))
  }
  const finish = tests => run('Đang lưu kết quả…', async () => {
    const now = new Date()
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString()
    await writer.finish({ id: draft.id, worker: draft.worker, tests,
      date: local.slice(0, 10), time: local.slice(11, 16), createdAt: now.toISOString() })
    await reload()
    return 'Đã lưu kết quả lên máy chủ.'
  }, true)
  const pause = () => run('Đang lưu phiên…', async () => {
    await writer.flush()
    await reload()
  }, true)

  async function run(label, task, dismiss = false) {
    if (lock.current || loading) return
    lock.current = true
    setProblem('')
    setPending(label)
    onBusy(true)
    try {
      const text = await task()
      if (dismiss) setAction(null)
      if (text) toast.success(text)
    } catch (err) {
      if (err.status === 401) setAction(null)
      setProblem(err.message)
    }
    finally { setPending(''); onBusy(false); lock.current = false }
  }

  const tabs = [['backups', 'Sao lưu', DatabaseBackup], ['records', 'Hồ sơ', FolderOpen, records.length], ['trash', 'Thùng rác', Trash2, archived.length]]
  return <section className={styles.panel}>
    {admin && <nav className={styles.tabs} aria-label="Quản lý dữ liệu">
      {tabs.map(([id, label, Icon, count]) => <button key={id} disabled={!!busy} aria-pressed={tab === id}
        onClick={() => { close(); setTab(id) }}><Icon size={16} />{label}{count != null && <span>{count}</span>}</button>)}
    </nav>}
    {!action && (problem || pending) && <div role={problem ? 'alert' : 'status'} className={problem ? styles.error : styles.notice}>
      {problem && <CircleAlert size={18} />}{problem || pending}
      {!pending && <button className={styles.icon} aria-label="Đóng thông báo" onClick={close}><X size={16} /></button>}
    </div>}
    {draft && tab === 'backups' && <Card className={styles.primary}>
      <h2>Phiên nháp · {draft.worker.name}</h2>
      <p>{draft.worker.companyName} · {draft.worker.timeline}</p>
      <Button disabled={!!busy} onClick={() => ask({ title: 'Tiếp tục phiên · ' + draft.worker.name, resume: true })}>Tiếp tục phiên</Button>
    </Card>}
    {tab === 'backups' ? <Backups {...{ api, admin, run, ask, hasSession }} busy={!!busy} /> :
      <RecordManager key={tab} trash={tab === 'trash'} rows={tab === 'trash' ? archived : records} ask={ask} mutate={mutate} busy={!!busy} />}
    {action && <Dialog title={action.title} busy={!!busy} close={action.resume ? pause : close} problem={problem}>
      {action.resume ? draft && <TestRunner selectedTests={draft.worker.selectedTests}
        initialResults={draft.results} initialProgress={draft.progress} onProgress={saveProgress} onComplete={finish} />
        : action.source ? <Preview {...{ action, close, run, busy, onImport }} /> : <Confirmation {...{ action, close, run, busy }} />}
    </Dialog>}
  </section>
}
