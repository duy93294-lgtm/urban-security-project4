import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  CheckCheck,
  Clock,
  ExternalLink,
  Filter,
  Search,
  Send,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { api } from '../api';
import {
  NOTIFICATION_ACTION_META,
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_TYPE_META,
  SEVERITY_META,
  formatTime,
  hasPermission,
} from '../constants';

export function NotificationDetailModal({
  notification,
  onClose,
  onUpdateActionStatus,
  onDelete,
  onOpenIncident,
}) {
  const [busy, setBusy] = useState(false);

  if (!notification) return null;

  const typeMeta = NOTIFICATION_TYPE_META[notification.type] || NOTIFICATION_TYPE_META.SYSTEM;
  const catMeta =
    NOTIFICATION_CATEGORY_META[notification.category] || NOTIFICATION_CATEGORY_META.PERSONAL;
  const sevMeta = SEVERITY_META[notification.priority] || SEVERITY_META.MEDIUM;
  const actMeta =
    NOTIFICATION_ACTION_META[notification.actionStatus] || NOTIFICATION_ACTION_META.PENDING;

  async function handleActionChange(nextStatus) {
    if (!onUpdateActionStatus) return;
    setBusy(true);
    try {
      await onUpdateActionStatus(notification.id, nextStatus);
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-6 py-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${catMeta.badge}`}>
                Phạm vi: {catMeta.label}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${typeMeta.badge}`}>
                {typeMeta.label}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${sevMeta.badge}`}>
                Ưu tiên: {sevMeta.label}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${actMeta.badge}`}>
                {actMeta.label}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  notification.isRead
                    ? 'border-slate-200 bg-white text-slate-600'
                    : 'border-brand-200 bg-brand-50 text-brand-700'
                }`}
              >
                {notification.isRead ? 'Đã đọc' : 'Chưa đọc'}
              </span>
            </div>
            <h2 id="notif-detail-title" className="text-lg font-extrabold leading-snug text-slate-900">
              {notification.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết thông báo"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body & Metadata */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Người gửi</div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
                <UserIcon className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                <span>{notification.senderName || 'Hệ thống tự động'}</span>
                {notification.senderRoleName && (
                  <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {notification.senderRoleName}
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Người nhận</div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
                <UserIcon className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>{notification.receiverName || 'Tài khoản hiện tại'}</span>
                {notification.receiverRoleName && (
                  <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {notification.receiverRoleName}
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Thời gian</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{formatTime(notification.createdAt)}</span>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Đối tượng liên quan</div>
              <div className="mt-1 text-xs font-semibold text-slate-900">
                {notification.incidentCode ? (
                  <span className="font-mono text-brand-600">
                    {notification.incidentCode}
                    {notification.incidentTitle ? ` — ${notification.incidentTitle}` : ''}
                  </span>
                ) : (
                  <span className="text-slate-500">{catMeta.label} · {notification.moduleGroup || 'SYSTEM'}</span>
                )}
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
              Nội dung chi tiết
            </h3>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed whitespace-pre-line text-slate-800">
              {notification.body || 'Không có nội dung mô tả bổ sung.'}
            </div>
          </div>

          {onUpdateActionStatus && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="text-xs font-bold text-slate-700">Cập nhật trạng thái xử lý thông báo</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(NOTIFICATION_ACTION_META).map(([key, meta]) => {
                  const active = notification.actionStatus === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={busy}
                      onClick={() => handleActionChange(key)}
                      className={`h-9 rounded-xl border px-3 text-xs font-semibold transition ${
                        active
                          ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-6 py-3.5">
          <button
            type="button"
            onClick={async () => {
              if (!onDelete) return;
              await onDelete(notification.id);
              onClose();
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Xóa thông báo
          </button>

          <div className="flex items-center gap-2">
            {notification.incidentId && onOpenIncident && (
              <button
                type="button"
                onClick={() => {
                  onOpenIncident(notification.incidentId);
                  onClose();
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-white hover:opacity-90"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Mở sự cố {notification.incidentCode}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function SendNotificationModal({ open, onClose, users, onSent, onNotify }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('PERSONAL');
  const [priority, setPriority] = useState('MEDIUM');
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmSystemWide, setConfirmSystemWide] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) {
      setTitle('');
      setBody('');
      setCategory('PERSONAL');
      setPriority('MEDIUM');
      setSelectedIds([]);
      setConfirmSystemWide(false);
    }
  }, [open]);

  const eligibleUsers = useMemo(() => {
    const active = (users || []).filter((u) => u.status !== 'LOCKED');
    if (category === 'ADMIN') {
      return active.filter(
        (u) =>
          u.roleCode === 'admin' ||
          (Array.isArray(u.permissions) &&
            (u.permissions.includes('VERIFY_APPROVE') ||
              u.permissions.includes('DISPATCH_MANAGE') ||
              u.permissions.includes('NOTIFICATION_MANAGE') ||
              u.permissions.includes('USER_MANAGE')))
      );
    }
    if (category === 'WORK') {
      return active.filter(
        (u) =>
          u.roleCode !== 'user' &&
          (u.roleCode === 'admin' ||
            (Array.isArray(u.permissions) &&
              (u.permissions.includes('TASK_ACCEPT') ||
                u.permissions.includes('STATUS_UPDATE') ||
                u.permissions.includes('DISPATCH_MANAGE') ||
                u.permissions.includes('VERIFY_APPROVE'))))
      );
    }
    return active;
  }, [users, category]);

  useEffect(() => {
    const validSet = new Set(eligibleUsers.map((u) => u.id));
    setSelectedIds((prev) => prev.filter((id) => validSet.has(id)));
  }, [eligibleUsers]);

  if (!open) return null;

  function toggleRecipient(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (category === 'SYSTEM_BROADCAST' && !confirmSystemWide) {
      onNotify('Vui lòng tích xác nhận gửi thông báo toàn hệ thống.', 'error');
      return;
    }
    if (category !== 'SYSTEM_BROADCAST' && selectedIds.length === 0) {
      onNotify('Vui lòng chọn ít nhất một người nhận cụ thể.', 'error');
      return;
    }
    setSending(true);
    try {
      const created = await api.sendNotification({
        title: title.trim(),
        body: body.trim(),
        category,
        type: category === 'WORK' ? 'DISPATCH_REQUEST' : 'SYSTEM',
        priority,
        recipientIds: category === 'SYSTEM_BROADCAST' ? [] : selectedIds,
        confirmSystemWide: category === 'SYSTEM_BROADCAST' ? confirmSystemWide : false,
      });
      onNotify(`Đã gửi thông báo độc lập tới ${created?.length || 0} tài khoản.`, 'success');
      onSent?.();
      onClose();
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSending(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[1400] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-notif-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-brand-600" aria-hidden="true" />
            <h2 id="send-notif-title" className="text-base font-bold text-slate-900">
              Gửi thông báo phân quyền theo đối tượng
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng gửi thông báo"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-3.5 overflow-y-auto p-5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-semibold text-slate-600">Phạm vi / Loại thông báo</span>
              <select
                aria-label="Phạm vi thông báo gửi"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-900"
              >
                <option value="PERSONAL">Thông báo cá nhân (chọn tài khoản)</option>
                <option value="WORK">Thông báo công việc (chọn nhân sự)</option>
                <option value="ADMIN">Thông báo quản trị nội bộ (chỉ Admin/Quản lý)</option>
                <option value="SYSTEM">Thông báo hệ thống (theo nhóm chọn)</option>
                <option value="SYSTEM_BROADCAST">Thông báo toàn hệ thống (tất cả tài khoản)</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block font-semibold text-slate-600">Mức độ ưu tiên</span>
              <select
                aria-label="Mức ưu tiên thông báo gửi"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-900"
              >
                {Object.entries(SEVERITY_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block font-semibold text-slate-600">Tiêu đề *</span>
            <input
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Thông báo lịch trực Tết hoặc phản hồi riêng..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-900"
            />
          </label>

          <label className="block">
            <span className="mb-1 block font-semibold text-slate-600">Nội dung chi tiết *</span>
            <textarea
              required
              rows={3}
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Nội dung gửi tới người nhận..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900"
            />
          </label>

          {category === 'SYSTEM_BROADCAST' ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900">
              <input
                type="checkbox"
                checked={confirmSystemWide}
                onChange={(e) => setConfirmSystemWide(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand-500"
              />
              <span>
                <strong>Xác nhận phạm vi toàn hệ thống:</strong> Gửi bản sao độc lập tới tất cả tài khoản đang hoạt động (trạng thái đọc được quản lý riêng cho từng tài khoản).
              </span>
            </label>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">
                  Chọn người nhận cụ thể ({selectedIds.length} đã chọn) *
                </span>
              </div>
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                {eligibleUsers.map((u) => (
                  <label
                    key={u.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-2 hover:bg-brand-50/50"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(u.id)}
                        onChange={() => toggleRecipient(u.id)}
                        className="h-4 w-4 accent-brand-500"
                      />
                      <span className="font-semibold text-slate-900">{u.fullName}</span>
                    </div>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      {u.roleCode}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 px-4 font-semibold text-slate-700 hover:bg-slate-100"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {sending ? 'Đang gửi...' : 'Gửi thông báo'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default function NotificationsView({
  currentUser,
  users = [],
  realtimeTick,
  onOpenIncident,
  onSyncedGlobal,
  onNotify,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [sendOpen, setSendOpen] = useState(false);

  // Search + Filters (Category, Type, Read/Unread, Time, Priority, ActionStatus)
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');
  const [daysFilter, setDaysFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [actionStatusFilter, setActionStatusFilter] = useState('');

  const canSendTargeted = hasPermission(currentUser, 'NOTIFICATION_MANAGE');
  const isManager =
    currentUser?.roleCode === 'admin' ||
    hasPermission(currentUser, 'VERIFY_APPROVE') ||
    hasPermission(currentUser, 'DISPATCH_MANAGE') ||
    hasPermission(currentUser, 'USER_MANAGE') ||
    hasPermission(currentUser, 'NOTIFICATION_MANAGE');
  const isWorker =
    isManager || hasPermission(currentUser, 'TASK_ACCEPT') || hasPermission(currentUser, 'STATUS_UPDATE');

  const allowedCategoryOptions = useMemo(
    () =>
      Object.entries(NOTIFICATION_CATEGORY_META).filter(([code]) => {
        if (code === 'ADMIN') return isManager;
        if (code === 'WORK') return isWorker;
        return true;
      }),
    [isManager, isWorker]
  );

  const load = useCallback(async () => {
    if (!currentUser?.id) return;
    setLoading(true);
    try {
      const data = await api.getNotifications({
        search: search.trim() || undefined,
        category: categoryFilter || undefined,
        type: typeFilter || undefined,
        isRead: readFilter === '' ? undefined : readFilter === 'true',
        days: daysFilter ? Number(daysFilter) : undefined,
        priority: priorityFilter || undefined,
        actionStatus: actionStatusFilter || undefined,
      });
      setItems(data || []);
      setSelected((prev) => (prev ? (data || []).find((x) => x.id === prev.id) || prev : null));
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [
    currentUser?.id,
    search,
    categoryFilter,
    typeFilter,
    readFilter,
    daysFilter,
    priorityFilter,
    actionStatusFilter,
    onNotify,
  ]);

  useEffect(() => {
    const t = window.setTimeout(load, 150);
    return () => window.clearTimeout(t);
  }, [load, realtimeTick]);

  const unreadCount = items.filter((n) => !n.isRead).length;
  const hasFilters = Boolean(
    search.trim() ||
      categoryFilter ||
      typeFilter ||
      readFilter ||
      daysFilter ||
      priorityFilter ||
      actionStatusFilter
  );

  async function handleOpenNotification(n) {
    setSelected(n);
    if (!n.isRead) {
      try {
        const updated = await api.markNotificationRead(n.id);
        setItems((prev) => prev.map((x) => (x.id === n.id ? updated : x)));
        setSelected(updated);
        await onSyncedGlobal?.(updated);
      } catch (err) {
        onNotify(err.message, 'error');
      }
    }
  }

  async function handleUpdateActionStatus(id, actionStatus) {
    try {
      const updated = await api.updateNotificationActionStatus(id, actionStatus);
      setItems((prev) => prev.map((x) => (x.id === id ? updated : x)));
      setSelected(updated);
      onSyncedGlobal?.();
      onNotify('Đã cập nhật trạng thái xử lý thông báo.', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.markAllNotificationsRead();
      await load();
      onSyncedGlobal?.();
      onNotify('Đã đánh dấu tất cả thông báo của bạn là đã đọc.', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteNotification(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      onSyncedGlobal?.();
      onNotify('Đã xóa thông báo.', 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      {/* Search + Filters Toolbar */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Bell className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Hộp thư Thông báo cá nhân ({items.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Chỉ hiển thị thông báo thuộc tài khoản <strong>{currentUser?.fullName}</strong> · {unreadCount} chưa đọc
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSendTargeted && (
              <button
                type="button"
                onClick={() => setSendOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-white hover:opacity-90"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Gửi thông báo
              </button>
            )}
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('');
                  setTypeFilter('');
                  setReadFilter('');
                  setDaysFilter('');
                  setPriorityFilter('');
                  setActionStatusFilter('');
                }}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Đặt lại bộ lọc
              </button>
            )}
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                Đọc tất cả
              </button>
            )}
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm thông báo theo tiêu đề, nội dung, mã sự cố, người gửi..."
            aria-label="Tìm kiếm thông báo"
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs font-medium text-slate-900 placeholder:text-slate-400"
          />
        </div>

        {/* 6 Filter Selects */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block">
            <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Filter className="h-3 w-3" aria-hidden="true" /> Phạm vi
            </span>
            <select
              aria-label="Lọc theo phạm vi thông báo"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="">Tất cả phạm vi</option>
              {allowedCategoryOptions.map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Loại thông báo</span>
            <select
              aria-label="Lọc theo loại thông báo"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="">Tất cả loại</option>
              {Object.entries(NOTIFICATION_TYPE_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Trạng thái đọc</span>
            <select
              aria-label="Lọc trạng thái đã đọc hoặc chưa đọc"
              value={readFilter}
              onChange={(e) => setReadFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="">Tất cả</option>
              <option value="false">Chưa đọc</option>
              <option value="true">Đã đọc</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Thời gian</span>
            <select
              aria-label="Lọc theo thời gian"
              value={daysFilter}
              onChange={(e) => setDaysFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="">Mọi thời điểm</option>
              <option value="1">24 giờ qua</option>
              <option value="7">7 ngày qua</option>
              <option value="30">30 ngày qua</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Mức độ ưu tiên</span>
            <select
              aria-label="Lọc theo mức độ ưu tiên"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="">Tất cả mức độ</option>
              {Object.entries(SEVERITY_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-slate-500">Trạng thái xử lý</span>
            <select
              aria-label="Lọc theo trạng thái xử lý"
              value={actionStatusFilter}
              onChange={(e) => setActionStatusFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800"
            >
              <option value="">Tất cả xử lý</option>
              {Object.entries(NOTIFICATION_ACTION_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Compact Title-Only List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading && items.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">Đang tải danh sách thông báo...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Không có thông báo nào phù hợp tiêu chí lọc.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => {
              const typeMeta = NOTIFICATION_TYPE_META[n.type] || NOTIFICATION_TYPE_META.SYSTEM;
              const catMeta =
                NOTIFICATION_CATEGORY_META[n.category] || NOTIFICATION_CATEGORY_META.PERSONAL;
              const sevMeta = SEVERITY_META[n.priority] || SEVERITY_META.MEDIUM;
              const actMeta =
                NOTIFICATION_ACTION_META[n.actionStatus] || NOTIFICATION_ACTION_META.PENDING;
              return (
                <li
                  key={n.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-brand-50/50 ${
                    n.isRead ? 'bg-white' : 'bg-amber-50/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(n)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: n.isRead ? '#CBD5E1' : sevMeta.color }}
                      aria-label={n.isRead ? 'Đã đọc' : 'Chưa đọc'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`truncate text-sm ${
                            n.isRead ? 'font-medium text-slate-700' : 'font-bold text-slate-900'
                          }`}
                        >
                          {n.title}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${catMeta.badge}`}>
                          {catMeta.label}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeMeta.badge}`}>
                          {typeMeta.label}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${actMeta.badge}`}>
                          {actMeta.label}
                        </span>
                        {n.incidentCode && (
                          <span className="font-mono text-[10px] font-semibold text-brand-600">
                            {n.incidentCode}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="hidden font-mono text-[11px] text-slate-500 sm:inline">
                      {formatTime(n.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      aria-label={`Xóa thông báo ${n.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <NotificationDetailModal
        notification={selected}
        onClose={() => setSelected(null)}
        onUpdateActionStatus={handleUpdateActionStatus}
        onDelete={handleDelete}
        onOpenIncident={onOpenIncident}
      />

      <SendNotificationModal
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        users={users}
        onSent={() => {
          load();
          onSyncedGlobal?.();
        }}
        onNotify={onNotify}
      />
    </div>
  );
}
