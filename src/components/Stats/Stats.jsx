import React, { useMemo, useState } from 'react'
import { Card, MetricCard, DonutChart, Badge } from '../UI/UI'
import { Users, AlertTriangle } from 'lucide-react'
import Filters from '../History/Filters'
import { displayDate, distribution, filterRecords, watch } from '../../utils/analysis.mjs'
import styles from './Stats.module.css'
import { unitStatistics } from '../../utils/statistics.mjs'

export default function Stats({ records: all, onNavigate }) {
  const [filters, setFilters] = useState({})
  const records = useMemo(() => filterRecords(all, filters), [all, filters])
  const stats = useMemo(() => {
    const total = records.length
    const monthCounts = {}
    const needWatch = []

    records.forEach(r => {
      // monthly
      const month = r.date?.slice(0, 7) || 'N/A'
      monthCounts[month] = (monthCounts[month] || 0) + 1
      // need watch
      if (watch(r)) {
        needWatch.push(r)
      }
    })

    const monthData = Object.entries(monthCounts).sort((a, b) => a[0].localeCompare(b[0]))
    const unitStats = unitStatistics(records)

    return { total, monthData, unitStats, needWatch }
  }, [records])

  const chartData = distribution(records)
  const maxCount = Math.max(1, ...stats.monthData.map(d => d[1]))

  return (
    <div className={styles.stats}>
      <Filters records={all} results={records} value={filters} change={setFilters} />
      <div className={styles.topRow}>
        <MetricCard title="Tổng lượt kiểm tra" value={stats.total} icon={<Users size={22} />} color="#185FA5" />
        <MetricCard title="Cần theo dõi" value={stats.needWatch.length} icon={<AlertTriangle size={22} />} color="#A32D2D" />
      </div>

      <div className={styles.grid2}>
        <Card>
          <h3 className={styles.cardTitle}>Phân bố xếp loại</h3>
          {stats.total > 0 ? (
            <DonutChart data={chartData} />
          ) : (
            <div className={styles.emptyState}>Chưa có dữ liệu</div>
          )}
        </Card>

        <Card>
          <h3 className={styles.cardTitle}>Lượt kiểm tra theo tháng</h3>
          {stats.monthData.length === 0 ? (
            <div className={styles.emptyState}>Chưa có dữ liệu</div>
          ) : (
            <div className={styles.monthBars}>
              {stats.monthData.map(([month, count]) => {
                const pct = (count / maxCount) * 100
                return (
                  <div key={month} className={styles.monthRow}>
                    <span className={styles.monthLabel}>{month}</span>
                    <div className={styles.monthBarWrap}>
                      <div className={styles.monthBar} style={{ width: `${pct}%` }} />
                    </div>
                    <span className={styles.monthCount}>{count}</span>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {stats.unitStats.length > 0 && (
        <Card>
          <h3 className={styles.cardTitle}>Phản xạ trung bình theo đơn vị</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Công ty</th>
                  <th>Đơn vị</th>
                  <th>Số lượt</th>
                  <th>TB Âm thanh (ms)</th>
                  <th>TB Thị giác (ms)</th>
                </tr>
              </thead>
              <tbody>
                {stats.unitStats.map(u => (
                  <tr key={u.key}>
                    <td>{u.companyName}</td>
                    <td className={styles.unitName}>{u.unit}</td>
                    <td>{u.count}</td>
                    <td>{u.soundAvg ?? '—'} {u.sound.length > 0 && <small>({u.sound.length} lượt)</small>}</td>
                    <td>{u.visualAvg ?? '—'} {u.visual.length > 0 && <small>({u.visual.length} lượt)</small>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {stats.needWatch.length > 0 && (
        <Card>
          <h3 className={styles.cardTitle}>Danh sách cần theo dõi</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Họ tên</th>
                  <th>Công ty</th>
                  <th>Đơn vị</th>
                  <th>Ngày</th>
                  <th>Xếp loại</th>
                  <th>Kiến nghị</th>
                </tr>
              </thead>
              <tbody>
                {stats.needWatch.map(r => (
                  <tr key={r.id}>
                    <td className={styles.unitName}><button className="link" onClick={() => onNavigate('history', r.id)}>{r.worker.name}</button></td>
                    <td>{r.worker.companyName || '—'}</td>
                    <td>{r.worker.unit || '—'}</td>
                    <td>{displayDate(r.date)}</td>
                    <td><Badge label={r.overall.rank} color={r.overall.color} /></td>
                    <td className={styles.recText}>{r.overall.recommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
