import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Card, Button } from '../UI/UI'
import { ScanEye } from 'lucide-react'
import styles from './Tests.module.css'

function shuffledGrid() {
  const nums = Array.from({ length: 25 }, (_, i) => i + 1)
  for (let i = nums.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[nums[i], nums[j]] = [nums[j], nums[i]]
  }
  return nums
}

function rankAttention(seconds) {
  if (seconds <= 35) return { label: 'Tốt', color: '#15803d' }
  if (seconds <= 50) return { label: 'Trung bình', color: '#d97706' }
  return { label: 'Cần theo dõi', color: '#dc2626' }
}

export default function AttentionTest({ onComplete, onProgress, initialState, continueLabel }) {
  const [phase, setPhase] = useState(initialState?.phase === 'finished' ? 'finished' : 'ready')
  const [grid, setGrid] = useState(() => initialState?.grid || shuffledGrid())
  const [target, setTarget] = useState(initialState?.target || 1)
  const [errors, setErrors] = useState(initialState?.errors || 0)
  const [elapsedMs, setElapsedMs] = useState(initialState?.elapsedMs || 0)
  const [wrongCell, setWrongCell] = useState(null)

  const startRef = useRef(0)
  const accRef = useRef(initialState?.elapsedMs || 0)
  const tickRef = useRef(null)
  const notify = useRef(onProgress)
  notify.current = onProgress

  const stopTicker = useCallback(() => {
    if (tickRef.current) {
      clearInterval(tickRef.current)
      tickRef.current = null
    }
  }, [])

  const startTest = () => {
    stopTicker()
    const nextGrid = shuffledGrid()
    setGrid(nextGrid)
    setTarget(1)
    setErrors(0)
    setElapsedMs(0)
    accRef.current = 0
    startRef.current = performance.now()
    setPhase('running')
  }

  const resumeTest = () => {
    startRef.current = performance.now()
    setPhase('running')
  }

  useEffect(() => {
    if (phase !== 'running') {
      stopTicker()
      return
    }
    startRef.current = performance.now()
    tickRef.current = setInterval(() => {
      setElapsedMs(accRef.current + (performance.now() - startRef.current))
    }, 100)
    return stopTicker
  }, [phase, stopTicker])

  useEffect(() => {
    const pause = () => {
      if (phase === 'running') {
        accRef.current += performance.now() - startRef.current
        setElapsedMs(accRef.current)
        stopTicker()
        setPhase('paused')
      }
    }
    const vis = () => {
      if (document.hidden) pause()
    }
    window.addEventListener('blur', pause)
    document.addEventListener('visibilitychange', vis)
    return () => {
      window.removeEventListener('blur', pause)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [phase, stopTicker])

  const handleCellClick = num => {
    if (phase !== 'running') return
    if (num === target) {
      setWrongCell(null)
      if (target >= 25) {
        const finalMs = accRef.current + (performance.now() - startRef.current)
        accRef.current = finalMs
        setElapsedMs(finalMs)
        stopTicker()
        setPhase('finished')
        notify.current?.({ phase: 'finished', grid, target: 25, errors, elapsedMs: finalMs })
      } else {
        const nextTarget = target + 1
        setTarget(nextTarget)
      }
    } else if (num > target) {
      setErrors(e => e + 1)
      setWrongCell(num)
      setTimeout(() => setWrongCell(c => (c === num ? null : c)), 320)
    }
  }

  const seconds = Number((elapsedMs / 1000).toFixed(2))
  const rank = rankAttention(seconds)

  return (
    <Card className={styles.testCard}>
      <div className={styles.testHeader}>
        <h2 className={styles.testTitle}>
          <ScanEye size={22} /> Khả năng chú ý (Bảng Schulte 5×5)
        </h2>
        <span className={styles.counter}>
          {phase === 'running' ? `Tìm số: ${target}/25 · ${(elapsedMs / 1000).toFixed(1)}s` : phase === 'finished' ? 'Hoàn thành 25/25' : '25 ô số'}
        </span>
      </div>

      {phase === 'ready' && (
        <div className={styles.readyBox}>
          <h3>Hướng dẫn phép thử chú ý (Chỉ tiêu 17.3)</h3>
          <p>
            Bảng gồm 25 con số từ <strong>1 đến 25</strong> sắp xếp ngẫu nhiên. Hãy tìm và bấm lần lượt đúng thứ tự từ{' '}
            <strong>1 → 2 → 3 → … → 25</strong> nhanh và chính xác nhất. Hệ thống ghi nhận tổng thời gian hoàn thành (giây) để đối chiếu đầu ca và cuối ca.
          </p>
          <div className={styles.readyActions}>
            <Button variant="primary" size="lg" onClick={startTest}>
              Bắt đầu ngay →
            </Button>
          </div>
        </div>
      )}

      {phase === 'paused' && (
        <div className={styles.readyBox}>
          <p>Đã tạm dừng do cửa sổ mất tập trung. Tiến độ hiện tại (đang tìm số {target}/25) được giữ nguyên.</p>
          <Button variant="primary" size="lg" onClick={resumeTest}>
            Tiếp tục bài test
          </Button>
        </div>
      )}

      {phase === 'running' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', gap: 18, fontSize: 13.5, fontWeight: 600, color: '#374151' }}>
            <span>Số cần bấm tiếp theo: <strong style={{ fontSize: 16, color: '#181c29' }}>{target}</strong></span>
            <span>·</span>
            <span>Bấm nhầm: <strong style={{ color: errors ? '#dc2626' : '#15803d' }}>{errors}</strong></span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, minmax(52px, 76px))',
              gap: 8,
              justifyContent: 'center',
              width: '100%',
              maxWidth: 420,
              margin: '4px auto 12px',
            }}
          >
            {grid.map(num => {
              const done = num < target
              const isWrong = wrongCell === num
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleCellClick(num)}
                  style={{
                    aspectRatio: '1 / 1',
                    borderRadius: 9,
                    border: isWrong ? '2px solid #dc2626' : done ? '1px solid #e5e7eb' : '1.5px solid #cfd5e2',
                    background: isWrong ? '#fef2f2' : done ? '#f3f4f6' : '#ffffff',
                    color: done ? '#9ca3af' : '#181c29',
                    fontSize: 17,
                    fontWeight: 700,
                    cursor: done ? 'default' : 'pointer',
                    transition: 'background-color 0.08s ease, border-color 0.08s ease, color 0.08s ease',
                    boxShadow: done ? 'none' : '0 2px 5px rgba(15,23,42,0.04)',
                  }}
                >
                  {num}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {phase === 'finished' && (
        <div className={styles.finishedResult}>
          <div className={styles.resultBanner} style={{ borderColor: rank.color }}>
            <div className={styles.resultScore}>{seconds}s</div>
            <div className={styles.resultPct}>Số lần bấm nhầm: {errors} lần</div>
          </div>
          <div className={styles.submitRow}>
            <Button
              variant="primary"
              size="lg"
              onClick={() => onComplete({ avg: seconds, seconds, errors, rank })}
            >
              {continueLabel || 'Ghi nhận kết quả →'}
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
