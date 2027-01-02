import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Badge, Panel, Table, fmt, when } from './ui'

const statusLabels = {
  submitted: 'Chờ soát xét',
  reviewed: 'Chờ phê duyệt',
  returned: 'Cần bổ sung',
  approved: 'Đã duyệt',
  rejected: 'Đã từ chối',
}

const scopeLabels = {
  case: 'Riêng hồ sơ',
  rule: 'Quy tắc chung',
}

export default function QualityAudit({ request, go, openIssue, initialView = 'reconciliation' }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [view, setView] = useState(initialView)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    setView(initialView)
  }, [initialView])

  const load = useCallback(async () => {
    setLoading(true)
    setErr('')
    try {
      const res = await request('projectQuality')
      setData(res)
    } catch (e) {
      setErr(e.message || 'Không thể tải dữ liệu đối chiếu chất lượng dự án.')
    } finally {
      setLoading(false)
    }
  }, [request])

  useEffect(() => {
    load()
  }, [load])

  const filteredRec = useMemo(() => {
    if (!data?.reconciliation) return []
    const q = query.trim().toLowerCase()
    return data.reconciliation.filter(row => {
      if (filter === 'blocked' && !row.blockers.length) return false
      if (filter === 'different' && !row.differences.length) return false
      if (filter === 'evidence' && !row.findings?.length) return false
      if (filter === 'legacy' && row.provenance !== 'unknown') return false
      if (filter === 'gap' && row.unresolvedIssues.length === 0) return false
      if (filter === 'dup' && !row.duplicateFactor) return false
      if (filter === 'summary' && row.provenance !== 'summary') return false
      if (filter === 'adjusted' && row.adjustedLines === 0) return false
      if (!q) return true
      return (
        row.name.toLowerCase().includes(q) ||
        row.site.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q) || String(row.reference?.sheet ?? '').includes(q)
      )
    })
  }, [data, filter, query])

  if (loading && !data) {
    return <Panel title="Đối chiếu & Chất lượng dự án"><p>Đang tổng hợp dữ liệu kiểm tra toàn dự án...</p></Panel>
  }
  if (err) {
    return (
      <Panel title="Đối chiếu & Chất lượng dự án" action={<button type="button" onClick={load}><RefreshCw size={14} /> Thử lại</button>}>
        <p className="oc-error">{err}</p>
      </Panel>
    )
  }
  if (!data) return null

  const c = data.counts

  return (
    <>
      <Panel
        title="Cổng kiểm tra chất lượng & Đối chiếu toàn dự án"
        sub="Kiểm tra tự động tính đầy đủ, khoảng điểm thập phân (GAP), trùng chỉ tiêu chính, nguồn gốc số đo và tính đại diện theo nhóm nghề trước khi phát hành báo cáo."
        action={
          <div className="oc-actions">
            <Badge state={data.readyForRelease ? 'approved' : 'draft'}>
              {data.readyForRelease ? 'Đủ điều kiện phát hành' : 'Chưa đủ điều kiện phát hành'}
            </Badge>
            <button type="button" disabled={loading} onClick={load}>
              <RefreshCw size={14} /> Làm mới
            </button>
          </div>
        }
      >
        <div className="oc-stats">
          <div><strong>{c.total}</strong>Tổng số hồ sơ</div>
          <div className={c.approved === c.total && c.total > 0 ? 'ok' : ''}><strong>{c.approved}</strong>Đã phê duyệt</div>
          <div className={c.pendingExpertGap > 0 ? 'warn' : 'ok'}><strong>{c.pendingExpertGap}</strong>Chờ duyệt GAP</div>
          <div className={c.duplicateFactor > 0 ? 'warn' : 'ok'}><strong>{c.duplicateFactor}</strong>Trùng yếu tố chính</div>
          <div><strong>{c.summaryProvenanceJobs}</strong>Nguồn tổng hợp</div>
          <div><strong>{c.singleWorkerJobs}</strong>Hồ sơ quy mô N = 1</div>
        </div>

        <nav aria-label="Chế độ xem chất lượng" style={{ marginTop: 12 }}>
          {[
            ['reconciliation', `Đối chiếu hồ sơ (${data.reconciliation.length})`],
            ['groups', `Nhóm nghề & Đại diện (${data.occupationGroups.length})`],
            ['audit', `Nhật ký giải trình điểm (${data.expertAuditLog.length})`],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-current={view === k ? 'page' : undefined}
              onClick={() => setView(k)}
            >
              {label}
            </button>
          ))}
        </nav>
      </Panel>

      {view === 'reconciliation' && (
        <Panel
          title="Bảng đối chiếu từng hồ sơ & từng dòng chỉ tiêu"
          sub="Hiển thị trạng thái tính điểm, nguồn gốc số liệu và nguyên nhân sai khác / bị chặn của từng hồ sơ trong dự án."
        >
          <div className="oc-actions" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
            {[
              ['all', 'Tất cả'],
              ['blocked', `Chưa thể phát hành (${c.blocked})`],
              ['different', `Lệch báo cáo gốc (${c.referenceMismatch})`],
              ['evidence', `Cần đối chiếu số liệu (${c.evidenceWarnings ?? 0})`],
              ['legacy', `Nguồn cũ cần kiểm tra (${c.legacy})`],
              ['gap', `Khoảng điểm GAP (${c.pendingExpertGap})`],
              ['dup', `Trùng yếu tố (${c.duplicateFactor})`],
              ['summary', `Nguồn tổng hợp (${c.summaryProvenanceJobs})`],
              ['adjusted', 'Có điều chỉnh chuyên môn'],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={filter === k ? 'primary' : ''}
                onClick={() => setFilter(k)}
              >
                {label}
              </button>
            ))}
            <input
              type="search"
              placeholder="Lọc theo tên nghề, vị trí hoặc số phiếu..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              style={{ minWidth: 240 }}
            />
          </div>

          <Table
            heads={['Hồ sơ / Vị trí', 'Trạng thái', 'Kết quả', 'Nguồn đo', 'Nguyên nhân / Cảnh báo', 'Chi tiết từng dòng', 'Mở']}
            empty="Không có hồ sơ phù hợp bộ lọc."
            size={20}
            rows={filteredRec.map(r => () => [
              <span><b>{r.name}</b><br /><small>{r.site} · N={r.population} ({r.workerCount} NLĐ)</small></span>,
              <Badge state={r.state} />,
              r.level ? `${r.sum}/${r.counted} · X=${fmt(r.mean)} · Loại ${r.level}` : 'Chưa xếp loại',
              <span>
                <Badge state={r.provenance === 'field' ? 'ok' : 'draft'}>
                  {{summary: 'Có nguồn tổng hợp', field: 'Đo thực địa', unknown: 'Chưa rõ nguồn', empty: 'Chưa có dữ liệu'}[r.provenance]}
                </Badge>
                {r.reference && <div>Phiếu gốc {r.reference.sheet} · {r.reference.sum}/{r.reference.counted} · {r.reference.level}</div>}
              </span>,
              <div>
                {r.blockers.map((reason, idx) => <div key={idx} className="oc-error">{reason}</div>)}
                {r.differences.map(({code, word, engine}) => (
                  <div className="oc-error" key={code}>
                    <b>{code}</b> · Gốc {word ? `${word.base} − ${word.minus} = ${word.score}` : 'không chọn'}
                    {' · '}Phần mềm {engine ? `${engine.base} − ${engine.minus} = ${engine.score}` : 'không chọn'}
                  </div>
                ))}
                {r.reference && !r.differences.length && <div>{r.errorCount || !r.level ? 'Chưa đủ dữ liệu đối chiếu' : 'Điểm từng dòng khớp báo cáo gốc'}</div>}
                {r.reference && !r.reference.evidence && <div>Phiếu cũ thiếu dữ liệu đối chiếu biên bản.</div>}
                {!r.blockers.length && <div>Đã duyệt</div>}
                {r.warnings.length > 0 && <details open={!!r.reference?.warning || !!r.findings?.length}>
                  <summary>{r.warnings.length} cảnh báo</summary>
                  {r.warnings.map((w, i) => <div key={i}>{w}</div>)}
                </details>}
              </div>,
              <details>
                <summary>{r.lines.length} chỉ tiêu</summary>
                {r.lines.map((l, idx) => (
                  <div key={idx} style={{ fontSize: 12, marginBottom: 4 }}>
                    <b>{l.code}</b> (YT {l.factor}, nhóm {l.group}): {l.excluded ? 'Loại khỏi TB' : `${l.score} điểm`}
                    {l.minus > 0 ? ` (gốc ${l.base} − ${l.minus})` : ''}
                    {l.expertAdjusted && ' · [Duyệt chuyên môn]'}
                    {l.sourceMode === 'summary' && ' · [Tổng hợp]'}
                    {l.sourceMode === 'unknown' && ' · [Cần xác minh nguồn]'}
                    {r.reference && <small> · Gốc {r.reference.rows[l.code]?.score ?? 'không chọn'}</small>}
                    <br />
                    <small>{l.formula}</small>
                  </div>
                ))}
              </details>,
              <button
                type="button"
                onClick={() => {
                  if (r.unresolvedIssues.length > 0 && openIssue) {
                    openIssue({ tab: 'review', view: 'expert', job: r.jobId })
                  } else if (r.duplicateFactor) {
                    go('plan', '', r.jobId)
                  } else {
                    go('score', '', r.jobId)
                  }
                }}
              >
                Mở hồ sơ
              </button>,
            ])}
          />
        </Panel>
      )}

      {view === 'groups' && (
        <Panel
          title="Quản lý theo nhóm nghề, vị trí và quy mô lao động"
          sub="Gom nhóm các hồ sơ cùng nhà máy, bộ phận và tên nghề để kiểm soát tính đại diện theo Điều 4 Thông tư 03/2025/TT-BLĐTBXH."
        >
          <Table
            heads={['Nghề / Công việc', 'Bộ phận / Nhà máy', 'Số hồ sơ', 'NLĐ khảo sát', 'Tổng quy mô N', 'Phân bố loại', 'Cảnh báo đại diện']}
            empty="Chưa có dữ liệu nhóm nghề."
            size={25}
            rows={data.occupationGroups.map(g => () => {
              const dist = Object.entries(g.levels)
                .filter(([, n]) => n > 0)
                .map(([lv, n]) => `Loại ${lv}: ${n}`)
                .join(' · ')
              return [
                <b>{g.name}</b>,
                `${g.department} · ${g.factory}`,
                `${g.jobCount} (${g.approvedCount} duyệt · ${g.draftCount} nháp)`,
                g.workerCount,
                g.populationTotal,
                dist || 'Chưa xếp loại',
                g.singleWorkerJobCount > 1
                  ? <span className="oc-error">Đang tách thành {g.singleWorkerJobCount} hồ sơ lẻ N = 1; nên gộp về 1 hồ sơ nghề đại diện khi phát hành.</span>
                  : g.singleWorkerJobCount === 1
                    ? <small>Quy mô N = 1</small>
                    : <Badge state="ok">Đạt cấu trúc nhóm</Badge>,
              ]
            })}
          />
        </Panel>
      )}

      {view === 'audit' && (
        <>
          <Panel
            title="Nhật ký giải trình điều chỉnh điểm chuyên môn (toàn dự án)"
            sub="Lưu vết đầy đủ mọi đề xuất, soát xét và phê duyệt điều chỉnh điểm cho các trường hợp khoảng trống (GAP) hoặc chồng lấn (OVERLAP)."
          >
            <Table
              heads={['Hồ sơ / Vị trí', 'Chỉ tiêu & Giá trị', 'Phạm vi', 'Trạng thái', 'Điểm', 'Người thực hiện', 'Thời điểm', 'Căn cứ & Giải trình']}
              empty="Chưa có quyết định điều chỉnh điểm chuyên môn nào trong dự án này."
              size={20}
              rows={data.expertAuditLog.map(e => () => [
                <span><b>{e.jobName}</b><br /><small>{e.site}</small></span>,
                `${e.code} · ${String(e.value ?? '').replace('.', ',')} ${e.unit} (${e.bandStatus})`,
                scopeLabels[e.scope] || e.scope,
                statusLabels[e.status] || e.status,
                e.score != null ? <b>{e.score}</b> : '—',
                e.by,
                when(e.at),
                [e.basis, e.note].filter(Boolean).join(' · ') || '—',
              ])}
            />
          </Panel>

          <Panel
            title="Quy tắc chung toàn hệ thống đã ban hành"
            sub="Các quy tắc xử lý khoảng điểm đã được phê duyệt áp dụng cho hồ sơ mới."
          >
            <Table
              heads={['Chỉ tiêu & Giá trị', 'Phiên bản', 'Hiệu lực từ', 'Điểm', 'Người duyệt', 'Căn cứ']}
              empty="Chưa có quy tắc chung nào được ban hành."
              size={15}
              rows={(data.globalExpertRules || []).map(r => () => [
                `${r.code} · ${String(r.value ?? '').replace('.', ',')} ${r.unit || ''}`,
                `${r.catalogVersion || ''} · v${r.version || 1}`,
                r.effective || '—',
                <b>{r.score}</b>,
                `${r.by || ''} · ${when(r.at)}`,
                r.basis || '—',
              ])}
            />
          </Panel>
        </>
      )}
    </>
  )
}
