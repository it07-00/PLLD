import React, { useEffect, useMemo, useState } from 'react'
import { Card, Button, Input, Select } from '../components/UI/UI'
import TestRunner from '../components/NewTest/TestRunner'
import { Scale, roles } from '../occupation/ui'
import { titles as reportTitles } from '../occupation/reports'
import {
  Building2,
  Factory,
  FolderKanban,
  ChevronDown,
  ChevronRight,
  Plus,
  Copy,
  Search,
  CalendarDays,
  Users,
  BookOpen,
  Wrench,
  FlaskConical,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldCheck,
  BriefcaseBusiness,
  ClipboardCheck,
  FileText,
  FileSpreadsheet,
  FileType2,
  Thermometer,
  Brain,
  Accessibility,
  Eye,
  Volume2,
  ScanEye,
  Trash2,
  Lock,
  Unlock,
  Hash,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react'
import styles from './workspace.module.css'

const GROUP_BADGE = {
  A: { cls: 'tagBlue', Icon: Thermometer, title: 'Nhóm A — Vệ sinh môi trường' },
  B: { cls: 'tagAmber', Icon: Brain, title: 'Nhóm B — Tâm sinh lý lao động' },
  C: { cls: 'tagGreen', Icon: Accessibility, title: 'Nhóm C — Ecgônômi & tổ chức lao động' },
}

function GroupPill({ group }) {
  const cfg = GROUP_BADGE[group] || GROUP_BADGE.A
  const Icon = cfg.Icon
  return (
    <span className={`${styles.tag} ${styles[cfg.cls]}`} title={cfg.title}>
      <Icon size={13} />
      <span>{group}</span>
    </span>
  )
}

function FormatIcons() {
  return (
    <div className={styles.formatIcons}>
      <span className={`${styles.fmtIcon} ${styles.fmtWord}`} title="Word (.docx)" aria-label="Word">
        <FileText size={14} />
        <b>W</b>
      </span>
      <span className={`${styles.fmtIcon} ${styles.fmtExcel}`} title="Excel (.xlsx)" aria-label="Excel">
        <FileSpreadsheet size={14} />
        <b>X</b>
      </span>
      <span className={`${styles.fmtIcon} ${styles.fmtPdf}`} title="PDF (.pdf)" aria-label="PDF">
        <FileType2 size={14} />
        <b>PDF</b>
      </span>
    </div>
  )
}

const SCHEDULE_LABELS = {
  planned: { text: 'Kế hoạch', cls: styles.tag },
  in_progress: { text: 'Đang thực hiện', cls: styles.tagAmber },
  completed: { text: 'Hoàn thành', cls: styles.tagGreen },
  paused: { text: 'Tạm dừng', cls: styles.tag },
}

export default function SystemPortal({
  section,
  api,
  authUser,
  projects,
  assignments = [],
  onReloadProjects,
  onOpenProject,
  onNavigateSection,
}) {
  const admin = authUser?.role === 'admin'
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [showClone, setShowClone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const [createForm, setCreateForm] = useState({
    company: '',
    factory: '',
    name: `Phân loại lao động – ${new Date().getFullYear()}`,
    agency: 'Môi Trường Bảo Châu',
    startDate: '',
    endDate: '',
    lead: '',
  })

  const [cloneForm, setCloneForm] = useState({
    source: '',
    company: '',
    name: `PLLĐ năm ${new Date().getFullYear() + 1}`,
    agency: 'Môi Trường Bảo Châu',
    startDate: '',
    endDate: '',
    copyMembers: true,
  })

  // Tree expansion state
  const [openCompanies, setOpenCompanies] = useState({})
  const [openFactories, setOpenFactories] = useState({})

  // Schedule inline edit
  const [editSchedule, setEditSchedule] = useState(null)

  // Shared catalog & devices state
  const [catalogTab, setCatalogTab] = useState('rules')
  const [sharedData, setSharedData] = useState(null)
  const [ruleGroup, setRuleGroup] = useState('ALL')
  const [ruleQuery, setRuleQuery] = useState('')
  const [selectedRule, setSelectedRule] = useState('14.1')
  const [sandboxTool, setSandboxTool] = useState('')
  const [newDevice, setNewDevice] = useState({
    code: '',
    name: '',
    group: 'A',
    model: '',
    calibrationDate: '',
    status: 'Đạt hiệu chuẩn',
  })

  // Staff management state
  const [users, setUsers] = useState([])
  const [newStaff, setNewStaff] = useState({ username: '', fullName: '', password: '', role: 'staff' })

  useEffect(() => {
    setMsg('')
    setErr('')
  }, [section])

  useEffect(() => {
    if (section === 'catalog' && !sharedData) {
      api('occupation', { op: 'sharedCatalog' })
        .then(setSharedData)
        .catch(e => setErr(e.message))
    }
    if (section === 'staff' && admin) {
      api('users')
        .then(r => setUsers(r.users || []))
        .catch(e => setErr(e.message))
    }
  }, [section, admin, api, sharedData])

  // Group projects into Company -> Factory -> Projects hierarchy (Image 2)
  const customerTree = useMemo(() => {
    const map = new Map()
    for (const p of projects) {
      const comp = p.company || 'Chưa phân loại'
      if (!map.has(comp)) map.set(comp, new Map())
      const fMap = map.get(comp)
      const factories = p.factories?.length ? p.factories : ['Cơ sở chính']
      for (const fac of factories) {
        if (!fMap.has(fac)) fMap.set(fac, [])
        fMap.get(fac).push(p)
      }
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'vi'))
  }, [projects])

  // System-wide aggregate metrics
  const totals = useMemo(() => {
    const companies = new Set(projects.map(p => p.company)).size
    const factories = new Set(projects.flatMap(p => (p.factories?.length ? p.factories.map(f => `${p.company}|${f}`) : [p.company]))).size
    const jobs = projects.reduce((s, p) => s + (p.jobsCount || 0), 0)
    const workers = projects.reduce((s, p) => s + (p.workersCount || 0), 0)
    const approved = projects.reduce((s, p) => s + (p.approvedJobs || 0), 0)
    const levels = { I: 0, II: 0, III: 0, IV: 0, V: 0, VI: 0 }
    for (const p of projects) {
      for (const k of Object.keys(levels)) levels[k] += p.levels?.[k] || 0
    }
    return { companies, factories, jobs, workers, approved, levels }
  }, [projects])

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return projects
    return projects.filter(p =>
      [p.company, p.name, p.agency, p.meta?.projectCode, ...(p.factories || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
  }, [projects, search])

  const handleCreateProject = async e => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const res = await api('occupation', {
        op: 'create',
        company: createForm.company,
        name: createForm.name,
        agency: createForm.agency,
        meta: {
          factory: createForm.factory,
          startDate: createForm.startDate,
          endDate: createForm.endDate,
          lead: createForm.lead,
          scheduleStatus: 'in_progress',
        },
      })
      await onReloadProjects()
      setShowCreate(false)
      onOpenProject(res.id)
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const handleCloneProject = async e => {
    e.preventDefault()
    if (!cloneForm.source) return setErr('Vui lòng chọn dự án nguồn để sao chép.')
    setBusy(true)
    setErr('')
    try {
      const res = await api('occupation', {
        op: 'clone',
        source: Number(cloneForm.source),
        company: cloneForm.company,
        name: cloneForm.name,
        agency: cloneForm.agency,
        copyMembers: cloneForm.copyMembers,
        meta: {
          startDate: cloneForm.startDate,
          endDate: cloneForm.endDate,
        },
      })
      await onReloadProjects()
      setShowClone(false)
      onOpenProject(res.id)
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const openCloneFor = proj => {
    setCloneForm({
      source: String(proj?.id || projects[0]?.id || ''),
      company: proj?.company || projects[0]?.company || '',
      name: `${proj?.name || 'PLLĐ'} (Kỳ mới)`,
      agency: proj?.agency || 'Môi Trường Bảo Châu',
      startDate: '',
      endDate: '',
      copyMembers: true,
    })
    setShowCreate(false)
    setShowClone(true)
  }

  const handleSaveSchedule = async e => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await api('occupation', {
        op: 'projectMeta',
        project: editSchedule.id,
        meta: editSchedule.meta,
      })
      await onReloadProjects()
      setEditSchedule(null)
      setMsg('Đã cập nhật lịch khảo sát dự án.')
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const renderCreateAndCloneModals = () => (
    <>
      {showCreate && admin && (
        <form className={styles.panelForm} onSubmit={handleCreateProject}>
          <div className={styles.toolbar}>
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>Khởi tạo dự án đánh giá mới</h3>
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowCreate(false)}>
              Đóng
            </Button>
          </div>
          <div className={styles.formGrid3}>
            <Input
              label="Công ty / Khách hàng *"
              required
              value={createForm.company}
              onChange={e => setCreateForm(f => ({ ...f, company: e.target.value }))}
              placeholder="VD: Thermtrol / Công ty A"
            />
            <Input
              label="Nhà máy / Cơ sở"
              value={createForm.factory}
              onChange={e => setCreateForm(f => ({ ...f, factory: e.target.value }))}
              placeholder="VD: Nhà máy 1"
            />
            <Input
              label="Tên dự án / Kỳ đánh giá *"
              required
              value={createForm.name}
              onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
              placeholder="VD: Phân loại lao động – 2026"
            />
            <Input
              label="Đơn vị đánh giá *"
              required
              value={createForm.agency}
              onChange={e => setCreateForm(f => ({ ...f, agency: e.target.value }))}
            />
            <Input
              label="Ngày bắt đầu khảo sát"
              type="date"
              value={createForm.startDate}
              onChange={e => setCreateForm(f => ({ ...f, startDate: e.target.value }))}
            />
            <Input
              label="Ngày kết thúc dự kiến"
              type="date"
              value={createForm.endDate}
              onChange={e => setCreateForm(f => ({ ...f, endDate: e.target.value }))}
            />
          </div>
          <div className={styles.btnGroup}>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Đang tạo...' : 'Tạo và mở không gian dự án →'}
            </Button>
          </div>
        </form>
      )}

      {showClone && admin && (
        <form className={styles.panelForm} onSubmit={handleCloneProject}>
          <div className={styles.toolbar}>
            <h3 style={{ fontSize: 16, fontWeight: 700 }}>
              Sao chép cấu trúc dự án cho kỳ đánh giá mới
            </h3>
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowClone(false)}>
              Đóng
            </Button>
          </div>

          <div className={styles.cloneCompare}>
            <div className={styles.cloneGood}>
              <h4>
                <CheckCircle2 size={15} /> Được sao chép sang kỳ mới
              </h4>
              <ul>
                <li>• Danh mục nghề, công việc &amp; cỡ mẫu</li>
                <li>• Mô tả công việc &amp; căn cứ lấy mẫu</li>
                <li>• Phương án đánh giá (chỉ tiêu chính đã chọn)</li>
                <li>• Cấu trúc nhà máy, bộ phận &amp; vị trí đo</li>
              </ul>
            </div>
            <div className={styles.cloneSkip}>
              <h4>
                <XCircle size={15} /> Không sao chép (khởi tạo mới sạch)
              </h4>
              <ul>
                <li>• Kết quả đo A, B, C của kỳ cũ</li>
                <li>• Điểm đánh giá cũ</li>
                <li>• Kết quả phân loại cũ</li>
                <li>• Trạng thái phê duyệt &amp; chữ ký khóa</li>
              </ul>
            </div>
          </div>

          <div className={styles.formGrid3}>
            <Select
              label="Dự án nguồn *"
              value={cloneForm.source}
              onChange={e => {
                const p = projects.find(x => String(x.id) === e.target.value)
                setCloneForm(f => ({
                  ...f,
                  source: e.target.value,
                  company: p?.company || f.company,
                  agency: p?.agency || f.agency,
                }))
              }}
            >
              <option value="">— Chọn dự án mẫu —</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.company} · {p.name} ({p.jobsCount || 0} nghề)
                </option>
              ))}
            </Select>
            <Input
              label="Công ty / Khách hàng *"
              required
              value={cloneForm.company}
              onChange={e => setCloneForm(f => ({ ...f, company: e.target.value }))}
            />
            <Input
              label="Tên dự án kỳ mới *"
              required
              value={cloneForm.name}
              onChange={e => setCloneForm(f => ({ ...f, name: e.target.value }))}
              placeholder="VD: PLLĐ năm 2027"
            />
          </div>
          <div className={styles.btnGroup}>
            <Button type="submit" variant="primary" disabled={busy || !cloneForm.source}>
              <Copy size={15} /> {busy ? 'Đang sao chép...' : 'Thực hiện sao chép & Mở dự án →'}
            </Button>
          </div>
        </form>
      )}
    </>
  )

  /* ── 1. TỔNG QUAN HỆ THỐNG ── */
  if (section === 'overview') {
    return (
      <div className={styles.portal}>
        {err && <div className={styles.alertErr}>{err}</div>}
        <div className={styles.kpiGrid4}>
          <button type="button" className={`${styles.kpiCard} ${styles.kpiCardBtn}`} onClick={() => onNavigateSection('customers')}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>KHÁCH HÀNG &amp; NHÀ MÁY</span>
              <span className={styles.kpiBadgeIcon}><Building2 size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{totals.companies}</strong>
            <span className={styles.kpiSub}>{totals.factories} nhà máy / cơ sở đánh giá</span>
          </button>

          <button type="button" className={`${styles.kpiCard} ${styles.kpiCardBtn}`} onClick={() => onNavigateSection('projects')}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>DỰ ÁN ĐÁNH GIÁ</span>
              <span className={styles.kpiBadgeIcon}><FolderKanban size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{projects.length}</strong>
            <span className={styles.kpiSub}>Không gian làm việc độc lập</span>
          </button>

          <button type="button" className={`${styles.kpiCard} ${styles.kpiCardBtn}`} onClick={() => onNavigateSection('system-stats')}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>NGHỀ &amp; MẪU KHẢO SÁT</span>
              <span className={`${styles.kpiBadgeIcon} ${styles.kpiBadgeBlue}`}><BriefcaseBusiness size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{totals.jobs}</strong>
            <span className={styles.kpiSub}>{totals.workers.toLocaleString('vi-VN')} người lao động trong mẫu</span>
          </button>

          <button type="button" className={`${styles.kpiCard} ${styles.kpiCardBtn}`} onClick={() => onNavigateSection('system-stats')}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>HỒ SƠ ĐÃ PHÊ DUYỆT</span>
              <span className={`${styles.kpiBadgeIcon} ${styles.kpiBadgeGreen}`}><ClipboardCheck size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{totals.approved}</strong>
            <span className={styles.kpiSub}>Trên tổng {totals.jobs} nghề đánh giá</span>
          </button>
        </div>

        <div className={styles.twoCol}>
          <Card>
            <div className="section-head">
              <h2>Dự án đang triển khai</h2>
              <div className={styles.btnGroup}>
                {admin && (
                  <Button
                    size="sm"
                    onClick={() => {
                      onNavigateSection('projects')
                      setShowCreate(true)
                    }}
                  >
                    <Plus size={15} /> Tạo dự án
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => onNavigateSection('projects')}>
                  Quản lý tất cả <ArrowRight size={14} />
                </Button>
              </div>
            </div>
            {projects.length === 0 ? (
              <div className={styles.empty}>
                Chưa có dự án nào được phân công. Hãy khởi tạo dự án đầu tiên để bắt đầu nhập liệu A, B, C.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {projects.slice(0, 5).map(p => (
                  <div key={p.id} className={styles.projectCard} style={{ padding: '15px 18px' }}>
                    <div className={styles.projectCardTop}>
                      <div>
                        <h3 className={styles.projectCompany}>{p.company}</h3>
                        <div className={styles.projectSubtitle}>
                          {p.name} · <small>{p.meta?.projectCode}</small>
                        </div>
                      </div>
                      <Button size="sm" onClick={() => onOpenProject(p.id)}>
                        Mở dự án <ArrowRight size={14} />
                      </Button>
                    </div>
                    <div className={styles.progressTrack}>
                      <div className={styles.progressFill} style={{ width: `${p.progress || 0}%` }} />
                    </div>
                    <div className={styles.projectCardFoot}>
                      <span className={styles.progressLabel}>Tiến độ: {p.progress || 0}%</span>
                      <span className={styles.kpiSub}>
                        {p.jobsCount || 0} nghề · {p.doneSurveys || 0}/{p.workersCount || 0} phiếu hoàn tất
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <Card>
              <div className="section-head">
                <h2>Phân bố phân loại toàn hệ thống</h2>
                <button type="button" className="link" onClick={() => onNavigateSection('catalog')}>
                  Thông tư 03/2025
                </button>
              </div>
              <div className={styles.levelGrid}>
                {[
                  ['I', 'Không NN, ĐH', 'Safe', CheckCircle2],
                  ['II', 'Không NN, ĐH', 'Safe', CheckCircle2],
                  ['III', 'Không NN, ĐH', 'Safe', CheckCircle2],
                  ['IV', 'NN, ĐH, NH', 'Warn', AlertTriangle],
                  ['V', 'Đặc biệt NN', 'Danger', ShieldAlert],
                  ['VI', 'Đặc biệt NN', 'Danger', ShieldAlert],
                ].map(([lv, desc, tier, TierIcon]) => (
                  <div key={lv} className={`${styles.levelBox} ${styles['level' + tier]}`}>
                    <div className={styles.levelHead}>
                      <span>Loại {lv}</span>
                      <TierIcon size={14} />
                    </div>
                    <strong>{totals.levels[lv]}</strong>
                    <small>{desc}</small>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <div className="section-head">
                <h2>Nguyên tắc không gian làm việc</h2>
              </div>
              <p style={{ fontSize: 13.5, color: '#4b5563', lineHeight: 1.6 }}>
                Hệ thống vận hành theo kiến trúc <strong>Project-based Workspace</strong>: dữ liệu dùng chung (23 yếu tố, bộ quy tắc Thông tư 03/2025, công cụ đo thính – thị – trí nhớ – chú ý, danh mục thiết bị) được quản lý tập trung; toàn bộ nghiệp vụ khảo sát, nhập kết quả A – B – C và tính điểm được cách ly độc lập bên trong từng dự án.
              </p>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  /* ── 2. CẤU TRÚC QUẢN LÝ KHÁCH HÀNG (Image 2) ── */
  if (section === 'customers') {
    const q = search.trim().toLowerCase()
    const filteredTree = customerTree.filter(([comp, fMap]) => {
      if (!q) return true
      if (comp.toLowerCase().includes(q)) return true
      for (const [fac, list] of fMap.entries()) {
        if (fac.toLowerCase().includes(q)) return true
        if (list.some(p => p.name.toLowerCase().includes(q))) return true
      }
      return false
    })

    return (
      <div className={styles.portal}>
        {err && <div className={styles.alertErr}>{err}</div>}
        <div className={styles.treeNote}>
          <strong>Cấu trúc phân cấp:</strong> Công ty → Nhà máy → Dự án đánh giá → Nghề, công việc → Mẫu đại diện → Kết quả đánh giá. Một công ty có thể có nhiều nhà máy và nhiều kỳ đánh giá qua các năm.
        </div>

        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={16} />
            <input
              type="text"
              className={styles.searchBox}
              placeholder="Tìm công ty, nhà máy hoặc kỳ dự án..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {admin && (
            <Button variant="primary" onClick={() => setShowCreate(v => !v)}>
              <Plus size={16} /> Thêm khách hàng / Dự án
            </Button>
          )}
        </div>

        {renderCreateAndCloneModals()}

        {filteredTree.length === 0 ? (
          <Card><div className={styles.empty}>Chưa có khách hàng phù hợp.</div></Card>
        ) : (
          <div className={styles.treeContainer}>
            {filteredTree.map(([company, fMap]) => {
              const isCompOpen = openCompanies[company] ?? true
              const projectTotal = new Set([...fMap.values()].flat().map(p => p.id)).size
              return (
                <div key={company} className={styles.treeCompany}>
                  <button
                    type="button"
                    className={styles.treeCompanyBtn}
                    onClick={() => setOpenCompanies(s => ({ ...s, [company]: !isCompOpen }))}
                  >
                    {isCompOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                    <Building2 size={18} style={{ color: '#e0912a' }} />
                    <span>{company}</span>
                    <span className={styles.treeCompanyMeta}>
                      {fMap.size} nhà máy · {projectTotal} dự án
                    </span>
                  </button>

                  {isCompOpen && (
                    <div className={styles.treeFactories}>
                      {[...fMap.entries()].map(([factory, pList]) => {
                        const fKey = `${company}|${factory}`
                        const isFacOpen = openFactories[fKey] ?? true
                        return (
                          <div key={fKey} className={styles.treeFactory}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                              <button
                                type="button"
                                className={styles.treeFactoryBtn}
                                onClick={() => setOpenFactories(s => ({ ...s, [fKey]: !isFacOpen }))}
                              >
                                {isFacOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                                <Factory size={16} style={{ color: '#5b6475' }} />
                                <span>{factory}</span>
                              </button>
                              {admin && (
                                <button
                                  type="button"
                                  className="link"
                                  style={{ fontSize: 12 }}
                                  onClick={() => {
                                    setCreateForm(f => ({
                                      ...f,
                                      company,
                                      factory: factory === 'Cơ sở chính' ? '' : factory,
                                    }))
                                    setShowCreate(true)
                                  }}
                                >
                                  + Dự án kỳ mới
                                </button>
                              )}
                            </div>

                            {isFacOpen && (
                              <div className={styles.treeProjects}>
                                {pList.map(proj => (
                                  <button
                                    key={proj.id}
                                    type="button"
                                    className={styles.treeProjectItem}
                                    onClick={() => onOpenProject(proj.id)}
                                  >
                                    <span className={styles.treeProjLeft}>
                                      <FolderKanban size={16} />
                                      <span>{proj.name}</span>
                                    </span>
                                    <span className={styles.treeProjMeta}>
                                      {proj.meta?.projectCode} · {proj.jobsCount || 0} nghề · Tiến độ {proj.progress || 0}% →
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  /* ── 3. QUẢN LÝ DỰ ÁN & SAO CHÉP DỰ ÁN (Image 1 & Image 5) ── */
  if (section === 'projects') {
    return (
      <div className={styles.portal}>
        {err && <div className={styles.alertErr}>{err}</div>}
        {msg && <div className={styles.alertOk}>{msg}</div>}

        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={16} />
            <input
              type="text"
              className={styles.searchBox}
              placeholder="Tìm kiếm dự án, công ty, nhà máy hoặc mã dự án..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {admin && (
            <div className={styles.btnGroup}>
              {projects.length > 0 && (
                <Button variant="ghost" onClick={() => openCloneFor(projects[0])}>
                  <Copy size={15} /> Sao chép dự án
                </Button>
              )}
              <Button
                variant="primary"
                onClick={() => {
                  setShowClone(false)
                  setShowCreate(v => !v)
                }}
              >
                <Plus size={16} /> Tạo dự án
              </Button>
            </div>
          )}
        </div>

        {renderCreateAndCloneModals()}

        {filteredProjects.length === 0 ? (
          <Card>
            <div className={styles.empty}>
              {projects.length
                ? 'Không có dự án khớp với từ khóa tìm kiếm.'
                : 'Chưa có dự án nào. Hãy bấm “+ Tạo dự án” để khởi tạo không gian làm việc đầu tiên.'}
            </div>
          </Card>
        ) : (
          <div className={styles.projectList}>
            {filteredProjects.map(p => {
              const st = p.progress === 100 ? SCHEDULE_LABELS.completed : SCHEDULE_LABELS[p.meta?.scheduleStatus] || SCHEDULE_LABELS.in_progress
              return (
                <article key={p.id} className={styles.projectCard}>
                  <div className={styles.projectCardTop}>
                    <div>
                      <h3 className={styles.projectCompany}>{p.company}</h3>
                      <div className={styles.projectSubtitle}>{p.name}</div>
                    </div>
                    <span className={`${styles.tag} ${st.cls}`}>{st.text}</span>
                  </div>

                  <div className={styles.projectTags}>
                    <span className={styles.tag} title="Mã dự án"><Hash size={12} /> {p.meta?.projectCode}</span>
                    <span className={styles.tag} title="Số nghề đánh giá"><BriefcaseBusiness size={12} /> {p.jobsCount || 0} nghề</span>
                    <span className={styles.tag} title="Cỡ mẫu người lao động"><Users size={12} /> {p.workersCount || 0} NLĐ</span>
                    {(p.factories || []).slice(0, 2).map(f => (
                      <span key={f} className={styles.tag} title="Nhà máy"><Factory size={12} /> {f}</span>
                    ))}
                  </div>

                  <div className={styles.progressTrack}>
                    <div className={styles.progressFill} style={{ width: `${p.progress || 0}%` }} />
                  </div>

                  <div className={styles.projectCardFoot}>
                    <span className={styles.progressLabel}>Tiến độ thực hiện: {p.progress || 0}%</span>
                    <div className={styles.btnGroup}>
                      {admin && (
                        <Button variant="ghost" size="sm" onClick={() => openCloneFor(p)} title="Sao chép cấu trúc sang kỳ mới">
                          <Copy size={14} /> Sao chép
                        </Button>
                      )}
                      <Button variant="primary" size="sm" onClick={() => onOpenProject(p.id)}>
                        Mở dự án <ArrowRight size={14} />
                      </Button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  /* ── 4. LỊCH KHẢO SÁT ── */
  if (section === 'schedule') {
    return (
      <div className={styles.portal}>
        {err && <div className={styles.alertErr}>{err}</div>}
        {msg && <div className={styles.alertOk}>{msg}</div>}

        {editSchedule && (
          <form className={styles.panelForm} onSubmit={handleSaveSchedule}>
            <div className={styles.toolbar}>
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>
                Cập nhật lịch khảo sát · {editSchedule.company} — {editSchedule.name}
              </h3>
              <Button type="button" variant="ghost" size="sm" onClick={() => setEditSchedule(null)}>
                Đóng
              </Button>
            </div>
            <div className={styles.formGrid3}>
              <Input
                label="Mã dự án"
                value={editSchedule.meta.projectCode || ''}
                onChange={e => setEditSchedule(s => ({ ...s, meta: { ...s.meta, projectCode: e.target.value } }))}
              />
              <Input
                label="Nhà máy / Địa điểm khảo sát"
                value={editSchedule.meta.factory || ''}
                onChange={e => setEditSchedule(s => ({ ...s, meta: { ...s.meta, factory: e.target.value } }))}
              />
              <Input
                label="Trưởng đoàn / Phụ trách"
                value={editSchedule.meta.lead || ''}
                onChange={e => setEditSchedule(s => ({ ...s, meta: { ...s.meta, lead: e.target.value } }))}
                placeholder="Họ tên cán bộ phụ trách"
              />
              <Input
                label="Từ ngày"
                type="date"
                value={editSchedule.meta.startDate || ''}
                onChange={e => setEditSchedule(s => ({ ...s, meta: { ...s.meta, startDate: e.target.value } }))}
              />
              <Input
                label="Đến ngày"
                type="date"
                value={editSchedule.meta.endDate || ''}
                onChange={e => setEditSchedule(s => ({ ...s, meta: { ...s.meta, endDate: e.target.value } }))}
              />
              <Select
                label="Trạng thái lịch"
                value={editSchedule.meta.scheduleStatus || 'in_progress'}
                onChange={e => setEditSchedule(s => ({ ...s, meta: { ...s.meta, scheduleStatus: e.target.value } }))}
              >
                <option value="planned">Kế hoạch</option>
                <option value="in_progress">Đang thực hiện</option>
                <option value="completed">Hoàn thành</option>
                <option value="paused">Tạm dừng</option>
              </Select>
            </div>
            <Input
              label="Ghi chú lịch đo (ca đo đầu/giữa/cuối ca, chuẩn bị thiết bị...)"
              value={editSchedule.meta.note || ''}
              onChange={e => setEditSchedule(s => ({ ...s, meta: { ...s.meta, note: e.target.value } }))}
            />
            <div>
              <Button type="submit" variant="primary" size="sm" disabled={busy}>
                Lưu lịch khảo sát
              </Button>
            </div>
          </form>
        )}

        <Card>
          <div className="section-head">
            <h2>Lịch khảo sát hiện trường theo dự án</h2>
          </div>
          {projects.length === 0 ? (
            <div className={styles.empty}>Chưa có dự án nào để lập lịch khảo sát.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Mã dự án</th>
                    <th>Khách hàng / Nhà máy</th>
                    <th>Kỳ dự án</th>
                    <th>Thời gian khảo sát</th>
                    <th>Phụ trách</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map(p => {
                    const st = SCHEDULE_LABELS[p.meta?.scheduleStatus] || SCHEDULE_LABELS.in_progress
                    const canEdit = admin || p.role === 'manager'
                    return (
                      <tr key={p.id}>
                        <td><strong>{p.meta?.projectCode}</strong></td>
                        <td>
                          <strong>{p.company}</strong>
                          <div style={{ fontSize: 12, color: '#6c7486' }}>
                            {(p.factories || []).join(', ') || p.meta?.factory || 'Chưa khai báo nhà máy'}
                          </div>
                        </td>
                        <td>{p.name}</td>
                        <td>
                          {p.meta?.startDate
                            ? `${p.meta.startDate}${p.meta.endDate ? ' → ' + p.meta.endDate : ''}`
                            : 'Chưa đặt ngày'}
                        </td>
                        <td>{p.meta?.lead || '—'}</td>
                        <td><span className={`${styles.tag} ${st.cls}`}>{st.text}</span></td>
                        <td>
                          <div className={styles.btnGroup}>
                            {canEdit && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditSchedule({ id: p.id, company: p.company, name: p.name, meta: { ...p.meta } })}
                              >
                                <CalendarDays size={14} /> Đặt lịch
                              </Button>
                            )}
                            <Button size="sm" onClick={() => onOpenProject(p.id)}>
                              Mở dự án
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    )
  }

  /* ── 5. THỐNG KÊ TOÀN HỆ THỐNG ── */
  if (section === 'system-stats') {
    const light = totals.levels.I + totals.levels.II + totals.levels.III
    const heavy = totals.levels.IV
    const special = totals.levels.V + totals.levels.VI
    return (
      <div className={styles.portal}>
        <div className={styles.kpiGrid4}>
          <div className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>LOẠI I – III</span>
              <span className={`${styles.kpiBadgeIcon} ${styles.kpiBadgeGreen}`}><CheckCircle2 size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{light}</strong>
            <span className={styles.kpiSub}>Không NN, không ĐH, không NH</span>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>LOẠI IV</span>
              <span className={styles.kpiBadgeIcon}><BriefcaseBusiness size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{heavy}</strong>
            <span className={styles.kpiSub}>Nặng nhọc, độc hại, nguy hiểm</span>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>LOẠI V – VI</span>
              <span className={styles.kpiBadgeIcon}><ShieldCheck size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{special}</strong>
            <span className={styles.kpiSub}>Đặc biệt NN, ĐH, NH</span>
          </div>
          <div className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>TỔNG MẪU NLĐ</span>
              <span className={`${styles.kpiBadgeIcon} ${styles.kpiBadgeBlue}`}><Users size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{totals.workers.toLocaleString('vi-VN')}</strong>
            <span className={styles.kpiSub}>Trên {projects.length} dự án đánh giá</span>
          </div>
        </div>

        <Card>
          <div className="section-head">
            <h2>Tổng hợp kết quả đánh giá theo dự án &amp; khách hàng</h2>
          </div>
          {projects.length === 0 ? (
            <div className={styles.empty}>Chưa có số liệu thống kê dự án.</div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Khách hàng</th>
                    <th>Dự án</th>
                    <th>Số nghề</th>
                    <th>Mẫu NLĐ</th>
                    <th>Bộ đo A</th>
                    <th>Phiếu B / C</th>
                    <th>Loại I–III</th>
                    <th>Loại IV</th>
                    <th>Loại V–VI</th>
                    <th>Tiến độ</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map(p => (
                    <tr key={p.id}>
                      <td><strong>{p.company}</strong></td>
                      <td>
                        <button type="button" className="link" onClick={() => onOpenProject(p.id)}>
                          {p.name}
                        </button>
                      </td>
                      <td>{p.jobsCount || 0}</td>
                      <td>{p.doneSurveys || 0} / {p.workersCount || 0}</td>
                      <td>{p.measuresCount || 0}</td>
                      <td>B:{p.bCount || 0} · C:{p.cCount || 0}</td>
                      <td>{(p.levels?.I || 0) + (p.levels?.II || 0) + (p.levels?.III || 0)}</td>
                      <td>{p.levels?.IV || 0}</td>
                      <td>{(p.levels?.V || 0) + (p.levels?.VI || 0)}</td>
                      <td><strong>{p.progress || 0}%</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    )
  }

  /* ── 6. DANH MỤC CHUẨN DÙNG CHUNG TOÀN HỆ THỐNG (Image 4) ── */
  if (section === 'catalog') {
    const rulesObj = sharedData?.rules || {}
    const devices = sharedData?.devices || []
    const rulesList = Object.values(rulesObj).filter(r => {
      if (ruleGroup !== 'ALL' && r.group !== ruleGroup) return false
      const q = ruleQuery.trim().toLowerCase()
      return !q || `${r.code} ${r.name} ${r.factor}`.toLowerCase().includes(q)
    })
    const activeRule = rulesObj[selectedRule] || rulesList[0]

    const addDevice = async e => {
      e.preventDefault()
      setBusy(true)
      setErr('')
      try {
        const next = [...devices, newDevice]
        const res = await api('occupation', { op: 'sharedCatalog', sub: 'devices', devices: next })
        setSharedData(s => ({ ...s, devices: res.devices }))
        setNewDevice({ code: '', name: '', group: 'A', model: '', calibrationDate: '', status: 'Đạt hiệu chuẩn' })
        setMsg('Đã lưu thiết bị vào danh mục chuẩn dùng chung.')
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const removeDevice = async idx => {
      setBusy(true)
      try {
        const next = devices.filter((_, i) => i !== idx)
        const res = await api('occupation', { op: 'sharedCatalog', sub: 'devices', devices: next })
        setSharedData(s => ({ ...s, devices: res.devices }))
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    return (
      <div className={styles.portal}>
        {err && <div className={styles.alertErr}>{err}</div>}
        {msg && <div className={styles.alertOk}>{msg}</div>}

        <div className={styles.subTabs} role="tablist">
          <button
            type="button"
            className={`${styles.subTab} ${catalogTab === 'rules' ? styles.subTabActive : ''}`}
            onClick={() => setCatalogTab('rules')}
          >
            <BookOpen size={15} /> 23 Yếu tố &amp; Bộ quy tắc (TT 03/2025)
          </button>
          <button
            type="button"
            className={`${styles.subTab} ${catalogTab === 'devices' ? styles.subTabActive : ''}`}
            onClick={() => setCatalogTab('devices')}
          >
            <Wrench size={15} /> Danh mục thiết bị ({devices.length})
          </button>
          <button
            type="button"
            className={`${styles.subTab} ${catalogTab === 'tools' ? styles.subTabActive : ''}`}
            onClick={() => setCatalogTab('tools')}
          >
            <FlaskConical size={15} /> Công cụ đo &amp; Mẫu báo cáo chuẩn
          </button>
        </div>

        {catalogTab === 'rules' && (
          <div className={styles.twoCol}>
            <Card>
              <div className={styles.toolbar} style={{ marginBottom: 14 }}>
                <div className={styles.btnGroup}>
                  {['ALL', 'A', 'B', 'C'].map(g => (
                    <Button
                      key={g}
                      size="sm"
                      variant={ruleGroup === g ? 'primary' : 'ghost'}
                      onClick={() => setRuleGroup(g)}
                    >
                      {g === 'ALL' ? `Tất cả (${Object.keys(rulesObj).length})` : `Nhóm ${g}`}
                    </Button>
                  ))}
                </div>
                <input
                  type="text"
                  className={styles.searchBox}
                  style={{ maxWidth: 220, height: 34, paddingLeft: 12 }}
                  placeholder="Tìm mã hoặc tên chỉ tiêu..."
                  value={ruleQuery}
                  onChange={e => setRuleQuery(e.target.value)}
                />
              </div>
              <div className={styles.tableWrap} style={{ maxHeight: 460, overflowY: 'auto' }}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Nhóm</th>
                      <th>Mã</th>
                      <th>Tên chỉ tiêu (Phụ lục I)</th>
                      <th>Đơn vị</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rulesList.map(r => (
                      <tr
                        key={r.code}
                        onClick={() => setSelectedRule(r.code)}
                        style={{
                          cursor: 'pointer',
                          background: activeRule?.code === r.code ? '#fff5e6' : undefined,
                        }}
                      >
                        <td>
                          <GroupPill group={r.group} />
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}><strong>{r.code}</strong></td>
                        <td style={{ whiteSpace: 'normal' }}>{r.name}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{r.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              {activeRule ? (
                <div className="occ" style={{ marginBottom: 0 }}>
                  <span className={`${styles.tag} ${styles.tagAmber}`}>
                    Yếu tố {activeRule.factor} · Nhóm {activeRule.group} · Phiên bản {activeRule.version}
                  </span>
                  <h3 style={{ marginTop: 10, marginBottom: 8 }}>
                    {activeRule.code} · {activeRule.name}
                  </h3>
                  <p style={{ marginBottom: 12 }}>
                    Căn cứ: {activeRule.legal} · Phương pháp: {activeRule.method}
                  </p>
                  <Scale r={activeRule} />
                </div>
              ) : (
                <div className={styles.empty}>Đang tải danh mục chuẩn…</div>
              )}
            </Card>
          </div>
        )}

        {catalogTab === 'devices' && (
          <Card>
            <div className="section-head">
              <h2>Danh mục thiết bị đo &amp; hiệu chuẩn dùng chung</h2>
            </div>
            {admin && (
              <form onSubmit={addDevice} className={styles.formGrid3} style={{ marginBottom: 18 }}>
                <Input
                  label="Mã thiết bị *"
                  required
                  value={newDevice.code}
                  onChange={e => setNewDevice(d => ({ ...d, code: e.target.value }))}
                  placeholder="VD: TB-A06"
                />
                <Input
                  label="Tên thiết bị *"
                  required
                  value={newDevice.name}
                  onChange={e => setNewDevice(d => ({ ...d, name: e.target.value }))}
                  placeholder="Máy đo bức xạ nhiệt..."
                />
                <Select
                  label="Nhóm yếu tố"
                  value={newDevice.group}
                  onChange={e => setNewDevice(d => ({ ...d, group: e.target.value }))}
                >
                  <option value="A">Nhóm A — Môi trường</option>
                  <option value="B">Nhóm B — Tâm sinh lý</option>
                  <option value="C">Nhóm C — Ecgônômi</option>
                </Select>
                <Input
                  label="Model / Hãng"
                  value={newDevice.model}
                  onChange={e => setNewDevice(d => ({ ...d, model: e.target.value }))}
                />
                <Input
                  label="Hạn hiệu chuẩn"
                  type="date"
                  value={newDevice.calibrationDate}
                  onChange={e => setNewDevice(d => ({ ...d, calibrationDate: e.target.value }))}
                />
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <Button type="submit" variant="primary" disabled={busy}>
                    <Plus size={15} /> Thêm thiết bị
                  </Button>
                </div>
              </form>
            )}
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Tên thiết bị</th>
                    <th>Nhóm</th>
                    <th>Model / Hãng</th>
                    <th>Hạn hiệu chuẩn</th>
                    <th>Trạng thái</th>
                    {admin && <th />}
                  </tr>
                </thead>
                <tbody>
                  {devices.map((d, idx) => (
                    <tr key={d.code + idx}>
                      <td><strong>{d.code}</strong></td>
                      <td style={{ whiteSpace: 'normal' }}>{d.name}</td>
                      <td>
                        <GroupPill group={d.group} />
                      </td>
                      <td>{d.model || '—'}</td>
                      <td>{d.calibrationDate || '—'}</td>
                      <td>
                        <span className={`${styles.tag} ${styles.tagGreen}`} title={d.status}>
                          <CheckCircle2 size={13} /> {d.status}
                        </span>
                      </td>
                      {admin && (
                        <td>
                          <button
                            type="button"
                            className={styles.iconTrashBtn}
                            onClick={() => removeDevice(idx)}
                            title="Xóa thiết bị"
                            aria-label={`Xóa thiết bị ${d.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {catalogTab === 'tools' && (
          <div className={styles.twoCol}>
            <Card>
              <div className="section-head">
                <h2>Bộ công cụ thử nghiệm Nhóm B dùng chung</h2>
              </div>
              <p style={{ fontSize: 13.5, color: '#5b6475', marginBottom: 14, lineHeight: 1.55 }}>
                Hệ thống dùng một bộ công cụ đo tâm sinh lý chuẩn duy nhất. Khi thực hiện trong từng <strong>Không gian dự án → Nhóm B</strong>, kết quả sẽ được lưu cách ly theo đúng Dự án, NLĐ, Ca làm việc và lần đo Đầu ca / Cuối ca. Tại đây bạn có thể chạy thử để kiểm tra loa và màn hình thiết bị:
              </p>
              <div className={styles.btnGroup} style={{ marginBottom: 14 }}>
                {[
                  ['visual', '14.1 · Thị – vận động', Eye],
                  ['sound', '14.2 · Thính – vận động', Volume2],
                  ['memory', '15.2 · Trí nhớ', Brain],
                  ['attention', '17.3 · Khả năng chú ý', ScanEye],
                ].map(([k, label, ToolIcon]) => (
                  <Button
                    key={k}
                    size="sm"
                    variant={sandboxTool === k ? 'primary' : 'ghost'}
                    onClick={() => setSandboxTool(sandboxTool === k ? '' : k)}
                  >
                    <ToolIcon size={15} /> {label}
                  </Button>
                ))}
              </div>
              {sandboxTool && (
                <TestRunner
                  key={sandboxTool}
                  selectedTests={{ [sandboxTool]: true }}
                  onComplete={() => {
                    setSandboxTool('')
                    setMsg('Đã hoàn thành bài kiểm tra thử thiết bị (không ghi vào dữ liệu dự án).')
                  }}
                />
              )}
            </Card>

            <Card>
              <div className="section-head">
                <h2>Mẫu báo cáo chuẩn toàn hệ thống ({reportTitles.length} biểu mẫu)</h2>
              </div>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}>STT</th>
                      <th>Tên mẫu báo cáo chuẩn</th>
                      <th style={{ textAlign: 'right' }}>Định dạng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportTitles.map((t, i) => (
                      <tr key={t}>
                        <td>{i + 1}</td>
                        <td style={{ whiteSpace: 'normal' }}><strong>{t}</strong></td>
                        <td style={{ textAlign: 'right' }}><FormatIcons /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </div>
    )
  }

  /* ── 7. NHÂN SỰ HỆ THỐNG & MA TRẬN PHÂN QUYỀN DỰ ÁN ── */
  if (section === 'staff') {
    const createStaff = async e => {
      e.preventDefault()
      setBusy(true)
      setErr('')
      try {
        await api('create_user', newStaff)
        const r = await api('users')
        setUsers(r.users || [])
        setNewStaff({ username: '', fullName: '', password: '', role: 'staff' })
        setMsg('Đã tạo tài khoản nhân sự Bảo Châu mới.')
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const toggleStaff = async userId => {
      try {
        await api('toggle_user', { userId })
        const r = await api('users')
        setUsers(r.users || [])
      } catch (error) {
        setErr(error.message)
      }
    }

    return (
      <div className={styles.portal}>
        {err && <div className={styles.alertErr}>{err}</div>}
        {msg && <div className={styles.alertOk}>{msg}</div>}

        {!admin ? (
          <Card>
            <div className={styles.empty}>
              Bạn đang đăng nhập với quyền Nhân viên. Danh sách dự án được giao cho bạn hiển thị trong mục <strong>Dự án</strong>.
            </div>
          </Card>
        ) : (
          <div className={styles.twoCol}>
            <Card>
              <div className="section-head">
                <h2>Tài khoản nhân viên Bảo Châu ({users.length})</h2>
              </div>
              <form onSubmit={createStaff} className={styles.formGrid2} style={{ marginBottom: 16 }}>
                <Input
                  label="Tên đăng nhập *"
                  required
                  value={newStaff.username}
                  onChange={e => setNewStaff(s => ({ ...s, username: e.target.value }))}
                  placeholder="vd: ktv_an"
                />
                <Input
                  label="Họ và tên *"
                  required
                  value={newStaff.fullName}
                  onChange={e => setNewStaff(s => ({ ...s, fullName: e.target.value }))}
                  placeholder="Nguyễn Văn An"
                />
                <Input
                  label="Mật khẩu khởi tạo (≥ 6 ký tự) *"
                  type="password"
                  required
                  value={newStaff.password}
                  onChange={e => setNewStaff(s => ({ ...s, password: e.target.value }))}
                />
                <Select
                  label="Vai trò hệ thống"
                  value={newStaff.role}
                  onChange={e => setNewStaff(s => ({ ...s, role: e.target.value }))}
                >
                  <option value="staff">Nhân viên chuyên môn</option>
                  <option value="admin">Quản trị hệ thống</option>
                </Select>
                <div>
                  <Button type="submit" variant="primary" size="sm" disabled={busy}>
                    <Plus size={15} /> Thêm nhân sự
                  </Button>
                </div>
              </form>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Nhân sự</th>
                      <th>Tài khoản</th>
                      <th>Quyền hệ thống</th>
                      <th>Trạng thái</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id}>
                        <td><strong>{u.fullName || u.username}</strong></td>
                        <td>@{u.username}</td>
                        <td>{u.role === 'admin' ? 'Quản trị viên' : 'Nhân viên'}</td>
                        <td>
                          <span className={`${styles.tag} ${u.isActive ? styles.tagGreen : ''}`}>
                            {u.isActive ? 'Hoạt động' : 'Đã khóa'}
                          </span>
                        </td>
                        <td>
                          {u.id !== authUser.id && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleStaff(u.id)}
                              title={u.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                            >
                              {u.isActive ? <Lock size={14} /> : <Unlock size={14} />}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <div className="section-head">
                <h2>Phân quyền theo dự án (Project-based Permission)</h2>
              </div>
              <p style={{ fontSize: 13, color: '#6c7486', marginBottom: 12 }}>
                Mỗi nhân sự chỉ nhìn thấy và thao tác trên các dự án được giao đúng theo vai trò chuyên môn (Quản lý, Khảo sát viên, Kỹ thuật viên, Người soát xét, Người phê duyệt).
              </p>
              {assignments.length === 0 ? (
                <div className={styles.empty}>
                  Chưa có phân công nhân sự cấp dự án. Mở một dự án → <strong>Khảo sát</strong> để phân công thành viên.
                </div>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Nhân sự</th>
                        <th>Khách hàng · Dự án</th>
                        <th>Vai trò dự án</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignments.map((a, idx) => (
                        <tr key={`${a.project}-${a.user_id}-${idx}`}>
                          <td><strong>{a.full_name || a.username}</strong> <small>(@{a.username})</small></td>
                          <td>
                            <button type="button" className="link" onClick={() => onOpenProject(a.project)}>
                              {a.company} · {a.project_name}
                            </button>
                          </td>
                          <td><span className={`${styles.tag} ${styles.tagAmber}`}>{roles[a.role] || a.role}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    )
  }

  return null
}
