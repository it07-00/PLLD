import React, { useEffect, useRef, useState } from 'react'
import { Card, Button, Input } from '../UI/UI'
import { useToast } from '../UI/Toast'
import DataPanel from './DataPanel'
import History from '../History/History'
import { normalizeWorker, rasterLogo } from '../../utils/records.mjs'
import {
  ShieldCheck,
  LogOut,
  Users,
  Building2,
  Database,
  KeyRound,
  Eye,
  EyeOff,
  ClipboardList,
  ArrowRight,
} from 'lucide-react'
import styles from './Settings.module.css'

function PasswordInput({ label, id, value, onChange, placeholder, className = '' }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className={`${styles.passwordWrap} ${className}`}>
      <Input
        label={label}
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
      <button
        type="button"
        className={styles.togglePw}
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? `Ẩn ${label}` : `Hiện ${label}`}
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}

export default function Settings({
  api,
  onToken,
  initialSettings,
  onSaveSettings,
  tools,
  records = [],
  authUser,
  onLogout,
  onOpenStaff,
}) {
  const isAdmin = authUser?.role === 'admin'
  const [activeTab, setActiveTab] = useState(
    new URLSearchParams(location.search).get('page') === 'data'
      ? 'data'
      : authUser
        ? 'account'
        : 'general'
  )

  // General settings
  const [settings, setSettings] = useState(initialSettings)
  const toast = useToast()
  const [saveError, setSaveError] = useState('')
  const fileRef = useRef(null)

  // Account password
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [pwErr, setPwErr] = useState('')

  const [saving, setSaving] = useState(false)
  const [dataBusy, setDataBusy] = useState(false)
  useEffect(() => setSettings(initialSettings), [initialSettings])

  const updateSetting = (key, val) => {
    setSettings(s => ({ ...s, [key]: val }))
  }

  const handleSaveSettings = async () => {
    try {
      setSaving(true)
      await onSaveSettings(settings)
      toast.success('Đã lưu cài đặt.')
      setSaveError('')
    } catch (error) {
      setSaveError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const handleLogo = e => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 2000000) return setSaveError('Logo tối đa 2 MB.')
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      setSaveError('Chọn ảnh PNG, JPEG, WebP hoặc GIF')
      return
    }
    const reader = new FileReader()
    reader.onload = ev => {
      if (!rasterLogo(ev.target.result)) return setSaveError('Nội dung ảnh không hợp lệ.')
      setSaveError('')
      updateSetting('logo', ev.target.result)
    }
    reader.onerror = () => setSaveError('Không đọc được ảnh logo')
    reader.readAsDataURL(file)
  }

  const handleChangePassword = async e => {
    e.preventDefault()
    setPwErr('')
    if (pwForm.newPassword.length < 6) {
      setPwErr('Mật khẩu mới phải có ít nhất 6 ký tự.')
      return
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwErr('Mật khẩu xác nhận không khớp.')
      return
    }
    try {
      const res = await api('change_password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      })
      onToken(res.token)
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      toast.success('Đã đổi mật khẩu.')
    } catch (error) {
      setPwErr(error.message || 'Không thể đổi mật khẩu.')
    }
  }

  const tabs = [
    ...(authUser ? [{ key: 'account', label: 'Tài khoản & Bảo mật', icon: ShieldCheck }] : []),
    ...(!authUser || isAdmin
      ? [
          { key: 'general', label: 'Đơn vị & Biểu mẫu', icon: Building2 },
        ]
      : []),
    { key: 'data', label: isAdmin ? 'Dữ liệu & Sao lưu' : 'Phiên nháp', icon: Database },
    ...(records.length > 0 && (!authUser || isAdmin)
      ? [{ key: 'legacy', label: `Kho hồ sơ đo lẻ (${records.length})`, icon: ClipboardList }]
      : []),
  ]

  const avatarLetter = (authUser?.fullName || authUser?.username || 'U').trim().charAt(0).toUpperCase()

  return (
    <div className={styles.settings}>
      <nav className={styles.tabBar} aria-label="Danh mục cài đặt">
        {tabs.map(tab => {
          const Icon = tab.icon
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key}
              disabled={dataBusy || saving}
              type="button"
              aria-pressed={active}
              className={`${styles.tabBtn} ${active ? styles.tabActive : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {activeTab === 'account' && authUser && (
        <div className={styles.tabPanel}>
          <div className={styles.accountTopGrid}>
            <Card className={styles.profileCard}>
              <div className={styles.profileRow}>
                <div className={styles.profileLeft}>
                  <div className={styles.avatar}>{avatarLetter}</div>
                  <div>
                    <div className={styles.profileName}>{authUser.fullName || authUser.username}</div>
                    <div className={styles.profileMeta}>
                      <span>@{authUser.username}</span>
                      <span className={styles.roleBadge}>
                        {authUser.role === 'admin' ? 'Quản trị viên' : 'Nhân viên'}
                      </span>
                    </div>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={onLogout}>
                  <LogOut size={15} />
                  Đăng xuất
                </Button>
              </div>
              <div className={styles.profileStats}>
                <div className={styles.profileStatBox}>
                  <small>Trạng thái</small>
                  <strong>Đang hoạt động</strong>
                </div>
                <div className={styles.profileStatBox}>
                  <small>Quyền hạn</small>
                  <strong>{authUser.role === 'admin' ? 'Toàn quyền hệ thống' : 'Theo dự án được giao'}</strong>
                </div>
              </div>
            </Card>

            <Card>
              <h3 className={styles.sectionTitle}>
                <KeyRound size={17} />
                Đổi mật khẩu cá nhân
              </h3>
              <p className={styles.sectionDesc}>
                Khi đổi mật khẩu, các mã phiên đăng nhập cũ trên thiết bị khác sẽ tự động bị thu hồi để bảo mật.
              </p>
              <form onSubmit={handleChangePassword}>
                <div className={styles.formGrid3}>
                  <PasswordInput
                    label="Mật khẩu hiện tại"
                    id="pw-current"
                    value={pwForm.currentPassword}
                    onChange={e => setPwForm(f => ({ ...f, currentPassword: e.target.value }))}
                  />
                  <PasswordInput
                    label="Mật khẩu mới (≥ 6 ký tự)"
                    id="pw-new"
                    value={pwForm.newPassword}
                    onChange={e => setPwForm(f => ({ ...f, newPassword: e.target.value }))}
                  />
                  <PasswordInput
                    label="Nhập lại mật khẩu mới"
                    id="pw-confirm"
                    value={pwForm.confirmPassword}
                    onChange={e => setPwForm(f => ({ ...f, confirmPassword: e.target.value }))}
                  />
                </div>
                <div className={styles.formActions}>
                  <Button type="submit" variant="primary" size="sm">
                    Cập nhật mật khẩu
                  </Button>
                </div>
              </form>
              {pwErr && <div className={styles.msgError} role="alert">{pwErr}</div>}
            </Card>
          </div>

          {authUser.role === 'admin' && onOpenStaff && (
            <Card>
              <div className={styles.profileRow}>
                <div>
                  <h3 className={styles.sectionTitle}>
                    <Users size={17} /> Quản lý tài khoản nhân sự &amp; phân quyền dự án
                  </h3>
                  <p className={styles.sectionDesc} style={{ marginBottom: 0 }}>
                    Tạo mới, đặt lại mật khẩu, khóa tài khoản nhân viên Bảo Châu và giao quyền dự án tập trung tại phân hệ Nhân sự.
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={onOpenStaff}>
                  Mở phân hệ Nhân sự <ArrowRight size={14} />
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {activeTab === 'general' && (
        <div className={styles.tabPanel}>
          <Card>
            <h3 className={styles.sectionTitle}>
              <Building2 size={17} />
              Đơn vị đánh giá &amp; Biểu mẫu in báo cáo
            </h3>
            <p className={styles.sectionDesc}>
              Thông tin đơn vị mặc định sẽ tự động điền khi khởi tạo dự án mới và hiển thị trên tiêu đề phiếu in.
            </p>
            <div className={styles.formGrid}>
              <Input
                label="Tên đơn vị đánh giá mặc định"
                id="company-name"
                value={settings.companyName || ''}
                onChange={e => updateSetting('companyName', e.target.value)}
                placeholder="Môi Trường Bảo Châu"
              />
              <Input
                label="Phòng ban / Bộ phận chuyên môn mặc định"
                id="default-unit"
                value={settings.defaultUnit || ''}
                onChange={e => updateSetting('defaultUnit', e.target.value)}
                placeholder="Phòng Quan trắc & Phân loại LĐ"
              />
            </div>

            <div className={styles.logoSection}>
              <label className={styles.label}>Logo đơn vị (hiển thị trên phiếu báo cáo in)</label>
              <div className={styles.logoRow}>
                {settings.logo ? (
                  <div className={styles.logoPreview}>
                    <img src={settings.logo} alt="Logo" />
                    <button type="button" className={styles.removeLogo} onClick={() => updateSetting('logo', '')}>
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className={styles.logoPlaceholder}>
                    <span className={styles.logoPlaceholderTitle}>Logo mặc định</span>
                    <span className={styles.logoPlaceholderHint}>PNG, JPG ≤ 2MB</span>
                  </div>
                )}
                <div className={styles.logoActions}>
                  <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                    {settings.logo ? 'Đổi logo khác' : 'Tải lên logo riêng'}
                  </Button>
                  <span className={styles.logoHelp}>Nếu để trống, hệ thống sử dụng logo Môi Trường Bảo Châu mặc định.</span>
                </div>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleLogo} style={{ display: 'none' }} />
              </div>
            </div>

            <div className={styles.formActions}>
              <Button variant="primary" size="sm" disabled={saving} onClick={handleSaveSettings}>
                Lưu cài đặt
              </Button>
            </div>
            {saveError && <div className={styles.msgError} role="alert">{saveError}</div>}
          </Card>
        </div>
      )}

      {activeTab === 'data' && (
        <DataPanel
          key={String(tools.admin)}
          {...tools}
          onBusy={value => {
            setDataBusy(value)
            tools.setBusy(value)
          }}
        />
      )}

      {activeTab === 'legacy' && (
        <History
          settings={settings}
          records={records}
          onDelete={tools.admin ? async record => {
            try {
              const count = await tools.mutate('archive', [record])
              if (count) toast.success('Đã chuyển hồ sơ vào thùng rác.')
              return count
            } catch (error) {
              toast.error(error.message)
              return false
            }
          } : null}
          onUpdate={tools.admin ? r => tools.mutate('edit', [r], { worker: normalizeWorker(r.worker) }) : undefined}
        />
      )}
    </div>
  )
}
