import { useState } from 'react';
import { Bell, CheckCheck, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { NOTIFICATION_TYPE_META, SEVERITY_META, formatTime } from '../constants';
import { NotificationDetailModal } from './NotificationsView';

export default function NotificationDrawer({
  open,
  onClose,
  notifications,
  onMarkRead,
  onUpdateActionStatus,
  onMarkAllRead,
  onDelete,
  onOpenIncident,
  onOpenFullPage,
}) {
  const [selectedId, setSelectedId] = useState(null);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const selected = notifications.find((n) => n.id === selectedId) || null;

  return (
    <>
      <div
        className="fixed inset-0 z-[1300] flex justify-end bg-slate-900/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Thông báo nhanh"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-brand-600" aria-hidden="true" />
              <h2 className="text-sm font-bold text-slate-900">
                Thông báo ({unreadCount} chưa đọc)
              </h2>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-brand-700 hover:bg-slate-100"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Đọc tất cả
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng thông báo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {onOpenFullPage && (
            <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullPage();
                }}
                className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-white text-xs font-semibold text-brand-700 hover:bg-brand-50"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Mở trang Quản lý & Lọc thông báo
              </button>
            </div>
          )}

          {/* Compact Title List */}
          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">Chưa có thông báo nào.</p>
            ) : (
              notifications.map((n) => {
                const typeMeta = NOTIFICATION_TYPE_META[n.type] || NOTIFICATION_TYPE_META.SYSTEM;
                const sevMeta = SEVERITY_META[n.priority] || SEVERITY_META.MEDIUM;
                return (
                  <div
                    key={n.id}
                    className={`flex items-center justify-between gap-2 px-4 py-3 transition hover:bg-brand-50/50 ${
                      n.isRead ? 'bg-white' : 'bg-blue-50/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.isRead) onMarkRead(n.id);
                        setSelectedId(n.id);
                      }}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: n.isRead ? '#CBD5E1' : sevMeta.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`line-clamp-2 text-xs leading-snug ${
                            n.isRead ? 'font-medium text-slate-700' : 'font-bold text-slate-900'
                          }`}
                        >
                          {n.title}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${typeMeta.badge}`}>
                            {typeMeta.label}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {formatTime(n.createdAt)}
                          </span>
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(n.id)}
                      aria-label="Xóa thông báo"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <NotificationDetailModal
        notification={selected}
        onClose={() => setSelectedId(null)}
        onUpdateActionStatus={onUpdateActionStatus}
        onDelete={onDelete}
        onOpenIncident={(incId) => {
          onOpenIncident(incId);
          onClose();
        }}
      />
    </>
  );
}
