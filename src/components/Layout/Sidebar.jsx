import React from 'react'
import styles from './Layout.module.css'
import { LOGO_BASE64 } from '../../store/logo'
import {
  Building2,
  ShieldCheck,
  BriefcaseBusiness,
  LayoutDashboard,
  FlaskConical,
  ClipboardList,
  BarChart2,
  Settings,
  ChevronRight,
} from 'lucide-react'

const MAIN_ITEMS = [
  { key: 'dashboard', label: 'Tổng quan', icon: <LayoutDashboard size={18} /> },
  { key: 'new-test', label: 'Kiểm tra mới', icon: <FlaskConical size={18} /> },
  { key: 'history', label: 'Lịch sử', icon: <ClipboardList size={18} /> },
  { key: 'stats', label: 'Thống kê', icon: <BarChart2 size={18} /> },
]

export default function Sidebar({ currentPage, onNavigate, isOpen, onClose, onToggle, authUser, portal, disabled }) {
  const appItems = [
    { key: 'occupation', label: 'Điều kiện lao động', icon: <BriefcaseBusiness size={18} /> },
    ...(portal ? [{ key: 'projects', label: 'Quản lý dự án', icon: <Building2 size={18} /> }] : []),
    { key: 'settings', label: 'Cài đặt', icon: <Settings size={18} /> },
    ...(portal && authUser?.role === 'admin' ? [{ key: 'admin', label: 'Quản trị', icon: <ShieldCheck size={18} /> }] : []),
  ]

  const renderItem = item => {
    const active = currentPage === item.key
    return (
      <button
        key={item.key}
        type="button"
        disabled={disabled}
        title={item.label}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        className={`${styles.navItem} ${active ? styles.navActive : ''}`}
        onClick={() => onNavigate(item.key)}
      >
        <span className={styles.navIcon}>{item.icon}</span>
        <span className={styles.navLabel}>{item.label}</span>
        <ChevronRight size={14} className={styles.navArrow} aria-hidden="true" />
      </button>
    )
  }

  return (
    <>
      {isOpen && <div className={styles.sidebarBackdrop} onClick={onClose} aria-hidden="true" />}
      <aside className={`${styles.sidebar} ${!isOpen ? styles.sidebarCollapsed : ''}`}>
        <div className={styles.sidebarHeader}>
          <div className={styles.brandGroup}>
            <img src={`data:image/png;base64,${LOGO_BASE64}`} alt="Bảo Châu" className={styles.logoImg} />
            <div className={styles.logoText}>
              <span className={styles.logoTitle}>Bảo Châu</span>
              <span className={styles.logoSub}>Phân loại lao động</span>
            </div>
          </div>
          {onToggle && (
            <button
              type="button"
              className={styles.pinBtn}
              onClick={onToggle}
              title={isOpen ? 'Thu gọn thanh bên' : 'Mở rộng thanh bên'}
              aria-label="Thu gọn thanh bên"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="8.5" />
                <circle cx="12" cy="12" r="3" fill="currentColor" />
              </svg>
            </button>
          )}
        </div>

        <nav className={styles.nav} aria-label="Trình đơn chính">
          <div className={styles.navSectionLabel}>CHÍNH</div>
          {MAIN_ITEMS.map(renderItem)}

          <div className={styles.navSectionLabel}>NGHIỆP VỤ &amp; QUẢN LÝ</div>
          {appItems.map(renderItem)}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.copyright}>© {new Date().getFullYear()} Môi Trường Bảo Châu</div>
        </div>
      </aside>
    </>
  )
}
