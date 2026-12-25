import React, { useEffect, useRef, useState } from 'react'
import { Card, Button, Input, Select } from '../UI/UI'
import DataPanel from './DataPanel'
import {
  CheckCircle2,
  ShieldCheck,
  LogOut,
  UserPlus,
  Building2,
  Database,
  KeyRound,
  Eye,
  EyeOff,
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

const TABS = [
  { key: 'account', label: 'Tài khoản', icon: ShieldCheck },
  { key: 'general', label: 'Thông tin mặc định', icon: Building2 },
  { key: 'data', label: 'Dữ liệu & Sao lưu', icon: Database },
]

export default function Settings({
  api, onToken, initialSettings, onSaveSettings, tools,
  authUser,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState(authUser ? 'account' : 'general')

  // General settings
  const [settings, setSettings] = useState(initialSettings)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const fileRef = useRef(null)

  // Account & Users
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [pwMsg, setPwMsg] = useState('')
  const [pwErr, setPwErr] = useState('')
  const [users, setUsers] = useState([])
  const [usersErr, setUsersErr] = useState('')
  const [newUser, setNewUser] = useState({ username: '', fullName: '', password: '', role: 'staff' })
  const [userMsg, setUserMsg] = useState('')

  const [saving, setSaving] = useState(false)
  const [dataBusy, setDataBusy] = useState(false)
  useEffect(() => setSettings(initialSettings), [initialSettings])

  const loadUsers = async () => {
    if (authUser?.role !== 'admin') return
    try {
      const res = await api('users')
      setUsers(res.users || [])
      setUsersErr('')
    } catch (error) {
      setUsersErr(error.message || 'Không tải được danh sách tài khoản.')
    }
  }

  useEffect(() => {
    if (authUser?.role === 'admin') loadUsers()
  }, [authUser?.role])

  const updateSetting = (key, val) => {
    setSettings(s => ({ ...s, [key]: val }))
    setSaved(false)
  }

  const handleSaveSettings = async () => {
    try {
      setSaving(true)
      await onSaveSettings(settings)
      setSaved(true)
      setSaveError('')
      setTimeout(() => setSaved(false), 2000)
    } catch (error) {
      setSaved(false)
      setSaveError(error.message)
    } finally { setSaving(false) }
  }

  const handleLogo = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 2000000) return setSaveError("Logo tối đa 2 MB.")
    if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type)) {
      setSaveError('Chọn ảnh PNG, JPEG, WebP, GIF hoặc SVG')
      return
    }
    const reader = new FileReader()
    reader.onload = (ev) => updateSetting('logo', ev.target.result)
    reader.onerror = () => setSaveError('Không đọc được ảnh logo')
    reader.readAsDataURL(file)
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwMsg('')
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
      const res = await api('change_password', { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword })
      onToken(res.token)
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPwMsg('Đổi mật khẩu thành công!')
    } catch (error) {
      setPwErr(error.message || 'Không thể đổi mật khẩu.')
    }
  }

  const handleCreateUser = async (e) => {
    e.preventDefault()
    setUserMsg('')
    setUsersErr('')
    try {
      await api('create_user', newUser)
      setNewUser({ username: '', fullName: '', password: '', role: 'staff' })
      setUserMsg('Đã tạo tài khoản mới thành công.')
      await loadUsers()
    } catch (error) {
      setUsersErr(error.message || 'Không tạo được tài khoản.')
    }
  }

  const handleToggleUser = async (userId) => {
    try {
      await api('toggle_user', { userId })
      await loadUsers()
    } catch (error) {
      setUsersErr(error.message || 'Không cập nhật được trạng thái tài khoản.')
    }
  }

  const [reset, setReset] = useState(null)
  const handleResetUserPassword = async (event) => {
    event.preventDefault()
    const { user, password: nextPw } = reset
    if (nextPw.length < 6) return setUsersErr('Mật khẩu phải có ít nhất 6 ký tự.')
    setUsersErr('')
    setUserMsg('')
    try {
      await api('reset_password', { userId: user.id, newPassword: nextPw })
      setReset(null)
      setUserMsg(`Đã đặt lại mật khẩu cho "${user.username}".`)
    } catch (error) {
      setUsersErr(error.message || 'Không đặt lại được mật khẩu.')
    }
  }

  const avatarLetter = (authUser?.fullName || authUser?.username || 'U').trim().charAt(0).toUpperCase()

  return (
    <div className={styles.settings}>
      <nav className={styles.tabBar} aria-label="Danh mục cài đặt">
        {TABS.map(tab => {
          if (tab.key === 'account' && !authUser) return null
          const Icon = tab.icon
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key} disabled={dataBusy || saving}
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
                  <strong>{authUser.role === 'admin' ? 'Toàn quyền hệ thống' : 'Nhập liệu & Tra cứu'}</strong>
                </div>
              </div>
            </Card>

            <Card>
              <h3 className={styles.sectionTitle}>
                <KeyRound size={17} />
                Đổi mật khẩu
              </h3>
              <p className={styles.sectionDesc}>Cập nhật mật khẩu định kỳ để bảo vệ dữ liệu kiểm tra.</p>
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
                  <Button type="submit" variant="primary" size="sm">Cập nhật mật khẩu</Button>
                </div>
              </form>
              {pwMsg && <div className={styles.msgSuccess}>{pwMsg}</div>}
              {pwErr && <div className={styles.msgError} role="alert">{pwErr}</div>}
            </Card>
          </div>

          {authUser.role === 'admin' && (
            <Card>
              <h3 className={styles.sectionTitle}>
                <UserPlus size={17} />
                Quản lý tài khoản nhân viên
              </h3>
              <p className={styles.sectionDesc}>Tạo tài khoản cho nhân viên đi hiện trường, đặt lại mật khẩu hoặc khóa tài khoản khi cần.</p>
              <form onSubmit={handleCreateUser}>
                <div className={styles.formGrid}>
                  <Input
                    label="Tên đăng nhập"
                    id="new-user-name"
                    value={newUser.username}
                    onChange={e => setNewUser(u => ({ ...u, username: e.target.value }))}
                    placeholder="vd: nhanvien1"
                  />
                  <Input
                    label="Họ và tên"
                    id="new-user-fullname"
                    value={newUser.fullName}
                    onChange={e => setNewUser(u => ({ ...u, fullName: e.target.value }))}
                    placeholder="Nguyễn Văn A"
                  />
                  <PasswordInput
                    label="Mật khẩu"
                    id="new-user-pw"
                    value={newUser.password}
                    onChange={e => setNewUser(u => ({ ...u, password: e.target.value }))}
                    placeholder="Tối thiểu 6 ký tự"
                  />
                  <Select
                    label="Vai trò"
                    id="new-user-role"
                    value={newUser.role}
                    onChange={e => setNewUser(u => ({ ...u, role: e.target.value }))}
                  >
                    <option value="staff">Nhân viên</option>
                    <option value="admin">Quản trị viên (Admin)</option>
                  </Select>
                </div>
                <div className={styles.formActions}>
                  <Button type="submit" variant="primary" size="sm">Tạo tài khoản</Button>
                </div>
              </form>
              {reset && <form className={styles.dangerBlock} onSubmit={handleResetUserPassword}>
                <PasswordInput id="reset-password" label={'Mật khẩu mới cho ' + reset.user.username}
                  value={reset.password} onChange={e => setReset({ ...reset, password: e.target.value })} />
                <div className="app-notice-actions">
                  <Button size="sm" type="submit">Đặt lại mật khẩu</Button>
                  <Button variant="ghost" size="sm" type="button" onClick={() => setReset(null)}>Hủy</Button>
                </div>
              </form>}
              {userMsg && <div className={styles.msgSuccess}>{userMsg}</div>}
              {usersErr && <div className={styles.msgError} role="alert">{usersErr}</div>}

              {users.length > 0 && (
                <div className={styles.userList}>
                  {users.map(u => (
                    <div key={u.id} className={styles.userRow}>
                      <div className={styles.userRowLeft}>
                        <div className={styles.userMiniAvatar} aria-hidden="true">
                          {(u.fullName || u.username || 'U').trim().charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className={styles.userRowTitle}>
                            <strong>{u.fullName || u.username}</strong>
                            <span className={`${styles.statusBadge} ${u.isActive ? styles.statusActive : styles.statusLocked}`}>
                              {u.isActive ? 'Hoạt động' : 'Đã khóa'}
                            </span>
                          </div>
                          <div className={styles.userRowMeta}>
                            @{u.username} · {u.role === 'admin' ? 'Quản trị viên' : 'Nhân viên'}
                          </div>
                        </div>
                      </div>
                      <div className={styles.userRowActions}>
                        <Button variant="ghost" size="sm" disabled={u.id === authUser.id} onClick={() => setReset({ user: u, password: '' })}>Đặt lại MK</Button>
                        {u.id !== authUser.id && (
                          <Button variant="ghost" size="sm" onClick={() => handleToggleUser(u.id)}>
                            {u.isActive ? 'Khóa' : 'Mở khóa'}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {activeTab === 'general' && (
        <div className={styles.tabPanel}>
          <Card>
            <h3 className={styles.sectionTitle}>
              <Building2 size={17} />
              Thông tin mặc định
            </h3>
            <p className={styles.sectionDesc}>Cài đặt riêng của tài khoản sẽ được áp dụng khi tạo kiểm tra mới và in báo cáo.</p>
            <div className={styles.formGrid}>
              <Input
                label="Tên đơn vị mặc định"
                id="default-unit"
                value={settings.defaultUnit || ''}
                onChange={e => updateSetting('defaultUnit', e.target.value)}
                placeholder="Phân xưởng A"
              />
              <Input
                label="Tên công ty / tổ chức"
                id="company-name"
                value={settings.companyName || ''}
                onChange={e => updateSetting('companyName', e.target.value)}
                placeholder="Công ty ABC"
              />
            </div>

            <div className={styles.logoSection}>
              <label className={styles.label}>Logo công ty (hiển thị trên báo cáo in)</label>
              <div className={styles.logoRow}>
                {settings.logo ? (
                  <div className={styles.logoPreview}>
                    <img src={settings.logo} alt="Logo" />
                    <button type="button" className={styles.removeLogo} onClick={() => updateSetting('logo', '')}>✕</button>
                  </div>
                ) : (
                  <div className={styles.logoPlaceholder}>
                    <span className={styles.logoPlaceholderTitle}>Chưa có logo</span>
                    <span className={styles.logoPlaceholderHint}>PNG, JPG</span>
                  </div>
                )}
                <div className={styles.logoActions}>
                  <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                    {settings.logo ? 'Đổi logo' : 'Tải lên logo'}
                  </Button>
                  <span className={styles.logoHelp}>Logo sẽ được dùng trong file báo cáo xuất ra.</span>
                </div>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleLogo} style={{ display: 'none' }} />
              </div>
            </div>

            <div className={styles.formActions}>
              <Button variant="primary" size="sm" disabled={saving} onClick={handleSaveSettings}>Lưu cài đặt</Button>
              {saved && (
                <span className={styles.savedMsg}>
                  <CheckCircle2 size={15} />
                  Đã lưu!
                </span>
              )}
            </div>
            {saveError && <div className={styles.msgError} role="alert">{saveError}</div>}
          </Card>
        </div>
      )}

      {activeTab === 'data' && <DataPanel key={String(tools.admin)} {...tools} onBusy={value => {
        setDataBusy(value)
        tools.setBusy(value)
      }} />}
    </div>
  )
}
