import React, { useEffect, useMemo, useState } from 'react'
import { Card, DonutChart } from '../UI/UI'
import { CalendarDays, CalendarRange, ClipboardCheck, CircleAlert, ArrowUpRight, ArrowRight } from 'lucide-react'
import styles from './Dashboard.module.css'
import { vietnamDateTime, vietnamWeekStart } from '../../utils/datetime.mjs'
import { dailyCounts, displayDate, distribution, watch } from '../../utils/analysis.mjs'
import { ResultsTable } from '../History/History'

export default function Dashboard({ records, onNavigate }) {
  const [today, setToday] = useState(() => vietnamDateTime().date)
  const [days, setDays] = useState(7)
  useEffect(() => {
    const refresh = () => setToday(vietnamDateTime().date)
    const timer = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  const week = vietnamWeekStart(today)
  const links = [
    ['Hôm nay', CalendarDays, records.filter(r => r.date === today).length, { from: today, to: today }],
    ['Tuần này', CalendarRange, records.filter(r => r.date >= week && r.date <= today).length, { from: week, to: today }],
    ['Tổng lượt kiểm tra', ClipboardCheck, records.length, {}],
    ['Cần theo dõi', CircleAlert, records.filter(watch).length, { rank: 'watch' }],
  ]
  const series = useMemo(() => dailyCounts(records, today, days), [records, today, days])
  const peak = Math.max(1, ...series.map(d => d.count))
  const history = filters => onNavigate('history', { filters })
  return <div className={styles.dashboard}>
    <div className={styles.metrics}>
      {links.map(([title, Icon, value, filters]) =>
        <button key={title} className={styles.metric} onClick={() => history(filters)}>
          <span><Icon size={18} /> {title}</span>
          <strong>{value.toLocaleString('vi-VN')}</strong><ArrowUpRight size={17} />
        </button>)}
    </div>
    <div className={styles.row}>
      <Card>
        <div className="section-head">
          <h2>Lượt kiểm tra theo ngày</h2>
          <div className={styles.period}>
            {[7, 14].map(n => <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>{n} ngày</button>)}
          </div>
        </div>
        <div className={styles.chart}>
          {series.map(({date, count}, index) =>
            <button key={date} onClick={() => history({ from: date, to: date })}
              title={displayDate(date) + ' · ' + count + ' lượt'} aria-label={displayDate(date) + ', ' + count + ' lượt'}>
              <b style={{ height: (count / peak * 80) + '%' }}><span>{count}</span></b>
              <small>{days === 7 || index % 2 ? displayDate(date).slice(0, 5) : ''}</small>
            </button>)}
        </div>
      </Card>
      <Card>
        <div className="section-head"><h2>Phân bố xếp loại</h2>
          <button className="link" onClick={() => onNavigate('stats')}>Thống kê <ArrowRight size={15} /></button>
        </div>
        <DonutChart data={distribution(records)} size={146} strokeWidth={19} />
      </Card>
    </div>
    <Card>
      <div className="section-head"><h2>Kết quả gần đây</h2>
        <button className="link" onClick={() => history({})}>Xem tất cả <ArrowRight size={15} /></button>
      </div>
      {records.length ? <ResultsTable rows={records.slice(0, 8)} view={id => onNavigate('history', id)} /> :
        <div className={styles.empty}>Chưa có kết quả. Chọn “Kiểm tra mới” để tạo hồ sơ đầu tiên.</div>}
    </Card>
  </div>
}
