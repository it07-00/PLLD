import React, { useState } from 'react'
import { LOGO_BASE64 } from '../../store/logo'
import { loginWithServer } from '@plld/session'
import { Eye, EyeOff } from 'lucide-react'
import styles from './Login.module.css'

function CornerDecor({ className, idPrefix }) {
  const gradId = `${idPrefix}-grad`
  const patId = `${idPrefix}-dots`
  return (
    <svg
      className={className}
      viewBox="0 0 360 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="20" x2="340" y2="340" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="52%" stopColor="#f4bc71" />
          <stop offset="100%" stopColor="#e5e7eb" />
        </linearGradient>
        <pattern id={patId} width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1.3" fill="#ffffff" fillOpacity="0.65" />
          <circle cx="15" cy="14" r="1.1" fill="#ffffff" fillOpacity="0.5" />
        </pattern>
      </defs>
      <g transform="rotate(-36 180 180)">
        <path
          d="M70 -40 C70 -62 114 -62 114 -40 L114 170 C114 196 156 196 156 170 L156 -20 C156 -44 200 -44 200 -20 L200 130 C200 156 242 156 242 130 L242 -50 C242 -74 286 -74 286 -50 L286 205 C286 230 242 230 242 205 L242 195 C242 172 200 172 200 195 L200 245 C200 270 156 270 156 245 L156 225 C156 202 114 202 114 225 L114 275 C114 300 70 300 70 275 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M70 -40 C70 -62 114 -62 114 -40 L114 170 C114 196 156 196 156 170 L156 -20 C156 -44 200 -44 200 -20 L200 130 C200 156 242 156 242 130 L242 -50 C242 -74 286 -74 286 -50 L286 205 C286 230 242 230 242 205 L242 195 C242 172 200 172 200 195 L200 245 C200 270 156 270 156 245 L156 225 C156 202 114 202 114 225 L114 275 C114 300 70 300 70 275 Z"
          fill={`url(#${patId})`}
        />
        <circle cx="92" cy="336" r="24" fill={`url(#${gradId})`} />
        <circle cx="92" cy="336" r="24" fill={`url(#${patId})`} />
      </g>
    </svg>
  )
}

export default function Login({ onSuccess, previous, onCancel }) {
  const [username, setUsername] = useState(previous?.user.username || '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const pwLevel = !password
    ? 0
    : password.length < 6
      ? 1
      : password.length < 10
        ? 2
        : password.length < 12
          ? 3
          : 4

  const handleSubmit = async e => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const session = await loginWithServer({
        username,
        password,
        resume: previous?.user.id,
      })
      await onSuccess(session)
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <CornerDecor className={styles.decorTopRight} idPrefix="tr" />
      <CornerDecor className={styles.decorBottomLeft} idPrefix="bl" />

      <div className={styles.card}>
        <div className={styles.brand}>
          <div className={styles.brandLockup}>
            <div className={styles.logoFrame}>
              <img src={`data:image/png;base64,${LOGO_BASE64}`} alt="Bảo Châu" className={styles.logo} />
            </div>
            <div className={styles.brandMeta}>
              <span className={styles.brandKicker}>MÔI TRƯỜNG BẢO CHÂU</span>
              <h1 className={styles.title}>PHÂN LOẠI LAO ĐỘNG</h1>
            </div>
          </div>
          <p className={styles.caption}>
            Hệ thống quản lý khảo sát, đo kiểm và xếp loại điều kiện lao động theo Thông tư 03/2025/TT-BLĐTBXH
          </p>
          {previous && (
            <p className={styles.sessionNotice}>
              Phiên làm việc đã hết hạn. Vui lòng nhập lại mật khẩu để tiếp tục.
            </p>
          )}
        </div>

        <form className={styles.form} onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="login-username">
              Tên đăng nhập <span className={styles.required} aria-hidden="true">*</span>
            </label>
            <input
              id="login-username"
              className={styles.input}
              autoComplete="username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="admin"
              readOnly={!!previous}
              autoFocus={!previous}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="login-password">
              Mật khẩu <span className={styles.required} aria-hidden="true">*</span>
            </label>
            <div className={styles.passwordWrap}>
              <input
                id="login-password"
                className={styles.input}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              <button
                type="button"
                className={styles.togglePw}
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <div className={styles.meter} aria-hidden="true">
              {[1, 2, 3, 4].map(step => (
                <span
                  key={step}
                  className={`${styles.meterBar} ${
                    pwLevel >= step ? (pwLevel >= 3 ? styles.meterStrong : styles.meterActive) : ''
                  }`}
                />
              ))}
            </div>
          </div>

          {error && <div className={styles.error} role="alert">{error}</div>}

          <button type="submit" className={styles.submitBtn} disabled={loading}>
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>

          {previous && (
            <button type="button" className={styles.cancelBtn} onClick={onCancel}>
              Đăng xuất
            </button>
          )}
        </form>
      </div>

      <footer className={styles.copyright}>
        © {new Date().getFullYear()} PHÂN LOẠI LAO ĐỘNG — <strong>Môi Trường Bảo Châu</strong>
      </footer>
    </div>
  )
}
