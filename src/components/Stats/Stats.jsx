import React, { useMemo, useState } from 'react'
import { Card, DonutChart, Badge } from '../UI/UI'
import { Users, AlertTriangle, CheckCircle2, Building2 } from 'lucide-react'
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
      const month = r.date?.slice(0, 7) || 'N/A'
      monthCounts[month] = (monthCounts[month] || 0) + 1
      if (watch(r)) needWatch.push(r)
    })

    const monthData = Object.entries(monthCounts).sort((a, b) => a[0].localeCompare(b[0]))
    const unitStats = unitStatistics(records)

    return { total, monthData, unitStats, needWatch }
  }, [records])

  const chartData = distribution(records)
  const maxCount = Math.max(1, ...stats.monthData.map(d => d[1]))
  const passCount = Math.max(0, stats.total - stats.needWatch.length)
  const passPct = stats.total ? ((passCount / stats.total) * 100).toFixed(1) : '100.0'

  return (
    <div className={styles.stats}>
      <Filters records={all} results={records} value={filters} change={setFilters} />

      <div className={styles.kpiRow}>
        <div className={styles.kpiBox}>
          <div className={styles.kpiHead}>
            <span>TỔNG LƯỢT KIỂM TRA</span>
            <i className={styles.iconAmber}><Users size={17} /></i>
          </div>
          <strong>{stats.total.toLocaleString('vi-VN')}</strong>
          <small>Theo bộ lọc hiện tại</small>
        </div>

        <div className={styles.kpiBox}>
          <div className={styles.kpiHead}>
            <span>ĐẠT YÊU CẦU</span>
            <i className={styles.iconGreen}><CheckCircle2 size={17} /></i>
          </div>
          <strong>{passCount.toLocaleString('vi-VN')}</strong>
          <small className={styles.textGreen}>Chiếm {passPct}% tổng lượt</small>
        </div>

        <div className={styles.kpiBox}>
          <div className={styles.kpiHead}>
            <span>CẦN THEO DÕI</span>
            <i className={stats.needWatch.length ? styles.iconRose : styles.iconAmber}><AlertTriangle size={17} /></i>
          </div>
          <strong>{stats.needWatch.length.toLocaleString('vi-VN')}</strong>
          <small className={stats.needWatch.length ? styles.textRose : ''}>
            {stats.needWatch.length ? 'Cần chú ý bố trí ca' : 'Không có trường hợp cảnh báo'}
          </small>
        </div>

        <div className={styles.kpiBox}>
          <div className={styles.kpiHead}>
            <span>ĐƠN VỊ / PHÂN XƯỞNG</span>
            <i className={styles.iconAmber}><Building2 size={17} /></i>
          </div>
          <strong>{stats.unitStats.length.toLocaleString('vi-VN')}</strong>
          <small>Nhóm công ty &amp; đơn vị</small>
        </div>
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
          <h3 className={styles.cardTitle}>
            Phản xạ trung bình theo đơn vị{' '}
            <span className={styles.titleCount}>({stats.unitStats.length} đơn vị)</span>
          </h3>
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
                    <td><strong>{u.count}</strong></td>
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
          <h3 className={styles.cardTitle}>
            Danh sách cần theo dõi{' '}
            <span className={styles.titleCount}>({stats.needWatch.length} hồ sơ)</span>
          </h3>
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
                    <td className={styles.unitName}>
                      <button className="link" onClick={() => onNavigate('history', r.id)}>{r.worker.name}</button>
                    </td>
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
