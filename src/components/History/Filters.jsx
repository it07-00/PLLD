import React, { useMemo, useState } from 'react'
import { Download, RotateCcw } from 'lucide-react'
import { Card, Button, Input, Select } from '../UI/UI'
import { useToast } from '../UI/Toast'
import { exportExcel } from '../../store/exports'
import { companyOptions, normalizeCompanyName } from '../../utils/company.mjs'
import { normalizeText } from '../../utils/records.mjs'
import { ranks } from '../../utils/analysis.mjs'
import styles from './History.module.css'

export default function Filters({ records, value, change, results }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const companies = useMemo(() => companyOptions(records), [records])
  const units = useMemo(() => {
    const list = new Map()
    for (const { worker: w } of records) {
      if (value.company && normalizeCompanyName(w.companyName) !== value.company) continue
      if (w.unit) list.set(normalizeText(w.unit), w.unit)
    }
    return [...list].sort(([a], [b]) => a.localeCompare(b, 'vi'))
  }, [records, value.company])
  const field = key => ({
    id: 'filter-' + key, value: value[key] || '',
    onChange: e => change({ ...value, ...(key === 'company' && { unit: '' }), [key]: e.target.value }),
  })
  const invalid = value.from && value.to && value.from > value.to
  return <Card>
    <div className={styles.filterGrid}>
      <Input label="Tìm kiếm" placeholder="Họ tên, STT, chức danh…" {...field('query')} type="search" />
      <Select label="Công ty" {...field('company')}>
        <option value="">Tất cả công ty</option>
        {companies.map(c => <option key={c.key} value={c.key}>{c.name}</option>)}
      </Select>
      <Select label="Đơn vị" {...field('unit')}>
        <option value="">Tất cả đơn vị</option>
        {units.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </Select>
      <Select label="Xếp loại" {...field('rank')}>
        <option value="">Tất cả xếp loại</option>
        <option value="watch">Cần theo dõi</option>
        {ranks.map(rank => <option key={rank}>{rank}</option>)}
      </Select>
      <Input label="Từ ngày" type="date" {...field('from')} />
      <Input label="Đến ngày" type="date" {...field('to')} />
      <Select label="Thời điểm" {...field('shift')}>
        <option value="">Tất cả các ca</option><option>Đầu ca</option><option>Giữa ca</option><option>Cuối ca</option>
      </Select>
      <Select label="Bài kiểm tra" {...field('test')}>
        <option value="">Tất cả các bài</option><option value="sound">Thính vận động</option>
        <option value="visual">Thị vận động</option><option value="memory">Trí nhớ</option>
      </Select>
    </div>
    <div className={styles.filterInfo}>
      {invalid ? <span role="alert">Ngày bắt đầu phải trước hoặc trùng ngày kết thúc.</span> :
        <strong aria-live="polite">{results.length} / {records.length} lượt kiểm tra</strong>}
      {Object.values(value).some(Boolean) && <button type="button" className="link" onClick={() => change({})}><RotateCcw size={14} /> Xóa bộ lọc</button>}
      <Button variant="ghost" size="sm" disabled={!results.length || busy} onClick={async () => {
        setBusy(true)
        try {
          await exportExcel(results)
          toast.success('Đã tạo tệp Excel.')
        } catch (error) {
          toast.error(error.message)
        } finally { setBusy(false) }
      }}><Download size={16} /> {busy ? 'Đang xuất…' : 'Xuất Excel'}</Button>
    </div>
  </Card>
}
