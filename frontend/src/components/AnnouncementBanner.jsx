import { useEffect, useState } from 'react';
import { Megaphone, Power, Settings2, Trash2, X } from 'lucide-react';
import { api } from '../api';
import { formatTime } from '../constants';

const LEVEL_STYLES = {
  CRITICAL: {
    bar: 'border-b border-red-500/60 bg-red-950/95 text-red-100',
    pill: 'bg-red-500 text-white',
    label: 'KHẨN CẤP',
  },
  WARNING: {
    bar: 'border-b border-amber-500/60 bg-amber-950/95 text-amber-100',
    pill: 'bg-amber-400 text-slate-950',
    label: 'CẢNH BÁO',
  },
  INFO: {
    bar: 'border-b border-sky-500/60 bg-sky-950/95 text-sky-100',
    pill: 'bg-sky-400 text-slate-950',
    label: 'THÔNG BÁO',
  },
};

export function AnnouncementTicker({ announcement, isAdmin, onOpenManager }) {
  if (!announcement || !announcement.message) return null;
  const style = LEVEL_STYLES[announcement.level] || LEVEL_STYLES.CRITICAL;

  return (
    <div
      role="region"
      aria-label="Thông báo toàn hệ thống"
      className={`relative z-50 flex h-11 w-full items-center overflow-hidden ${style.bar}`}
    >
      <div className="z-10 flex h-full shrink-0 items-center gap-2 bg-black/40 px-3.5 text-xs font-bold tracking-wider">
        <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className={`rounded px-2 py-0.5 font-mono text-[10px] ${style.pill}`}>
          {style.label}
        </span>
      </div>

      <div className="marquee-ltr-wrap relative flex-1 overflow-hidden">
        <div className="marquee-ltr-track text-sm font-semibold tracking-wide">
          {announcement.message}
        </div>
      </div>

      {isAdmin && (
        <button
          type="button"
          onClick={onOpenManager}
          aria-label="Quản lý thông báo lớn"
          className="z-10 inline-flex h-full shrink-0 items-center gap-1 bg-black/40 px-3 text-[11px] font-semibold text-white/90 hover:bg-black/60"
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Sửa thông báo</span>
        </button>
      )}
    </div>
  );
}

export function AnnouncementManagerModal({ open, onClose, onChanged, onNotify }) {
  const [list, setList] = useState([]);
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState('CRITICAL');
  const [busy, setBusy] = useState(false);

  async function loadList() {
    try {
      const data = await api.getAnnouncements();
      setList(data || []);
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  useEffect(() => {
    if (open) loadList();
  }, [open]);

  if (!open) return null;

  async function handlePublish(e) {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    try {
      await api.createAnnouncement({ message: message.trim(), level, isActive: true });
      setMessage('');
      onNotify('Đã phát thông báo chạy đầu trang toàn hệ thống.', 'success');
      await loadList();
      await onChanged();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(item) {
    setBusy(true);
    try {
      await api.toggleAnnouncement(item.id, !item.isActive);
      onNotify(item.isActive ? 'Đã tắt thông báo.' : 'Đã bật thông báo.', 'success');
      await loadList();
      await onChanged();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    if (!window.confirm('Xóa thông báo này?')) return;
    setBusy(true);
    try {
      await api.deleteAnnouncement(item.id);
      onNotify('Đã xóa thông báo.', 'success');
      await loadList();
      await onChanged();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="announce-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-600 bg-[#111827] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
            <h2 id="announce-modal-title" className="text-sm font-bold text-slate-100">
              Thông báo lớn chạy đầu trang (Toàn hệ thống)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng quản lý thông báo"
            className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handlePublish} className="space-y-3 text-xs">
          <label className="block">
            <span className="mb-1 block text-slate-300">Nội dung dòng thông báo đặc biệt *</span>
            <textarea
              required
              rows={2}
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="VD: CẢNH BÁO: Tuyến đường Lê Lợi đang phong tỏa phục vụ chữa cháy, đề nghị người dân chọn lộ trình khác..."
              className="w-full rounded-md border border-slate-600 bg-[#070B16] p-2.5 text-slate-100"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              aria-label="Mức độ thông báo"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="h-9 rounded-md border border-slate-600 bg-[#070B16] px-2.5 text-xs text-slate-100"
            >
              <option value="CRITICAL">Khẩn cấp (Nền đỏ)</option>
              <option value="WARNING">Cảnh báo (Nền vàng cam)</option>
              <option value="INFO">Thông báo chung (Nền xanh)</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#22C55E] px-4 font-semibold text-[#0F172A] hover:opacity-90 disabled:opacity-50"
            >
              <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
              Phát thông báo ngay
            </button>
          </div>
        </form>

        <div className="mt-5 space-y-2 border-t border-slate-700 pt-4 text-xs">
          <p className="font-semibold text-slate-300">Lịch sử thông báo ({list.length})</p>
          {list.length === 0 ? (
            <p className="text-slate-400">Chưa có thông báo nào.</p>
          ) : (
            list.map((item) => {
              const st = LEVEL_STYLES[item.level] || LEVEL_STYLES.CRITICAL;
              return (
                <div
                  key={item.id}
                  className={`rounded-lg border p-3 ${
                    item.isActive
                      ? 'border-emerald-500/50 bg-[#1B2336]'
                      : 'border-slate-700 bg-[#0B1220]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${st.pill}`}>
                          {st.label}
                        </span>
                        <span
                          className={`font-mono text-[10px] ${
                            item.isActive ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {item.isActive ? '● ĐANG CHẠY' : '○ ĐÃ TẮT'}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {formatTime(item.updatedAt)}
                        </span>
                      </div>
                      <p className="text-slate-100">{item.message}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggle(item)}
                        title={item.isActive ? 'Tắt thông báo' : 'Bật thông báo này'}
                        aria-label={item.isActive ? 'Tắt thông báo' : 'Bật thông báo'}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded ${
                          item.isActive
                            ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(item)}
                        aria-label="Xóa thông báo"
                        className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
