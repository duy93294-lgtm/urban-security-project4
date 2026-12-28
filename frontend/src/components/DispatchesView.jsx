import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Upload } from 'lucide-react';
import { api } from '../api';
import {
  AGENCY_META,
  DISPATCH_STATUS_META,
  formatTime,
  isResponderRole,
} from '../constants';

export default function DispatchesView({ currentUser, realtimeTick, onOpenIncident, onNotify }) {
  const [dispatches, setDispatches] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [onlyMine, setOnlyMine] = useState(isResponderRole(currentUser?.roleCode));
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    setOnlyMine(isResponderRole(currentUser?.roleCode));
  }, [currentUser?.id, currentUser?.roleCode]);

  async function load() {
    try {
      const filters = {};
      if (onlyMine && currentUser?.id) filters.assigneeId = currentUser.id;
      else if (statusFilter) filters.status = statusFilter;
      const list = await api.getDispatches(filters);
      setDispatches(
        onlyMine && statusFilter ? list.filter((d) => d.status === statusFilter) : list
      );
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  useEffect(() => {
    load();
  }, [statusFilter, onlyMine, currentUser?.id, realtimeTick]);

  async function handleTransition(d, nextStatus) {
    setBusyId(d.id);
    try {
      const note = notes[d.id]?.trim() || null;
      await api.updateDispatchStatus(d.id, {
        status: nextStatus,
        actorId: currentUser.id,
        resultNote: nextStatus === 'COMPLETED' ? note : null,
        note,
      });
      onNotify(`Lệnh #${d.id} → ${DISPATCH_STATUS_META[nextStatus].label}`, 'success');
      await load();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickUpload(d, file) {
    if (!file || !currentUser?.id) return;
    setBusyId(d.id);
    try {
      await api.uploadMedia({
        incidentId: d.incidentId,
        dispatchId: d.id,
        uploadedById: currentUser.id,
        stage: d.status === 'COMPLETED' ? 'AFTER_RESOLVED' : 'ON_SCENE',
        caption: `Ảnh cập nhật lệnh #${d.id}`,
        file,
      });
      onNotify('Đã tải lên ảnh hiện trường.', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#1B2336] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc trạng thái điều phối"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-slate-600 bg-[#0F172A] px-3 text-xs text-slate-100"
          >
            <option value="">Tất cả trạng thái</option>
            {Object.entries(DISPATCH_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-slate-600 bg-[#0F172A] px-3 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(e) => setOnlyMine(e.target.checked)}
              className="h-4 w-4 accent-[#22C55E]"
            />
            Chỉ nhiệm vụ của tôi
          </label>
        </div>
        <span className="font-mono text-xs text-slate-400">
          Hiển thị: {dispatches.length} lệnh
        </span>
      </div>

      {dispatches.length === 0 ? (
        <div className="rounded-lg border border-slate-700 bg-[#1B2336] p-8 text-center text-sm text-slate-400">
          Không có lệnh điều phối nào phù hợp bộ lọc.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {dispatches.map((d) => {
            const meta = DISPATCH_STATUS_META[d.status] || DISPATCH_STATUS_META.ASSIGNED;
            const ag = AGENCY_META[d.agencyType] || { label: d.agencyType, color: '#94A3B8' };
            const canAct = currentUser?.roleCode === 'admin' || d.assigneeId === currentUser?.id;

            return (
              <article
                key={d.id}
                className="flex flex-col justify-between gap-3.5 rounded-xl border border-slate-700 bg-[#1B2336] p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenIncident(d.incidentId)}
                        className="inline-flex items-center gap-1 font-mono text-xs font-bold tracking-wide text-emerald-400 hover:underline"
                      >
                        {d.incidentCode}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="text-sm font-bold text-white">{ag.label}</span>
                    </div>
                    <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}>
                      {meta.label}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300">
                    Đơn vị: <strong className="text-slate-100">{d.unitName || '—'}</strong> · Phụ trách:{' '}
                    <strong className="text-slate-100">{d.assigneeName || 'Chưa gán'}</strong>
                  </p>
                  {d.instruction && (
                    <p className="rounded-lg bg-[#0F172A] px-3 py-2.5 text-sm leading-relaxed text-slate-100">
                      {d.instruction}
                    </p>
                  )}
                  {d.resultNote && (
                    <p className="text-xs font-medium text-emerald-300">Kết quả: {d.resultNote}</p>
                  )}
                  <p className="font-mono text-[11px] text-slate-400">
                    Giao lúc: {formatTime(d.assignedAt)}
                    {d.arrivedAt ? ` · Tới hiện trường: ${formatTime(d.arrivedAt)}` : ''}
                    {d.completedAt ? ` · Xong: ${formatTime(d.completedAt)}` : ''}
                  </p>
                </div>

                {canAct && (
                  <div className="space-y-2 border-t border-slate-700/80 pt-2.5">
                    {meta.next.length > 0 && (
                      <>
                        <input
                          value={notes[d.id] || ''}
                          onChange={(e) => setNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                          placeholder="Ghi chú tiến độ / kết quả xử lý..."
                          className="h-9 w-full rounded border border-slate-600 bg-[#0F172A] px-2.5 text-xs text-slate-100"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {meta.next.map((nextSt) => (
                            <button
                              key={nextSt}
                              type="button"
                              disabled={busyId === d.id}
                              onClick={() => handleTransition(d, nextSt)}
                              className={`inline-flex h-9 items-center gap-1 rounded px-3 text-xs font-semibold ${
                                nextSt === 'CANCELLED'
                                  ? 'border border-slate-600 text-slate-300 hover:bg-slate-700'
                                  : 'bg-[#22C55E] text-[#0F172A] hover:opacity-90'
                              }`}
                            >
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              {DISPATCH_STATUS_META[nextSt].label}
                            </button>
                          ))}
                          <label className="ml-auto inline-flex h-9 cursor-pointer items-center gap-1 rounded border border-slate-600 bg-[#272F42] px-2.5 text-xs text-slate-200 hover:border-slate-400">
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            Ảnh hiện trường
                            <input
                              type="file"
                              accept="image/*,video/*"
                              className="hidden"
                              onChange={(e) => handleQuickUpload(d, e.target.files?.[0])}
                            />
                          </label>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
