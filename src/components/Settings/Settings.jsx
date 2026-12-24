import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Card, Button, Input, Select } from '../UI/UI'
import { normalizeCompanyName } from '../../utils/company.mjs'
import { deleteCompanyAfterConfirmation } from '../../utils/actions.mjs'
import {
  Download,
  Upload,
  TriangleAlert,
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
  api, onToken, initialSettings, onSaveSettings, archived, onRestore,
  onExport,
  onImport,
  onDeleteCompany,
  onAssignCompany,
  records,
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

  // Data & Backup
  const [importMsg, setImportMsg] = useState('')
  const [importErr, setImportErr] = useState('')
  const [restoreSettings, setRestoreSettings] = useState(false)
  const [saving, setSaving] = useState(false)
  const [restoreMsg, setRestoreMsg] = useState('')
  const admin = authUser.role === 'admin'
  useEffect(() => setSettings(initialSettings), [initialSettings])

  async function restore(items) {
    if (!confirm('Khôi phục ' + items.length + ' hồ sơ vào lịch sử chung?')) return
    try {
      setSaving(true)
      const count = await onRestore(items)
      setRestoreMsg('Đã khôi phục ' + count + ' hồ sơ.')
    } catch (error) { setRestoreMsg(error.message) }
    finally { setSaving(false) }
  }
  const [legacyIds, setLegacyIds] = useState([])
  const [legacyCompany, setLegacyCompany] = useState('')
  const [legacyMsg, setLegacyMsg] = useState('')
  const [deleteCompany, setDeleteCompany] = useState('')
  const [deleteMsg, setDeleteMsg] = useState('')

  const legacyRecords = records.filter(record => !normalizeCompanyName(record.worker.companyName))
  const companies = useMemo(() => {
    const groups = new Map()
    for (const record of records) {
      const key = normalizeCompanyName(record.worker?.companyName)
      if (!key) continue
      if (!groups.has(key)) groups.set(key, { key, name: record.worker.companyName.trim(), count: 0 })
      groups.get(key).count++
    }
    return Array.from(groups.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  }, [records])
  const selectedCompany = companies.find(company => company.key === deleteCompany)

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

  const handleImport = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setImportMsg('')
    setImportErr('')
    try {
      setSaving(true)
      const result = await onImport(file, { restoreSettings })
      if (!result) return
      setImportMsg(
        `Đã thêm ${result.added} hồ sơ, bỏ qua ${result.skipped} hồ sơ trùng.${result.settingsRestored ? ' Đã khôi phục cài đặt và logo.' : ''}${result.draftRestored ? ' Đã khôi phục phiên kiểm tra dở.' : ''}`
      )
    } catch (err) {
      setImportErr(err.message)
    } finally { setSaving(false); e.target.value = '' }
  }

  const handleAssignCompany = async () => {
    if (!legacyIds.length || !legacyCompany.trim()) return
    if (!confirm(`Gán ${legacyIds.length} hồ sơ đã chọn cho công ty "${legacyCompany.trim()}"?`)) return
    try {
      const count = await onAssignCompany(legacyIds, legacyCompany)
      setLegacyMsg(`Đã gán ${count} hồ sơ cho công ty ${legacyCompany.trim()}.`)
      setLegacyIds([])
    } catch (error) {
      setLegacyMsg(error.message)
    }
  }

  const handleDeleteCompany = async () => {
    if (!selectedCompany) return
    try {
      const deleted = await deleteCompanyAfterConfirmation(selectedCompany, onDeleteCompany)
      if (deleted === null) return
      setDeleteMsg(`Đã chuyển ${deleted} hồ sơ của ${selectedCompany.name} vào thùng rác.`)
      setDeleteCompany('')
    } catch (error) {
      setDeleteMsg(error.message)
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
              key={tab.key}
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
          <Card>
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
                  label="Mật khẩu mới (tối thiểu 6 ký tự)"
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

      {activeTab === 'data' && (
        <div className={styles.tabPanel}>
          <Card>
            <h3 className={styles.sectionTitle}>
              <Database size={17} />
              Sao lưu & Khôi phục dữ liệu
            </h3>
            <p className={styles.sectionDesc}>
              Máy chủ có <strong>{records.length}</strong> lượt kiểm tra. {admin ? 'Tệp sao lưu chứa hồ sơ đang hoạt động và cài đặt cá nhân. Xuất riêng phiên nháp nếu cần.' : 'Bạn có thể nhập lại phiên nháp của mình. Liên hệ quản trị viên để nhập hồ sơ.'}
            </p>

            <div className={styles.backupActions}>
              {admin && <><div className={styles.backupItem}>
                <div className={styles.backupIcon}><Download size={18} /></div>
                <div>
                  <div className={styles.backupTitle}>Sao lưu hồ sơ</div>
                  <div className={styles.backupDesc}>Sao lưu toàn bộ hồ sơ, cài đặt và logo thành file JSON</div>
                </div>
                <Button variant="primary" size="sm" onClick={onExport}>Xuất JSON</Button>
              </div>

              <label className={styles.checkboxLabel} style={{ marginBottom: 0 }}>
                <input type="checkbox" checked={restoreSettings} onChange={e => setRestoreSettings(e.target.checked)} />
                Khôi phục cả cài đặt và logo từ file sao lưu
              </label></>}

              <div className={styles.backupItem}>
                <div className={styles.backupIcon}><Upload size={18} /></div>
                <div>
                  <div className={styles.backupTitle}>Nhập từ tệp JSON</div>
                  <div className={styles.backupDesc}>{admin ? 'Chỉ thêm hồ sơ mới. Mã trùng kể cả trong thùng rác sẽ được bỏ qua.' : 'Chọn tệp JSON của phiên đang dở.'}</div>
                </div>
                <label className={styles.uploadBtn}>
                  Nhập JSON
                  <input type="file" accept=".json" disabled={saving} onChange={handleImport} style={{ display: 'none' }} />
                </label>
              </div>
            </div>

            {importMsg && <div className={styles.msgSuccess}>{importMsg}</div>}
            {importErr && <div className={styles.msgError} role="alert">{importErr}</div>}
          </Card>

          {admin && legacyRecords.length > 0 && (
            <Card>
              <h3 className={styles.sectionTitle}>Gán công ty cho hồ sơ cũ</h3>
              <p className={styles.sectionDesc}>
                Chọn đúng các hồ sơ thuộc cùng công ty. Giữ Ctrl để chọn nhiều hồ sơ; thông tin và kết quả kiểm tra được giữ nguyên.
              </p>
              <div className={styles.formGrid}>
                <Select
                  label="Hồ sơ chưa có công ty"
                  id="legacy-records"
                  multiple
                  size={6}
                  className={`${styles.legacySelect} ${styles.spanFull}`}
                  value={legacyIds}
                  onChange={e => setLegacyIds(Array.from(e.target.selectedOptions, option => option.value))}
                >
                  {legacyRecords.map(record => (
                    <option key={record.id} value={String(record.id)}>
                      {record.worker.code || '—'} · {record.worker.name} · {record.date} {record.time} · {record.worker.timeline} · {record.worker.unit || '—'}
                    </option>
                  ))}
                </Select>
                <Input
                  label="Công ty của hồ sơ đã chọn"
                  id="legacy-company"
                  value={legacyCompany}
                  onChange={e => setLegacyCompany(e.target.value)}
                  list="settings-companies"
                  className={styles.spanFull}
                />
                <datalist id="settings-companies">
                  {companies.map(company => <option key={company.key} value={company.name} />)}
                </datalist>
              </div>
              <Button disabled={!legacyIds.length || !legacyCompany.trim()} onClick={handleAssignCompany} size="sm">
                Gán công ty cho {legacyIds.length} hồ sơ
              </Button>
              {legacyMsg && <div className={styles.msgSuccess} role="status">{legacyMsg}</div>}
            </Card>
          )}

          {admin && <Card>
            <div className="section-head">
              <h3>Thùng rác · {archived.length}</h3>
              {archived.length > 1 && <Button variant="ghost" size="sm" disabled={saving} onClick={() => restore(archived)}>Khôi phục tất cả</Button>}
            </div>
            <div className="trash-list">
              {archived.map(r => <div key={r.id}>
                <span><strong>{r.worker.name}</strong> · {r.worker.companyName || '—'} · {r.date} · {r.worker.timeline}</span>
                <Button size="sm" variant="ghost" disabled={saving} onClick={() => restore([r])}>Khôi phục</Button>
              </div>)}
            </div>
            {restoreMsg && <p role="status">{restoreMsg}</p>}
          </Card>}
          {admin && <Card className={styles.dangerCard}>
            <h3 className={`${styles.sectionTitle} ${styles.dangerTitle}`}>
              <TriangleAlert size={17} />
              Quản lý hồ sơ theo công ty
            </h3>
            <div className={styles.dangerBlock}>
              <div className={styles.dangerSubTitle}>Chuyển vào thùng rác</div>
              <p className={styles.sectionDesc}>
                Thao tác ảnh hưởng đến lịch sử của tất cả tài khoản. Hồ sơ chưa có tên công ty không nằm trong danh sách này.
              </p>
              <Select
                label="Chọn công ty"
                id="delete-company"
                value={deleteCompany}
                onChange={e => { setDeleteCompany(e.target.value); setDeleteMsg('') }}
              >
                <option value="">Chọn công ty</option>
                {companies.map(company => (
                  <option key={company.key} value={company.key}>{company.name} ({company.count} hồ sơ)</option>
                ))}
              </Select>
              {selectedCompany && (
                <p className={styles.companyDeleteCount}>
                  Sẽ chuyển vào thùng rác <strong>{selectedCompany.count}</strong> hồ sơ của <strong>{selectedCompany.name}</strong>.
                </p>
              )}
              <Button variant="danger" size="sm" onClick={handleDeleteCompany} disabled={!selectedCompany}>
                Chuyển vào thùng rác
              </Button>
              {deleteMsg && <p className={styles.companyDeleteCount} role="status">{deleteMsg}</p>}
            </div>

          </Card>}
        </div>
      )}
    </div>
  )
}
