import React, { useEffect, useMemo, useState } from 'react'
import { Card, DonutChart } from '../UI/UI'
import {
  CalendarDays,
  Clock,
  ClipboardCheck,
  CircleAlert,
  TrendingUp,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Star,
} from 'lucide-react'
import styles from './Dashboard.module.css'
import { vietnamDateTime, vietnamWeekStart } from '../../utils/datetime.mjs'
import { dailyCounts, displayDate, distribution, watch } from '../../utils/analysis.mjs'
import { ResultsTable } from '../History/History'

function GreetIllustration() {
  return (
    <svg className={styles.greetArt} viewBox="0 0 88 74" fill="none" aria-hidden="true">
      <rect x="24" y="8" width="40" height="58" rx="6" fill="#f3f4f8" stroke="#374151" strokeWidth="1.6" />
      <rect x="29" y="16" width="30" height="6" rx="2" fill="#e5e7eb" />
      <rect x="29" y="26" width="22" height="5" rx="2" fill="#f4bc71" />
      <rect x="29" y="35" width="28" height="5" rx="2" fill="#e5e7eb" />
      <rect x="29" y="44" width="18" height="5" rx="2" fill="#c7d2fe" />
      <circle cx="17" cy="34" r="5" fill="#1b1e29" />
      <path d="M11 58 C11 45 23 45 23 58 Z" fill="#f4bc71" />
      <circle cx="71" cy="32" r="5" fill="#1b1e29" />
      <path d="M65 58 C65 44 77 44 77 58 Z" fill="#1b1e29" />
    </svg>
  )
}

export default function Dashboard({ records, onNavigate, authUser }) {
  const [nowInfo, setNowInfo] = useState(() => {
    const dt = new Date()
    return {
      date: vietnamDateTime(dt).date,
      clock: dt.toLocaleTimeString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    }
  })
  const [days, setDays] = useState(7)

  useEffect(() => {
    const refresh = () => {
      const dt = new Date()
      setNowInfo({
        date: vietnamDateTime(dt).date,
        clock: dt.toLocaleTimeString('vi-VN', {
          timeZone: 'Asia/Ho_Chi_Minh',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      })
    }
    const timer = setInterval(refresh, 1000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const today = nowInfo.date
  const week = vietnamWeekStart(today)
  const todayCount = useMemo(() => records.filter(r => r.date === today).length, [records, today])
  const weekCount = useMemo(
    () => records.filter(r => r.date >= week && r.date <= today).length,
    [records, week, today]
  )
  const watchCount = useMemo(() => records.filter(watch).length, [records])
  const passCount = Math.max(0, records.length - watchCount)
  const passRate = records.length ? ((passCount / records.length) * 100).toFixed(1) : '100.0'
  const watchRate = records.length ? ((watchCount / records.length) * 100).toFixed(1) : '0.0'

  const series = useMemo(() => dailyCounts(records, today, days), [records, today, days])
  const peak = Math.max(1, ...series.map(d => d.count))
  const history = filters => onNavigate('history', { filters })
  const userName = authUser?.fullName || authUser?.username || 'Quản trị viên'

  return (
    <div className={styles.dashboard}>
      <div className={styles.topGrid}>
        {/* Left 2x2 Greeting + KPI Grid */}
        <div className={styles.quadGrid}>
          <div className={styles.greetCard}>
            <div className={styles.greetBody}>
              <div>
                <span className={styles.cardLabel}>XIN CHÀO,</span>
                <strong className={styles.greetName}>{userName}!</strong>
              </div>
              <GreetIllustration />
            </div>
            <div className={styles.greetMeta}>
              <span>
                <CalendarDays size={13} /> {displayDate(today)}
              </span>
              <span>
                <Clock size={13} /> {nowInfo.clock}
              </span>
            </div>
          </div>

          <button
            type="button"
            className={styles.kpiCard}
            onClick={() => history({ from: today, to: today })}
          >
            <div className={styles.kpiHead}>
              <span className={styles.cardLabel}>HÔM NAY</span>
              <span className={`${styles.kpiIcon} ${styles.iconAmber}`}>
                <CalendarDays size={17} />
              </span>
            </div>
            <strong className={styles.kpiValue}>{todayCount.toLocaleString('vi-VN')}</strong>
            <div className={styles.kpiFoot}>
              <span className={styles.trendUp}>Tuần này: {weekCount.toLocaleString('vi-VN')}</span>
              <span className={styles.footNote}>lượt kiểm tra</span>
            </div>
          </button>

          <button type="button" className={styles.kpiCard} onClick={() => history({})}>
            <div className={styles.kpiHead}>
              <span className={styles.cardLabel}>TỔNG LƯỢT KIỂM TRA</span>
              <span className={`${styles.kpiIcon} ${styles.iconAmber}`}>
                <ClipboardCheck size={17} />
              </span>
            </div>
            <strong className={styles.kpiValue}>{records.length.toLocaleString('vi-VN')}</strong>
            <div className={styles.kpiFoot}>
              <span className={styles.trendUp}>↑ {passRate}%</span>
              <span className={styles.footNote}>đạt mức ổn định</span>
            </div>
          </button>

          <button
            type="button"
            className={styles.kpiCard}
            onClick={() => history({ rank: 'watch' })}
          >
            <div className={styles.kpiHead}>
              <span className={styles.cardLabel}>CẦN THEO DÕI</span>
              <span className={`${styles.kpiIcon} ${watchCount ? styles.iconRose : styles.iconAmber}`}>
                {watchCount ? <CircleAlert size={17} /> : <TrendingUp size={17} />}
              </span>
            </div>
            <strong className={styles.kpiValue}>{watchCount.toLocaleString('vi-VN')}</strong>
            <div className={styles.kpiFoot}>
              <span className={watchCount ? styles.trendWarn : styles.trendUp}>
                {watchRate}%
              </span>
              <span className={styles.footNote}>trên tổng hồ sơ</span>
            </div>
          </button>
        </div>

        {/* Center Donut Analytics Card */}
        <Card className={styles.analyticsCard}>
          <div className={styles.cardHeader}>
            <h2>Phân bố xếp loại</h2>
            <button type="button" className={styles.pillBtn} onClick={() => onNavigate('stats')}>
              <BarChart3 size={13} /> Thống kê
            </button>
          </div>
          <div className={styles.donutBody}>
            <DonutChart data={distribution(records)} size={156} strokeWidth={20} />
            <div className={`${styles.statusPill} ${watchCount ? styles.statusWarn : styles.statusGood}`}>
              <Star size={12} />
              <span>
                {watchCount
                  ? `${watchCount.toLocaleString('vi-VN')} HỒ SƠ CẦN LƯU Ý`
                  : 'CHẤT LƯỢNG TỐT'}
              </span>
            </div>
          </div>
        </Card>

        {/* Right Daily Range / Insights Card */}
        <Card className={styles.insightsCard}>
          <div className={styles.cardHeader}>
            <h2>Lượt kiểm tra theo ngày</h2>
            <div className={styles.period}>
              {[7, 14].map(n => (
                <button
                  type="button"
                  key={n}
                  aria-pressed={days === n}
                  onClick={() => setDays(n)}
                >
                  {n} ngày
                </button>
              ))}
            </div>
          </div>
          <div className={styles.rangeList}>
            {series.map(({ date, count }) => {
              const widthPct = count === 0 ? 0 : Math.max(12, Math.round((count / peak) * 86))
              return (
                <button
                  type="button"
                  key={date}
                  className={styles.rangeRow}
                  onClick={() => history({ from: date, to: date })}
                  title={`${displayDate(date)} · ${count} lượt`}
                  aria-label={`${displayDate(date)}, ${count} lượt`}
                >
                  <span className={styles.rangeDay}>{displayDate(date).slice(0, 5)}</span>
                  <span className={styles.rangeTrack}>
                    {count > 0 ? (
                      <span className={styles.rangeBar} style={{ width: `${widthPct}%` }}>
                        <i className={styles.rangeDot} />
                        <i className={styles.rangeDotEnd} />
                      </span>
                    ) : (
                      <span className={styles.rangeZero} />
                    )}
                  </span>
                  <strong className={styles.rangeVal}>{count}</strong>
                </button>
              )
            })}
          </div>
        </Card>
      </div>

      {/* Bottom Recent Results Card */}
      <Card className={styles.recentCard}>
        <div className={styles.cardHeader}>
          <h2>
            Kết quả gần đây{' '}
            <span className={styles.titleCount}>({records.length.toLocaleString('vi-VN')} hồ sơ)</span>
          </h2>
          <button type="button" className={styles.pillBtn} onClick={() => history({})}>
            Xem tất cả <ArrowRight size={14} />
          </button>
        </div>

        <div className={styles.summaryStrip}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Trong tuần này</span>
            <strong className={styles.summaryNum}>
              <CalendarDays size={16} className={styles.summaryIconGreen} />
              {weekCount.toLocaleString('vi-VN')} lượt
            </strong>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Hồ sơ đạt yêu cầu</span>
            <strong className={styles.summaryNum}>
              <CheckCircle2 size={16} className={styles.summaryIconGreen} />
              {passCount.toLocaleString('vi-VN')}
            </strong>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Tỷ lệ ổn định</span>
            <strong className={styles.summaryNum}>
              <TrendingUp size={16} className={styles.summaryIconGreen} />
              {passRate}%
            </strong>
          </div>
        </div>

        {records.length ? (
          <ResultsTable rows={records.slice(0, 8)} view={id => onNavigate('history', id)} />
        ) : (
          <div className={styles.empty}>
            Chưa có kết quả. Chọn “Kiểm tra mới” để tạo hồ sơ đầu tiên.
          </div>
        )}
      </Card>
    </div>
  )
}
