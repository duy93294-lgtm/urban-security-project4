import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, ExternalLink, Upload } from 'lucide-react';
import { api } from '../api';
import {
  AGENCY_META,
  DISPATCH_STATUS_META,
  DISPATCH_STATUS_STEPS,
  formatTime,
  hasPermission,
  isResponderRole,
} from '../constants';

export default function DispatchesView({ currentUser, realtimeTick, onOpenIncident, onNotify }) {
  const [dispatches, setDispatches] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [onlyMine, setOnlyMine] = useState(isResponderRole(currentUser?.roleCode));
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  const isAdmin = currentUser?.roleCode === 'admin';
  const canDispatchManage = hasPermission(currentUser, 'DISPATCH_MANAGE');
  const canAcceptTask = hasPermission(currentUser, 'TASK_ACCEPT');
  const canUpdateStatus = hasPermission(currentUser, 'STATUS_UPDATE');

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
        resultNote: nextStatus === 'COMPLETED' || nextStatus === 'NEED_SUPPORT' ? note : null,
        note,
      });
      onNotify(`Lệnh #${d.id} → ${DISPATCH_STATUS_META[nextStatus].label}`, 'success');
      setNotes((prev) => ({ ...prev, [d.id]: '' }));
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc trạng thái điều phối"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900"
          >
            <option value="">Tất cả trạng thái (7 bước)</option>
            {Object.entries(DISPATCH_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>

          {canDispatchManage && (
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={onlyMine}
                onChange={(e) => setOnlyMine(e.target.checked)}
                className="h-4 w-4 accent-brand-500"
              />
              Chỉ nhiệm vụ của tôi
            </label>
          )}
        </div>
        <span className="font-mono text-xs font-semibold text-slate-500">
          Hiển thị: {dispatches.length} nhiệm vụ
        </span>
      </div>

      {dispatches.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-xs">
          Không có lệnh điều phối nào phù hợp bộ lọc.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {dispatches.map((d) => {
            const meta = DISPATCH_STATUS_META[d.status] || DISPATCH_STATUS_META.ASSIGNED;
            const ag = AGENCY_META[d.agencyType] || { label: d.agencyType, color: '#8E96C0' };
            const canAct =
              isAdmin ||
              canDispatchManage ||
              d.assigneeId === currentUser?.id ||
              (!d.assigneeId && d.unitId && d.unitId === currentUser?.unitId);
            const allowedNext = (meta.next || []).filter((nextSt) => {
              if (isAdmin || canDispatchManage) return true;
              if (nextSt === 'ACCEPTED') return canAcceptTask;
              return canUpdateStatus;
            });
            const currentStepIndex = DISPATCH_STATUS_STEPS.indexOf(d.status);

            return (
              <article
                key={d.id}
                className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-5 shadow-xs ${
                  d.status === 'NEED_SUPPORT' ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenIncident(d.incidentId)}
                        className="inline-flex items-center gap-1 font-mono text-xs font-bold tracking-wide text-brand-600 hover:underline"
                      >
                        {d.incidentCode}
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="text-sm font-bold text-slate-900">{ag.label}</span>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                      {meta.label}
                    </span>
                  </div>

                  {/* 6-Step Visual Progress Stepper */}
                  {d.status !== 'CANCELLED' && (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-6 gap-1">
                        {DISPATCH_STATUS_STEPS.map((stepCode, idx) => {
                          const completed = currentStepIndex >= idx && currentStepIndex !== -1;
                          const isCurrent = d.status === stepCode && d.status !== 'COMPLETED';
                          return (
                            <div
                              key={stepCode}
                              title={DISPATCH_STATUS_META[stepCode].label}
                              className={`h-2 rounded-full transition ${
                                d.status === 'NEED_SUPPORT' && idx <= 4
                                  ? 'bg-rose-400'
                                  : isCurrent
                                    ? 'bg-amber-500'
                                    : completed
                                      ? 'bg-emerald-500'
                                      : 'bg-slate-200'
                              }`}
                            />
                          );
                        })}
                      </div>
                      <div className="grid grid-cols-6 gap-1 text-center text-[10px] font-medium text-slate-500">
                        <span>1. Chờ nhận</span>
                        <span>2. Tiếp nhận</span>
                        <span>3. Di chuyển</span>
                        <span>4. Đến nơi</span>
                        <span>5. Xử lý</span>
                        <span>6. Hoàn tất</span>
                      </div>
                    </div>
                  )}

                  {d.status === 'NEED_SUPPORT' && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Nhân viên đã báo Không thể xử lý / Cần hỗ trợ — đã gửi cảnh báo khẩn cho Admin.</span>
                    </div>
                  )}

                  <p className="text-xs text-slate-600">
                    Đơn vị: <strong className="text-slate-900">{d.unitName || '—'}</strong> · Phụ trách:{' '}
                    <strong className="text-slate-900">
                      {d.assigneeName || (d.unitName ? 'Cả đơn vị (chờ tiếp nhận)' : 'Chưa gán')}
                    </strong>
                  </p>
                  {d.instruction && (
                    <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm leading-relaxed text-slate-900">
                      {d.instruction}
                    </p>
                  )}
                  {d.resultNote && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ghi chú / Kết quả: {d.resultNote}
                    </p>
                  )}
                  <p className="font-mono text-[11px] text-slate-500">
                    Giao lúc: {formatTime(d.assignedAt)}
                    {d.acceptedAt ? ` · Tiếp nhận: ${formatTime(d.acceptedAt)}` : ''}
                    {d.arrivedAt ? ` · Đến nơi: ${formatTime(d.arrivedAt)}` : ''}
                    {d.completedAt ? ` · Hoàn thành: ${formatTime(d.completedAt)}` : ''}
                  </p>
                </div>

                {canAct && allowedNext.length > 0 && (
                  <div className="space-y-2.5 border-t border-slate-100 pt-3">
                    <input
                      value={notes[d.id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [d.id]: e.target.value }))}
                      placeholder="Nhập ghi chú tiến độ, lý do cần hỗ trợ hoặc kết quả xử lý..."
                      className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {allowedNext.map((nextSt) => {
                        const isPrimary = nextSt === meta.primaryNext;
                        const isSupport = nextSt === 'NEED_SUPPORT';
                        const isCancel = nextSt === 'CANCELLED';
                        return (
                          <button
                            key={nextSt}
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleTransition(d, nextSt)}
                            className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition disabled:opacity-50 ${
                              isPrimary
                                ? 'bg-brand-500 text-white shadow-xs hover:opacity-90'
                                : isSupport
                                  ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  : isCancel
                                    ? 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                                    : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {isSupport ? (
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {DISPATCH_STATUS_META[nextSt].label}
                          </button>
                        );
                      })}

                      <label className="ml-auto inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-slate-400">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Ảnh hiện trường
                        <input
                          type="file"
                          accept="image/*,video/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleQuickUpload(d, f);
                          }}
                        />
                      </label>
                    </div>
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
