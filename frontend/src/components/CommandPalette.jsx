import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Command,
  MapPin,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Siren,
  X,
} from 'lucide-react';
import { INCIDENT_STATUS_META, SEVERITY_META } from '../constants';

export default function CommandPalette({
  open,
  onClose,
  navItems,
  incidents,
  isAdmin,
  onSelectNav,
  onSelectIncident,
  onQuickSos,
  onOpenCreate,
  onOpenNotifications,
  onOpenAnnouncements,
  onRefresh,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    // 1. Quick Actions
    const actions = [
      {
        id: 'act-sos',
        group: 'Thao tác nhanh',
        label: 'Phát tín hiệu SOS khẩn cấp',
        hint: 'Mức CRITICAL + lấy GPS tự động',
        icon: Siren,
        iconCls: 'bg-rose-50 text-rose-600',
        run: onQuickSos,
      },
      {
        id: 'act-create',
        group: 'Thao tác nhanh',
        label: 'Tạo báo cáo sự cố mới',
        hint: 'Mở biểu mẫu báo cáo',
        icon: Plus,
        iconCls: 'bg-brand-50 text-brand-600',
        run: onOpenCreate,
      },
      {
        id: 'act-notif',
        group: 'Thao tác nhanh',
        label: 'Mở ngăn kéo Thông báo',
        hint: 'Xem thông báo cá nhân',
        icon: Bell,
        iconCls: 'bg-sky-50 text-sky-600',
        run: onOpenNotifications,
      },
      ...(isAdmin
        ? [
            {
              id: 'act-announce',
              group: 'Thao tác nhanh',
              label: 'Quản lý Thông báo lớn chạy đầu trang',
              hint: 'Phát cảnh báo toàn hệ thống',
              icon: Megaphone,
              iconCls: 'bg-amber-50 text-amber-600',
              run: onOpenAnnouncements,
            },
          ]
        : []),
      {
        id: 'act-refresh',
        group: 'Thao tác nhanh',
        label: 'Làm mới toàn bộ dữ liệu',
        hint: 'Đồng bộ ngay từ máy chủ',
        icon: RefreshCw,
        iconCls: 'bg-slate-100 text-slate-600',
        run: onRefresh,
      },
    ];

    actions.forEach((a) => {
      if (!q || a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)) {
        list.push(a);
      }
    });

    // 2. Navigation Pages
    navItems.forEach((n) => {
      if (!q || n.label.toLowerCase().includes(q)) {
        list.push({
          id: `nav-${n.id}`,
          group: 'Chuyển trang',
          label: n.label,
          hint: 'Mở trang này',
          icon: n.icon,
          iconCls: 'bg-slate-100 text-slate-700',
          run: () => onSelectNav(n.id),
        });
      }
    });

    // 3. Matching Live Incidents
    incidents
      .filter(
        (inc) =>
          !q ||
          inc.code?.toLowerCase().includes(q) ||
          inc.title?.toLowerCase().includes(q) ||
          inc.address?.toLowerCase().includes(q) ||
          inc.incidentTypeName?.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .forEach((inc) => {
        const sev = SEVERITY_META[inc.severity] || SEVERITY_META.MEDIUM;
        const st = INCIDENT_STATUS_META[inc.status] || INCIDENT_STATUS_META.PENDING;
        list.push({
          id: `inc-${inc.id}`,
          group: 'Sự cố trực tuyến',
          label: `${inc.code} · ${inc.title}`,
          hint: `${sev.label} · ${st.label}${inc.address ? ` · ${inc.address}` : ''}`,
          icon: MapPin,
          iconCls: 'bg-rose-50 text-rose-600',
          run: () => onSelectIncident(inc.id),
        });
      });

    return list;
  }, [
    query,
    navItems,
    incidents,
    isAdmin,
    onQuickSos,
    onOpenCreate,
    onOpenNotifications,
    onOpenAnnouncements,
    onRefresh,
    onSelectNav,
    onSelectIncident,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  function execute(item) {
    if (!item) return;
    onClose();
    item.run();
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      execute(items[activeIndex]);
    }
  }

  let lastGroup = '';

  return (
    <div
      className="fixed inset-0 z-[1400] flex items-start justify-center bg-slate-900/40 px-4 pt-[12vh] backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm nhanh & Lệnh tắt"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onKeyDown={handleKeyDown}
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm sự cố theo mã/địa chỉ, chuyển trang hoặc chạy lệnh nhanh..."
            aria-label="Nhập từ khóa tìm nhanh"
            className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:shadow-none!"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp lệnh nhanh"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Không tìm thấy trang, lệnh hoặc sự cố nào khớp &ldquo;{query}&rdquo;.
            </div>
          ) : (
            items.map((item, idx) => {
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <div key={item.id}>
                  {showGroup && (
                    <div className="px-3 pt-2.5 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => execute(item)}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                      active ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${item.iconCls}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold">{item.label}</div>
                      <div className="truncate text-[11px] text-slate-500">{item.hint}</div>
                    </div>
                    {active && <ArrowRight className="h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Command className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>↑↓ chọn · Enter mở · Esc đóng</span>
          </span>
          <span className="font-mono text-[10px] text-slate-400">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
