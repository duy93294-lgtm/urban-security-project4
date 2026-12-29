import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileDown,
  FileText,
  Image as ImageIcon,
  Send,
  Star,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { api, mediaUrl } from '../api';
import { exportIncidentDoc, exportIncidentPdf } from '../exportReport';
import {
  AGENCY_META,
  DISPATCH_AGENCIES,
  DISPATCH_STATUS_META,
  INCIDENT_STATUS_META,
  MEDIA_STAGE_LABELS,
  SEVERITY_META,
  formatTime,
  parseDefaultAgencies,
} from '../constants';

export default function IncidentDetailPanel({
  incident,
  incidentTypes,
  units,
  users,
  currentUser,
  onClose,
  onRefresh,
  onNotify,
}) {
  const [tab, setTab] = useState('overview');
  const [dispatches, setDispatches] = useState([]);
  const [logs, setLogs] = useState([]);
  const [media, setMedia] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [busy, setBusy] = useState(false);

  // Dispatch batch form state
  const [selectedAgencies, setSelectedAgencies] = useState({});
  const [dispatchFormOpen, setDispatchFormOpen] = useState(false);

  // Media upload state
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadStage, setUploadStage] = useState('ON_SCENE');
  const [uploadCaption, setUploadCaption] = useState('');

  // Review state
  const [rating, setRating] = useState(5);
  const [speedRating, setSpeedRating] = useState(5);
  const [profRating, setProfRating] = useState(5);
  const [reviewDispatchId, setReviewDispatchId] = useState('');
  const [comment, setComment] = useState('');

  const isAdmin = currentUser?.roleCode === 'admin';

  async function loadDetails() {
    if (!incident) return;
    try {
      const [d, l, m, r] = await Promise.all([
        api.getDispatches({ incidentId: incident.id }),
        api.getIncidentLogs(incident.id),
        api.getMedia(incident.id),
        api.getReviews(incident.id),
      ]);
      setDispatches(d || []);
      setLogs(l || []);
      setMedia(m || []);
      setReviews(r || []);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  useEffect(() => {
    setTab('overview');
    setDispatchFormOpen(false);
    loadDetails();
  }, [incident?.id]);

  // Pre-fill recommended agencies from incidentType.defaultAgencies
  useEffect(() => {
    if (!incident) return;
    const type = incidentTypes.find((t) => t.id === incident.incidentTypeId);
    const defaults = parseDefaultAgencies(type?.defaultAgencies);
    const initial = {};
    DISPATCH_AGENCIES.forEach((ag) => {
      const matchingUnit = units.find((u) => u.agencyType === ag);
      const matchingUser = users.find(
        (u) => u.unitId === matchingUnit?.id && u.dutyStatus === 'AVAILABLE'
      );
      initial[ag] = {
        enabled: defaults.includes(ag),
        unitId: matchingUnit ? String(matchingUnit.id) : '',
        assigneeId: matchingUser ? String(matchingUser.id) : '',
        instruction: '',
      };
    });
    setSelectedAgencies(initial);
  }, [incident?.id, incidentTypes, units, users]);

  if (!incident) return null;

  async function runAction(fn, successMsg, { reloadDetails = true } = {}) {
    setBusy(true);
    try {
      await fn();
      onNotify(successMsg, 'success');
      await onRefresh();
      if (reloadDetails) await loadDetails();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDispatchSubmit(e) {
    e.preventDefault();
    const agencies = Object.entries(selectedAgencies)
      .filter(([, cfg]) => cfg.enabled)
      .map(([agencyType, cfg]) => ({
        agencyType,
        unitId: cfg.unitId ? Number(cfg.unitId) : null,
        assigneeId: cfg.assigneeId ? Number(cfg.assigneeId) : null,
        instruction: cfg.instruction.trim() || null,
      }));
    if (!agencies.length) {
      onNotify('Chọn ít nhất 1 lực lượng để điều phối.', 'error');
      return;
    }
    await runAction(async () => {
      await api.dispatchBatch({
        incidentId: incident.id,
        dispatchedById: currentUser.id,
        agencies,
      });
      setDispatchFormOpen(false);
    }, `Đã điều phối ${agencies.length} lực lượng.`);
  }

  async function handleMediaUpload(e) {
    e.preventDefault();
    if (!uploadFile || !currentUser?.id) return;
    await runAction(async () => {
      await api.uploadMedia({
        incidentId: incident.id,
        uploadedById: currentUser.id,
        stage: uploadStage,
        caption: uploadCaption.trim() || undefined,
        file: uploadFile,
      });
      setUploadFile(null);
      setUploadCaption('');
    }, 'Đã tải lên tệp hiện trường.');
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    if (!currentUser?.id) return;
    await runAction(async () => {
      await api.createReview({
        incidentId: incident.id,
        dispatchId: reviewDispatchId ? Number(reviewDispatchId) : null,
        reviewerId: currentUser.id,
        rating: Number(rating),
        responseSpeedRating: Number(speedRating),
        professionalismRating: Number(profRating),
        comment: comment.trim() || null,
      });
      setComment('');
    }, 'Đã gửi đánh giá chất lượng.');
  }

  const sevMeta = SEVERITY_META[incident.severity] || SEVERITY_META.MEDIUM;
  const stMeta = INCIDENT_STATUS_META[incident.status] || INCIDENT_STATUS_META.PENDING;

  async function handleExportDoc() {
    setBusy(true);
    try {
      await exportIncidentDoc(incident, dispatches, logs);
      onNotify(`Đã tải xuống biên bản ${incident.code}.docx`, 'success');
    } catch (err) {
      onNotify(`Không thể xuất Word: ${err.message}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleExportPdf() {
    setBusy(true);
    try {
      await exportIncidentPdf(incident, dispatches, logs);
      onNotify(`Đã tải xuống biên bản ${incident.code}.pdf`, 'success');
    } catch (err) {
      onNotify(`Không thể xuất PDF: ${err.message}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside
      aria-label="Chi tiết sự cố"
      className="flex h-full flex-col rounded-lg border border-slate-700 bg-[#1B2336]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-700 p-4 sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold tracking-wider text-emerald-400">
              {incident.code}
            </span>
            <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${sevMeta.badge}`}>
              {sevMeta.label}
            </span>
            <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${stMeta.badge}`}>
              {stMeta.label}
            </span>
          </div>
          <h3 className="mt-2 text-base leading-snug font-bold text-white sm:text-lg">{incident.title}</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            {incident.incidentTypeName} · {incident.address || 'Chưa rõ địa chỉ'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={busy}
            onClick={handleExportDoc}
            title="Xuất biên bản Word (.docx)"
            aria-label="Xuất biên bản Word (.docx)"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-600 bg-[#0F172A] px-2 text-[11px] font-semibold text-sky-300 hover:border-sky-400 disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>DOCX</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleExportPdf}
            title="Xuất biên bản PDF (.pdf)"
            aria-label="Xuất biên bản PDF (.pdf)"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-600 bg-[#0F172A] px-2 text-[11px] font-semibold text-red-300 hover:border-red-400 disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết sự cố"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-[#272F42] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex border-b border-slate-700 px-2 text-xs font-medium">
        {[
          { id: 'overview', label: `Tổng quan (${dispatches.length})` },
          { id: 'media', label: `Media (${media.length})` },
          { id: 'logs', label: `Nhật ký (${logs.length})` },
          { id: 'reviews', label: `Đánh giá (${reviews.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-2.5 py-2.5 transition ${
              tab === t.id
                ? 'border-[#22C55E] text-[#22C55E]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs sm:p-5">
        {tab === 'overview' && (
          <>
            {incident.description && (
              <p className="rounded-lg bg-[#0F172A] p-3.5 text-sm leading-relaxed text-slate-100">{incident.description}</p>
            )}

            <dl className="grid grid-cols-2 gap-3 rounded-lg bg-[#0F172A] p-3.5">
              <div>
                <dt className="text-[10.5px] tracking-wider text-slate-400 uppercase">Tọa độ</dt>
                <dd className="mt-0.5 font-mono text-xs font-medium text-slate-100">
                  {incident.lat}, {incident.lng}
                </dd>
              </div>
              <div>
                <dt className="text-[10.5px] tracking-wider text-slate-400 uppercase">Người báo</dt>
                <dd className="mt-0.5 text-xs font-semibold text-slate-100">{incident.reporterName || incident.source}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] tracking-wider text-slate-400 uppercase">Tạo lúc</dt>
                <dd className="mt-0.5 font-mono text-[11px] text-slate-300">{formatTime(incident.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] tracking-wider text-slate-400 uppercase">Xác minh bởi</dt>
                <dd className="mt-0.5 text-xs text-slate-200">{incident.verifiedByName || '—'}</dd>
              </div>
            </dl>

            {/* Admin Actions */}
            {isAdmin && (
              <div className="flex flex-wrap gap-1.5">
                {incident.status === 'PENDING' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          api.verifyIncident(incident.id, {
                            actorId: currentUser.id,
                            note: 'Đã xác minh từ Trung tâm điều hành',
                          }),
                        'Đã xác minh sự cố.'
                      )
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-md bg-sky-600 px-3 font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Xác minh
                  </button>
                )}

                {(incident.status === 'PENDING' || incident.status === 'VERIFIED') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          api.rejectIncident(incident.id, {
                            actorId: currentUser.id,
                            note: 'Báo cáo không hợp lệ / trùng lặp',
                          }),
                        'Đã từ chối sự cố.'
                      )
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-600 bg-[#272F42] px-3 font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-60"
                  >
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Từ chối
                  </button>
                )}

                {incident.status !== 'RESOLVED' && incident.status !== 'REJECTED' && (
                  <button
                    type="button"
                    onClick={() => setDispatchFormOpen((v) => !v)}
                    className="inline-flex h-9 items-center gap-1 rounded-md bg-[#22C55E] px-3 font-semibold text-[#0F172A] hover:opacity-90"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Điều phối lực lượng
                  </button>
                )}

                {(incident.status === 'VERIFIED' || incident.status === 'IN_PROGRESS') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          api.resolveIncident(incident.id, {
                            actorId: currentUser.id,
                            note: 'Hoàn tất xử lý và đóng hồ sơ',
                          }),
                        'Đã đóng sự cố (RESOLVED).'
                      )
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-md bg-emerald-700 px-3 font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
                  >
                    Đóng sự cố
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(`Xóa sự cố ${incident.code}?`)) return;
                    runAction(async () => {
                      await api.deleteIncident(incident.id);
                      onClose();
                    }, 'Đã xóa sự cố.', { reloadDetails: false });
                  }}
                  aria-label="Xóa sự cố"
                  className="ml-auto inline-flex h-9 items-center gap-1 rounded-md border border-red-500/40 bg-red-950/40 px-2.5 text-red-300 hover:bg-red-900/50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Multi-agency Dispatch Form */}
            {isAdmin && dispatchFormOpen && (
              <form
                onSubmit={handleDispatchSubmit}
                className="space-y-2.5 rounded-lg border border-emerald-500/40 bg-[#0F172A] p-3"
              >
                <p className="font-semibold text-emerald-300">
                  Điều phối đa lực lượng (gợi ý theo loại sự cố)
                </p>
                {DISPATCH_AGENCIES.map((ag) => {
                  const cfg = selectedAgencies[ag] || { enabled: false, unitId: '', assigneeId: '', instruction: '' };
                  const agUnits = units.filter((u) => u.agencyType === ag);
                  const agUsers = users.filter((u) =>
                    cfg.unitId ? String(u.unitId) === cfg.unitId : u.roleCode === ag.toLowerCase()
                  );
                  return (
                    <div key={ag} className="rounded border border-slate-700 bg-[#1B2336] p-2">
                      <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-100">
                        <input
                          type="checkbox"
                          checked={cfg.enabled}
                          onChange={(e) =>
                            setSelectedAgencies((prev) => ({
                              ...prev,
                              [ag]: { ...cfg, enabled: e.target.checked },
                            }))
                          }
                          className="h-4 w-4 accent-[#22C55E]"
                        />
                        {AGENCY_META[ag].label}
                      </label>
                      {cfg.enabled && (
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <select
                            value={cfg.unitId}
                            onChange={(e) =>
                              setSelectedAgencies((prev) => ({
                                ...prev,
                                [ag]: { ...cfg, unitId: e.target.value, assigneeId: '' },
                              }))
                            }
                            className="h-8 rounded border border-slate-600 bg-[#0F172A] px-2 text-slate-100"
                          >
                            <option value="">-- Chọn đơn vị --</option>
                            {agUnits.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={cfg.assigneeId}
                            onChange={(e) =>
                              setSelectedAgencies((prev) => ({
                                ...prev,
                                [ag]: { ...cfg, assigneeId: e.target.value },
                              }))
                            }
                            className="h-8 rounded border border-slate-600 bg-[#0F172A] px-2 text-slate-100"
                          >
                            <option value="">-- Chọn nhân sự --</option>
                            {agUsers.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.fullName} ({u.dutyStatus})
                              </option>
                            ))}
                          </select>
                          <input
                            value={cfg.instruction}
                            onChange={(e) =>
                              setSelectedAgencies((prev) => ({
                                ...prev,
                                [ag]: { ...cfg, instruction: e.target.value },
                              }))
                            }
                            placeholder="Chỉ thị điều phối..."
                            className="h-8 rounded border border-slate-600 bg-[#0F172A] px-2 text-slate-100 sm:col-span-2"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDispatchFormOpen(false)}
                    className="h-8 rounded border border-slate-600 px-3 text-slate-300"
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-8 rounded bg-[#22C55E] px-3 font-semibold text-[#0F172A]"
                  >
                    Phát lệnh điều phối
                  </button>
                </div>
              </form>
            )}

            {/* Dispatches list */}
            <div>
              <h4 className="mb-1.5 font-semibold text-slate-300">
                Lực lượng đã điều phối ({dispatches.length})
              </h4>
              {dispatches.length === 0 ? (
                <p className="rounded-md bg-[#0F172A] p-2.5 text-slate-400">
                  Chưa có lực lượng nào được điều phối.
                </p>
              ) : (
                <div className="space-y-2">
                  {dispatches.map((d) => {
                    const dm = DISPATCH_STATUS_META[d.status] || DISPATCH_STATUS_META.ASSIGNED;
                    const canUpdate = isAdmin || d.assigneeId === currentUser?.id;
                    return (
                      <div key={d.id} className="rounded-md border border-slate-700 bg-[#0F172A] p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-100">
                            {AGENCY_META[d.agencyType]?.label || d.agencyType}
                          </span>
                          <span className={`rounded border px-1.5 py-0.5 text-[11px] ${dm.badge}`}>
                            {dm.label}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-400">
                          {d.unitName || 'Chưa chọn đơn vị'}
                          {d.assigneeName ? ` · ${d.assigneeName}` : ''}
                        </p>
                        {d.instruction && <p className="mt-1 text-slate-300">Chỉ thị: {d.instruction}</p>}
                        {d.resultNote && (
                          <p className="mt-1 text-emerald-300">Kết quả: {d.resultNote}</p>
                        )}
                        {canUpdate && dm.next.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {dm.next.map((nextSt) => (
                              <button
                                key={nextSt}
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    () =>
                                      api.updateDispatchStatus(d.id, {
                                        status: nextSt,
                                        actorId: currentUser.id,
                                      }),
                                    `Cập nhật điều phối -> ${DISPATCH_STATUS_META[nextSt].label}`
                                  )
                                }
                                className={`h-7 rounded px-2 text-[11px] font-semibold ${
                                  nextSt === 'CANCELLED'
                                    ? 'border border-slate-600 text-slate-300 hover:bg-slate-700'
                                    : 'bg-[#22C55E] text-[#0F172A] hover:opacity-90'
                                }`}
                              >
                                → {DISPATCH_STATUS_META[nextSt].label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'media' && (
          <div className="space-y-3">
            <form onSubmit={handleMediaUpload} className="space-y-2 rounded-md bg-[#0F172A] p-2.5">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={uploadStage}
                  onChange={(e) => setUploadStage(e.target.value)}
                  className="h-9 rounded border border-slate-600 bg-[#1B2336] px-2 text-slate-100"
                >
                  {Object.entries(MEDIA_STAGE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <input
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Chú thích..."
                  className="h-9 rounded border border-slate-600 bg-[#1B2336] px-2 text-slate-100"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="flex-1 text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-[#272F42] file:px-2 file:py-1 file:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={!uploadFile || busy}
                  className="inline-flex h-8 items-center gap-1 rounded bg-[#22C55E] px-2.5 font-semibold text-[#0F172A] disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Tải lên
                </button>
              </div>
            </form>

            {media.length === 0 ? (
              <p className="py-6 text-center text-slate-400">Chưa có hình ảnh / video nào.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {media.map((m) => (
                  <div key={m.id} className="overflow-hidden rounded-md border border-slate-700 bg-[#0F172A]">
                    {m.mediaType === 'IMAGE' ? (
                      <a href={mediaUrl(m.fileUrl)} target="_blank" rel="noreferrer">
                        <img
                          src={mediaUrl(m.fileUrl)}
                          alt={m.caption || 'Ảnh hiện trường'}
                          className="h-28 w-full object-cover"
                        />
                      </a>
                    ) : (
                      <a
                        href={mediaUrl(m.fileUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-28 items-center justify-center bg-slate-900 text-slate-300"
                      >
                        <ImageIcon className="mr-1 h-4 w-4" aria-hidden="true" />
                        Mở video
                      </a>
                    )}
                    <div className="flex items-center justify-between gap-1 p-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-200">
                          {m.caption || MEDIA_STAGE_LABELS[m.stage] || m.stage}
                        </p>
                        <p className="text-[11px] text-slate-400">{m.uploadedByName}</p>
                      </div>
                      {(isAdmin || m.uploadedById === currentUser?.id) && (
                        <button
                          type="button"
                          onClick={() =>
                            runAction(() => api.deleteMedia(m.id), 'Đã xóa tệp media.')
                          }
                          aria-label="Xóa tệp media"
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'logs' && (
          <ol className="space-y-2">
            {logs.length === 0 ? (
              <p className="py-6 text-center text-slate-400">Chưa có nhật ký.</p>
            ) : (
              logs.map((l) => (
                <li key={l.id} className="rounded-md border border-slate-700/80 bg-[#0F172A] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-emerald-400">
                      {l.action}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatTime(l.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-200">{l.note}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Bởi: {l.actorName}</p>
                </li>
              ))
            )}
          </ol>
        )}

        {tab === 'reviews' && (
          <div className="space-y-3">
            {currentUser?.roleCode !== 'user' ? (
              <p className="rounded-md bg-[#0F172A] p-2.5 text-slate-400">
                Chỉ người dân mới có quyền gửi đánh giá chất lượng ứng cứu.
              </p>
            ) : incident.status === 'RESOLVED' ? (
              <form onSubmit={handleReviewSubmit} className="space-y-2 rounded-md bg-[#0F172A] p-2.5">
                <p className="font-semibold text-emerald-300">Gửi đánh giá chất lượng ứng cứu</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Tổng (1-5)', val: rating, set: setRating },
                    { label: 'Tốc độ', val: speedRating, set: setSpeedRating },
                    { label: 'Chuyên nghiệp', val: profRating, set: setProfRating },
                  ].map((f) => (
                    <label key={f.label} className="block">
                      <span className="text-[11px] text-slate-400">{f.label}</span>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        className="mt-0.5 h-8 w-full rounded border border-slate-600 bg-[#1B2336] px-2 text-slate-100"
                      />
                    </label>
                  ))}
                </div>
                {dispatches.length > 0 && (
                  <select
                    value={reviewDispatchId}
                    onChange={(e) => setReviewDispatchId(e.target.value)}
                    className="h-8 w-full rounded border border-slate-600 bg-[#1B2336] px-2 text-slate-100"
                  >
                    <option value="">Đánh giá chung toàn sự cố</option>
                    {dispatches.map((d) => (
                      <option key={d.id} value={d.id}>
                        {AGENCY_META[d.agencyType]?.label} — {d.unitName || `#${d.id}`}
                      </option>
                    ))}
                  </select>
                )}
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Nhận xét về lực lượng ứng cứu..."
                  className="w-full rounded border border-slate-600 bg-[#1B2336] p-2 text-slate-100"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-8 rounded bg-[#22C55E] px-3 font-semibold text-[#0F172A]"
                >
                  Gửi đánh giá
                </button>
              </form>
            ) : (
              <p className="rounded-md bg-[#0F172A] p-2.5 text-slate-400">
                Chỉ có thể đánh giá sau khi sự cố được đóng (RESOLVED).
              </p>
            )}

            {reviews.map((r) => (
              <div key={r.id} className="rounded-md border border-slate-700 bg-[#0F172A] p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">{r.reviewerName}</span>
                  <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {r.rating}/5
                  </span>
                </div>
                {r.unitName && <p className="text-[11px] text-slate-400">Đơn vị: {r.unitName}</p>}
                {r.comment && <p className="mt-1 text-slate-200">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
