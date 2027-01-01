import { deviceWarning, deviceText } from '../utils/measurement.mjs'
import EnvironmentCatalog from './EnvironmentCatalog'
import { copyPlanLabel } from '../utils/assessmentPlan.mjs'
import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Card, Button, Input, Select, Modal, ConfirmModal } from '../components/UI/UI'
import { useToast } from '../components/UI/Toast'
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
  Pencil,
  KeyRound,
  History,
  Clock,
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

const JOB_STATE_LABELS = {
  draft: { text: 'Đang thu thập', cls: styles.tagAmber },
  calculated: { text: 'Đã tính điểm', cls: styles.tagBlue },
  confirmed: { text: 'Chờ phê duyệt', cls: styles.tagAmber },
  approved: { text: 'Đã phê duyệt', cls: styles.tagGreen },
}

const AUDIT_OP_LABELS = {
  create: 'Khởi tạo dự án',
  editProject: 'Sửa dự án',
  clone: 'Sao chép dự án',
  projectMeta: 'Cập nhật lịch',
  savePlan: 'Lập phương án',
  expertPropose: 'Đề xuất chuyên môn',
  expertReview: 'Soát xét chuyên môn',
  expertDecide: 'Quyết định chuyên môn',
  expertGrant: 'Phân quyền duyệt quy tắc chung',
  copyPlan: copyPlanLabel,
  forkJob: 'Phiên bản nghề mới',
  member: 'Phân quyền nhân sự',
  rule: 'Cập nhật quy tắc',
  applyRules: 'Đồng bộ quy tắc',
  job: 'Thêm hồ sơ nghề',
  editJob: 'Sửa hồ sơ nghề',
  deleteJob: 'Xóa hồ sơ nghề',
  workers: 'Nhập danh sách NLĐ',
  editWorker: 'Sửa thông tin NLĐ',
  removeWorker: 'Gỡ NLĐ',
  save: 'Lưu phiếu B/C',
  upload: 'Tải ảnh hiện trường',
  recover: 'Khôi phục phiên bản phiếu',
  measures: 'Nhập bộ đo Nhóm A',
  editMeasure: 'Sửa bộ đo Nhóm A',
  deleteMeasure: 'Xóa bộ đo Nhóm A',
  exposure: 'Phân bổ tiếp xúc',
  calculate: 'Tính điểm phân loại',
  confirm: 'Xác nhận soát xét',
  approve: 'Phê duyệt & khóa hồ sơ',
  return: 'Trả về bổ sung',
  report: 'Xuất báo cáo',
}

function formatVnDateTime(utcStr) {
  if (!utcStr) return '—'
  const iso = utcStr.includes('T') ? utcStr : utcStr.replace(' ', 'T') + 'Z'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return utcStr
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export default function SystemPortal({
  section,
  api,
  authUser,
  defaultAgency = 'Môi Trường Bảo Châu',
  externalSearch = '',
  projects,
  assignments = [],
  onReloadProjects,
  onOpenProject,
  onPrefetchProject,
  onNavigateSection,
}) {
  const admin = authUser?.role === 'admin'
  const [search, setSearch] = useState(externalSearch)
  const deferredSearch = useDeferredValue(search)
  const [showCreate, setShowCreate] = useState(false)
  const [showClone, setShowClone] = useState(false)
  const [editingProj, setEditingProj] = useState(null)
  const [deletingProj, setDeletingProj] = useState(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const [err, setErr] = useState('')

  useEffect(() => {
    if (externalSearch !== undefined) setSearch(externalSearch)
  }, [externalSearch])

  const [createForm, setCreateForm] = useState({
    company: '',
    factory: '',
    name: `Phân loại lao động – ${new Date().getFullYear()}`,
    agency: defaultAgency,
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

  // Tree & project jobs expansion state
  const [openCompanies, setOpenCompanies] = useState({})
  const [openFactories, setOpenFactories] = useState({})
  const [expandedProjects, setExpandedProjects] = useState({})
  const [projectStateFilter, setProjectStateFilter] = useState('')

  // My Tasks (Field Survey Queue) state
  const [taskFilter, setTaskFilter] = useState(() => {
    const sp = new URLSearchParams(location.search)
    return {
      project: Number(sp.get('project') || 0),
      job: 0,
      shift: '',
      all: false,
      query: '',
      page: 1,
    }
  })
  const deferredTaskQuery = useDeferredValue(taskFilter.query)
  const [taskData, setTaskData] = useState(null)
  const [taskLoading, setTaskLoading] = useState(false)

  // System Audit Log state (Admin)
  const [auditFilter, setAuditFilter] = useState({
    project: 0,
    action: '',
    query: '',
    page: 1,
  })
  const deferredAuditQuery = useDeferredValue(auditFilter.query)
  const [auditData, setAuditData] = useState(null)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditDetail, setAuditDetail] = useState(null)
  const [auditDetailBusy, setAuditDetailBusy] = useState(false)
  const auditDetailSeqRef = useRef(0)

  // Schedule inline edit
  const [editSchedule, setEditSchedule] = useState(null)

  // Shared catalog & devices state
  const [catalogTab, setCatalogTab] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'standards' ? 'standards' : 'rules')
  const [sharedData, setSharedData] = useState(null)
  const [ruleGroup, setRuleGroup] = useState('ALL')
  const [ruleQuery, setRuleQuery] = useState('')
  const deferredRuleQuery = useDeferredValue(ruleQuery)
  const [selectedRule, setSelectedRule] = useState('14.1')
  const [sandboxTool, setSandboxTool] = useState('')
  const [deviceModalOpen, setDeviceModalOpen] = useState(false)
  const [editDeviceIdx, setEditDeviceIdx] = useState(null)
  const [deletingDeviceIdx, setDeletingDeviceIdx] = useState(null)
  const [editingSharedRule, setEditingSharedRule] = useState(null)
  const [newDevice, setNewDevice] = useState({
    code: '',
    name: '',
    group: 'A',
    model: '',
    calibrationDate: '',
    status: 'Chưa xác minh',
  })

  // Staff management state
  const [users, setUsers] = useState([])
  const [showCreateStaff, setShowCreateStaff] = useState(false)
  const [newStaff, setNewStaff] = useState({ username: '', fullName: '', password: '', role: 'staff' })
  const [editingStaff, setEditingStaff] = useState(null)
  const [resetStaff, setResetStaff] = useState(null)
  const [togglingStaff, setTogglingStaff] = useState(null)
  const [assignModal, setAssignModal] = useState(null)
  const [removingAssign, setRemovingAssign] = useState(null)

  useEffect(() => {
    setErr('')
  }, [section])

  useEffect(() => {
    let active = true
    if (section === 'catalog' && !sharedData) {
      api('occupation', { op: 'sharedCatalog' })
        .then(res => { if (active) setSharedData(res) })
        .catch(e => { if (active) setErr(e.message) })
    }
    if (section === 'staff' && admin) {
      api('users')
        .then(r => { if (active) setUsers(r.users || []) })
        .catch(e => { if (active) setErr(e.message) })
    }
    return () => { active = false }
  }, [section, admin, api, sharedData])

  useEffect(() => {
    if (section !== 'tasks') return
    let active = true
    setTaskLoading(true)
    api('occupation', {
      op: 'myTasks',
      project: taskFilter.project || undefined,
      job: taskFilter.job || undefined,
      shift: taskFilter.shift || '',
      all: taskFilter.all,
      query: deferredTaskQuery.trim(),
      page: taskFilter.page,
    })
      .then(res => {
        if (!active) return
        setTaskData(res)
      })
      .catch(e => {
        if (active) setErr(e.message)
      })
      .finally(() => {
        if (active) setTaskLoading(false)
      })
    return () => {
      active = false
    }
  }, [
    section,
    api,
    taskFilter.project,
    taskFilter.job,
    taskFilter.shift,
    taskFilter.all,
    taskFilter.page,
    deferredTaskQuery,
  ])

  useEffect(() => {
    if (section !== 'audit' || !admin) return
    let active = true
    setAuditLoading(true)
    api('occupation', {
      op: 'systemAudit',
      project: auditFilter.project || undefined,
      action: auditFilter.action || '',
      query: deferredAuditQuery.trim(),
      page: auditFilter.page,
    })
      .then(res => {
        if (active) setAuditData(res)
      })
      .catch(e => {
        if (active) setErr(e.message)
      })
      .finally(() => {
        if (active) setAuditLoading(false)
      })
    return () => {
      active = false
    }
  }, [
    section,
    admin,
    api,
    auditFilter.project,
    auditFilter.action,
    auditFilter.page,
    deferredAuditQuery,
  ])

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
    const q = deferredSearch.trim().toLowerCase()
    return projects.filter(p => {
      if (projectStateFilter) {
        const hasState = (p.jobsSummary || []).some(j => j.state === projectStateFilter)
        if (!hasState) return false
      }
      if (!q) return true
      const jobText = (p.jobsSummary || [])
        .map(j => `${j.name} ${j.factory} ${j.department} ${j.site}`)
        .join(' ')
      return [p.company, p.name, p.agency, p.meta?.projectCode, ...(p.factories || []), jobText]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [projects, deferredSearch, projectStateFilter])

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
      toast.success(`Đã tạo dự án “${createForm.name}”.`)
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
      toast.success(`Đã sao chép dự án thành “${cloneForm.name}”.` + (res.conflicts?.length ? ` Cần chọn lại yếu tố trùng ở ${res.conflicts.length} hồ sơ. Xem nhật ký sao chép.` : ''))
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
        revision: editSchedule.revision,
        meta: editSchedule.meta,
      })
      await onReloadProjects()
      setEditSchedule(null)
      toast.success('Đã cập nhật lịch khảo sát dự án.')
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const handleEditProject = async e => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await api('occupation', {
        op: 'editProject',
        project: editingProj.id,
        revision: editingProj.revision,
        company: editingProj.company,
        name: editingProj.name,
        agency: editingProj.agency,
        meta: editingProj.meta,
      })
      await onReloadProjects()
      setEditingProj(null)
      toast.success('Đã cập nhật thông tin dự án.')
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteProject = async proj => {
    if (!proj) return
    setBusy(true)
    setErr('')
    try {
      await api('occupation', { op: 'deleteProject', project: proj.id, revision: proj.revision })
      await onReloadProjects()
      setDeletingProj(null)
      setEditingProj(null)
      toast.success(`Đã xóa dự án "${proj.name}".`)
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const renderCreateAndCloneModals = () => (
    <>
      <Modal
        open={Boolean(editingProj && admin)}
        onClose={() => {
          setErr('')
          setEditingProj(null)
        }}
        title={editingProj ? `Chỉnh sửa thông tin dự án #${editingProj.id}` : ''}
        subtitle={editingProj ? `${editingProj.company} · ${editingProj.name}` : ''}
        size="lg"
        busy={busy}
        error={err}
        footer={
          <>
            {editingProj && !editingProj.approvedJobs && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={busy}
                style={{ marginRight: 'auto' }}
                onClick={() => setDeletingProj(editingProj)}
              >
                <Trash2 size={14} /> Xóa dự án nháp
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setErr('')
                setEditingProj(null)
              }}
            >
              Hủy
            </Button>
            <Button type="submit" form="modal-edit-project" variant="primary" size="sm" disabled={busy}>
              {busy ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </>
        }
      >
        {editingProj && (
          <form id="modal-edit-project" onSubmit={handleEditProject}>
            <div className={styles.formGrid2}>
              <Input
                label="Công ty / Khách hàng *"
                required
                value={editingProj.company}
                onChange={e => setEditingProj(s => ({ ...s, company: e.target.value }))}
              />
              <Input
                label="Tên dự án / Kỳ đánh giá *"
                required
                value={editingProj.name}
                onChange={e => setEditingProj(s => ({ ...s, name: e.target.value }))}
              />
              <Input
                label="Đơn vị đánh giá *"
                required
                value={editingProj.agency}
                onChange={e => setEditingProj(s => ({ ...s, agency: e.target.value }))}
              />
              <Input
                label="Mã dự án"
                value={editingProj.meta?.projectCode || ''}
                onChange={e => setEditingProj(s => ({ ...s, meta: { ...s.meta, projectCode: e.target.value } }))}
              />
              <Input
                label="Nhà máy / Cơ sở chính"
                value={editingProj.meta?.factory || ''}
                onChange={e => setEditingProj(s => ({ ...s, meta: { ...s.meta, factory: e.target.value } }))}
              />
              <Input
                label="Trưởng đoàn phụ trách"
                value={editingProj.meta?.lead || ''}
                onChange={e => setEditingProj(s => ({ ...s, meta: { ...s.meta, lead: e.target.value } }))}
              />
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(showCreate && admin)}
        onClose={() => {
          setErr('')
          setShowCreate(false)
        }}
        title="Khởi tạo dự án đánh giá mới"
        subtitle="Mỗi dự án tạo một không gian làm việc độc lập cho khảo sát và nhập liệu A, B, C."
        size="lg"
        busy={busy}
        error={err}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setErr('')
                setShowCreate(false)
              }}
            >
              Hủy
            </Button>
            <Button type="submit" form="modal-create-project" variant="primary" size="sm" disabled={busy}>
              {busy ? 'Đang tạo...' : 'Tạo và mở không gian dự án →'}
            </Button>
          </>
        }
      >
        <form id="modal-create-project" onSubmit={handleCreateProject}>
          <div className={styles.formGrid2}>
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
        </form>
      </Modal>

      <Modal
        open={Boolean(showClone && admin)}
        onClose={() => {
          setErr('')
          setShowClone(false)
        }}
        title="Sao chép cấu trúc dự án cho kỳ đánh giá mới"
        subtitle="Giữ nguyên danh mục nghề, vị trí và phương án đánh giá; làm sạch toàn bộ số đo của kỳ cũ."
        size="lg"
        busy={busy}
        error={err}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setErr('')
                setShowClone(false)
              }}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="modal-clone-project"
              variant="primary"
              size="sm"
              disabled={busy || !cloneForm.source}
            >
              <Copy size={14} /> {busy ? 'Đang sao chép...' : 'Thực hiện sao chép & Mở dự án →'}
            </Button>
          </>
        }
      >
        <form id="modal-clone-project" onSubmit={handleCloneProject}>
          <div className={styles.cloneCompare} style={{ marginBottom: 14 }}>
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
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deletingProj && admin)}
        onClose={() => {
          setErr('')
          setDeletingProj(null)
        }}
        onConfirm={() => handleDeleteProject(deletingProj)}
        title="Xóa dự án nháp"
        message={
          deletingProj
            ? `Bạn có chắc muốn xóa dự án "${deletingProj.company} · ${deletingProj.name}" cùng toàn bộ dữ liệu nháp bên trong? Thao tác này không thể hoàn tác.`
            : ''
        }
        confirmLabel="Xóa dự án"
        busy={busy}
        error={err}
      />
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

          <button type="button" className={`${styles.kpiCard} ${styles.kpiCardBtn}`} onClick={() => onNavigateSection(admin ? 'system-stats' : 'tasks')}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>NGHỀ &amp; MẪU KHẢO SÁT</span>
              <span className={`${styles.kpiBadgeIcon} ${styles.kpiBadgeBlue}`}><BriefcaseBusiness size={17} /></span>
            </div>
            <strong className={styles.kpiValue}>{totals.jobs}</strong>
            <span className={styles.kpiSub}>{totals.workers.toLocaleString('vi-VN')} người lao động trong mẫu</span>
          </button>

          <button type="button" className={`${styles.kpiCard} ${styles.kpiCardBtn}`} onClick={() => onNavigateSection(admin ? 'system-stats' : 'projects')}>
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
                      setErr('')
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
                {admin
                  ? 'Chưa có dự án nào. Hãy bấm “+ Tạo dự án” để khởi tạo không gian làm việc đầu tiên.'
                  : 'Bạn chưa được phân công vào dự án nào. Vui lòng liên hệ Quản trị viên để được cấp quyền.'}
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
                      <Button
                        size="sm"
                        onMouseEnter={() => onPrefetchProject?.(p.id)}
                        onFocus={() => onPrefetchProject?.(p.id)}
                        onClick={() => onOpenProject(p.id)}
                      >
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
        {renderCreateAndCloneModals()}
      </div>
    )
  }

  /* ── 2. CẤU TRÚC QUẢN LÝ KHÁCH HÀNG (Image 2) ── */
  if (section === 'customers') {
    const q = deferredSearch.trim().toLowerCase()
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
            <Button
              variant="primary"
              onClick={() => {
                setErr('')
                setShowCreate(true)
              }}
            >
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
                                  <div key={proj.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                    <button
                                      type="button"
                                      className={styles.treeProjectItem}
                                      style={{ flex: 1 }}
                                      onMouseEnter={() => onPrefetchProject?.(proj.id)}
                                      onFocus={() => onPrefetchProject?.(proj.id)}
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
                                    {admin && (
                                      <div className={styles.btnGroup}>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          title="Sửa thông tin khách hàng / nhà máy / dự án"
                                          onClick={() => {
                                            setErr('')
                                            setShowCreate(false)
                                            setShowClone(false)
                                            setEditingProj({ ...proj, meta: { ...proj.meta } })
                                          }}
                                        >
                                          <Pencil size={13} />
                                        </Button>
                                        {!proj.approvedJobs && (
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            title="Xóa dự án nháp"
                                            onClick={() => {
                                              setErr('')
                                              setDeletingProj(proj)
                                            }}
                                          >
                                            <Trash2 size={13} />
                                          </Button>
                                        )}
                                      </div>
                                    )}
                                  </div>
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

        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={16} />
            <input
              type="text"
              className={styles.searchBox}
              placeholder="Tìm kiếm dự án, công ty, nhà máy, nghề hoặc mã dự án..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Lọc trạng thái hồ sơ nghề"
            className={styles.filterSelect}
            value={projectStateFilter}
            onChange={e => setProjectStateFilter(e.target.value)}
          >
            <option value="">Tất cả trạng thái nghề</option>
            <option value="draft">Đang thu thập</option>
            <option value="calculated">Đã tính điểm</option>
            <option value="confirmed">Chờ phê duyệt</option>
            <option value="approved">Đã phê duyệt</option>
          </select>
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
                  setErr('')
                  setShowClone(false)
                  setShowCreate(true)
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
                ? 'Không có dự án khớp với bộ lọc hiện tại.'
                : admin
                  ? 'Chưa có dự án nào. Hãy bấm “+ Tạo dự án” để khởi tạo không gian làm việc đầu tiên.'
                  : 'Bạn chưa được phân công vào dự án nào.'}
            </div>
          </Card>
        ) : (
          <div className={styles.projectList}>
            {filteredProjects.map(p => {
              const st = p.progress === 100
                ? SCHEDULE_LABELS.completed
                : p.meta?.scheduleStatus === 'completed' && p.jobsCount > 0 && p.approvedJobs < p.jobsCount
                  ? { text: 'Xong khảo sát · Chờ duyệt', cls: styles.tagAmber }
                  : SCHEDULE_LABELS[p.meta?.scheduleStatus] || SCHEDULE_LABELS.in_progress
              const allJobs = p.jobsSummary || []
              const visibleJobs = projectStateFilter
                ? allJobs.filter(j => j.state === projectStateFilter)
                : allJobs
              const isExpanded = Boolean(expandedProjects[p.id])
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
                    <span className={styles.tag} title="Số nghề đã duyệt / tổng nghề">
                      <BriefcaseBusiness size={12} /> {p.approvedJobs || 0}/{p.jobsCount || 0} nghề đã duyệt
                    </span>
                    <span className={styles.tag} title="Phiếu hoàn tất / cỡ mẫu người lao động">
                      <Users size={12} /> {p.doneSurveys || 0}/{p.workersCount || 0} phiếu hoàn tất
                    </span>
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
                      {visibleJobs.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onMouseEnter={() => onPrefetchProject?.(p.id)}
                          onClick={() =>
                            setExpandedProjects(prev => ({ ...prev, [p.id]: !isExpanded }))
                          }
                        >
                          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          {isExpanded ? 'Thu gọn nghề' : `Xem nghề (${visibleJobs.length})`}
                        </Button>
                      )}
                      {admin && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setErr('')
                              setShowCreate(false)
                              setShowClone(false)
                              setEditingProj({ ...p, meta: { ...p.meta } })
                            }}
                            title="Sửa thông tin dự án"
                          >
                            <Pencil size={13} /> Sửa
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => openCloneFor(p)} title="Sao chép cấu trúc sang kỳ mới">
                            <Copy size={14} /> Sao chép
                          </Button>
                          {!p.approvedJobs && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setErr('')
                                setDeletingProj(p)
                              }}
                              title="Xóa dự án nháp"
                            >
                              <Trash2 size={14} /> Xóa
                            </Button>
                          )}
                        </>
                      )}
                      <Button
                        variant="primary"
                        size="sm"
                        onMouseEnter={() => onPrefetchProject?.(p.id)}
                        onFocus={() => onPrefetchProject?.(p.id)}
                        onClick={() => onOpenProject(p.id)}
                      >
                        Mở dự án <ArrowRight size={14} />
                      </Button>
                    </div>
                  </div>

                  {isExpanded && visibleJobs.length > 0 && (
                    <div className={styles.jobsDrawer}>
                      {visibleJobs.map(j => {
                        const jState = JOB_STATE_LABELS[j.state] || JOB_STATE_LABELS.draft
                        const left = Math.max(0, (j.workersCount || 0) - (j.doneSurveys || 0))
                        const pct = j.workersCount > 0 ? Math.round((j.doneSurveys / j.workersCount) * 100) : 0
                        const targetTab =
                          j.state === 'approved'
                            ? 'reports'
                            : ['confirmed', 'calculated'].includes(j.state)
                              ? 'review'
                              : left > 0 || !j.workersCount
                                ? 'workers'
                                : 'check'
                        const actionLabel =
                          targetTab === 'reports'
                            ? 'Xuất báo cáo'
                            : targetTab === 'review'
                              ? 'Xem xét hồ sơ'
                              : targetTab === 'check'
                                ? 'Kiểm tra dữ liệu'
                                : left > 0
                                  ? `Còn ${left} phiếu`
                                  : 'Danh sách NLĐ'
                        return (
                          <div key={j.id} className={styles.jobDrawerRow}>
                            <div className={styles.jobDrawerMain}>
                              <span className={styles.jobDrawerTitle}>{j.name}</span>
                              <span className={styles.jobDrawerSub}>
                                {[j.factory, j.department, j.site].filter(Boolean).join(' · ')} —{' '}
                                {j.doneSurveys}/{j.workersCount} phiếu hoàn tất
                              </span>
                              <div className={styles.jobDrawerMiniBar}>
                                <div className={styles.jobDrawerMiniFill} style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                            <div className={styles.jobDrawerRight}>
                              {j.level && (
                                <span className={`${styles.tag} ${styles.tagBlue}`}>Loại {j.level}</span>
                              )}
                              <span className={`${styles.tag} ${jState.cls}`}>{jState.text}</span>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  onOpenProject(p.id, targetTab, {
                                    job: j.id,
                                    pending: left > 0 && targetTab === 'workers',
                                  })
                                }
                              >
                                {actionLabel} <ArrowRight size={13} />
                              </Button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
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
        {err && !editSchedule && <div className={styles.alertErr}>{err}</div>}

        <Modal
          open={Boolean(editSchedule)}
          onClose={() => {
            setErr('')
            setEditSchedule(null)
          }}
          title="Cập nhật lịch khảo sát hiện trường"
          subtitle={editSchedule ? `${editSchedule.company} — ${editSchedule.name}` : ''}
          size="lg"
          busy={busy}
          error={err}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setErr('')
                  setEditSchedule(null)
                }}
              >
                Hủy
              </Button>
              <Button type="submit" form="modal-edit-schedule" variant="primary" size="sm" disabled={busy}>
                {busy ? 'Đang lưu...' : 'Lưu lịch khảo sát'}
              </Button>
            </>
          }
        >
          {editSchedule && (
            <form id="modal-edit-schedule" onSubmit={handleSaveSchedule}>
              <div className={styles.formGrid3} style={{ marginBottom: 12 }}>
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
            </form>
          )}
        </Modal>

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
                                onClick={() => setEditSchedule({ id: p.id, revision: p.revision, company: p.company, name: p.name, meta: { ...p.meta } })}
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
      const q = deferredRuleQuery.trim().toLowerCase()
      return !q || `${r.code} ${r.name} ${r.factor}`.toLowerCase().includes(q)
    })
    const activeRule = rulesObj[selectedRule] || rulesList[0]

    const saveDeviceForm = async e => {
      e.preventDefault()
      setBusy(true)
      setErr('')
      try {
        const next =
          editDeviceIdx !== null
            ? devices.map((item, i) => (i === editDeviceIdx ? newDevice : item))
            : [...devices, newDevice]
        const res = await api('occupation', { op: 'sharedCatalog', sub: 'devices', revision: sharedData.devicesRevision, devices: next })
        setSharedData(s => ({ ...s, devices: res.devices, devicesRevision: res.devicesRevision }))
        setNewDevice({ code: '', name: '', group: 'A', model: '', calibrationDate: '', status: 'Chưa xác minh' })
        toast.success(editDeviceIdx !== null ? 'Đã cập nhật thông tin thiết bị.' : 'Đã lưu thiết bị vào danh mục chuẩn dùng chung.')
        setEditDeviceIdx(null)
        setDeviceModalOpen(false)
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const saveSharedRule = async e => {
      e.preventDefault()
      setBusy(true)
      setErr('')
      try {
        const res = await api('occupation', { op: 'sharedCatalog', sub: 'rule', revision: sharedData.rulesRevision, rule: editingSharedRule })
        setSharedData(s => ({ ...s, rules: res.rules, rulesRevision: res.rulesRevision }))
        setSelectedRule(editingSharedRule.code)
        setEditingSharedRule(null)
        toast.success('Đã cập nhật quy tắc chuẩn toàn hệ thống.')
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const removeDevice = async idx => {
      if (idx === null || idx === undefined) return
      setBusy(true)
      setErr('')
      try {
        const next = devices.filter((_, i) => i !== idx)
        const res = await api('occupation', { op: 'sharedCatalog', sub: 'devices', revision: sharedData.devicesRevision, devices: next })
        setSharedData(s => ({ ...s, devices: res.devices, devicesRevision: res.devicesRevision }))
        setDeletingDeviceIdx(null)
        toast.success('Đã xóa thiết bị khỏi danh mục chuẩn.')
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const hasOpenCatalogModal = Boolean(editingSharedRule || deviceModalOpen || deletingDeviceIdx !== null || sandboxTool)

    return (
      <div className={styles.portal}>
        {err && !hasOpenCatalogModal && <div className={styles.alertErr}>{err}</div>}

        <div className={styles.subTabs} role="tablist">
          <button
            type="button"
            className={`${styles.subTab} ${catalogTab === 'rules' ? styles.subTabActive : ''}`}
            onClick={() => setCatalogTab('rules')}
          >
            <BookOpen size={15} /> 23 Yếu tố &amp; Bộ quy tắc (TT 03/2025)
          </button>
          <button type="button" className={`${styles.subTab} ${catalogTab === 'standards' ? styles.subTabActive : ''}`}
            onClick={() => setCatalogTab('standards')}>Quy chuẩn nhóm A</button>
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

        {catalogTab === 'standards' && <EnvironmentCatalog catalog={sharedData?.standards} rules={rulesObj} admin={admin}
          save={async (standard, revision) => {
            const res = await api('occupation', {op:'sharedCatalog', sub:'standards', standard, revision})
            setSharedData(s => ({...s, standards:res.standards}))
            await onReloadProjects()
            toast.success('Đã lưu phiên bản quy chuẩn nhóm A.')
          }} />}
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
                  className={`${styles.searchBox} ${styles.searchBoxCompact}`}
                  placeholder="Tìm mã hoặc tên chỉ tiêu..."
                  value={ruleQuery}
                  onChange={e => setRuleQuery(e.target.value)}
                />
              </div>
              <div className={`${styles.tableWrap} ${styles.ruleTableScroll}`}>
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
                        className={`${styles.ruleRow} ${activeRule?.code === r.code ? styles.ruleRowActive : ''}`}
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
                  <div className={styles.toolbar}>
                    <span className={`${styles.tag} ${styles.tagAmber}`}>
                      Yếu tố {activeRule.factor} · Nhóm {activeRule.group} · Phiên bản {activeRule.version}
                    </span>
                    {admin && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setErr('')
                          setEditingSharedRule({ ...activeRule, bands: [...activeRule.bands] })
                        }}
                      >
                        <Pencil size={13} /> Chỉnh sửa chỉ tiêu
                      </Button>
                    )}
                  </div>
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

        <Modal
          open={Boolean(admin && editingSharedRule)}
          onClose={() => {
            setErr('')
            setEditingSharedRule(null)
          }}
          title={editingSharedRule ? `Chỉnh sửa quy tắc chuẩn ${editingSharedRule.code}` : ''}
          subtitle="Áp dụng cho các dự án khởi tạo mới trong toàn hệ thống."
          size="lg"
          busy={busy}
          error={err}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setErr('')
                  setEditingSharedRule(null)
                }}
              >
                Hủy
              </Button>
              <Button type="submit" form="modal-edit-shared-rule" variant="primary" size="sm" disabled={busy}>
                {busy ? 'Đang lưu...' : 'Lưu quy tắc chuẩn'}
              </Button>
            </>
          }
        >
          {editingSharedRule && (
            <form id="modal-edit-shared-rule" onSubmit={saveSharedRule}>
              <div className={styles.formGrid2} style={{ marginBottom: 12 }}>
                <Input
                  label="Tên chỉ tiêu *"
                  required
                  value={editingSharedRule.name}
                  onChange={e => setEditingSharedRule(s => ({ ...s, name: e.target.value }))}
                />
                <Input
                  label="Phiên bản *"
                  required
                  value={editingSharedRule.version}
                  onChange={e => setEditingSharedRule(s => ({ ...s, version: e.target.value }))}
                />
                <Input
                  label="Đơn vị *"
                  required
                  value={editingSharedRule.unit}
                  onChange={e => setEditingSharedRule(s => ({ ...s, unit: e.target.value }))}
                />
                <Input
                  label="Căn cứ pháp lý *"
                  required
                  value={editingSharedRule.legal}
                  onChange={e => setEditingSharedRule(s => ({ ...s, legal: e.target.value }))}
                />
              </div>
              <div className={styles.formGrid3}>
                {editingSharedRule.bands.map((b, bi) => (
                  <Input
                    key={bi}
                    label={`${bi + 1} điểm`}
                    value={b}
                    onChange={e =>
                      setEditingSharedRule(s => ({
                        ...s,
                        bands: s.bands.map((x, k) => (k === bi ? e.target.value : x)),
                      }))
                    }
                  />
                ))}
              </div>
            </form>
          )}
        </Modal>

        {catalogTab === 'devices' && (
          <Card>
            <div className="section-head">
              <h2>Danh mục thiết bị đo &amp; hiệu chuẩn dùng chung</h2>
              {admin && (
                <Button
                  size="sm"
                  onClick={() => {
                    setErr('')
                    setEditDeviceIdx(null)
                    setNewDevice({
                      code: '',
                      name: '',
                      group: 'A',
                      model: '',
                      calibrationDate: '',
                      status: 'Chưa xác minh',
                    })
                    setDeviceModalOpen(true)
                  }}
                >
                  <Plus size={15} /> Thêm thiết bị
                </Button>
              )}
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Tên thiết bị</th>
                    <th>Nhóm</th>
                    <th>Thông tin hiệu chuẩn</th>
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
                      <td style={{whiteSpace:'normal'}}>{deviceText(d)}</td>
                      <td>{d.calibrationDate || '—'}</td>
                      <td>
                        {deviceWarning(d, [new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })]) ||
                          <span className={`${styles.tag} ${styles.tagGreen}`}><CheckCircle2 size={13} /> {d.status}</span>}
                      </td>
                      {admin && (
                        <td>
                          <div className={styles.btnGroup}>
                            <button
                              type="button"
                              className={styles.iconEditBtn}
                              onClick={() => {
                                setErr('')
                                setEditDeviceIdx(idx)
                                setNewDevice({ ...d })
                                setDeviceModalOpen(true)
                              }}
                              title="Chỉnh sửa thiết bị"
                              aria-label={`Sửa thiết bị ${d.name}`}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className={styles.iconTrashBtn}
                              onClick={() => {
                                setErr('')
                                setDeletingDeviceIdx(idx)
                              }}
                              title="Xóa thiết bị"
                              aria-label={`Xóa thiết bị ${d.name}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <Modal
          open={Boolean(admin && deviceModalOpen)}
          onClose={() => {
            setErr('')
            setDeviceModalOpen(false)
            setEditDeviceIdx(null)
          }}
          title={editDeviceIdx !== null ? 'Chỉnh sửa thiết bị đo' : 'Thêm thiết bị đo mới'}
          subtitle="Thiết bị chuẩn dùng chung để gắn vào biên bản đo Nhóm A và Nhóm B trong các dự án."
          size="lg"
          busy={busy}
          error={err}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setErr('')
                  setDeviceModalOpen(false)
                  setEditDeviceIdx(null)
                }}
              >
                Hủy
              </Button>
              <Button type="submit" form="modal-device-form" variant="primary" size="sm" disabled={busy}>
                {busy ? 'Đang lưu...' : editDeviceIdx !== null ? 'Lưu cập nhật thiết bị' : 'Thêm thiết bị'}
              </Button>
            </>
          }
        >
          <form id="modal-device-form" onSubmit={saveDeviceForm} className={styles.formGrid2}>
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
            <Input label="Số máy / Serial" value={newDevice.serial || ''}
              onChange={e => setNewDevice(d => ({ ...d, serial: e.target.value }))} />
            <Input label="Số giấy chứng nhận" value={newDevice.certificate || ''}
              onChange={e => setNewDevice(d => ({ ...d, certificate: e.target.value }))} />
            <Input label="Ngày hiệu chuẩn" type="date" value={newDevice.calibratedOn || ''}
              onChange={e => setNewDevice(d => ({ ...d, calibratedOn: e.target.value }))} />
            <Input
              label="Hạn hiệu chuẩn"
              type="date"
              value={newDevice.calibrationDate}
              onChange={e => setNewDevice(d => ({ ...d, calibrationDate: e.target.value }))}
            />
            <Select label="Trạng thái hiệu chuẩn" value={newDevice.status}
              onChange={e => setNewDevice(d => ({ ...d, status: e.target.value }))}>
              {[...new Set(['Chưa xác minh', 'Đạt hiệu chuẩn', 'Ngừng sử dụng', newDevice.status].filter(Boolean))].map(status =>
                <option key={status} value={status}>{status}</option>)}
            </Select>
          </form>
        </Modal>

        <ConfirmModal
          open={deletingDeviceIdx !== null}
          onClose={() => {
            setErr('')
            setDeletingDeviceIdx(null)
          }}
          onConfirm={() => removeDevice(deletingDeviceIdx)}
          title="Xóa thiết bị khỏi danh mục chuẩn"
          message={
            deletingDeviceIdx !== null && devices[deletingDeviceIdx]
              ? `Xóa thiết bị "${devices[deletingDeviceIdx].code} · ${devices[deletingDeviceIdx].name}" khỏi danh mục dùng chung?`
              : ''
          }
          confirmLabel="Xóa thiết bị"
          busy={busy}
          error={err}
        />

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
              <Modal
                open={Boolean(sandboxTool)}
                onClose={() => setSandboxTool('')}
                title="Kiểm tra thử công cụ đo Nhóm B"
                subtitle="Chế độ chạy thử kiểm tra thiết bị — không ghi vào dữ liệu dự án."
                size="xl"
              >
                {sandboxTool && (
                  <TestRunner
                    key={sandboxTool}
                    selectedTests={{ [sandboxTool]: true }}
                    onComplete={() => {
                      setSandboxTool('')
                      toast.success('Đã hoàn thành bài kiểm tra thử thiết bị (không ghi vào dữ liệu dự án).')
                    }}
                  />
                )}
              </Modal>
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
        setShowCreateStaff(false)
        toast.success('Đã tạo tài khoản nhân sự Bảo Châu mới.')
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const toggleStaff = async user => {
      if (!user) return
      setBusy(true)
      setErr('')
      try {
        await api('toggle_user', { userId: user.id })
        const r = await api('users')
        setUsers(r.users || [])
        setTogglingStaff(null)
        toast.success(`Đã ${user.isActive ? 'khóa' : 'mở khóa'} tài khoản @${user.username}.`)
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const handleUpdateStaff = async e => {
      e.preventDefault()
      setBusy(true)
      setErr('')
      try {
        await api('update_user', {
          userId: editingStaff.id,
          fullName: editingStaff.fullName,
          role: editingStaff.role,
        })
        const r = await api('users')
        setUsers(r.users || [])
        toast.success(`Đã cập nhật thông tin nhân sự @${editingStaff.username}.`)
        setEditingStaff(null)
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const handleResetPw = async e => {
      e.preventDefault()
      if (!resetStaff?.password || resetStaff.password.length < 6) {
        setErr('Mật khẩu đặt lại phải từ 6 ký tự trở lên.')
        return
      }
      setBusy(true)
      setErr('')
      try {
        await api('reset_password', { userId: resetStaff.user.id, newPassword: resetStaff.password })
        toast.success(`Đã đặt lại mật khẩu cho @${resetStaff.user.username}.`)
        setResetStaff(null)
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const handleSaveAssignModal = async e => {
      e.preventDefault()
      const proj = projects.find(x => String(x.id) === String(assignModal?.project))
      if (!proj || !assignModal?.username) {
        setErr('Vui lòng chọn đầy đủ dự án và nhân sự cần phân công.')
        return
      }
      setBusy(true)
      setErr('')
      try {
        await api('occupation', {
          op: 'member',
          project: proj.id,
          revision: proj.revision,
          username: assignModal.username,
          role: assignModal.role,
        })
        await onReloadProjects()
        setAssignModal(null)
        toast.success(`Đã cập nhật phân công @${assignModal.username} tại dự án ${proj.company} · ${proj.name}.`)
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const handleConfirmRemoveAssign = async () => {
      if (!removingAssign) return
      const proj = projects.find(x => Number(x.id) === Number(removingAssign.project))
      if (!proj) return
      setBusy(true)
      setErr('')
      try {
        await api('occupation', {
          op: 'member',
          project: proj.id,
          revision: proj.revision,
          username: removingAssign.username,
          role: 'remove',
        })
        await onReloadProjects()
        setRemovingAssign(null)
        toast.success(`Đã gỡ @${removingAssign.username} khỏi dự án "${proj.name}".`)
      } catch (error) {
        setErr(error.message)
      } finally {
        setBusy(false)
      }
    }

    const hasStaffModalOpen = Boolean(
      showCreateStaff || editingStaff || resetStaff || togglingStaff || assignModal || removingAssign
    )

    return (
      <div className={styles.portal}>
        {err && !hasStaffModalOpen && <div className={styles.alertErr}>{err}</div>}

        <Modal
          open={showCreateStaff}
          onClose={() => {
            setErr('')
            setShowCreateStaff(false)
          }}
          title="Thêm tài khoản nhân sự Bảo Châu"
          subtitle="Tạo tài khoản nhân viên để phân công khảo sát, đo A/B/C hoặc soát xét theo từng dự án."
          size="md"
          busy={busy}
          error={err}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setErr('')
                  setShowCreateStaff(false)
                }}
              >
                Hủy
              </Button>
              <Button type="submit" form="modal-create-staff" variant="primary" size="sm" disabled={busy}>
                <Plus size={14} /> {busy ? 'Đang tạo...' : 'Tạo nhân sự'}
              </Button>
            </>
          }
        >
          <form id="modal-create-staff" onSubmit={createStaff} className={styles.formGrid2}>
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
          </form>
        </Modal>

        <Modal
          open={Boolean(editingStaff)}
          onClose={() => {
            setErr('')
            setEditingStaff(null)
          }}
          title={editingStaff ? `Chỉnh sửa nhân sự @${editingStaff.username}` : ''}
          size="md"
          busy={busy}
          error={err}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setErr('')
                  setEditingStaff(null)
                }}
              >
                Hủy
              </Button>
              <Button type="submit" form="modal-edit-staff" variant="primary" size="sm" disabled={busy}>
                <Pencil size={14} /> {busy ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </>
          }
        >
          {editingStaff && (
            <form id="modal-edit-staff" onSubmit={handleUpdateStaff} className={styles.formGrid2}>
              <Input
                label="Họ và tên *"
                required
                value={editingStaff.fullName}
                onChange={e => setEditingStaff(s => ({ ...s, fullName: e.target.value }))}
              />
              <Select
                label="Vai trò hệ thống"
                value={editingStaff.role}
                disabled={editingStaff.id === authUser.id}
                onChange={e => setEditingStaff(s => ({ ...s, role: e.target.value }))}
              >
                <option value="staff">Nhân viên chuyên môn</option>
                <option value="admin">Quản trị hệ thống</option>
              </Select>
            </form>
          )}
        </Modal>

        <Modal
          open={Boolean(resetStaff)}
          onClose={() => {
            setErr('')
            setResetStaff(null)
          }}
          title="Đặt lại mật khẩu nhân sự"
          subtitle={resetStaff ? `${resetStaff.user.fullName || resetStaff.user.username} (@${resetStaff.user.username})` : ''}
          size="sm"
          busy={busy}
          error={err}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setErr('')
                  setResetStaff(null)
                }}
              >
                Hủy
              </Button>
              <Button type="submit" form="modal-reset-pw" variant="primary" size="sm" disabled={busy}>
                <KeyRound size={14} /> {busy ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
              </Button>
            </>
          }
        >
          {resetStaff && (
            <form id="modal-reset-pw" onSubmit={handleResetPw}>
              <Input
                label="Mật khẩu mới (tối thiểu 6 ký tự) *"
                type="password"
                required
                value={resetStaff.password}
                onChange={e => setResetStaff(s => ({ ...s, password: e.target.value }))}
              />
            </form>
          )}
        </Modal>

        <ConfirmModal
          open={Boolean(togglingStaff)}
          onClose={() => {
            setErr('')
            setTogglingStaff(null)
          }}
          onConfirm={() => toggleStaff(togglingStaff)}
          title={togglingStaff?.isActive ? 'Khóa tài khoản nhân sự' : 'Mở khóa tài khoản nhân sự'}
          message={
            togglingStaff
              ? togglingStaff.isActive
                ? `Khóa tài khoản @${togglingStaff.username} (${togglingStaff.fullName || togglingStaff.username})? Phiên đăng nhập hiện tại của nhân sự này sẽ bị thu hồi ngay.`
                : `Mở khóa tài khoản @${togglingStaff.username} (${togglingStaff.fullName || togglingStaff.username}) để nhân sự tiếp tục đăng nhập làm việc?`
              : ''
          }
          confirmLabel={togglingStaff?.isActive ? 'Khóa tài khoản' : 'Mở khóa'}
          variant={togglingStaff?.isActive ? 'danger' : 'primary'}
          busy={busy}
          error={err}
        />

        <Modal
          open={Boolean(assignModal)}
          onClose={() => {
            setErr('')
            setAssignModal(null)
          }}
          title={assignModal?.mode === 'edit' ? 'Cập nhật vai trò dự án' : 'Phân công nhân sự vào dự án'}
          subtitle="Nhân sự chỉ nhìn thấy và thao tác trên các dự án được giao đúng vai trò chuyên môn."
          size="md"
          busy={busy}
          error={err}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setErr('')
                  setAssignModal(null)
                }}
              >
                Hủy
              </Button>
              <Button type="submit" form="modal-assign-project" variant="primary" size="sm" disabled={busy}>
                {busy ? 'Đang lưu...' : 'Lưu phân quyền'}
              </Button>
            </>
          }
        >
          {assignModal && (
            <form id="modal-assign-project" onSubmit={handleSaveAssignModal} className={styles.formGrid2}>
              <Select
                label="Dự án *"
                disabled={assignModal.mode === 'edit'}
                value={assignModal.project}
                onChange={e => setAssignModal(s => ({ ...s, project: e.target.value }))}
              >
                <option value="">— Chọn dự án —</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.company} · {p.name}
                  </option>
                ))}
              </Select>
              <Select
                label="Nhân viên *"
                disabled={assignModal.mode === 'edit'}
                value={assignModal.username}
                onChange={e => setAssignModal(s => ({ ...s, username: e.target.value }))}
              >
                <option value="">— Chọn nhân viên —</option>
                {users
                  .filter(u => (u.role === 'staff' && u.isActive) || u.username === assignModal.username)
                  .map(u => (
                    <option key={u.id} value={u.username}>
                      {u.fullName || u.username} (@{u.username})
                    </option>
                  ))}
              </Select>
              <Select
                label="Vai trò chuyên môn trong dự án *"
                value={assignModal.role}
                onChange={e => setAssignModal(s => ({ ...s, role: e.target.value }))}
              >
                {Object.entries(roles)
                  .filter(([k]) => k !== 'admin')
                  .map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
              </Select>
            </form>
          )}
        </Modal>

        <ConfirmModal
          open={Boolean(removingAssign)}
          onClose={() => {
            setErr('')
            setRemovingAssign(null)
          }}
          onConfirm={handleConfirmRemoveAssign}
          title="Gỡ nhân sự khỏi dự án"
          message={
            removingAssign
              ? `Gỡ quyền truy cập của @${removingAssign.username} (${removingAssign.full_name || removingAssign.username}) khỏi dự án "${removingAssign.company} · ${removingAssign.project_name}"?`
              : ''
          }
          confirmLabel="Gỡ khỏi dự án"
          busy={busy}
          error={err}
        />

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
                <Button
                  size="sm"
                  onClick={() => {
                    setErr('')
                    setNewStaff({ username: '', fullName: '', password: '', role: 'staff' })
                    setShowCreateStaff(true)
                  }}
                >
                  <Plus size={15} /> Thêm nhân sự
                </Button>
              </div>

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
                          <span className={`${styles.tag} ${u.isActive ? styles.tagGreen : styles.tagRed}`}>
                            {u.isActive ? 'Hoạt động' : 'Đã khóa'}
                          </span>
                        </td>
                        <td>
                          <div className={styles.btnGroup}>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setErr('')
                                setEditingStaff({
                                  id: u.id,
                                  username: u.username,
                                  fullName: u.fullName || u.username,
                                  role: u.role,
                                })
                              }}
                              title="Chỉnh sửa họ tên / vai trò"
                            >
                              <Pencil size={13} />
                            </Button>
                            {u.id !== authUser.id && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setErr('')
                                    setResetStaff({ user: u, password: '' })
                                  }}
                                  title="Đặt lại mật khẩu"
                                >
                                  <KeyRound size={14} />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setErr('')
                                    setTogglingStaff(u)
                                  }}
                                  title={u.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                                >
                                  {u.isActive ? <Lock size={14} /> : <Unlock size={14} />}
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <div className="section-head">
                <h2>Phân quyền theo dự án</h2>
                {projects.length > 0 && users.some(u => u.role === 'staff' && u.isActive) && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setErr('')
                      const firstStaff = users.find(u => u.role === 'staff' && u.isActive)
                      setAssignModal({
                        mode: 'add',
                        project: String(projects[0]?.id || ''),
                        username: firstStaff?.username || '',
                        role: 'surveyor',
                      })
                    }}
                  >
                    <Plus size={15} /> Phân công dự án
                  </Button>
                )}
              </div>
              <p style={{ fontSize: 13, color: '#6c7486', marginBottom: 12 }}>
                Mỗi nhân sự chỉ nhìn thấy và thao tác trên các dự án được giao đúng theo vai trò chuyên môn.
              </p>
              {assignments.length === 0 ? (
                <div className={styles.empty}>
                  Chưa có phân công nhân sự cấp dự án. Bấm <strong>+ Phân công dự án</strong> để giao quyền làm việc.
                </div>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Nhân sự</th>
                        <th>Dự án &amp; Vai trò</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {assignments.map((a, idx) => (
                        <tr key={`${a.project}-${a.user_id}-${idx}`}>
                          <td>
                            <strong>{a.full_name || a.username}</strong>
                            <div style={{ fontSize: 12, color: '#6c7486' }}>@{a.username}</div>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="link"
                              style={{ textAlign: 'left', display: 'block', marginBottom: 4 }}
                              onClick={() => onOpenProject(a.project)}
                            >
                              {a.company} · {a.project_name}
                            </button>
                            <span className={`${styles.tag} ${styles.tagAmber}`}>{roles[a.role] || a.role}</span>
                          </td>
                          <td>
                            <div className={styles.btnGroup}>
                              <button
                                type="button"
                                className={styles.iconEditBtn}
                                title="Đổi vai trò trong dự án"
                                onClick={() => {
                                  setErr('')
                                  setAssignModal({
                                    mode: 'edit',
                                    project: String(a.project),
                                    username: a.username,
                                    role: a.role,
                                  })
                                }}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className={styles.iconTrashBtn}
                                title="Gỡ nhân sự khỏi dự án"
                                onClick={() => {
                                  setErr('')
                                  setRemovingAssign(a)
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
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

  /* ── 8. VIỆC CỦA TÔI (HÀNG ĐỢI KHẢO SÁT HIỆN TRƯỜNG) ── */
  if (section === 'tasks') {
    const tProjects = taskData?.projects || []
    const tJobs = taskData?.jobs || []
    const tShifts = taskData?.shifts || []
    const tCounts = taskData?.counts || { total: 0, done: 0 }
    const tRows = taskData?.rows || []
    const tPager = taskData?.pagination || { page: 1, lastPage: 1, total: 0 }
    const pct = tCounts.total > 0 ? Math.round((tCounts.done / tCounts.total) * 100) : 0

    return (
      <div className={styles.portal}>
        {err && <div className={styles.alertErr}>{err}</div>}

        {!taskLoading && taskData && tProjects.length === 0 ? (
          <Card>
            <div className={styles.empty}>
              <p style={{ margin: '0 0 12px' }}>
                {admin
                  ? 'Hệ thống chưa có dự án nào để khảo sát hiện trường.'
                  : 'Bạn hiện chưa được phân công vai trò Khảo sát viên ở dự án nào.'}
              </p>
              <Button size="sm" onClick={() => onNavigateSection('projects')}>
                Xem danh sách dự án <ArrowRight size={14} />
              </Button>
            </div>
          </Card>
        ) : (
          <>
            <Card>
              <div className={styles.filterBarGrid}>
                <Select
                  label="Doanh nghiệp · Dự án"
                  value={String(taskFilter.project || taskData?.currentProjectId || '')}
                  onChange={e =>
                    setTaskFilter(f => ({
                      ...f,
                      project: Number(e.target.value),
                      job: 0,
                      shift: '',
                      page: 1,
                    }))
                  }
                >
                  {tProjects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.company} · {p.name}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Nghề · Nơi đánh giá"
                  value={String(taskFilter.job)}
                  onChange={e =>
                    setTaskFilter(f => ({
                      ...f,
                      job: Number(e.target.value),
                      shift: '',
                      page: 1,
                    }))
                  }
                >
                  <option value="0">Tất cả nghề ({tJobs.length})</option>
                  {tJobs.map(j => (
                    <option key={j.id} value={j.id}>
                      {j.name} · {[j.factory, j.department, j.site].filter(Boolean).join(' / ')}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Ca làm việc"
                  value={taskFilter.shift}
                  onChange={e =>
                    setTaskFilter(f => ({
                      ...f,
                      shift: e.target.value,
                      page: 1,
                    }))
                  }
                >
                  <option value="">Tất cả ca</option>
                  {tShifts.map(s => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>

              {taskData?.denied ? (
                <div className={styles.alertErr} style={{ marginTop: 14 }}>
                  Bạn không còn quyền khảo sát trên dự án này. Hãy chọn dự án khác ở trên.
                </div>
              ) : (
                <div style={{ marginTop: 14 }}>
                  <div className={styles.projectCardFoot} style={{ marginBottom: 6 }}>
                    <span className={styles.progressLabel}>
                      Tiến độ hoàn tất phiếu khảo sát B &amp; C trong phạm vi đang lọc
                    </span>
                    <strong style={{ fontSize: 13.5 }}>
                      {tCounts.done.toLocaleString('vi-VN')} / {tCounts.total.toLocaleString('vi-VN')} phiếu ({pct}%)
                    </strong>
                  </div>
                  <div className={styles.progressTrack}>
                    <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}
            </Card>

            {!taskData?.denied && (
              <Card>
                <div className={styles.toolbar} style={{ marginBottom: 14 }}>
                  <div className={styles.searchWrap}>
                    <Search size={16} />
                    <input
                      type="search"
                      aria-label="Tìm người lao động"
                      className={styles.searchBox}
                      placeholder="Tìm theo mã hoặc tên NLĐ…"
                      value={taskFilter.query}
                      onChange={e => setTaskFilter(f => ({ ...f, query: e.target.value, page: 1 }))}
                    />
                  </div>

                  <div className={styles.subTabs} role="group" aria-label="Bộ lọc trạng thái phiếu">
                    <button
                      type="button"
                      className={`${styles.subTab} ${!taskFilter.all ? styles.subTabActive : ''}`}
                      onClick={() => setTaskFilter(f => ({ ...f, all: false, page: 1 }))}
                    >
                      Cần làm
                    </button>
                    <button
                      type="button"
                      className={`${styles.subTab} ${taskFilter.all ? styles.subTabActive : ''}`}
                      onClick={() => setTaskFilter(f => ({ ...f, all: true, page: 1 }))}
                    >
                      Tất cả
                    </button>
                  </div>
                </div>

                {taskLoading && !taskData ? (
                  <div className={styles.empty}>Đang tải danh sách phiếu khảo sát…</div>
                ) : tRows.length === 0 ? (
                  <div className={styles.empty}>
                    {taskFilter.query.trim()
                      ? 'Không tìm thấy người lao động khớp từ khóa.'
                      : tCounts.total > 0
                        ? 'Đã hoàn tất toàn bộ phiếu khảo sát cần làm trong bộ lọc này.'
                        : 'Chưa có người lao động trong phạm vi đã chọn.'}
                  </div>
                ) : (
                  <>
                    <div className={styles.tableWrap}>
                      <table className={`${styles.table} ${styles.taskTable}`}>
                        <thead>
                          <tr>
                            <th>Mã NLĐ</th>
                            <th>Họ và tên</th>
                            <th>Nghề · Khu vực</th>
                            <th>Ca</th>
                            <th>Trạng thái phiếu</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {tRows.map(w => {
                            const isDone = Number(w.done) === 1
                            const hasDraft = !!w.modified
                            const isLocked = ['approved', 'confirmed'].includes(w.state)
                            const readOnlyView = isDone || isLocked
                            return (
                              <tr key={w.id}>
                                <td><strong>{w.code}</strong></td>
                                <td>{w.name}</td>
                                <td>
                                  <div>{w.title}</div>
                                  <small style={{ color: '#6c7486' }}>{w.site}</small>
                                </td>
                                <td><span className={styles.tag}>{w.shift}</span></td>
                                <td>
                                  <span
                                    className={`${styles.tag} ${
                                      isDone ? styles.tagGreen : hasDraft ? styles.tagAmber : ''
                                    }`}
                                  >
                                    {isDone
                                      ? 'Hoàn tất'
                                      : hasDraft
                                        ? `Đang làm · v${w.revision}`
                                        : 'Chưa làm'}
                                  </span>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <Button
                                    size="sm"
                                    variant={!readOnlyView && hasDraft ? 'primary' : 'ghost'}
                                    onClick={() =>
                                      onOpenProject(taskData.currentProjectId, 'group-b', {
                                        job: w.job,
                                        worker: w.id,
                                        returnTo: 'tasks',
                                      })
                                    }
                                  >
                                    {readOnlyView ? 'Xem phiếu' : hasDraft ? 'Tiếp tục' : 'Bắt đầu'}{' '}
                                    <ArrowRight size={13} />
                                  </Button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>

                    {tPager.lastPage > 1 && (
                      <div className={styles.pagerBar}>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={taskLoading || tPager.page <= 1}
                          onClick={() => setTaskFilter(f => ({ ...f, page: Math.max(1, f.page - 1) }))}
                        >
                          Trước
                        </Button>
                        <span>
                          Trang <strong>{tPager.page}</strong> / {tPager.lastPage} ·{' '}
                          {tPager.total.toLocaleString('vi-VN')} người lao động
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={taskLoading || tPager.page >= tPager.lastPage}
                          onClick={() =>
                            setTaskFilter(f => ({ ...f, page: Math.min(tPager.lastPage, f.page + 1) }))
                          }
                        >
                          Sau
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </Card>
            )}
          </>
        )}
      </div>
    )
  }

  /* ── 9. NHẬT KÝ HOẠT ĐỘNG HỆ THỐNG (ADMIN ONLY) ── */
  if (section === 'audit' && admin) {
    const aRows = auditData?.rows || []
    const aPager = auditData?.pagination || { page: 1, lastPage: 1, total: 0 }

    const closeAuditDetail = () => {
      auditDetailSeqRef.current += 1
      setAuditDetail(null)
      setAuditDetailBusy(false)
    }

    const openAuditDetail = async row => {
      const seq = ++auditDetailSeqRef.current
      setAuditDetail({ ...row, data: null })
      setAuditDetailBusy(true)
      setErr('')
      try {
        const res = await api('occupation', { op: 'systemAuditDetail', id: row.id })
        if (seq !== auditDetailSeqRef.current) return
        setAuditDetail(res.audit)
      } catch (e) {
        if (seq !== auditDetailSeqRef.current) return
        setErr(e.message)
      } finally {
        if (seq === auditDetailSeqRef.current) setAuditDetailBusy(false)
      }
    }

    return (
      <div className={styles.portal}>
        {err && !auditDetail && <div className={styles.alertErr}>{err}</div>}

        <Modal
          open={Boolean(auditDetail)}
          onClose={closeAuditDetail}
          title={
            auditDetail
              ? `Sự kiện #${auditDetail.id} — ${AUDIT_OP_LABELS[auditDetail.op] || auditDetail.op}`
              : 'Chi tiết nhật ký'
          }
          subtitle={
            auditDetail
              ? `${auditDetail.company} · ${auditDetail.project_name} · Thực hiện bởi @${auditDetail.username} lúc ${formatVnDateTime(auditDetail.created)}`
              : ''
          }
          size="lg"
          footer={
            <Button size="sm" variant="ghost" onClick={closeAuditDetail}>
              Đóng
            </Button>
          }
        >
          {auditDetailBusy ? (
            <div className={styles.empty}>Đang tải dữ liệu sự kiện…</div>
          ) : (
            <pre className={styles.auditPre}>
              {JSON.stringify(auditDetail?.data ?? {}, null, 2)}
            </pre>
          )}
        </Modal>

        <Card>
          <div className={styles.toolbar} style={{ marginBottom: 14 }}>
            <div className={styles.searchWrap}>
              <Search size={16} />
              <input
                type="search"
                aria-label="Tìm trong nhật ký"
                className={styles.searchBox}
                placeholder="Tìm theo doanh nghiệp, dự án, nghề hoặc tài khoản thực hiện..."
                value={auditFilter.query}
                onChange={e => setAuditFilter(f => ({ ...f, query: e.target.value, page: 1 }))}
              />
            </div>

            <select
              aria-label="Lọc theo dự án"
              className={styles.filterSelect}
              value={String(auditFilter.project)}
              onChange={e => setAuditFilter(f => ({ ...f, project: Number(e.target.value), page: 1 }))}
            >
              <option value="0">Tất cả dự án</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.company} · {p.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo thao tác"
              className={styles.filterSelect}
              value={auditFilter.action}
              onChange={e => setAuditFilter(f => ({ ...f, action: e.target.value, page: 1 }))}
            >
              <option value="">Tất cả thao tác</option>
              {Object.entries(AUDIT_OP_LABELS).map(([opKey, opLabel]) => (
                <option key={opKey} value={opKey}>
                  {opLabel}
                </option>
              ))}
            </select>
          </div>

          {auditLoading && !auditData ? (
            <div className={styles.empty}>Đang tải nhật ký hoạt động…</div>
          ) : aRows.length === 0 ? (
            <div className={styles.empty}>Chưa có bản ghi nhật ký nào khớp bộ lọc.</div>
          ) : (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Thời gian (VN)</th>
                      <th>Tài khoản</th>
                      <th>Doanh nghiệp · Dự án</th>
                      <th>Thao tác</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {aRows.map(row => (
                      <tr key={row.id}>
                        <td><span className={styles.tag}>#{row.id}</span></td>
                        <td>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13 }}>
                            <Clock size={13} style={{ color: '#6c7486' }} />
                            {formatVnDateTime(row.created)}
                          </span>
                        </td>
                        <td>
                          <strong>{row.full_name || row.username}</strong>{' '}
                          <small style={{ color: '#6c7486' }}>(@{row.username})</small>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="link"
                            onClick={() => onOpenProject(row.project)}
                          >
                            {row.company} · {row.project_name}
                          </button>
                          {row.job_name && (
                            <div style={{ fontSize: 12, color: '#6c7486' }}>Nghề: {row.job_name}</div>
                          )}
                        </td>
                        <td>
                          <span className={`${styles.tag} ${styles.tagBlue}`}>
                            <History size={12} />
                            {AUDIT_OP_LABELS[row.op] || row.op}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <Button size="sm" variant="ghost" onClick={() => openAuditDetail(row)}>
                            <Eye size={14} /> Chi tiết
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {aPager.lastPage > 1 && (
                <div className={styles.pagerBar}>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={auditLoading || aPager.page <= 1}
                    onClick={() => setAuditFilter(f => ({ ...f, page: Math.max(1, f.page - 1) }))}
                  >
                    Trước
                  </Button>
                  <span>
                    Trang <strong>{aPager.page}</strong> / {aPager.lastPage} ·{' '}
                    {aPager.total.toLocaleString('vi-VN')} sự kiện
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={auditLoading || aPager.page >= aPager.lastPage}
                    onClick={() =>
                      setAuditFilter(f => ({ ...f, page: Math.min(aPager.lastPage, f.page + 1) }))
                    }
                  >
                    Sau
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    )
  }

  return null
}
