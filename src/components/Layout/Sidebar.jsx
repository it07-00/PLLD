import React from 'react'
import styles from './Layout.module.css'
import { LOGO_BASE64 } from '../../store/logo'
import {
  LayoutDashboard,
  Building2,
  FolderKanban,
  CalendarDays,
  BarChart2,
  Database,
  Users,
  Settings,
  ShieldCheck,
  ClipboardList,
  ClipboardCheck,
  History,
  ExternalLink,
  Clock,
  ListChecks,
  Thermometer,
  Brain,
  Accessibility,
  Calculator,
  FileCheck2,
  FileOutput,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
} from 'lucide-react'

export const SYSTEM_NAV = [
  { key: 'overview', label: 'Tổng quan', icon: <LayoutDashboard size={18} /> },
  { key: 'tasks', label: 'Việc của tôi', icon: <ClipboardCheck size={18} /> },
  { key: 'customers', label: 'Khách hàng', icon: <Building2 size={18} /> },
  { key: 'projects', label: 'Dự án & Tiến độ', staffLabel: 'Dự án được giao', icon: <FolderKanban size={18} /> },
  { key: 'schedule', label: 'Lịch khảo sát', icon: <CalendarDays size={18} /> },
  { key: 'system-stats', label: 'Thống kê', icon: <BarChart2 size={18} />, adminOnly: true },
  { key: 'catalog', label: 'Danh mục chuẩn', icon: <Database size={18} /> },
  { key: 'staff', label: 'Nhân sự & Phân quyền', icon: <Users size={18} />, adminOnly: true, group: 'admin' },
  { key: 'audit', label: 'Nhật ký hoạt động', icon: <History size={18} />, adminOnly: true, group: 'admin' },
  { key: 'settings', label: 'Cài đặt & Sao lưu', staffLabel: 'Tài khoản cá nhân', icon: <Settings size={18} />, group: 'admin-or-personal' },
]

export const ADMIN_ONLY_SECTIONS = ['system-stats', 'staff', 'audit']

export const PROJECT_NAV = [
  { key: 'overview', label: 'Tổng quan dự án', icon: <LayoutDashboard size={18} /> },
  { key: 'survey-jobs', label: 'Khởi tạo', icon: <ClipboardList size={18} /> },
  { key: 'workers', label: 'Thu thập', icon: <Users size={18} /> },
  { key: 'time', label: 'Thời gian lao động', icon: <Clock size={18} /> },
  { key: 'plan', label: 'Phương án đánh giá', icon: <ListChecks size={18} /> },
  { key: 'group-a', label: 'Nhóm A', icon: <Thermometer size={18} /> },
  {
    key: 'group-b',
    label: 'Nhóm B',
    icon: <Brain size={18} />,
    children: [
      { key: '14.1', label: 'Phản xạ thị – vận động' },
      { key: '14.2', label: 'Phản xạ thính – vận động' },
      { key: '15.2', label: 'Trí nhớ' },
      { key: '17.3', label: 'Khả năng chú ý' },
      { key: 'other', label: 'Tim mạch & chỉ tiêu khác' },
    ],
  },
  { key: 'group-c', label: 'Nhóm C', icon: <Accessibility size={18} /> },
  { key: 'check', label: 'Kiểm tra dữ liệu', icon: <ListChecks size={18} /> },
  { key: 'score', label: 'Phân loại', icon: <Calculator size={18} /> },
  { key: 'review', label: 'Phê duyệt', icon: <FileCheck2 size={18} /> },
  { key: 'reports', label: 'Báo cáo', icon: <FileOutput size={18} /> },
]

export default function Sidebar({
  mode = 'system',
  currentPage,
  onNavigate,
  activeProject,
  projectTab,
  onProjectTab,
  bSub = 'all',
  onSelectBSub,
  onExitProject,
  returnLabel = 'Tất cả dự án',
  isOpen,
  onClose,
  onToggle,
  authUser,
  portal,
  disabled,
}) {
  const isProjectMode = mode === 'project'
  const isAdmin = authUser?.role === 'admin'

  const renderNavButton = item => {
    const active = currentPage === item.key
    const label = !isAdmin && item.staffLabel ? item.staffLabel : item.label
    return (
      <button
        key={item.key}
        type="button"
        disabled={disabled}
        title={label}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        className={`${styles.navItem} ${active ? styles.navActive : ''}`}
        onClick={() => onNavigate(item.key)}
      >
        <span className={styles.navIcon}>{item.icon}</span>
        <span className={styles.navLabel}>{label}</span>
        <ChevronRight size={14} className={styles.navArrow} aria-hidden="true" />
      </button>
    )
  }

  const renderSystemMenu = () => {
    if (!isAdmin) {
      const staffItems = SYSTEM_NAV.filter(item => !item.adminOnly)
      return (
        <>
          <div className={styles.navSectionLabel}>KHÔNG GIAN LÀM VIỆC</div>
          {staffItems.map(renderNavButton)}
        </>
      )
    }

    const workItems = SYSTEM_NAV.filter(item => !item.group)
    const adminItems = SYSTEM_NAV.filter(item => Boolean(item.group))

    return (
      <>
        <div className={styles.navSectionLabel}>NGHIỆP VỤ &amp; DỰ ÁN</div>
        {workItems.map(renderNavButton)}

        <div className={styles.navSectionLabel} style={{ marginTop: 10 }}>QUẢN TRỊ ĐƠN VỊ</div>
        {adminItems.map(renderNavButton)}
      </>
    )
  }

  const renderProjectMenu = () => (
    <>
      <div className={styles.projectContextBox}>
        <button
          type="button"
          disabled={disabled}
          className={styles.backToAllBtn}
          onClick={onExitProject}
          title={`Quay lại ${returnLabel}`}
        >
          <ArrowLeft size={14} />
          <span>{returnLabel}</span>
        </button>
        {activeProject && (
          <div className={styles.projectBadgeInfo}>
            <strong className={styles.projectBadgeCompany}>{activeProject.company}</strong>
            <span className={styles.projectBadgeName}>{activeProject.name}</span>
          </div>
        )}
      </div>

      <div className={styles.navSectionLabel}>KHÔNG GIAN DỰ ÁN</div>
      {PROJECT_NAV.filter(
        item =>
          !['time', 'plan', 'group-a', 'group-b', 'group-c'].includes(item.key) ||
          (item.key === 'group-b' && projectTab === 'group-b')
      ).map(item => {
        const active =
          projectTab === item.key ||
          (projectTab === 'plan' && item.key === 'survey-jobs') ||
          (['time', 'group-a', 'group-c'].includes(projectTab) && item.key === 'workers')
        const hasChildren = Array.isArray(item.children)
        return (
          <React.Fragment key={item.key}>
            <button
              type="button"
              disabled={disabled}
              title={item.label}
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
              className={`${styles.navItem} ${active ? styles.navActive : ''}`}
              onClick={() => {
                onProjectTab(item.key)
                if (item.key === 'group-b') onSelectBSub?.('all')
              }}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span className={styles.navLabel}>{item.label}</span>
              {hasChildren ? (
                <ChevronDown
                  size={14}
                  className={styles.navArrow}
                  style={{ transform: active ? 'rotate(0deg)' : 'rotate(-90deg)' }}
                  aria-hidden="true"
                />
              ) : (
                <ChevronRight size={14} className={styles.navArrow} aria-hidden="true" />
              )}
            </button>

            {hasChildren && active && isOpen && (
              <div className={styles.subNavList}>
                {item.children.map(sub => {
                  const subActive = bSub === sub.key
                  return (
                    <button
                      key={sub.key}
                      type="button"
                      disabled={disabled}
                      className={`${styles.subNavItem} ${subActive ? styles.subNavActive : ''}`}
                      onClick={() => {
                        onProjectTab('group-b')
                        onSelectBSub?.(sub.key)
                      }}
                    >
                      {sub.label}
                    </button>
                  )
                })}
              </div>
            )}
          </React.Fragment>
        )
      })}
    </>
  )

  return (
    <>
      {isOpen && <div className={styles.sidebarBackdrop} onClick={onClose} aria-hidden="true" />}
      <aside className={`${styles.sidebar} ${!isOpen ? styles.sidebarCollapsed : ''}`}>
        <div className={styles.sidebarHeader}>
          <div className={styles.brandGroup}>
            <img src={`data:image/png;base64,${LOGO_BASE64}`} alt="Môi Trường Bảo Châu" className={styles.logoImg} />
            <div className={styles.logoText}>
              <span className={styles.logoTitle}>MÔI TRƯỜNG BẢO CHÂU</span>
              <span className={styles.logoSub}>Phần mềm phân loại lao động</span>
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
          {isProjectMode ? renderProjectMenu() : renderSystemMenu()}
        </nav>

        <div className={styles.sidebarFooter}>
          {portal && isAdmin && !isProjectMode && (
            <button
              type="button"
              disabled={disabled}
              className={styles.techAdminLink}
              onClick={() => onNavigate('admin-console')}
              title="Mở Cổng Quản trị Kỹ thuật hệ thống (/admin)"
            >
              <ShieldCheck size={15} />
              <span className={styles.navLabel}>Quản trị kỹ thuật</span>
              <ExternalLink size={13} aria-hidden="true" />
            </button>
          )}
          <div className={styles.copyright}>© {new Date().getFullYear()} Môi Trường Bảo Châu</div>
        </div>
      </aside>
    </>
  )
}
