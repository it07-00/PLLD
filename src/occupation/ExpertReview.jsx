import React, { useState } from 'react'
import { Badge, Field, Panel, Table, when } from './ui'

const labels = {
  submitted: 'Chờ soát xét', reviewed: 'Chờ phê duyệt', returned: 'Cần bổ sung',
  approved: 'Đã duyệt', rejected: 'Đã từ chối',
}
const scopes = { case: 'Riêng hồ sơ này', rule: 'Quy tắc chung' }
const valueText = item => String(item.value).replace('.', ',') + ' ' + item.unit
const contextText = item => [
  item.mode === 'shift' ? 'Bình quân cùng ca' : item.mode === 'weighted' ? 'Theo thời gian' : 'Nguồn đại diện',
  item.conditions.scope, item.conditions.standardId, item.conditions.standardLimit, item.conditions.readingUnit,
  item.conditions.standardRef, item.conditions.readingMode === 'raw' ? 'Số đo thực tế' : '',
].filter(Boolean).join(' · ')

function Workflow({ issue, scope, job, project, expertAccess, expert, mutate, busy }) {
  const step = issue.steps[scope]
  const rule = scope === 'rule'
  const appliedRule = issue.decision?.scope === 'rule' ? issue.decision : null
  const statusLabel = labels[step?.status] || (appliedRule ? 'Đang áp dụng v' + appliedRule.version : 'Chưa đề xuất')
  const review = step?.status === 'submitted'
  const decide = step?.status === 'reviewed'
  const propose = !review && !decide
  const [score, setScore] = useState('')
  const [note, setNote] = useState('')
  const [basis, setBasis] = useState('')
  const [effective, setEffective] = useState(expertAccess.today)
  const canAct = job.state === 'draft' && (review ? project.role === 'reviewer'
    : decide ? project.role === 'approver' && (!rule || expertAccess.canPublish)
      : project.role === 'technician')
  const proposal = decide && [...expert.history].reverse().find(e => e.key === issue.key && e.scope === scope && e.status === 'submitted')
  const op = review ? 'expertReview' : decide ? 'expertDecide' : 'expertPropose'
  const submit = action => {
    if (action === 'approve' && !window.confirm(rule
      ? 'Ban hành quy tắc chung cho các hồ sơ mới trên toàn hệ thống từ ngày ' + step.effective + '?'
      : 'Duyệt ' + score + ' điểm cho nguồn hiện tại của hồ sơ này?')) return
    mutate(op, { scope, key: issue.key, action, revision: job.revision, score, note, basis, effective })
  }
  const canSend = !busy && note.trim() && (review || (score && basis.trim() && (!rule || effective)))
  return (
    <div className="oc-expert-step">
      <div className="oc-line">
        <strong>{scopes[scope]}</strong>
        <Badge state={step?.status === 'approved' || (!step && appliedRule) ? 'ok' : 'pending'}>{statusLabel}</Badge>
      </div>
      {rule && <p>
        Quy tắc mới chỉ áp dụng cho hồ sơ tạo từ ngày có hiệu lực sau khi ban hành, cùng giá trị, điều kiện và phiên bản chỉ tiêu.{' '}
        {appliedRule ? 'Hồ sơ này giữ phiên bản đã áp dụng khi tạo.' :
          issue.decision ? 'Hồ sơ này giữ quyết định riêng đã duyệt.' : 'Hồ sơ hiện tại cần quyết định riêng.'}
      </p>}
      {step && <p>{step.by} · {when(step.at)} · {step.score} điểm{rule && ' · v' + step.version + ' · Từ ' + step.effective}<br/>{step.note} · {step.basis}</p>}
      {proposal && <p>Đề xuất của {proposal.by} · {proposal.note}</p>}
      {decide && rule && project.role === 'approver' && !expertAccess.canPublish && <p>Cần quản trị viên cấp quyền duyệt quy tắc chung trong dự án.</p>}
      {canAct && <>
        <div className="oc-grid">
          {!review && <Field label={decide ? 'Mức điểm quyết định' : 'Mức điểm đề xuất'} value={score} onChange={setScore}
            options={Object.fromEntries(issue.choices.map(n => [n, n + ' điểm · ' + job.rules[issue.code].bands[n - 1]]))} />}
          {rule && propose && <Field label="Ngày hiệu lực (giờ Việt Nam)" type="date" value={effective} min={expertAccess.today} onChange={setEffective} />}
          {!review && <Field label={decide ? 'Căn cứ chấp thuận' : 'Căn cứ đề xuất'} value={basis} onChange={setBasis} area maxLength={1000} />}
          <Field label={review ? 'Nhận xét soát xét' : decide ? 'Lý do quyết định' : 'Cách xử lý và lý do'} value={note} onChange={setNote} area maxLength={1000} />
        </div>
        <div className="oc-actions">
          {!propose && <button type="button" disabled={busy || !note.trim()} onClick={() => submit(review ? 'return' : 'reject')}>
            {review ? 'Yêu cầu bổ sung' : 'Từ chối'}
          </button>}
          <button type="button" className="primary" disabled={!canSend} onClick={() => submit(review ? 'pass' : decide ? 'approve' : '')}>
            {review ? 'Chuyển phê duyệt' : decide ? (rule ? 'Ban hành quy tắc' : 'Duyệt cho hồ sơ') : appliedRule || step?.status === 'approved' ? 'Đề xuất phiên bản mới' : 'Gửi soát xét'}
          </button>
        </div>
      </>}
    </div>
  )
}

export default function ExpertReview(ctx) {
  const { job, check, project, members, busy, mutate, admin, expertAccess, expert, go } = ctx
  if (!expertAccess || !expert) return <p className="oc-alert">Cần cập nhật máy chủ và tải lại dự án để duyệt chuyên môn.</p>
  const issues = check.issues || []
  const history = expert.history
  return <>
    <Panel title="Phê duyệt chuyên môn" sub="Quyết định nội bộ chỉ xử lý chỉ tiêu chính có khoảng trống hoặc chồng lấn. Số liệu gốc được giữ nguyên. Ba bước đề xuất, soát xét và phê duyệt do ba người khác nhau thực hiện.">
      {!issues.length && <p>Không có trường hợp cần đối chiếu trong phương án hiện tại. Hãy lưu nguồn đại diện, thời gian và lý do chọn nguồn ở bước tính điểm.</p>}
      <button type="button" onClick={() => go('score')}>Xem nguồn và bảng điểm</button>
    </Panel>
    {issues.map(issue => <Panel key={issue.key} title={issue.code + ' · ' + valueText(issue)}
      sub={job.rules[issue.code].name + ' · ' + issue.catalogVersion}>
      <p><strong>{issue.bandStatus === 'GAP' ? 'Khoảng trống' : 'Chồng lấn'}</strong> · {issue.choices.map(n => n + ' điểm (' + job.rules[issue.code].bands[n-1] + ')').join(' hoặc ')}</p>
      <p>Phiếu {issue.workerCode} · {contextText(issue)} · {issue.formula}</p>
      <p>{issue.sources.length > 0 && 'Đo #' + issue.sources.join(', #') + ' · '}{issue.minutes} phút · {issue.reason}</p>
      {issue.decision && <p className="oc-alert">
        {scopes[issue.decision.scope]} · {issue.decision.score} điểm
        {issue.decision.scope === 'rule' && ' · v' + issue.decision.version + ' · Hiệu lực từ ' + issue.decision.effective}
        {' · '}{issue.decision.by} · {issue.decision.basis}
      </p>}
      {!issue.decision && <Workflow {...ctx} key={issue.key + '-case-' + job.revision} issue={issue} scope="case" />}
      {job.state === 'draft' && <Workflow {...ctx} key={issue.key + '-rule-' + job.revision} issue={issue} scope="rule" />}
    </Panel>)}
    <Panel title="Lịch sử xử lý của hồ sơ" sub="Quyết định cũ được lưu để đối chiếu khi thay đổi nguồn.">
      <Table heads={['Chỉ tiêu', 'Phạm vi', 'Trạng thái', 'Người thực hiện', 'Thời điểm', 'Điểm', 'Lý do và căn cứ']}
        rows={[...history].reverse().map(e => [e.code + ' · ' + valueText(e), scopes[e.scope] + (e.version ? ' v' + e.version + ' · ' + e.effective : ''),
          labels[e.status], e.by, when(e.at), e.score, e.note + ' · ' + e.basis])} />
    </Panel>
    <Panel title="Quy tắc chung đã ban hành" sub="Mỗi hồ sơ giữ phiên bản có hiệu lực lúc tạo. Ghi căn cứ chung, tránh nêu thông tin cá nhân trong quy tắc.">
      <Table heads={['Mã và giá trị', 'Điều kiện', 'Phiên bản', 'Hiệu lực từ', 'Điểm', 'Người duyệt', 'Căn cứ']}
        rows={[...expertAccess.rules].reverse().map(e => [e.code + ' · ' + valueText(e), contextText(e), e.catalogVersion + ' · v' + e.version,
          e.effective, e.score, e.by + ' · ' + when(e.at), e.basis])} />
    </Panel>
    {admin && <Panel title="Phân quyền duyệt quy tắc chung" sub="Chỉ người phê duyệt được cấp quyền tại dự án này mới có thể ban hành quy tắc từ dự án. Quy tắc đã ban hành có phạm vi toàn hệ thống.">
      <Table heads={['Người phê duyệt', 'Tài khoản', 'Quyền ban hành']} empty="Hãy phân công người phê duyệt cho dự án trước."
        rows={(members || []).filter(m => m.role === 'approver').map(m => {
          const enabled = expertAccess.grants.includes(m.user_id)
          return [m.full_name, m.username, <button type="button" disabled={busy} onClick={() => {
            const label = enabled ? 'Thu hồi' : 'Cấp'
            if (window.confirm(label + ' quyền duyệt quy tắc chung cho ' + m.username + '?'))
              mutate('expertGrant', { userId: m.user_id, enabled: !enabled, revision: project.revision })
          }}>{enabled ? 'Thu hồi quyền' : 'Cấp quyền'}</button>]
        })} />
    </Panel>}
  </>
}
