import { useEffect, useState } from 'react';
import { MapPin, Upload, X } from 'lucide-react';
import { api } from '../api';
import { isAdminOrDispatcher } from '../constants';

export const EMPTY_INCIDENT_DRAFT = {
  incidentTypeId: '',
  title: '',
  description: '',
  severity: 'HIGH',
  source: 'USER_REPORT',
  address: '',
  lat: '10.7745',
  lng: '106.7009',
  file: null,
};

export default function CreateIncidentModal({
  open,
  onClose,
  onCancel,
  incidentTypes,
  currentUser,
  draft,
  onDraftChange,
  onRequestMapPick,
  onCreated,
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (incidentTypes.length && !draft.incidentTypeId) {
      onDraftChange({ incidentTypeId: String(incidentTypes[0].id) });
    }
  }, [incidentTypes, draft.incidentTypeId, onDraftChange]);

  if (!open) return null;

  const setField = (patch) => onDraftChange(patch);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await api.createIncident({
        incidentTypeId: Number(draft.incidentTypeId || incidentTypes[0]?.id),
        source: isAdminOrDispatcher(currentUser?.roleCode) ? draft.source : 'USER_REPORT',
        reporterId: currentUser?.id ?? null,
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        severity: draft.severity,
        address: draft.address.trim() || null,
        lat: Number(draft.lat),
        lng: Number(draft.lng),
      });
      if (draft.file && currentUser?.id) {
        await api.uploadMedia({
          incidentId: created.id,
          uploadedById: currentUser.id,
          stage: 'REPORT_EVIDENCE',
          caption: 'Ảnh bằng chứng ban đầu',
          file: draft.file,
        });
      }
      onCreated(created);
      onCancel();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-incident-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="create-incident-title" className="text-base font-bold text-slate-900">
              Báo cáo sự cố mới
            </h2>
            <p className="text-[11px] text-slate-500">
              Dữ liệu nhập được giữ nguyên tự động khi chuyển sang chọn tọa độ trên bản đồ.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Loại sự cố *</span>
              <select
                required
                value={draft.incidentTypeId}
                onChange={(e) => setField({ incidentTypeId: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
              >
                {incidentTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Mức độ nghiêm trọng</span>
              <select
                value={draft.severity}
                onChange={(e) => setField({ severity: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
              >
                <option value="LOW">Thấp (LOW)</option>
                <option value="MEDIUM">Trung bình (MEDIUM)</option>
                <option value="HIGH">Cao (HIGH)</option>
                <option value="CRITICAL">Khẩn cấp (CRITICAL)</option>
              </select>
            </label>
          </div>

          {isAdminOrDispatcher(currentUser?.roleCode) && (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Nguồn tiếp nhận</span>
              <select
                value={draft.source}
                onChange={(e) => setField({ source: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
              >
                <option value="USER_REPORT">Người dân báo cáo</option>
                <option value="HOTLINE_CALL">Tổng đài khẩn cấp (113/114/115)</option>
                <option value="ADMIN_MANUAL">Trung tâm tạo thủ công</option>
              </select>
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Tiêu đề sự cố *</span>
            <input
              required
              maxLength={200}
              value={draft.title}
              onChange={(e) => setField({ title: e.target.value })}
              placeholder="VD: Cháy nhỏ tại cửa hàng đường Lê Lợi"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-900"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Mô tả chi tiết</span>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) => setField({ description: e.target.value })}
              placeholder="Tình hình hiện trường, số người bị ảnh hưởng..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">Địa chỉ</span>
            <input
              maxLength={255}
              value={draft.address}
              onChange={(e) => setField({ address: e.target.value })}
              placeholder="Số nhà, tên đường, phường, quận..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-900"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Vĩ độ (Lat) *</span>
              <input
                required
                type="number"
                step="any"
                value={draft.lat}
                onChange={(e) => setField({ lat: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Kinh độ (Lng) *</span>
              <input
                required
                type="number"
                step="any"
                value={draft.lng}
                onChange={(e) => setField({ lng: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={onRequestMapPick}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Chọn tọa độ trực tiếp trên bản đồ
          </button>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-600">
              Đính kèm ảnh/video hiện trường (tùy chọn)
            </span>
            <div className="flex flex-col gap-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-2.5">
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <input
                  key={draft.file ? draft.file.name : 'empty-file'}
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => setField({ file: e.target.files?.[0] || null })}
                  className="w-full text-xs text-slate-600 file:mr-2 file:rounded file:border-0 file:bg-slate-200 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-slate-900"
                />
              </div>
              {draft.file && (
                <p className="text-[11px] font-medium text-emerald-700">
                  Đã chọn tệp: {draft.file.name}
                </p>
              )}
            </div>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Hủy & Xóa nháp
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? 'Đang gửi...' : 'Gửi báo cáo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
