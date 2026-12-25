import React from 'react'
import styles from './Layout.module.css'
import { LOGO_BASE64 } from '../../store/logo'
import { Building2, ShieldCheck, BriefcaseBusiness, LayoutDashboard, FlaskConical, ClipboardList, BarChart2, Settings, LogOut } from 'lucide-react'

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Tổng quan', icon: <LayoutDashboard size={20} /> },
  { key: 'occupation', label: 'Điều kiện lao động', icon: <BriefcaseBusiness size={20} /> },
  { key: 'new-test', label: 'Kiểm tra mới', icon: <FlaskConical size={20} /> },
  { key: 'history', label: 'Lịch sử', icon: <ClipboardList size={20} /> },
  { key: 'stats', label: 'Thống kê', icon: <BarChart2 size={20} /> },
  { key: 'settings', label: 'Cài đặt', icon: <Settings size={20} /> },
]

export default function Sidebar({ currentPage, onNavigate, isOpen, onClose, authUser, onLogout, portal, disabled }) {
  return (
    <>
      {isOpen && <div className={styles.sidebarBackdrop} onClick={onClose} aria-hidden="true" />}
      <aside className={`${styles.sidebar} ${!isOpen ? styles.sidebarCollapsed : ''}`}>
        <div className={styles.sidebarHeader}>
          <img src={`data:image/png;base64,${LOGO_BASE64}`} alt="Bảo Châu" className={styles.logoImg} />
          <div className={styles.logoText}>
            <span className={styles.logoTitle}>Môi Trường Bảo Châu</span>
            <span className={styles.logoSub}>Phân loại lao động</span>
          </div>
        </div>
        <nav className={styles.nav} aria-label="Trình đơn chính">
          {[...NAV_ITEMS,...(portal?[{key:'projects',label:'Quản lý dự án',icon:<Building2 size={20}/> }]:[]),
            ...(portal&&authUser?.role==='admin'?[{key:'admin',label:'Quản trị',icon:<ShieldCheck size={20}/> }]:[])].map(item => (
            <button
              key={item.key} disabled={disabled}
              title={item.label} aria-label={item.label} aria-current={currentPage === item.key ? "page" : undefined}
              className={`${styles.navItem} ${currentPage === item.key ? styles.navActive : ''}`}
              onClick={() => onNavigate(item.key)}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span className={styles.navLabel}>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className={styles.sidebarFooter}>
          {authUser && (
            <div className={styles.userBox}>
              <div className={styles.userInfo}>
                <div className={styles.userName}>{authUser.fullName || authUser.username}</div>
                <div className={styles.userRole}>{authUser.role === 'admin' ? 'Quản trị viên' : 'Nhân viên'}</div>
              </div>
              <button type="button" className={styles.logoutBtn} onClick={onLogout} title="Đăng xuất">
                <LogOut size={16} />
              </button>
            </div>
          )}
          <div className={styles.copyright}>PLLĐ · Phiên bản trực tuyến</div>
        </div>
      </aside>
    </>
  )
}
