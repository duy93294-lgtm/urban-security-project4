import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { formatTime } from '../constants';

export default function NotificationDrawer({
  open,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onDelete,
  onOpenIncident,
}) {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="fixed inset-0 z-[1300] flex justify-end bg-black/75 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Thông báo">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-700 bg-[#111827] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-100">
              Thông báo ({unreadCount} chưa đọc)
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex h-8 items-center gap-1 rounded px-2 text-xs text-emerald-300 hover:bg-[#272F42]"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Đọc tất cả
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng thông báo"
              className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-[#272F42] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {notifications.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">Chưa có thông báo nào.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-lg border p-3 transition ${
                  n.isRead
                    ? 'border-slate-700/70 bg-[#0F172A]/60'
                    : 'border-emerald-500/40 bg-[#0F172A]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.isRead) onMarkRead(n.id);
                      if (n.incidentId) {
                        onOpenIncident(n.incidentId);
                        onClose();
                      }
                    }}
                    className="flex-1 text-left"
                  >
                    <p className="text-xs font-semibold text-slate-100">{n.title}</p>
                    {n.body && <p className="mt-1 text-xs text-slate-300">{n.body}</p>}
                    <p className="mt-1.5 font-mono text-[11px] text-slate-400">
                      {formatTime(n.createdAt)}
                      {n.incidentCode ? ` · ${n.incidentCode}` : ''}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(n.id)}
                    aria-label="Xóa thông báo"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
