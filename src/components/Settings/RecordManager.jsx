import React, { useMemo, useState } from 'react'
import { ArchiveRestore, Download, Trash2 } from 'lucide-react'
import { Button, Card, Input, Select } from '../UI/UI'
import { companyOptions } from '../../utils/company.mjs'
import { displayDate } from '../../utils/analysis.mjs'
import { formatTime, selectRecords } from '../../utils/backup.mjs'
import { downloadJSON } from '../../store/exports'
import styles from './DataPanel.module.css'

const LIMIT = 12

export function Scope({ records, filters, change, search = false }) {
  const companies = useMemo(() => companyOptions(records), [records])
  const field = key => ({
    value: filters[key] || '',
    onChange: e => change({ ...filters, [key]: e.target.value }),
  })
  return <div className={styles.scope}>
    {search && <Input label="Tìm kiếm" type="search" placeholder="Họ tên, STT, đơn vị…" {...field('query')} />}
    <Select label="Công ty" value={filters.unassigned ? 'missing' : filters.company ? 'c:' + filters.company : ''}
      onChange={e => change({ ...filters, unassigned: e.target.value === 'missing', company: e.target.value.startsWith('c:') ? e.target.value.slice(2) : '' })}>
      <option value="">Tất cả công ty</option>
      {records.some(r => !r.worker.companyName) && <option value="missing">Chưa gán công ty</option>}
      {companies.map(c => <option key={c.key} value={'c:' + c.key}>{c.name} ({c.count})</option>)}
    </Select>
    <Input label="Kiểm tra từ ngày" type="date" {...field('from')} />
    <Input label="Đến ngày" type="date" {...field('to')} />
  </div>
}

export default function RecordManager({ rows, trash, ask, mutate, busy }) {
  const [filters, setFilters] = useState({})
  const [page, setPage] = useState(0)
  const [checked, setChecked] = useState(new Set())
  const [company, setCompany] = useState('')
  const filtered = useMemo(() => {
    const list = selectRecords(rows, filters)
    return trash ? list.sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt)) : list
  }, [rows, filters, trash])
  const selected = filtered.filter(r => checked.has(r.id))
  const pages = Math.ceil(filtered.length / LIMIT)
  const current = Math.max(0, Math.min(pages - 1, page))
  const visible = filtered.slice(current * LIMIT, (current + 1) * LIMIT)
  const active = Object.values(filters).some(Boolean)
  const all = selected.length > 0 && selected.length === filtered.length
  const invalid = filters.from && filters.to && filters.from > filters.to
  const change = value => { setFilters(value); setChecked(new Set()); setPage(0) }
  const select = id => {
    const next = new Set(checked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setChecked(next)
  }

  function request(type, items, empty = false) {
    if (!items.length) return
    const count = items.length + ' hồ sơ'
    const purge = type === 'purge'
    const label = {
      restore: 'Khôi phục', archive: 'Chuyển vào thùng rác', assign: 'Gán công ty', purge: empty ? 'Dọn sạch thùng rác' : 'Xóa vĩnh viễn',
    }[type]
    const result = {
      restore: 'Đã khôi phục ' + count + '.',
      archive: 'Đã chuyển ' + count + ' vào thùng rác.',
      assign: 'Đã gán ' + count + ' cho ' + company.trim() + '.',
      purge: 'Đã xóa vĩnh viễn ' + count + ' khỏi thùng rác.',
    }[type]
    const description = {
      restore: 'Đưa ' + count + ' trở lại lịch sử chung của tất cả tài khoản.',
      archive: 'Chuyển ' + count + ' khỏi lịch sử chung. Bạn có thể khôi phục trong thùng rác.',
      assign: 'Gán ' + count + ' chưa có công ty cho “' + company.trim() + '”.',
      purge: (empty ? 'Toàn bộ ' : '') + count + ' sẽ bị xóa vĩnh viễn khỏi máy chủ. Không thể hoàn tác từ thùng rác. Các bản sao đã tạo vẫn được giữ nguyên.',
    }[type]
    ask({
      title: label + '?', description, label, danger: purge || type === 'archive',
      phrase: purge && (empty || items.length > 1) ? 'XÓA ' + items.length : '',
      names: items.map(r => <div key={r.id}><b>{r.worker.name}</b> · STT {r.worker.code || '—'} · {r.worker.companyName || 'Chưa gán'} · {displayDate(r.date)} {r.time} · {r.worker.timeline}</div>),
      apply: async () => {
        await mutate(type, items, purge ? { confirm: 'purge_trash', emptyTrash: empty } : type === 'assign' ? { companyName: company.trim() } : {})
        setChecked(new Set())
        if (type === 'assign') { setCompany(''); change({}) }
        return result
      },
    })
  }

  return <Card className={styles.stack}>
    <div className={styles.head}>
      <div><h2>{trash ? 'Thùng rác' : 'Quản lý hồ sơ'}</h2>
        <p>{trash ? 'Khôi phục về lịch sử chung hoặc xóa vĩnh viễn hồ sơ đã chọn.' : 'Lọc và chọn hồ sơ để tải JSON, gán công ty hoặc chuyển vào thùng rác.'}</p>
      </div>
      {trash && rows.length > 0 && !active && !selected.length && <button className={styles.red} disabled={busy} onClick={() => request('purge', rows, true)}>
        <Trash2 size={16} /> Dọn sạch thùng rác ({rows.length})
      </button>}
    </div>
    {(rows.length > 0 || active) && <>
      <Scope records={rows} filters={filters} change={change} search />
      {invalid && <div className={styles.error} role="alert">Ngày bắt đầu phải trước hoặc trùng ngày kết thúc.</div>}
      <div className={styles.toolbar}>
        <label className={styles.option}>
          <input type="checkbox" checked={all} disabled={!filtered.length || busy} ref={el => { if (el) el.indeterminate = !!selected.length && !all }}
            onChange={() => setChecked(new Set(all ? [] : filtered.map(r => r.id)))} />
          Chọn tất cả {filtered.length} kết quả
        </label>
        {active && <button className="link" disabled={busy} onClick={() => change({})}>Xóa bộ lọc</button>}
        {selected.length > 0 && <strong>Đã chọn {selected.length}</strong>}
      </div>
      {selected.length > 0 && <div className={styles.actions}>
        {trash ? <>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => request('restore', selected)}>Khôi phục đã chọn</Button>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => request('purge', selected)}>Xóa vĩnh viễn đã chọn</Button>
        </> : <>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => downloadJSON({
            format: 'plld-backup', version: 2, exportedAt: new Date().toISOString(), records: selected, settings: null,
          }, 'PLLD-' + selected.length + '-ho-so-' + Date.now() + '.json')}><Download size={16} />Tải JSON đã chọn</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => request('archive', selected)}>Chuyển vào thùng rác</Button>
          {selected.every(r => !r.worker.companyName) && <>
            <Input aria-label="Công ty cần gán" placeholder="Tên công ty" maxLength={255} list="companies" value={company} onChange={e => setCompany(e.target.value)} />
            <datalist id="companies">{companyOptions(rows).map(c => <option key={c.key} value={c.name} />)}</datalist>
            <Button size="sm" disabled={busy || !company.trim()} onClick={() => request('assign', selected)}>Gán công ty</Button>
          </>}
        </>}
      </div>}
    </>}
    {!visible.length ? <div className={styles.empty}>{active ? 'Không có hồ sơ phù hợp với bộ lọc.' : trash ? 'Thùng rác đang trống.' : 'Chưa có hồ sơ kiểm tra.'}</div> :
      <div>{visible.map(r => <div className={styles.record} key={r.id}>
        <label className={styles.option}>
          <input type="checkbox" disabled={busy} checked={checked.has(r.id)} aria-label={'Chọn ' + r.worker.name + ' · ' + displayDate(r.date) + ' · ' + r.worker.timeline} onChange={() => select(r.id)} />
          <span><b>{r.worker.name}</b><small>STT {r.worker.code || '—'} · {r.worker.companyName || 'Chưa gán công ty'}</small></span>
        </label>
        <div>{displayDate(r.date)} {r.time}<small>{r.worker.timeline} · {r.worker.unit || '—'}</small></div>
        {trash && <><div><small>Đã xóa lúc</small>{formatTime(r.deletedAt)}</div>
          <div className={styles.actions}>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => request('restore', [r])}><ArchiveRestore size={15} />Khôi phục</Button>
            <button className={styles.red} disabled={busy} onClick={() => request('purge', [r])}>Xóa vĩnh viễn</button>
          </div></>}
      </div>)}</div>}
    {pages > 1 && <div className={styles.pages}>
      <Button variant="ghost" size="sm" disabled={!current || busy} onClick={() => setPage(current - 1)}>Trước</Button>
      Trang {current + 1} / {pages}
      <Button variant="ghost" size="sm" disabled={current + 1 >= pages || busy} onClick={() => setPage(current + 1)}>Sau</Button>
    </div>}
  </Card>
}
