import React, { useState, useMemo } from 'react'
import { Card, Button, Badge, ConfirmModal } from '../UI/UI'
import { Trash2, ArrowDownUp } from 'lucide-react'
import RecordDetail from './RecordDetail'
import Filters from './Filters'
import { displayDate, filterRecords } from '../../utils/analysis.mjs'
import styles from './History.module.css'

export function ResultsTable({ rows, view, onDelete }) {
  const [deletingRow, setDeletingRow] = useState(null)
  const [busy, setBusy] = useState(false)

  return <div className={styles.tableWrap}>
    <table className={styles.table}>
      <thead><tr>
        <th>Người lao động</th><th>Công ty / Đơn vị</th><th>Ngày kiểm tra</th>
        <th>Thính (ms)</th><th>Thị (ms)</th><th>Trí nhớ</th><th>Xếp loại</th>
        {onDelete && <th aria-label="Thao tác" />}
      </tr></thead>
      <tbody>{rows.map(r => <tr className={styles.row} key={r.id}>
        <td><button className="link" onClick={() => view(r.id)}>{r.worker.name}</button>
          <small>STT {r.worker.code || '—'} · {r.worker.timeline}</small></td>
        <td>{r.worker.companyName || '—'}<small>{r.worker.unit || '—'}</small></td>
        <td>{displayDate(r.date)}<small>{r.time || '—'}</small></td>
        {['sound', 'visual', 'memory'].map(key => {
          const test = r.tests[key]
          return <td key={key} data-title={{ sound: "Thính (ms)", visual: "Thị (ms)", memory: "Trí nhớ" }[key]}>{test ? <>
            {key === 'memory' ? test.score + '/6' : Math.round(test.avg)}
            <small>{test.rank.label}</small>
          </> : '—'}</td>
        })}
        <td><Badge label={r.overall.rank} color={r.overall.color} /></td>
        {onDelete && <td><button className={styles.deleteBtn} aria-label={'Chuyển vào thùng rác · ' + r.worker.name}
          onClick={() => setDeletingRow(r)}>
          <Trash2 size={16} />
        </button></td>}
      </tr>)}</tbody>
    </table>

    <ConfirmModal
      open={Boolean(deletingRow)}
      onClose={() => setDeletingRow(null)}
      title="Chuyển hồ sơ vào thùng rác"
      message={deletingRow ? `Chuyển kết quả kiểm tra của "${deletingRow.worker.name}" vào thùng rác?` : ''}
      confirmLabel="Chuyển vào thùng rác"
      busy={busy}
      onConfirm={async () => {
        if (!deletingRow) return
        setBusy(true)
        try {
          await onDelete(deletingRow)
          setDeletingRow(null)
        } finally {
          setBusy(false)
        }
      }}
    />
  </div>
}

export default function History({ records, onDelete, onUpdate, selectedId, settings }) {
  const [filters, setFilters] = useState(selectedId?.filters || {})
  const [page, setPage] = useState(0)
  const [oldest, setOldest] = useState(false)
  const [viewing, setViewing] = useState(selectedId?.filters ? null : selectedId)
  React.useEffect(() => {
    if (selectedId?.filters) {
      setFilters(selectedId.filters)
      setViewing(null)
      setPage(0)
    } else {
      setViewing(selectedId || null)
    }
  }, [selectedId])
  const filtered = useMemo(() => {
    const rows = filterRecords(records, filters)
    return oldest ? rows.reverse() : rows
  }, [records, filters, oldest])
  const total = Math.ceil(filtered.length / 20)
  const current = Math.min(page, Math.max(0, total - 1))
  const record = records.find(r => r.id === viewing)
  if (record) return <RecordDetail key={record.updatedAt} settings={settings} record={record} onBack={() => setViewing(null)} onDelete={onDelete} onUpdate={onUpdate} />
  return <div className={styles.history}>
    <Filters records={records} value={filters} change={next => { setFilters(next); setPage(0) }} results={filtered} />
    <Card>
      <div className={styles.listHead}>
        <h2 className={styles.listTitle}>
          Kết quả kiểm tra <span className={styles.listCount}>({filtered.length.toLocaleString('vi-VN')} hồ sơ)</span>
        </h2>
        <Button variant="ghost" size="sm" onClick={() => { setOldest(!oldest); setPage(0) }}>
          <ArrowDownUp size={14} /> {oldest ? 'Cũ nhất trước' : 'Mới nhất trước'}
        </Button>
      </div>
      {filtered.length ? <ResultsTable rows={filtered.slice(current * 20, current * 20 + 20)} view={id => { setViewing(id); window.scrollTo(0, 0) }} onDelete={onDelete} />
        : <div className={styles.emptyState}>{records.length ? 'Không có kết quả phù hợp. Hãy thay đổi bộ lọc.' : 'Chưa có lượt kiểm tra nào.'}</div>}
      {total > 1 && <div className={styles.pagination}>
        <Button variant="ghost" size="sm" disabled={!current} onClick={() => setPage(current - 1)}>← Trước</Button>
        <span className={styles.pageInfo}>Trang {current + 1} / {total}</span>
        <Button variant="ghost" size="sm" disabled={current + 1 >= total} onClick={() => setPage(current + 1)}>Sau →</Button>
      </div>}
    </Card>
  </div>
}
