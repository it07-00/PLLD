import React, { useState } from 'react'
import { LogOut, Maximize2, Search, Settings } from 'lucide-react'
import styles from './Layout.module.css'

export const PAGE_TITLES = {
  occupation: 'Điều kiện lao động',
  dashboard: 'Tổng quan',
  'new-test': 'Kiểm tra mới',
  history: 'Lịch sử kiểm tra',
  stats: 'Thống kê',
  settings: 'Cài đặt',
}

export default function Topbar({
  currentPage,
  actions,
  isOpen,
  onToggleSidebar,
  authUser,
  onLogout,
  onQuickSearch,
  onOpenSettings,
}) {
  const [search, setSearch] = useState('')

  const submitSearch = e => {
    e.preventDefault()
    if (!onQuickSearch) return
    onQuickSearch(search.trim())
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const displayName = authUser?.fullName || authUser?.username || 'Người dùng'
  const initial = displayName.trim().charAt(0).toUpperCase() || 'U'
  const roleLabel = authUser?.role === 'admin' ? 'Quản trị viên' : 'Nhân viên'

  return (
    <header className={styles.topbar}>
      <div className={styles.topbarLeft}>
        <button
          type="button"
          className={styles.hamburgerBtn}
          onClick={onToggleSidebar}
          aria-label="Đóng mở trình đơn"
          aria-expanded={isOpen}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <form className={styles.quickSearch} onSubmit={submitSearch}>
          <Search size={15} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm dự án, khách hàng..."
            aria-label="Tìm kiếm dự án hoặc khách hàng"
            className={styles.searchInput}
          />
        </form>
      </div>

      <div className={styles.topbarActions}>
        {actions}

        <button
          type="button"
          className={styles.iconActionBtn}
          onClick={toggleFullscreen}
          title="Toàn màn hình"
          aria-label="Chế độ toàn màn hình"
        >
          <Maximize2 size={16} />
        </button>

        {onOpenSettings && (
          <button
            type="button"
            className={styles.iconActionBtn}
            onClick={onOpenSettings}
            title="Mở cài đặt"
            aria-label="Mở trang cài đặt"
          >
            <Settings size={17} />
          </button>
        )}

        <div className={styles.localeBadge} title="Tiếng Việt">
          <span className={styles.flagDot} aria-hidden="true">★</span>
          <span>VI</span>
        </div>

        {authUser && (
          <div className={styles.profileCluster}>
            <div className={styles.avatar} aria-hidden="true">{initial}</div>
            <div className={styles.profileMeta}>
              <span className={styles.profileName}>{displayName}</span>
              <span className={styles.profileRole}>{roleLabel}</span>
            </div>
            <button
              type="button"
              className={styles.topLogoutBtn}
              onClick={onLogout}
              title="Đăng xuất"
              aria-label="Đăng xuất tài khoản"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
