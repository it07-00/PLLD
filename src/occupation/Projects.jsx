import React, { useState, useEffect } from 'react'
import { roles, states, types, Badge, Field, Panel, Table, Scale, bind, jobTitle, when } from './ui'

export function Projects({ members, allow, admin, jobs, job, mutate, go }) {
  const [member, setMember] = useState({ role: 'surveyor' })
  const m = bind(member, setMember)
  const [draft, set] = useState({})
  const f = bind(draft, set)

  const inputs = fn => (
    <>
      {fn('population', 'Tổng số NLĐ làm nghề (N)', { type: 'number', min: 1 })}
      {fn('margin', 'Sai số chọn mẫu e (%) · điều tra toàn bộ nhập 0')}
      {fn('basis', 'Mô tả hoạt động, thiết bị, yếu tố tiếp xúc & căn cứ khảo sát', { area: true })}
    </>
  )

  return (
    <>
      <Panel
        title="Khảo sát nghề, công việc & nơi đánh giá"
        sub="Mỗi nghề tại một nơi đánh giá lập một hồ sơ phân loại độc lập. Sau khi khảo sát sơ bộ, các nhóm A, B, C có thể triển khai song song."
      >
        <Table
          heads={['Nhà máy', 'Bộ phận', 'Nghề, công việc', 'Nơi đánh giá', 'Cỡ mẫu n / N', 'Phương án', 'Trạng thái', '']}
          rows={jobs.map(j => [
            j.factory,
            j.department,
            <b>{j.name}</b>,
            j.site,
            j.required + ' / ' + j.population,
            j.planCount ? `${j.planCount} yếu tố` : 'Chưa lập',
            <Badge state={j.state} />,
            <div className="oc-actions">
              <button onClick={() => go('plan', '', j.id)}>Phương án</button>
              <button onClick={() => go('workers', '', j.id)}>Người lao động</button>
            </div>,
          ])}
        />

        {allow('manager') && (
          <details open={!jobs.length}>
            <summary>+ Thêm nghề và nơi khảo sát mới</summary>
            <div className="oc-grid">
              {f('factory', 'Nhà máy / Cơ sở')}
              {f('department', 'Phòng ban / Phân xưởng')}
              {f('name', 'Nghề, công việc')}
              {f('site', 'Nơi đánh giá cụ thể')}
              {inputs(f)}
            </div>
            <button className="primary" onClick={() => mutate('job', draft, 'workers')}>
              Lưu nghề &amp; Nhập danh sách NLĐ →
            </button>
          </details>
        )}
      </Panel>

      {allow('manager') && (
        <Panel
          title="Phân công nhân sự thực hiện dự án"
          sub="Phân quyền theo dự án (Project-based Permission): nhiều nhân viên Bảo Châu có thể đồng thời nhập Nhóm A, đo Nhóm B và khảo sát Nhóm C."
        >
          <div className="oc-grid">
            {m('username', 'Tên đăng nhập nhân viên')}
            {m('role', 'Vai trò trong dự án', {
              options: Object.fromEntries(
                Object.entries(roles).filter(([k]) => k !== 'admin' && (admin || k !== 'manager'))
              ),
              empty: null,
            })}
            <button className="primary" onClick={() => mutate('member', member)}>
              Phân công vào dự án
            </button>
          </div>
          <Table
            heads={['Tài khoản', 'Họ và tên', 'Vai trò chuyên môn', '']}
            rows={members.map(x => [
              '@' + x.username,
              x.full_name,
              roles[x.role],
              (admin || x.role !== 'manager') && (
                <button
                  className="danger"
                  onClick={() =>
                    confirm('Gỡ quyền của ' + x.username + ' khỏi dự án này?') &&
                    mutate('member', { username: x.username, role: 'remove' })
                  }
                >
                  Gỡ quyền
                </button>
              ),
            ])}
          />
        </Panel>
      )}
    </>
  )
}

export function Dashboard({ jobs, allWorkers, go }) {
  const [filters, set] = useState({})
  const f = bind(filters, set)
  const options = (items, k) => Object.fromEntries(items.filter(x => x[k]).map(x => [x[k], x[k]]))
  const selected = jobs.filter(j =>
    ['factory', 'department', 'name', 'state'].every(k => !filters[k] || filters[k] === j[k])
  )
  const ids = new Set(selected.map(j => j.id))
  const workers = allWorkers.filter(w => ids.has(w.job) && (!filters.username || filters.username === w.username))
  const matching = new Set(workers.map(w => w.job))
  const list = selected.filter(j => !filters.username || matching.has(j.id))

  const totalPop = list.reduce((s, j) => s + Number(j.population || 0), 0)
  const totalReq = list.reduce((s, j) => s + Number(j.required || 0), 0)
  const count = workers.length
  const done = workers.filter(w => w.done).length
  const aLinked = workers.filter(w => w.linked).length
  const bDone = workers.filter(w => w.b_count > 0).length
  const cDone = workers.filter(w => w.c_count > 0).length
  const classified = list.filter(j => j.level).length
  const approved = list.filter(j => j.state === 'approved').length

  const pct = (num, den) => (den > 0 ? Math.min(100, Math.round((num / den) * 100)) : 0)
  const surveyStagePct = list.length ? pct(list.filter(j => allWorkers.some(w => w.job === j.id)).length, list.length) : 0
  const aPct = count ? pct(aLinked, count) : 0
  const bPct = count ? pct(bDone, count) : 0
  const cPct = count ? pct(cDone, count) : 0
  const classPct = list.length ? pct(classified, list.length) : 0
  const overallPct = list.length
    ? approved === list.length
      ? 100
      : Math.round((surveyStagePct + aPct + bPct + cPct + classPct) / 5)
    : 0

  return (
    <>
      {/* 2x2 Summary KPI Cards + 5 Progress Bars matching Image 3 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: 16,
          marginBottom: 16,
        }}
      >
        <div className="oc-panel" style={{ marginBottom: 0 }}>
          <div className="oc-line" style={{ marginBottom: 14 }}>
            <h3>Tổng quan dự án</h3>
            <button className="primary" onClick={() => go(jobs.length ? 'workers' : 'survey-jobs')}>
              {jobs.length ? 'Danh sách mẫu NLĐ →' : '+ Thêm nghề khảo sát'}
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ padding: 14, borderRadius: 9, background: '#fafaf9', border: '1px solid #eceef3' }}>
              <div style={{ fontSize: 12, color: '#6c7486', fontWeight: 600 }}>Nghề, công việc</div>
              <strong style={{ fontSize: 26, display: 'block', marginTop: 4 }}>{list.length}</strong>
              <div style={{ fontSize: 11.5, color: '#7c8498' }}>{approved} hồ sơ đã phê duyệt</div>
            </div>
            <div style={{ padding: 14, borderRadius: 9, background: '#fafaf9', border: '1px solid #eceef3' }}>
              <div style={{ fontSize: 12, color: '#6c7486', fontWeight: 600 }}>Tổng NLĐ (N)</div>
              <strong style={{ fontSize: 26, display: 'block', marginTop: 4 }}>
                {totalPop.toLocaleString('vi-VN')}
              </strong>
              <div style={{ fontSize: 11.5, color: '#7c8498' }}>Cần tối thiểu {totalReq} mẫu</div>
            </div>
            <div style={{ padding: 14, borderRadius: 9, background: '#fafaf9', border: '1px solid #eceef3' }}>
              <div style={{ fontSize: 12, color: '#6c7486', fontWeight: 600 }}>Mẫu đại diện</div>
              <strong style={{ fontSize: 26, display: 'block', marginTop: 4 }}>
                {count.toLocaleString('vi-VN')}
              </strong>
              <div style={{ fontSize: 11.5, color: '#7c8498' }}>{done} phiếu hoàn tất B &amp; C</div>
            </div>
            <div style={{ padding: 14, borderRadius: 9, background: '#fff9f0', border: '1px solid #f2d5a4' }}>
              <div style={{ fontSize: 12, color: '#9a5b0a', fontWeight: 600 }}>Hoàn thành</div>
              <strong style={{ fontSize: 26, display: 'block', marginTop: 4, color: '#9a5b0a' }}>
                {overallPct}%
              </strong>
              <div style={{ fontSize: 11.5, color: '#b86e14' }}>Tiến độ chung dự án</div>
            </div>
          </div>
        </div>

        <div className="oc-panel" style={{ marginBottom: 0 }}>
          <h3 style={{ marginBottom: 14 }}>Tiến độ thực hiện song song</h3>
          {[
            ['Khảo sát & Lập mẫu', surveyStagePct, `${list.length} nghề`],
            ['Nhóm A (Môi trường)', aPct, `${aLinked}/${count} mẫu liên kết đo`],
            ['Nhóm B (Tâm sinh lý)', bPct, `${bDone}/${count} phiếu`],
            ['Nhóm C (Ecgônômi)', cPct, `${cDone}/${count} phiếu`],
            ['Phân loại nghề', classPct, `${classified}/${list.length} nghề`],
          ].map(([label, val, note]) => (
            <div className="oc-progress" key={label} style={{ margin: '10px 0' }}>
              <span style={{ fontWeight: 600, color: '#181c29' }}>{label}</span>
              <progress max={100} value={val} />
              <b>
                {val}% <small style={{ fontWeight: 400, color: '#6c7486' }}>({note})</small>
              </b>
            </div>
          ))}
        </div>
      </div>

      <Panel title="Bộ lọc & Phân bố điều kiện lao động theo nghề">
        <div className="oc-grid">
          {[
            ['factory', 'Nhà máy'],
            ['department', 'Bộ phận'],
            ['name', 'Nghề'],
            ['username', 'Khảo sát viên'],
            ['state', 'Trạng thái hồ sơ'],
          ].map(([k, l]) =>
            f(k, l, {
              empty: 'Tất cả',
              options:
                k === 'state'
                  ? Object.fromEntries(Object.entries(states).slice(0, 4))
                  : options(k === 'username' ? allWorkers : jobs, k),
            })
          )}
        </div>
        <div className="oc-levels">
          {['I', 'II', 'III', 'IV', 'V', 'VI'].map(l => (
            <div key={l}>
              Loại {l}
              <strong>{list.filter(j => j.level === l).length}</strong>
            </div>
          ))}
        </div>
        <Table
          heads={['Nhà máy / Bộ phận / Nghề / Nơi đánh giá', 'Mẫu cần', 'Phiếu xong', 'Xếp loại', 'Hồ sơ', 'Thao tác']}
          rows={list.map(j => () => {
            const ws = workers.filter(w => w.job === j.id)
            return [
              jobTitle(j),
              j.required,
              ws.filter(w => w.done).length + ' / ' + ws.length,
              j.level ? <b>Loại {j.level}</b> : '—',
              <Badge state={j.state} />,
              <div className="oc-actions">
                <button onClick={() => go('group-b', '', j.id)}>Nhóm B</button>
                <button onClick={() => go('score', '', j.id)}>Tính điểm</button>
              </div>,
            ]
          })}
        />
      </Panel>
    </>
  )
}

export function Rules({ project, admin, mutate, job, workers, measures }) {
  const [code, select] = useState('14.1')
  const [edit, set] = useState(null)
  const [pinned, pin] = useState(false)
  const rules = pinned && job ? job.rules : project.rules
  const f = bind(edit || {}, set)
  return (
    <Panel
      title="Phiên bản quy tắc pháp lý của dự án"
      sub="Nghề giữ nguyên phiên bản quy tắc tại thời điểm tạo để bảo toàn lịch sử pháp lý. Thay đổi chỉ áp dụng cho nghề mới hoặc nghề chưa nhập số liệu."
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
          onClick={() =>
            confirm('Áp dụng toàn bộ danh mục dự án cho ' + job.name + '?') &&
            mutate('applyRules', { projectRevision: project.revision })
          }
        >
          Đồng bộ danh mục dự án cho nghề đang chọn
        </button>
      )}
      <h4>{rules[code].name}</h4>
      <Scale r={rules[code]} />
      {admin && !pinned && (
        <div className="oc-actions">
          <button onClick={() => set({ ...rules[code], version: '' })}>Tạo phiên bản chỉ tiêu mới</button>
          <button onClick={() => set({ bands: Array(6).fill(''), type: 'number', method: 'Đối chiếu sáu mức điểm' })}>
            Thêm chỉ tiêu mới
          </button>
        </div>
      )}
      {edit && (
        <>
          <div className="oc-grid">
            {f('code', 'Mã · bắt đầu bằng số yếu tố')}
            {f('name', 'Tên chỉ tiêu')}
            {f('version', 'Phiên bản mới')}
            {f('unit', 'Đơn vị')}
            {f('type', 'Kiểu và công thức', { options: types, empty: null })}
            {f('condition', 'Điều kiện áp dụng')}
            {f('method', 'Phương pháp')}
            {f('legal', 'Căn cứ pháp lý')}
            {f('min', 'Đầu vào tối thiểu')}
            {f('max', 'Đầu vào tối đa')}
            {f('weight', 'Căn cứ tính bình quân theo phút (chỉ A tuyến tính)')}
            {f('note', 'Ghi chú')}
            {f('evidence', 'Yêu cầu ghi nguồn (để trống nếu tùy chọn)')}
            <Field
              label="Phạm vi được chọn (mỗi dòng một lựa chọn)"
              area
              value={(edit.options || []).join('\n')}
              onChange={v => set({ ...edit, options: v ? v.split('\n') : [] })}
            />
          </div>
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
          <button
            className="primary"
            onClick={async () => {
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
            Lưu quy tắc dự án
          </button>
        </>
      )}
    </Panel>
  )
}

const events = {
  clone: 'Sao chép cấu trúc dự án',
  projectMeta: 'Cập nhật lịch dự án',
  savePlan: 'Lưu phương án đánh giá',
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
  exposure: 'Thời gian tiếp xúc',
  deleteMeasure: 'Xóa bộ đo A',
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
      {log && (
        <>
          <button onClick={() => show(null)}>Đóng chi tiết</button>
          <pre>{JSON.stringify(log, null, 2)}</pre>
        </>
      )}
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
