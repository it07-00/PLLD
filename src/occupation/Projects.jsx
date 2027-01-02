import { copyPlanLabel } from '../utils/assessmentPlan.mjs'
import React, { useEffect, useMemo, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { changedPlanCodes } from '../utils/assessmentPlan.mjs'
import { Modal, ConfirmModal, Button } from '../components/UI/UI'
import { roles, states, types, Badge, Field, Panel, Table, Scale, bind, jobTitle, when } from './ui'

export function Projects({ project, meta, members, allow, admin, jobs, mutate, go, busy, error, clearError }) {
  const [jobModal, setJobModal] = useState(null)
  const jm = bind(jobModal || {}, setJobModal)
  const [deletingJob, setDeletingJob] = useState(null)
  const [forkingJob, setForkingJob] = useState(null)

  const [memberModal, setMemberModal] = useState(null)
  const mm = bind(memberModal || {}, setMemberModal)
  const [removingMember, setRemovingMember] = useState(null)

  const [projEdit, setProjEdit] = useState(null)
  const pe = bind(projEdit || {}, setProjEdit)

  return (
    <>
      <Panel
        title="Khảo sát nghề, công việc & nơi đánh giá"
        sub="Mỗi nghề tại một nơi đánh giá lập một hồ sơ phân loại độc lập. Sau khi khảo sát sơ bộ, các nhóm A, B, C có thể triển khai song song."
        action={
          allow('manager') && (
            <button
              className="primary"
              onClick={() => {
                clearError?.()
                setJobModal({
                  mode: 'add',
                  factory: meta?.factory || '',
                  department: '',
                  name: '',
                  site: '',
                  population: '',
                  margin: '',
                  basis: '',
                  description: '',
                  characteristics: '',
                })
              }}
            >
              + Thêm nghề khảo sát
            </button>
          )
        }
      >
        <Table
          heads={['Nghề, công việc', 'Nhà máy / Bộ phận', 'Nơi đánh giá', 'Cỡ mẫu', 'Phương án', 'Trạng thái', 'Thao tác']}
          rows={jobs.map(j => [
            <b>{j.name}</b>,
            <div style={{ minWidth: 150 }}>
              <div style={{ fontWeight: 500 }}>{j.department || '—'}</div>
              {j.factory && <div style={{ fontSize: 12, color: '#6c7486' }}>{j.factory}</div>}
            </div>,
            j.site,
            j.required + ' / ' + j.population,
            j.planCount ? `${j.planCount} yếu tố` : 'Chưa lập',
            <Badge state={j.state} />,
            <div className="oc-actions">
              <button onClick={() => go('plan', '', j.id)}>Phương án</button>
              <button onClick={() => go('workers', '', j.id)}>NLĐ</button>
              {allow('manager') && j.state === 'draft' && (
                <>
                  <button
                    title="Sửa nghề khảo sát"
                    aria-label="Sửa"
                    style={{ padding: '0 8px' }}
                    onClick={() => {
                      clearError?.()
                      setJobModal({
                        mode: 'edit',
                        id: j.id,
                        revision: j.revision,
                        factory: j.factory,
                        department: j.department,
                        name: j.name,
                        site: j.site,
                        population: j.population,
                        margin: j.margin,
                        basis: j.basis,
                        description: j.description || '',
                        characteristics: j.characteristics || '',
                      })
                    }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    className="danger"
                    title="Xóa nghề khảo sát"
                    aria-label="Xóa"
                    style={{ padding: '0 8px' }}
                    onClick={() => {
                      clearError?.()
                      setDeletingJob(j)
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
              {allow('manager') && j.state === 'approved' && (
                <button
                  title="Hồ sơ đã khóa. Tạo phiên bản nháp mới giữ nguyên cấu trúc & phương án để đánh giá lại"
                  onClick={() => {
                    clearError?.()
                    setForkingJob({ job: j, site: j.site + ' (Phiên bản 2)' })
                  }}
                >
                  + Phiên bản mới
                </button>
              )}
            </div>,
          ])}
        />
      </Panel>

      <Modal
        open={Boolean(jobModal && allow('manager'))}
        onClose={() => {
          clearError?.()
          setJobModal(null)
        }}
        title={jobModal?.mode === 'edit' ? `Chỉnh sửa nghề khảo sát #${jobModal.id}` : 'Thêm nghề và nơi khảo sát mới'}
        subtitle="Khai báo quy mô lao động (N), sai số chọn mẫu (e) và căn cứ khảo sát theo Điều 4 Thông tư 03/2025."
        size="lg"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setJobModal(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={async () => {
                if (!jobModal) return
                const ok =
                  jobModal.mode === 'edit'
                    ? await mutate('editJob', {
                        job: jobModal.id,
                        revision: jobModal.revision,
                        factory: jobModal.factory,
                        department: jobModal.department,
                        name: jobModal.name,
                        site: jobModal.site,
                        population: jobModal.population,
                        margin: jobModal.margin,
                        basis: jobModal.basis,
                        description: jobModal.description,
                        characteristics: jobModal.characteristics,
                      })
                    : await mutate(
                        'job',
                        {
                          factory: jobModal.factory,
                          department: jobModal.department,
                          name: jobModal.name,
                          site: jobModal.site,
                          population: jobModal.population,
                          margin: jobModal.margin,
                          basis: jobModal.basis,
                          description: jobModal.description,
                          characteristics: jobModal.characteristics,
                        },
                        'workers'
                      )
                if (ok) setJobModal(null)
              }}
            >
              {busy
                ? 'Đang lưu...'
                : jobModal?.mode === 'edit'
                  ? 'Lưu cập nhật nghề'
                  : 'Lưu nghề & Nhập danh sách NLĐ →'}
            </Button>
          </>
        }
      >
        {jobModal && (
          <fieldset disabled={busy}>
            <div className="oc-grid">
              {jm('factory', 'Nhà máy / Cơ sở *')}
              {jm('department', 'Phòng ban / Phân xưởng *')}
              {jm('name', 'Nghề, công việc *')}
              {jm('site', 'Nơi đánh giá cụ thể *')}
              {jm('population', 'Tổng số NLĐ làm nghề (N) *', { type: 'number', min: 1 })}
              {jm('margin', 'Sai số chọn mẫu e (%) · điều tra toàn bộ nhập 0 *')}
            </div>
            {jm('basis', 'Mô tả hoạt động, thiết bị, yếu tố tiếp xúc & căn cứ khảo sát *', { area: true })}
            {jm('description', 'Mô tả nội dung công việc (in trên Phiếu Phụ lục II)', { area: true, placeholder: 'Mỗi ý xuống dòng, ví dụ:\n- Chuẩn bị nguyên vật liệu, vận hành máy...\n- Kiểm tra chất lượng thành phẩm...' })}
            {jm('characteristics', 'Đặc điểm điều kiện lao động (in trên Bảng tổng hợp đề xuất phân loại)', { area: true, placeholder: 'Tóm tắt đặc điểm lao động, tư thế, thao tác, ca làm việc...' })}
          </fieldset>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deletingJob && allow('manager'))}
        onClose={() => {
          clearError?.()
          setDeletingJob(null)
        }}
        title="Xóa nghề khảo sát nháp"
        message={
          deletingJob
            ? `Xóa nghề "${deletingJob.name}" tại "${deletingJob.site}" cùng toàn bộ danh sách mẫu, bộ đo A và phiếu nháp của nghề này?`
            : ''
        }
        confirmLabel="Xóa nghề"
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (!deletingJob) return
          if (await mutate('deleteJob', { job: deletingJob.id, revision: deletingJob.revision }, 'survey-jobs')) {
            setDeletingJob(null)
          }
        }}
      />

      <Modal
        open={Boolean(forkingJob && allow('manager'))}
        onClose={() => {
          clearError?.()
          setForkingJob(null)
        }}
        title="Tạo phiên bản đánh giá mới"
        subtitle={
          forkingJob
            ? `Sao chép cấu trúc & phương án từ hồ sơ đã khóa "${forkingJob.job.name}" sang bản nháp mới.`
            : ''
        }
        size="sm"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setForkingJob(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || !forkingJob?.site?.trim() || (forkingJob.correction && !forkingJob.basis?.trim())}
              onClick={async () => {
                if (!forkingJob?.site?.trim()) return
                if (await mutate('forkJob', { job: forkingJob.job.id, site: forkingJob.site.trim(),
                  correction: !!forkingJob.correction, basis: forkingJob.basis?.trim() || '' }, 'plan')) {
                  setForkingJob(null)
                }
              }}
            >
              {busy ? 'Đang tạo...' : 'Tạo phiên bản mới'}
            </Button>
          </>
        }
      >
        {forkingJob && (
          <>
          <Field
            label="Tên nơi đánh giá / Ký hiệu phiên bản mới *"
            value={forkingJob.site}
            onChange={v => setForkingJob(s => ({ ...s, site: v }))}
          />
          <label className="oc-check-inline">
            <input type="checkbox" checked={!!forkingJob.correction}
              onChange={e => { const correction = e.target.checked; setForkingJob(s => ({ ...s, correction })) }} />
            Hiệu chỉnh hồ sơ đã duyệt
          </label>
          <Field area label={'Căn cứ và nội dung thay đổi' + (forkingJob.correction ? ' *' : '')}
            maxLength={1000} value={forkingJob.basis || ''}
            onChange={basis => setForkingJob(s => ({ ...s, basis }))} />
          <p className="oc-hint">Bản gốc vẫn khóa. Nhập lại số liệu và trình duyệt bản mới.</p>
          </>
        )}
      </Modal>

      {allow('manager') && (
        <Panel
          title="Phân công nhân sự thực hiện dự án"
          sub="Phân quyền theo dự án (Project-based Permission): nhiều nhân viên Bảo Châu có thể đồng thời nhập Nhóm A, đo Nhóm B và khảo sát Nhóm C."
          action={
            <button
              className="primary"
              onClick={() => {
                clearError?.()
                setMemberModal({ mode: 'add', username: '', role: 'surveyor' })
              }}
            >
              + Phân công nhân sự
            </button>
          }
        >
          <Table
            heads={['Tài khoản', 'Họ và tên', 'Vai trò chuyên môn', 'Thao tác']}
            rows={members.map(x => [
              '@' + x.username,
              x.full_name,
              roles[x.role],
              (admin || x.role !== 'manager') && (
                <div className="oc-actions">
                  <button
                    onClick={() => {
                      clearError?.()
                      setMemberModal({
                        mode: 'edit',
                        username: x.username,
                        role: x.role,
                      })
                    }}
                  >
                    Sửa vai trò
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      clearError?.()
                      setRemovingMember(x)
                    }}
                  >
                    Gỡ quyền
                  </button>
                </div>
              ),
            ])}
          />
        </Panel>
      )}

      <Modal
        open={Boolean(memberModal && allow('manager'))}
        onClose={() => {
          clearError?.()
          setMemberModal(null)
        }}
        title={
          memberModal?.mode === 'edit'
            ? `Cập nhật vai trò · @${memberModal.username}`
            : 'Phân công nhân sự vào dự án'
        }
        size="sm"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setMemberModal(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy || !memberModal?.username?.trim()}
              onClick={async () => {
                if (!memberModal) return
                if (
                  await mutate('member', {
                    username: memberModal.username.trim(),
                    role: memberModal.role,
                  })
                ) {
                  setMemberModal(null)
                }
              }}
            >
              {busy ? 'Đang lưu...' : 'Lưu phân công'}
            </Button>
          </>
        }
      >
        {memberModal && (
          <fieldset disabled={busy}>
            <div style={{ display: 'grid', gap: 12 }}>
              {mm('username', 'Tên đăng nhập nhân viên *', {
                disabled: memberModal.mode === 'edit',
                placeholder: 'VD: ktv_an',
              })}
              {mm('role', 'Vai trò trong dự án *', {
                options: Object.fromEntries(
                  Object.entries(roles).filter(([k]) => k !== 'admin' && (admin || k !== 'manager'))
                ),
                empty: null,
              })}
            </div>
          </fieldset>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(removingMember && allow('manager'))}
        onClose={() => {
          clearError?.()
          setRemovingMember(null)
        }}
        title="Gỡ nhân sự khỏi dự án"
        message={
          removingMember
            ? `Gỡ quyền truy cập của @${removingMember.username} (${removingMember.full_name || removingMember.username}) khỏi dự án này?`
            : ''
        }
        confirmLabel="Gỡ quyền"
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (!removingMember) return
          if (await mutate('member', { username: removingMember.username, role: 'remove' })) {
            setRemovingMember(null)
          }
        }}
      />

      {admin && project && (
        <Panel
          title="Thông tin chung & Lịch thực hiện dự án"
          action={
            <button
              onClick={() => {
                clearError?.()
                setProjEdit({
                  company: project.company,
                  name: project.name,
                  agency: project.agency,
                  report_number: project.report_number || '',
                  company_rep: project.company_rep || '',
                  company_rep_title: project.company_rep_title || '',
                  company_address: project.company_address || '',
                  survey_dates: project.survey_dates || '',
                  agency_rep: project.agency_rep ?? 'Ông NGUYỄN VĂN THÀNH',
                  agency_rep_title: project.agency_rep_title ?? 'Giám đốc',
                  agency_address: project.agency_address ?? '180/40 Nguyễn Hữu Cảnh, Phường Thạnh Mỹ Tây, Thành phố Hồ Chí Minh, Việt Nam.',
                  agency_phone: project.agency_phone ?? '0915 549 148',
                  projectCode: meta?.projectCode || '',
                  factory: meta?.factory || '',
                  lead: meta?.lead || '',
                  startDate: meta?.startDate || '',
                  endDate: meta?.endDate || '',
                  note: meta?.note || '',
                })
              }}
            >
              Chỉnh sửa dự án
            </button>
          }
        >
          <p>
            Mã dự án: <b>{meta?.projectCode}</b> · Khách hàng: <b>{project.company}</b> · Kỳ đánh giá:{' '}
            <b>{project.name}</b> · Đơn vị đánh giá: <b>{project.agency}</b>
            {project.report_number ? ` · Số BC: ${project.report_number}` : ''}
            {project.survey_dates ? ` · Ngày thực hiện: ${project.survey_dates}` : ''}
            {meta?.startDate ? ` · Lịch đo: ${meta.startDate}${meta.endDate ? ' → ' + meta.endDate : ''}` : ''}
            {meta?.lead ? ` · Phụ trách: ${meta.lead}` : ''}
          </p>
          {(project.company_rep || project.company_address) && (
            <p>
              {project.company_rep ? `Đại diện DN: ${project.company_rep}${project.company_rep_title ? ' (' + project.company_rep_title + ')' : ''}` : ''}
              {project.company_rep && project.company_address ? ' · ' : ''}
              {project.company_address ? `Địa chỉ: ${project.company_address}` : ''}
            </p>
          )}
        </Panel>
      )}

      <Modal
        open={Boolean(projEdit && admin && project)}
        onClose={() => {
          clearError?.()
          setProjEdit(null)
        }}
        title="Chỉnh sửa thông tin & lịch thực hiện dự án"
        size="lg"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                setProjEdit(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={async () => {
                if (!projEdit) return
                if (
                  await mutate('editProject', {
                    revision: project.revision,
                    company: projEdit.company,
                    name: projEdit.name,
                    agency: projEdit.agency,
                    report_number: projEdit.report_number,
                    company_rep: projEdit.company_rep,
                    company_rep_title: projEdit.company_rep_title,
                    company_address: projEdit.company_address,
                    survey_dates: projEdit.survey_dates,
                    agency_rep: projEdit.agency_rep,
                    agency_rep_title: projEdit.agency_rep_title,
                    agency_address: projEdit.agency_address,
                    agency_phone: projEdit.agency_phone,
                    meta: {
                      projectCode: projEdit.projectCode,
                      factory: projEdit.factory,
                      lead: projEdit.lead,
                      startDate: projEdit.startDate,
                      endDate: projEdit.endDate,
                      note: projEdit.note,
                    },
                  })
                ) {
                  setProjEdit(null)
                }
              }}
            >
              {busy ? 'Đang lưu...' : 'Lưu thông tin dự án'}
            </Button>
          </>
        }
      >
        {projEdit && (
          <fieldset disabled={busy}>
            <div className="oc-grid">
              {pe('company', 'Khách hàng / Doanh nghiệp *')}
              {pe('name', 'Tên dự án / Kỳ đánh giá *')}
              {pe('agency', 'Đơn vị đánh giá *')}
              {pe('projectCode', 'Mã dự án')}
              {pe('report_number', 'Số báo cáo (vd: 01/PLLD - BCE)', { placeholder: 'Số: .../PLLD - BCE' })}
              {pe('survey_dates', 'Ngày thực hiện khảo sát', { placeholder: 'vd: 13/11/2026 hoặc 06/11, 09/11/2026' })}
              {pe('company_rep', 'Người đại diện doanh nghiệp', { placeholder: 'Ông/Bà ...' })}
              {pe('company_rep_title', 'Chức vụ đại diện doanh nghiệp', { placeholder: 'Giám đốc' })}
              {pe('company_address', 'Địa chỉ doanh nghiệp')}
              {pe('agency_rep', 'Người đại diện đơn vị đánh giá')}
              {pe('agency_rep_title', 'Chức vụ đơn vị đánh giá')}
              {pe('agency_address', 'Địa chỉ đơn vị đánh giá')}
              {pe('agency_phone', 'Điện thoại đơn vị đánh giá')}
              {pe('factory', 'Nhà máy / Cơ sở chính')}
              {pe('lead', 'Trưởng đoàn phụ trách')}
              {pe('startDate', 'Từ ngày', { type: 'date' })}
              {pe('endDate', 'Đến ngày', { type: 'date' })}
            </div>
            {pe('note', 'Ghi chú lịch thực hiện')}
          </fieldset>
        )}
      </Modal>
    </>
  )
}

export function Dashboard({ jobs, allWorkers, go }) {
  const [filters, set] = useState({})
  const f = bind(filters, set)

  const filterOptions = useMemo(() => {
    const opts = (items, k) => {
      const obj = {}
      for (const x of items) if (x[k]) obj[x[k]] = x[k]
      return obj
    }
    return {
      factory: opts(jobs, 'factory'),
      department: opts(jobs, 'department'),
      name: opts(jobs, 'name'),
      username: opts(allWorkers, 'username'),
      state: Object.fromEntries(Object.entries(states).slice(0, 4)),
    }
  }, [jobs, allWorkers])

  const {
    list,
    workersByJob,
    totalPop,
    totalReq,
    count,
    done,
    aLinked,
    bDone,
    cDone,
    classified,
    approved,
    surveyStagePct,
    aPct,
    bPct,
    cPct,
    classPct,
    overallPct,
    levelCounts,
  } = useMemo(() => {
    const selected = jobs.filter(j =>
      ['factory', 'department', 'name', 'state'].every(k => !filters[k] || filters[k] === j[k])
    )
    const ids = new Set(selected.map(j => j.id))
    const allJobHasWorkers = new Set()
    for (const w of allWorkers) allJobHasWorkers.add(w.job)

    const workers = []
    const matching = new Set()
    const byJob = new Map()

    for (const w of allWorkers) {
      if (!ids.has(w.job)) continue
      if (filters.username && filters.username !== w.username) continue
      workers.push(w)
      matching.add(w.job)
      const entry = byJob.get(w.job) || { total: 0, done: 0, a: 0, b: 0, c: 0 }
      entry.total++
      if (w.done) entry.done++
      if (w.linked) entry.a++
      if (w.b_count > 0) entry.b++
      if (w.c_count > 0) entry.c++
      byJob.set(w.job, entry)
    }

    const filteredJobs = selected.filter(j => !filters.username || matching.has(j.id))
    let popSum = 0
    let reqSum = 0
    let classCnt = 0
    let appCnt = 0
    let withWorkersCnt = 0
    const lvCounts = { I: 0, II: 0, III: 0, IV: 0, V: 0, VI: 0 }

    for (const j of filteredJobs) {
      popSum += Number(j.population || 0)
      reqSum += Number(j.required || 0)
      if (j.level) {
        classCnt++
        if (lvCounts[j.level] !== undefined) lvCounts[j.level]++
      }
      if (j.state === 'approved') appCnt++
      if (allJobHasWorkers.has(j.id)) withWorkersCnt++
    }

    let doneCnt = 0
    let linkedCnt = 0
    let bCnt = 0
    let cCnt = 0
    for (const w of workers) {
      if (w.done) doneCnt++
      if (w.linked) linkedCnt++
      if (w.b_count > 0) bCnt++
      if (w.c_count > 0) cCnt++
    }

    const wCount = workers.length
    const pct = (num, den) => (den > 0 ? Math.min(100, Math.round((num / den) * 100)) : 0)
    const sPct = filteredJobs.length ? pct(withWorkersCnt, filteredJobs.length) : 0
    const gAPct = wCount ? pct(linkedCnt, wCount) : 0
    const gBPct = wCount ? pct(bCnt, wCount) : 0
    const gCPct = wCount ? pct(cCnt, wCount) : 0
    const cPctVal = filteredJobs.length ? pct(classCnt, filteredJobs.length) : 0
    const oPct = filteredJobs.length
      ? appCnt === filteredJobs.length
        ? 100
        : Math.round((sPct + gAPct + gBPct + gCPct + cPctVal) / 5)
      : 0

    return {
      list: filteredJobs,
      workersByJob: byJob,
      totalPop: popSum,
      totalReq: reqSum,
      count: wCount,
      done: doneCnt,
      aLinked: linkedCnt,
      bDone: bCnt,
      cDone: cCnt,
      classified: classCnt,
      approved: appCnt,
      surveyStagePct: sPct,
      aPct: gAPct,
      bPct: gBPct,
      cPct: gCPct,
      classPct: cPctVal,
      overallPct: oPct,
      levelCounts: lvCounts,
    }
  }, [jobs, allWorkers, filters])

  return (
    <>
      {/* 2x2 Summary KPI Cards + 5 Progress Bars matching Image 3 */}
      <div className="oc-dash-grid">
        <div className="oc-panel">
          <div className="oc-line">
            <h3>Tổng quan dự án</h3>
            <button className="primary" onClick={() => go(jobs.length ? 'workers' : 'survey-jobs')}>
              {jobs.length ? 'Danh sách mẫu NLĐ →' : '+ Thêm nghề khảo sát'}
            </button>
          </div>
          <div className="oc-kpi-grid2">
            <div className="oc-kpi-tile">
              <div className="oc-kpi-tile-label">Nghề, công việc</div>
              <strong>{list.length}</strong>
              <div className="oc-kpi-tile-sub">{approved} hồ sơ đã phê duyệt</div>
            </div>
            <div className="oc-kpi-tile">
              <div className="oc-kpi-tile-label">Tổng NLĐ (N)</div>
              <strong>{totalPop.toLocaleString('vi-VN')}</strong>
              <div className="oc-kpi-tile-sub">Cần tối thiểu {totalReq} mẫu</div>
            </div>
            <div className="oc-kpi-tile">
              <div className="oc-kpi-tile-label">Mẫu đại diện</div>
              <strong>{count.toLocaleString('vi-VN')}</strong>
              <div className="oc-kpi-tile-sub">{done} phiếu hoàn tất B &amp; C</div>
            </div>
            <div className="oc-kpi-tile oc-kpi-tile-accent">
              <div className="oc-kpi-tile-label">Hoàn thành</div>
              <strong>{overallPct}%</strong>
              <div className="oc-kpi-tile-sub">Tiến độ chung dự án</div>
            </div>
          </div>
        </div>

        <div className="oc-panel">
          <div className="oc-line">
            <h3>Tiến độ thực hiện song song</h3>
          </div>
          {[
            ['Khảo sát & Lập mẫu', surveyStagePct, `${list.length} nghề`],
            ['Nhóm A (Môi trường)', aPct, `${aLinked}/${count} mẫu liên kết đo`],
            ['Nhóm B (Tâm sinh lý)', bPct, `${bDone}/${count} phiếu`],
            ['Nhóm C (Ecgônômi)', cPct, `${cDone}/${count} phiếu`],
            ['Phân loại nghề', classPct, `${classified}/${list.length} nghề`],
          ].map(([label, val, note]) => (
            <div className="oc-progress" key={label}>
              <span className="oc-progress-label">{label}</span>
              <progress max={100} value={val} />
              <b>
                {val}% <small className="oc-progress-note">({note})</small>
              </b>
            </div>
          ))}
        </div>
      </div>

      <Panel title="Bộ lọc & Phân bố điều kiện lao động theo nghề">
        <div className="oc-grid-5">
          {[
            ['factory', 'Nhà máy'],
            ['department', 'Bộ phận'],
            ['name', 'Nghề'],
            ['username', 'Khảo sát viên'],
            ['state', 'Trạng thái hồ sơ'],
          ].map(([k, l]) =>
            f(k, l, {
              empty: 'Tất cả',
              options: filterOptions[k],
            })
          )}
        </div>
        <div className="oc-levels">
          {['I', 'II', 'III', 'IV', 'V', 'VI'].map(l => (
            <div key={l}>
              Loại {l}
              <strong>{levelCounts[l]}</strong>
            </div>
          ))}
        </div>
        <Table
          heads={['Nghề, công việc & Nơi đánh giá', 'Mẫu', 'Phiếu', 'Liên kết A / B / C', 'Loại', 'Hồ sơ', 'Thao tác']}
          rows={list.map(j => () => {
            const ws = workersByJob.get(j.id) || { total: 0, done: 0, a: 0, b: 0, c: 0 }
            return [
              <div style={{ maxWidth: 320 }}>
                <b>{j.name}</b>
                <div style={{ fontSize: 12, color: '#6c7486' }}>
                  {[j.site, j.department].filter(Boolean).join(' · ')}
                </div>
              </div>,
              j.required,
              ws.done + ' / ' + ws.total,
              <span>A {ws.a} · B {ws.b} · C {ws.c}</span>,
              j.level ? <b>Loại {j.level}</b> : '—',
              <Badge state={j.state} />,
              <div className="oc-actions">
                <button onClick={() => go('workers', undefined, j.id)}>Danh sách</button>
                <button onClick={() => go('score', '', j.id)}>Tính điểm</button>
              </div>,
            ]
          })}
        />
      </Panel>
    </>
  )
}

export function Rules({ project, admin, mutate, job, workers, measures, busy, error, clearError }) {
  const [code, select] = useState('14.1')
  const [edit, set] = useState(null)
  const [confirmSync, setConfirmSync] = useState(false)
  const [pinned, pin] = useState(false)
  const rules = pinned && job ? job.rules : project.rules
  const changedCodes = changedPlanCodes(job?.result?.plan || [], job?.rules, project.rules)
  const f = bind(edit || {}, set)
  return (
    <Panel
      title="Phiên bản quy tắc pháp lý của dự án"
      sub="Nghề giữ nguyên phiên bản quy tắc tại thời điểm tạo để bảo toàn lịch sử pháp lý. Thay đổi chỉ áp dụng cho nghề mới hoặc nghề chưa nhập số liệu."
      action={
        admin && !pinned && (
          <div className="oc-actions">
            <button
              onClick={() => {
                clearError?.()
                set({ ...rules[code], bands: [...rules[code].bands], version: '' })
              }}
            >
              Tạo phiên bản chỉ tiêu mới
            </button>
            <button
              className="primary"
              onClick={() => {
                clearError?.()
                set({ bands: Array(6).fill(''), type: 'number', method: 'Đối chiếu sáu mức điểm' })
              }}
            >
              + Thêm chỉ tiêu mới
            </button>
          </div>
        )
      }
    >
      <div className="oc-grid">
        <Field
          label="Phiên bản xem"
          empty={null}
          options={{ project: 'Danh mục của dự án', ...(job && { job: 'Bản đang khóa theo nghề hiện tại' }) }}
          value={pinned ? 'job' : 'project'}
          onChange={v => {
            pin(v === 'job')
            set(null)
            select('14.1')
          }}
        />
        <Field
          label="Chỉ tiêu"
          empty={null}
          options={Object.fromEntries(
            Object.values(rules).map(r => [r.code, r.group + ' · ' + r.code + ' · ' + r.name])
          )}
          value={code}
          onChange={v => {
            select(v)
            set(null)
          }}
        />
      </div>
      {admin && job && job.state === 'draft' && !workers.length && !measures.length && (
        <button
          onClick={() => {
            clearError?.()
            setConfirmSync(true)
          }}
        >
          Đồng bộ danh mục dự án cho nghề đang chọn
        </button>
      )}
      <h4>{rules[code].name}</h4>
      <Scale r={rules[code]} />

      <ConfirmModal
        open={confirmSync}
        onClose={() => {
          clearError?.()
          setConfirmSync(false)
        }}
        title="Đồng bộ danh mục quy tắc dự án"
        message={job && <>
          Áp dụng danh mục dự án cho nghề “{job.name}”? Phương án đã chọn sẽ được giữ lại.
          {changedCodes.length > 0 && <><br />Đối chiếu các mã thay đổi trước khi xác nhận
            {changedCodes.map(c => <span key={c} style={{ display: 'block', marginTop: 6 }}>
              <b>{c} · {job.rules[c]?.name}</b> · {job.rules[c]?.version} → {project.rules[c]?.version || 'Thiếu mã'}
            </span>)}
          </>}
        </>}
        confirmLabel={changedCodes.length ? 'Đã đối chiếu, đồng bộ' : 'Đồng bộ quy tắc'}
        variant="primary"
        busy={busy}
        error={error}
        onConfirm={async () => {
          if (await mutate('applyRules', { projectRevision: project.revision, reviewedCodes: changedCodes })) {
            setConfirmSync(false)
          }
        }}
      />

      <Modal
        open={Boolean(edit)}
        onClose={() => {
          clearError?.()
          set(null)
        }}
        title={edit?.code ? `Cập nhật quy tắc dự án · ${edit.code}` : 'Thêm chỉ tiêu quy tắc dự án mới'}
        size="xl"
        className="occ"
        busy={busy}
        error={error}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                clearError?.()
                set(null)
              }}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={async () => {
                if (!edit) return
                if (
                  await mutate('rule', {
                    rule: { ...edit, options: (edit.options || []).map(x => x.trim()).filter(Boolean) },
                  })
                ) {
                  select(edit.code)
                  set(null)
                }
              }}
            >
              {busy ? 'Đang lưu...' : 'Lưu quy tắc dự án'}
            </Button>
          </>
        }
      >
        {edit && (
          <fieldset disabled={busy}>
            <div className="oc-grid">
              {f('code', 'Mã · bắt đầu bằng số yếu tố *')}
              {f('name', 'Tên chỉ tiêu *')}
              {f('version', 'Phiên bản mới *')}
              {f('unit', 'Đơn vị *')}
              {f('type', 'Kiểu và công thức', { options: types, empty: null })}
              {f('condition', 'Điều kiện áp dụng')}
              {f('method', 'Phương pháp')}
              {f('legal', 'Căn cứ pháp lý')}
              {f('min', 'Đầu vào tối thiểu')}
              {f('max', 'Đầu vào tối đa')}
              {f('weight', 'Căn cứ tính bình quân theo phút (chỉ A tuyến tính)')}
              {f('note', 'Ghi chú')}
              {f('evidence', 'Yêu cầu ghi nguồn (để trống nếu tùy chọn)')}
            </div>
            <Field
              label="Phạm vi được chọn (mỗi dòng một lựa chọn)"
              area
              value={(edit.options || []).join('\n')}
              onChange={v => set({ ...edit, options: v ? v.split('\n') : [] })}
            />
            <div className="oc-grid">
              {edit.bands.map((b, i) => (
                <Field
                  key={i}
                  label={i + 1 + ' điểm'}
                  area
                  value={b}
                  onChange={v => set({ ...edit, bands: edit.bands.map((x, k) => (i === k ? v : x)) })}
                />
              ))}
            </div>
          </fieldset>
        )}
      </Modal>
    </Panel>
  )
}

const events = {
  clone: 'Sao chép cấu trúc dự án',
  editProject: 'Cập nhật thông tin dự án',
  forkJob: 'Tạo phiên bản nghề mới',
  projectMeta: 'Cập nhật lịch dự án',
  savePlan: 'Lưu phương án đánh giá',
  expertPropose: 'Đề xuất chuyên môn',
  expertReview: 'Soát xét chuyên môn',
  expertDecide: 'Quyết định chuyên môn',
  expertGrant: 'Phân quyền duyệt quy tắc chung',
  copyPlan: copyPlanLabel,
  applyRules: 'Cập nhật quy tắc nghề',
  create: 'Khởi tạo dự án',
  member: 'Phân quyền',
  rule: 'Danh mục quy tắc',
  job: 'Thêm nghề',
  editJob: 'Sửa cỡ mẫu',
  workers: 'Nhập NLĐ',
  save: 'Lưu phiếu B/C',
  upload: 'Tải ảnh',
  recover: 'Khôi phục phiếu',
  measures: 'Nhập đo Nhóm A',
  editMeasure: 'Sửa bộ đo Nhóm A',
  exposure: 'Thời gian tiếp xúc',
  deleteMeasure: 'Xóa bộ đo A',
  deleteJob: 'Xóa nghề khảo sát',
  removeWorker: 'Gỡ NLĐ',
  editWorker: 'Sửa NLĐ',
  calculate: 'Tính điểm & phân loại',
  confirm: 'Soát xét xác nhận',
  approve: 'Phê duyệt & khóa',
  return: 'Trả về sửa',
  report: 'Xuất báo cáo',
}

export function Audit({ request, run }) {
  const [rows, set] = useState([])
  const [log, show] = useState(null)
  const load = before => run(async () => set((await request('audit', { before })).rows))
  useEffect(() => {
    load()
  }, [])
  return (
    <Panel title="Nhật ký truy vết dự án" action={<button onClick={() => load()}>Làm mới</button>}>
      <Modal
        open={Boolean(log)}
        onClose={() => show(null)}
        title="Chi tiết bản ghi truy vết"
        size="lg"
        className="occ"
        footer={
          <Button type="button" variant="ghost" size="sm" onClick={() => show(null)}>
            Đóng
          </Button>
        }
      >
        {log && <pre>{JSON.stringify(log, null, 2)}</pre>}
      </Modal>
      <Table
        heads={['Mã', 'Thời gian', 'Tài khoản', 'Thao tác', 'Nghề', 'Phiếu', '']}
        rows={rows.map(x => [
          x.id,
          when(x.created),
          x.username,
          events[x.op] || x.op,
          x.job,
          x.worker,
          <button onClick={() => run(async () => show((await request('detail', { id: x.id })).data))}>
            Chi tiết
          </button>,
        ])}
      />
      {rows.length === 80 && <button onClick={() => load(rows.at(-1).id)}>Tải nhật ký cũ hơn</button>}
    </Panel>
  )
}
