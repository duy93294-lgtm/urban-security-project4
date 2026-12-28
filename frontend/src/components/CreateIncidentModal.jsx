import { useEffect, useState } from 'react';
import { MapPin, Upload, X } from 'lucide-react';
import { api } from '../api';

export default function CreateIncidentModal({
  open,
  onClose,
  incidentTypes,
  currentUser,
  pickedLocation,
  preset,
  onRequestMapPick,
  onCreated,
}) {
  const [incidentTypeId, setIncidentTypeId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('HIGH');
  const [source, setSource] = useState('USER_REPORT');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('10.7745');
  const [lng, setLng] = useState('106.7009');
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (incidentTypes.length && !incidentTypeId) {
      setIncidentTypeId(String(incidentTypes[0].id));
    }
  }, [incidentTypes, incidentTypeId]);

  useEffect(() => {
    if (pickedLocation) {
      setLat(String(pickedLocation.lat));
      setLng(String(pickedLocation.lng));
      if (pickedLocation.address) setAddress(pickedLocation.address);
    }
  }, [pickedLocation]);

  useEffect(() => {
    if (!open) return;
    if (preset) {
      if (preset.severity) setSeverity(preset.severity);
      if (preset.title) setTitle(preset.title);
      if (preset.address) setAddress(preset.address);
    } else {
      setTitle('');
      setDescription('');
      setSeverity('HIGH');
    }
  }, [open, preset]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const created = await api.createIncident({
        incidentTypeId: Number(incidentTypeId),
        source: currentUser?.roleCode === 'admin' ? source : 'USER_REPORT',
        reporterId: currentUser?.id ?? null,
        title: title.trim(),
        description: description.trim() || null,
        severity,
        address: address.trim() || null,
        lat: Number(lat),
        lng: Number(lng),
      });
      if (file && currentUser?.id) {
        await api.uploadMedia({
          incidentId: created.id,
          uploadedById: currentUser.id,
          stage: 'REPORT_EVIDENCE',
          caption: 'Ảnh bằng chứng ban đầu',
          file,
        });
      }
      setTitle('');
      setDescription('');
      setAddress('');
      setFile(null);
      onCreated(created);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-incident-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-600 bg-[#1B2336] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="create-incident-title" className="text-base font-bold text-slate-100">
            Báo cáo sự cố mới
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-[#272F42] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-md border border-red-500/50 bg-red-950/60 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-300">Loại sự cố *</span>
              <select
                required
                value={incidentTypeId}
                onChange={(e) => setIncidentTypeId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-600 bg-[#0F172A] px-2.5 text-slate-100"
              >
                {incidentTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs text-slate-300">Mức độ nghiêm trọng</span>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-600 bg-[#0F172A] px-2.5 text-slate-100"
              >
                <option value="LOW">Thấp (LOW)</option>
                <option value="MEDIUM">Trung bình (MEDIUM)</option>
                <option value="HIGH">Cao (HIGH)</option>
                <option value="CRITICAL">Khẩn cấp (CRITICAL)</option>
              </select>
            </label>
          </div>

          {currentUser?.roleCode === 'admin' && (
            <label className="block">
              <span className="mb-1 block text-xs text-slate-300">Nguồn tiếp nhận</span>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-600 bg-[#0F172A] px-2.5 text-slate-100"
              >
                <option value="USER_REPORT">Người dân báo cáo</option>
                <option value="HOTLINE_CALL">Tổng đài khẩn cấp (113/114/115)</option>
                <option value="ADMIN_MANUAL">Trung tâm tạo thủ công</option>
              </select>
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-xs text-slate-300">Tiêu đề sự cố *</span>
            <input
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Cháy nhỏ tại cửa hàng đường Lê Lợi"
              className="h-10 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 text-slate-100"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-300">Mô tả chi tiết</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tình hình hiện trường, số người bị ảnh hưởng..."
              className="w-full rounded-md border border-slate-600 bg-[#0F172A] p-2.5 text-slate-100"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-300">Địa chỉ</span>
            <input
              maxLength={255}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Số nhà, tên đường, phường, quận..."
              className="h-10 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 text-slate-100"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs text-slate-300">Vĩ độ (Lat) *</span>
              <input
                required
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 font-mono text-xs text-slate-100"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-slate-300">Kinh độ (Lng) *</span>
              <input
                required
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 font-mono text-xs text-slate-100"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={onRequestMapPick}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-emerald-500/50 bg-emerald-950/40 px-3 text-xs font-medium text-emerald-300 hover:bg-emerald-950/70"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Chọn tọa độ trực tiếp trên bản đồ
          </button>

          <label className="block">
            <span className="mb-1 block text-xs text-slate-300">
              Đính kèm ảnh/video hiện trường (tùy chọn)
            </span>
            <div className="flex items-center gap-2 rounded-md border border-dashed border-slate-600 bg-[#0F172A] p-2.5">
              <Upload className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                type="file"
                accept="image/*,video/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-[#272F42] file:px-2.5 file:py-1 file:text-xs file:text-slate-100"
              />
            </div>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-md border border-slate-600 px-4 text-xs font-medium text-slate-200 hover:bg-[#272F42]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-md bg-[#22C55E] px-4 text-xs font-semibold text-[#0F172A] hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? 'Đang gửi...' : 'Gửi báo cáo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
