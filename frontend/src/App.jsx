import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  Crosshair,
  Download,
  FileDown,
  FileText,
  Headphones,
  LogOut,
  Map as MapIcon,
  Megaphone,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  Hourglass,
  Activity,
  Siren,
  ListChecks,
  Users,
  UserCheck,
  UserCircle,
  X,
} from 'lucide-react';
import { API_BASE, api, authStorage } from './api';
import { exportIncidentsListDoc, exportIncidentsListPdf } from './exportReport';
import {
  DUTY_STATUS_META,
  INCIDENT_STATUS_META,
  SEVERITY_META,
  formatTime,
} from './constants';
import AuthPage from './components/AuthPage';
import SecurityMap from './components/SecurityMap';
import IncidentDetailPanel from './components/IncidentDetailPanel';
import CreateIncidentModal from './components/CreateIncidentModal';
import DispatchesView from './components/DispatchesView';
import AnalyticsView from './components/AnalyticsView';
import UnitsUsersView from './components/UnitsUsersView';
import CatalogView from './components/CatalogView';
import FeedbacksView from './components/FeedbacksView';
import SupportChatAdminView from './components/SupportChatAdminView';
import SupportChatWidget from './components/SupportChatWidget';
import ProfileView from './components/ProfileView';
import NotificationDrawer from './components/NotificationDrawer';
import { AnnouncementManagerModal, AnnouncementTicker } from './components/AnnouncementBanner';

const NAV_ITEMS = [
  { id: 'map', label: 'Bản đồ & Sự cố', icon: MapIcon, adminOnly: false },
  { id: 'dispatches', label: 'Điều phối & Lực lượng', icon: Send, adminOnly: false, staffOnly: true },
  { id: 'analytics', label: 'Thống kê & Phân tích', icon: BarChart3, adminOnly: false, staffOnly: true },
  { id: 'feedbacks', label: 'Góp ý & Phản hồi', icon: MessageSquare, adminOnly: false },
  { id: 'support-chat', label: 'Chat hỗ trợ', icon: Headphones, adminOnly: true },
  { id: 'units-users', label: 'Đơn vị & Nhân sự', icon: Building2, adminOnly: true },
  { id: 'catalog', label: 'Danh mục hệ thống', icon: Settings, adminOnly: true },
  { id: 'profile', label: 'Hồ sơ cá nhân', icon: UserCircle, adminOnly: false },
];

function playCriticalChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 1175].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
      if (idx === 1) osc.onended = () => ctx.close();
    });
  } catch {
    // Autoplay blocked before first user interaction
  }
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [activeNav, setActiveNav] = useState('map');
  const [incidents, setIncidents] = useState([]);
  const [units, setUnits] = useState([]);
  const [users, setUsers] = useState([]);
  const [incidentTypes, setIncidentTypes] = useState([]);
  const [roles, setRoles] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createPreset, setCreatePreset] = useState(null);
  const [pickMode, setPickMode] = useState(false);
  const [pickedLocation, setPickedLocation] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = useState(null);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [chatTick, setChatTick] = useState(0);
  const [loading, setLoading] = useState(false);
  const [dutyBusy, setDutyBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const selectedIncident = incidents.find((i) => i.id === selectedIncidentId) || null;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isAdmin = currentUser?.roleCode === 'admin';
  const isCitizen = currentUser?.roleCode === 'user';
  const visibleNavItems = NAV_ITEMS.filter(
    (n) => (!n.adminOnly || isAdmin) && (!n.staffOnly || !isCitizen)
  );

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    window.setTimeout(() => setToast((prev) => (prev?.message === message ? null : prev)), 3500);
  }, []);

  const loadAnnouncement = useCallback(async () => {
    try {
      const active = await api.getActiveAnnouncement();
      setActiveAnnouncement(active || null);
    } catch {
      // Non-blocking broadcast ticker fetch
    }
  }, []);

  useEffect(() => {
    loadAnnouncement();
  }, [loadAnnouncement]);

  // Restore session from JWT token on initial load
  useEffect(() => {
    if (!authStorage.get()) {
      setAuthChecking(false);
      return;
    }
    api
      .me()
      .then((user) => setCurrentUser(user))
      .catch(() => {
        authStorage.clear();
        setCurrentUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  const loadAll = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const [incData, unitData, userData, typeData, roleData] = await Promise.all([
        api.getIncidents({ status: statusFilter, severity: severityFilter }),
        api.getUnits(),
        isCitizen ? Promise.resolve([]) : api.getUsers(),
        api.getIncidentTypes(),
        api.getRoles(),
      ]);
      setIncidents(incData || []);
      setUnits(unitData || []);
      setUsers(userData || []);
      setIncidentTypes(typeData || []);
      setRoles(roleData || []);
    } catch (err) {
      if (err.status === 401) {
        setCurrentUser(null);
      } else {
        notify(err.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser, isCitizen, statusFilter, severityFilter, notify]);

  const loadNotifications = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      const list = await api.getNotifications(currentUser.id);
      setNotifications(list || []);
    } catch {
      // Non-blocking notification fetch
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Live Realtime SSE subscription (works on Login screen and all authenticated pages)
  useEffect(() => {
    const es = new EventSource(`${API_BASE}/api/events/stream`);
    es.addEventListener('CONNECTED', () => setSseConnected(true));
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    es.addEventListener('ANNOUNCEMENT_CHANGED', () => {
      loadAnnouncement();
    });

    es.addEventListener('INCIDENT_CHANGED', (e) => {
      try {
        const data = JSON.parse(e.data || '{}');
        if (data.action === 'CREATED' && data.severity === 'CRITICAL') {
          playCriticalChime();
          notify(`CẢNH BÁO SOS KHẨN CẤP MỚI: ${data.code || ''}`, 'error');
        }
      } catch {
        // Ignore malformed payload
      }
      loadAll();
      loadNotifications();
      setRealtimeTick((n) => n + 1);
    });

    es.addEventListener('DISPATCH_CHANGED', () => {
      loadAll();
      loadNotifications();
      setRealtimeTick((n) => n + 1);
    });

    es.addEventListener('FEEDBACK_CHANGED', () => {
      setRealtimeTick((n) => n + 1);
    });

    es.addEventListener('SUPPORT_CHAT_CHANGED', () => {
      setChatTick((n) => n + 1);
    });

    return () => es.close();
  }, [loadAll, loadNotifications, loadAnnouncement, notify]);

  function handleLogout() {
    authStorage.clear();
    setCurrentUser(null);
    setSelectedIncidentId(null);
    setActiveNav('map');
  }

  function handleQuickSos() {
    const openWithLoc = (lat, lng, address) => {
      setPickedLocation({ lat, lng, address });
      setCreatePreset({
        severity: 'CRITICAL',
        title: 'SOS KHẨN CẤP — Cần hỗ trợ ngay',
        address,
      });
      setCreateOpen(true);
    };
    if (!navigator.geolocation) {
      openWithLoc(10.7745, 106.7009, 'Vị trí mặc định (thiết bị không hỗ trợ GPS)');
      return;
    }
    notify('Đang lấy tọa độ GPS khẩn cấp...', 'info');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        openWithLoc(
          Number(coords.latitude.toFixed(6)),
          Number(coords.longitude.toFixed(6)),
          `Tọa độ SOS (${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)})`
        ),
      () => openWithLoc(10.7745, 106.7009, 'Vị trí mặc định (chưa cấp quyền GPS)'),
      { enableHighAccuracy: true, timeout: 4000 }
    );
  }

  async function handleDutyUpdate(nextStatus, withGps = false) {
    setDutyBusy(true);
    const send = async (lat, lng) => {
      try {
        const updated = await api.updateMyDuty({
          dutyStatus: nextStatus || currentUser.dutyStatus,
          currentLat: lat,
          currentLng: lng,
        });
        setCurrentUser(updated);
        await loadAll();
        notify(
          withGps
            ? `Đã cập nhật vị trí GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`
            : `Trạng thái trực: ${DUTY_STATUS_META[updated.dutyStatus]?.label || updated.dutyStatus}`,
          'success'
        );
      } catch (err) {
        notify(err.message, 'error');
      } finally {
        setDutyBusy(false);
      }
    };
    if (!withGps) {
      await send(null, null);
      return;
    }
    if (!navigator.geolocation) {
      setDutyBusy(false);
      notify('Trình duyệt không hỗ trợ định vị GPS.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        send(Number(coords.latitude.toFixed(6)), Number(coords.longitude.toFixed(6))),
      () => {
        setDutyBusy(false);
        notify('Không lấy được GPS (kiểm tra quyền vị trí trình duyệt).', 'error');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }

  function handleExportCsv() {
    const headers = ['Mã', 'Tiêu đề', 'Loại sự cố', 'Mức độ', 'Trạng thái', 'Địa chỉ', 'Lat', 'Lng', 'Người báo', 'Thời gian tạo'];
    const escapeCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = incidents.map((i) =>
      [
        i.code,
        i.title,
        i.incidentTypeName,
        i.severity,
        i.status,
        i.address,
        i.lat,
        i.lng,
        i.reporterName || i.source,
        i.createdAt,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `urban-security-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Đã xuất ${incidents.length} sự cố ra file CSV.`, 'success');
  }

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F172A] text-sm text-slate-300">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="flex min-h-screen flex-col">
        <AnnouncementTicker announcement={activeAnnouncement} isAdmin={false} />
        <div className="flex-1">
          <AuthPage
            onAuthenticated={(user) => {
              setCurrentUser(user);
              setActiveNav('map');
              notify(`Xin chào ${user.fullName}!`, 'success');
            }}
          />
        </div>
      </div>
    );
  }

  function openIncidentFromAnywhere(incidentId) {
    setActiveNav('map');
    setSelectedIncidentId(incidentId);
  }

  const kpis = {
    total: incidents.length,
    pending: incidents.filter((i) => i.status === 'PENDING').length,
    active: incidents.filter((i) => i.status === 'IN_PROGRESS' || i.status === 'VERIFIED').length,
    critical: incidents.filter(
      (i) => i.severity === 'CRITICAL' && i.status !== 'RESOLVED' && i.status !== 'REJECTED'
    ).length,
    availableResponders: users.filter((u) => u.dutyStatus === 'AVAILABLE').length,
  };

  return (
    <div className="relative z-10 flex min-h-screen flex-col text-[#F8FAFC]">
      <AnnouncementTicker
        announcement={activeAnnouncement}
        isAdmin={isAdmin}
        onOpenManager={() => setAnnounceOpen(true)}
      />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* Mobile/Tablet Slide-Over Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-[1200] flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-700 bg-[#111827] p-4 shadow-2xl">
            <div className="mb-5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="brand-logo">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="leading-tight">
                  <div className="font-mono-heading text-sm font-bold tracking-tight text-gradient">
                    URBAN SEC
                  </div>
                  <div className="text-[11px] text-slate-400">Giám sát & Điều phối</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Đóng menu điều hướng"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-[#1B2336] text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Điều hướng chính di động" className="flex flex-col gap-1.5">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`inline-flex h-11 items-center gap-3 rounded-lg px-3 text-xs font-semibold transition ${
                      isActive
                        ? 'bg-[#22C55E] text-[#0F172A]'
                        : 'text-slate-300 hover:bg-[#272F42] hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Compact user & duty controls inside mobile drawer (< sm) */}
            <div className="mt-4 space-y-2 border-t border-slate-800 pt-3 sm:hidden">
              <button
                type="button"
                onClick={() => {
                  setActiveNav('profile');
                  setMobileNavOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg border border-slate-700 bg-[#1B2336] px-2.5 py-2 text-left text-xs transition hover:border-emerald-400/70"
              >
                <UserCheck className="h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-medium text-slate-100">
                  {currentUser.fullName}
                </span>
                <span className="rounded bg-[#0F172A] px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  {currentUser.roleCode}
                </span>
              </button>
              {currentUser.roleCode !== 'user' && (
                <div className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#1B2336] p-1.5 text-xs">
                  <select
                    aria-label="Trạng thái trực di động"
                    disabled={dutyBusy}
                    value={currentUser.dutyStatus || 'OFFLINE'}
                    onChange={(e) => handleDutyUpdate(e.target.value, false)}
                    className="h-8 flex-1 rounded bg-transparent px-1.5 text-xs font-medium text-slate-100 focus:outline-none"
                  >
                    {Object.entries(DUTY_STATUS_META).map(([k, v]) => (
                      <option key={k} value={k} className="bg-[#1B2336]">
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={dutyBusy}
                    onClick={() => handleDutyUpdate(null, true)}
                    className="inline-flex h-8 items-center gap-1 rounded bg-[#272F42] px-2.5 text-[11px] font-medium text-emerald-300 hover:bg-slate-700 disabled:opacity-50"
                  >
                    <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                    GPS
                  </button>
                </div>
              )}
            </div>

            <div className="mt-auto rounded-lg border border-slate-700 bg-[#0F172A] p-3 text-[11px] text-slate-400">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-400">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${
                    sseConnected ? 'bg-[#22C55E] animate-pulse' : 'bg-amber-400'
                  }`}
                  aria-hidden="true"
                />
                {sseConnected ? 'LIVE SSE' : 'Đang kết nối...'}
              </div>
              <div className="mt-1 font-mono text-[10px]">localhost:8080 · MySQL</div>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Hover-Expand Sidebar (72px rail, overlays smoothly to 240px on hover with zero layout shift) */}
      <div className="hidden shrink-0 lg:sticky lg:top-0 lg:z-[1060] lg:block lg:h-screen lg:w-[72px] lg:self-start">
        <aside
          onMouseEnter={() => setSidebarExpanded(true)}
          onMouseLeave={() => setSidebarExpanded(false)}
          className={`glass-sidebar absolute top-0 left-0 flex h-full flex-col overflow-x-hidden overflow-y-auto transition-[width,box-shadow] duration-200 ${
            sidebarExpanded ? 'w-60 p-3.5 shadow-2xl' : 'w-[72px] p-3'
          }`}
        >
          <div
            className={`mb-5 flex items-center ${
              sidebarExpanded ? 'gap-2.5 px-1' : 'justify-center'
            }`}
          >
            <div className="brand-logo shrink-0">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            {sidebarExpanded && (
              <div className="min-w-0 leading-tight">
                <div className="font-mono-heading truncate text-sm font-bold tracking-tight text-gradient">
                  URBAN SEC
                </div>
                <div className="truncate text-[11px] text-slate-400">Giám sát & Điều phối</div>
              </div>
            )}
          </div>

          <nav aria-label="Điều hướng chính" className="flex flex-col gap-1.5">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={!sidebarExpanded ? item.label : undefined}
                  aria-label={item.label}
                  onClick={() => setActiveNav(item.id)}
                  className={`inline-flex h-11 shrink-0 items-center rounded-lg text-xs font-semibold transition ${
                    sidebarExpanded ? 'justify-start gap-2.5 px-3' : 'justify-center px-0'
                  } ${
                    isActive
                      ? 'bg-[#22C55E] text-[#0F172A]'
                      : 'text-slate-300 hover:bg-[#272F42] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {sidebarExpanded && <span className="truncate whitespace-nowrap">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          <div
            className={`mt-auto shrink-0 rounded-lg border border-slate-700 bg-[#0F172A] text-[11px] text-slate-400 ${
              sidebarExpanded ? 'px-2.5 py-2' : 'flex justify-center p-2.5'
            }`}
            title={sseConnected ? 'LIVE SSE · localhost:8080' : 'Đang kết nối SSE...'}
          >
            {sidebarExpanded ? (
              <div className="flex items-center justify-between gap-1.5 whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      sseConnected ? 'bg-[#22C55E] animate-pulse' : 'bg-amber-400'
                    }`}
                    aria-hidden="true"
                  />
                  {sseConnected ? 'LIVE SSE' : 'Đang kết nối...'}
                </span>
                <span className="font-mono text-[10px] text-slate-500">MySQL</span>
              </div>
            ) : (
              <span
                className={`inline-block h-2.5 w-2.5 rounded-full ${
                  sseConnected ? 'bg-[#22C55E] animate-pulse' : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
            )}
          </div>
        </aside>
      </div>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar (sticky on scroll, above Leaflet map z-1000 and below drawers/modals z-1200+) */}
        <header className="glass-header sticky top-0 z-[1050] flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Mở menu điều hướng"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-[#1B2336] text-slate-200 hover:border-slate-500 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="truncate text-base font-bold tracking-tight text-white sm:text-lg">
              {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
            </h1>
            <button
              type="button"
              onClick={() => {
                loadAll();
                loadNotifications();
              }}
              aria-label="Làm mới dữ liệu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-[#1B2336] text-slate-300 hover:border-slate-500 hover:text-white"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Cluster 1: Identity & Duty (moved into mobile drawer on < sm to keep mobile header compact) */}
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => setActiveNav('profile')}
                title="Mở hồ sơ cá nhân"
                aria-label="Mở hồ sơ cá nhân"
                className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-600 bg-[#1B2336] px-2.5 text-xs transition hover:border-emerald-400/70"
              >
                <UserCheck className="h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
                <span className="max-w-[120px] truncate font-medium text-slate-100 sm:max-w-[150px]">
                  {currentUser.fullName}
                </span>
                <span className="rounded bg-[#0F172A] px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  {currentUser.roleCode}
                </span>
              </button>

              {currentUser.roleCode !== 'user' && (
                <div className="inline-flex h-10 items-center gap-1 rounded-md border border-slate-600 bg-[#1B2336] px-1.5 text-xs">
                  <select
                    aria-label="Trạng thái trực của tôi"
                    disabled={dutyBusy}
                    value={currentUser.dutyStatus || 'OFFLINE'}
                    onChange={(e) => handleDutyUpdate(e.target.value, false)}
                    className="h-8 rounded bg-transparent px-1 text-xs font-medium text-slate-100 focus:outline-none"
                  >
                    {Object.entries(DUTY_STATUS_META).map(([k, v]) => (
                      <option key={k} value={k} className="bg-[#1B2336]">
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={dutyBusy}
                    onClick={() => handleDutyUpdate(null, true)}
                    title="Cập nhật vị trí GPS hiện tại lên bản đồ"
                    aria-label="Cập nhật vị trí GPS hiện tại"
                    className="inline-flex h-7 items-center gap-1 rounded bg-[#272F42] px-2 text-[11px] font-medium text-emerald-300 hover:bg-slate-700 disabled:opacity-50"
                  >
                    <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">GPS</span>
                  </button>
                </div>
              )}
            </div>

            {/* Cluster 2: Primary Actions */}
            <div className="flex items-center gap-1.5">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAnnounceOpen(true)}
                  title="Quản lý thông báo lớn chạy đầu trang"
                  aria-label="Quản lý thông báo lớn"
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-amber-500/50 bg-[#1B2336] px-2.5 text-xs font-medium text-amber-300 hover:border-amber-400"
                >
                  <Megaphone className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden 2xl:inline">Thông báo lớn</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleQuickSos}
                className="inline-flex h-10 items-center gap-1.5 rounded-md border border-red-400/70 bg-red-600 px-3 text-xs font-bold text-white shadow-[0_0_20px_-4px_rgba(239,68,68,0.75)] transition hover:bg-red-500"
              >
                <Siren className="h-4 w-4" aria-hidden="true" />
                <span>SOS</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreatePreset(null);
                  setCreateOpen(true);
                }}
                title="Báo cáo sự cố mới"
                aria-label="Báo cáo sự cố mới"
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#22C55E] px-3 text-xs font-semibold text-[#0F172A] transition hover:opacity-90"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Báo cáo</span>
              </button>

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label={`Mở thông báo (${unreadCount} chưa đọc)`}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-600 bg-[#1B2336] text-slate-200 hover:border-slate-400"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                aria-label="Đăng xuất"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-600 bg-[#1B2336] text-slate-300 hover:border-red-400 hover:text-red-300 xl:w-auto xl:gap-1.5 xl:px-2.5 xl:text-xs"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden xl:inline">Đăng xuất</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Body */}
        <main className="flex-1 p-4 sm:p-5">
          {activeNav === 'map' && (
            <div className="space-y-4">
              {/* KPI Strip (4 symmetric cards for Citizen, 5 balanced cards for Staff/Admin) */}
              <div
                className={`grid grid-cols-2 gap-3 ${
                  isCitizen ? 'lg:grid-cols-4' : 'lg:grid-cols-5'
                }`}
              >
                {[
                  { label: 'Tổng sự cố', val: kpis.total, cls: 'text-white', color: '#94A3B8', icon: ListChecks },
                  { label: 'Chờ duyệt', val: kpis.pending, cls: 'text-amber-300', color: '#FBBF24', icon: Hourglass },
                  { label: 'Đang xử lý', val: kpis.active, cls: 'text-sky-300', color: '#38BDF8', icon: Activity },
                  { label: 'Khẩn cấp đang mở', val: kpis.critical, cls: 'text-red-400', color: '#EF4444', icon: Siren },
                  ...(!isCitizen
                    ? [{ label: 'Nhân sự sẵn sàng', val: kpis.availableResponders, cls: 'text-[#4ADE80]', color: '#22C55E', icon: Users, spanTwoOnMobile: true }]
                    : []),
                ].map((k) => (
                  <div
                    key={k.label}
                    className={`kpi-card animate-fade-up ${
                      k.spanTwoOnMobile ? 'col-span-2 lg:col-span-1' : ''
                    }`}
                    style={{ '--kpi-color': k.color }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                      <span>{k.label}</span>
                      <k.icon className="h-4 w-4 shrink-0" style={{ color: k.color }} aria-hidden="true" />
                    </div>
                    <div className={`mt-2 font-mono text-3xl leading-none font-bold tracking-tight sm:text-4xl ${k.cls}`}>{k.val}</div>
                  </div>
                ))}
              </div>

              {/* Map + Detail Split */}
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                <div className={selectedIncident ? 'xl:col-span-7' : 'xl:col-span-12'}>
                  <SecurityMap
                    incidents={incidents}
                    units={units}
                    users={users}
                    selectedIncidentId={selectedIncidentId}
                    onSelectIncident={setSelectedIncidentId}
                    pickMode={pickMode}
                    onPickLocation={(loc) => {
                      setPickedLocation(loc);
                      setPickMode(false);
                      setCreateOpen(true);
                    }}
                  />
                </div>

                {selectedIncident && (
                  <div className="xl:col-span-5">
                    <IncidentDetailPanel
                      incident={selectedIncident}
                      incidentTypes={incidentTypes}
                      units={units}
                      users={users}
                      currentUser={currentUser}
                      onClose={() => setSelectedIncidentId(null)}
                      onRefresh={async () => {
                        await loadAll();
                        await loadNotifications();
                      }}
                      onNotify={notify}
                    />
                  </div>
                )}
              </div>

              {/* Incidents Filter & Table */}
              <section className="rounded-xl border border-slate-700 bg-[#1B2336]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 px-4 py-3.5">
                  <h2 className="text-sm font-bold tracking-wide text-white uppercase">
                    Danh sách sự cố ({incidents.length})
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Lọc trạng thái sự cố"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="h-9 rounded border border-slate-600 bg-[#0F172A] px-2.5 text-xs text-slate-100"
                    >
                      <option value="">Tất cả trạng thái</option>
                      {Object.entries(INCIDENT_STATUS_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Lọc mức độ nghiêm trọng"
                      value={severityFilter}
                      onChange={(e) => setSeverityFilter(e.target.value)}
                      className="h-9 rounded border border-slate-600 bg-[#0F172A] px-2.5 text-xs text-slate-100"
                    >
                      <option value="">Tất cả mức độ</option>
                      {Object.entries(SEVERITY_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      disabled={incidents.length === 0}
                      className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-600 bg-[#0F172A] px-2.5 text-xs font-medium text-emerald-300 hover:border-emerald-400 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await exportIncidentsListDoc(incidents);
                          notify(`Đã xuất ${incidents.length} sự cố ra file DOCX.`, 'success');
                        } catch (err) {
                          notify(`Không thể xuất DOCX: ${err.message}`, 'error');
                        }
                      }}
                      disabled={incidents.length === 0}
                      className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-600 bg-[#0F172A] px-2.5 text-xs font-medium text-sky-300 hover:border-sky-400 disabled:opacity-50"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>DOCX</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await exportIncidentsListPdf(incidents);
                          notify(`Đã xuất ${incidents.length} sự cố ra file PDF.`, 'success');
                        } catch (err) {
                          notify(`Không thể xuất PDF: ${err.message}`, 'error');
                        }
                      }}
                      disabled={incidents.length === 0}
                      className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-600 bg-[#0F172A] px-2.5 text-xs font-medium text-red-300 hover:border-red-400 disabled:opacity-50"
                    >
                      <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left">
                    <thead className="border-b border-slate-700 bg-[#0F172A] text-slate-400">
                      <tr>
                        <th className="w-[155px] px-4 py-3">Mã sự cố</th>
                        <th className="min-w-[220px] px-4 py-3">Sự cố & Địa chỉ</th>
                        <th className="w-[170px] px-4 py-3">Loại</th>
                        <th className="w-[115px] px-4 py-3">Mức độ</th>
                        <th className="w-[130px] px-4 py-3">Trạng thái</th>
                        <th className="w-[125px] px-4 py-3 text-right">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/70">
                      {incidents.map((inc) => {
                        const sev = SEVERITY_META[inc.severity] || SEVERITY_META.MEDIUM;
                        const st = INCIDENT_STATUS_META[inc.status] || INCIDENT_STATUS_META.PENDING;
                        const isSelected = inc.id === selectedIncidentId;
                        return (
                          <tr
                            key={inc.id}
                            onClick={() => setSelectedIncidentId(inc.id)}
                            className={`cursor-pointer transition ${
                              isSelected ? 'bg-emerald-950/45' : 'hover:bg-[#272F42]/60'
                            }`}
                          >
                            <td className="px-4 py-3.5 align-top font-mono text-xs font-bold tracking-wide text-emerald-400 whitespace-nowrap">
                              {inc.code}
                            </td>
                            <td className="px-4 py-3.5 align-top">
                              <div className="text-sm leading-snug font-semibold text-white">{inc.title}</div>
                              <div className="mt-1 text-[11px] leading-relaxed text-slate-400">{inc.address || '—'}</div>
                            </td>
                            <td className="px-4 py-3.5 align-top text-xs text-slate-300">
                              {inc.incidentTypeName}
                            </td>
                            <td className="px-4 py-3.5 align-top whitespace-nowrap">
                              <span className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${sev.badge}`}>
                                {sev.label}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 align-top whitespace-nowrap">
                              <span className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${st.badge}`}>
                                {st.label}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right align-top font-mono text-[11px] text-slate-400 whitespace-nowrap">
                              {formatTime(inc.createdAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {activeNav === 'dispatches' && (
            <DispatchesView
              currentUser={currentUser}
              realtimeTick={realtimeTick}
              onOpenIncident={openIncidentFromAnywhere}
              onNotify={notify}
            />
          )}

          {activeNav === 'analytics' && !isCitizen && (
            <AnalyticsView
              incidents={incidents}
              realtimeTick={realtimeTick}
              onNotify={notify}
            />
          )}

          {activeNav === 'feedbacks' && (
            <FeedbacksView currentUser={currentUser} realtimeTick={realtimeTick} onNotify={notify} />
          )}

          {activeNav === 'support-chat' && isAdmin && (
            <SupportChatAdminView currentUser={currentUser} chatTick={chatTick} onNotify={notify} />
          )}

          {activeNav === 'units-users' && (
            <UnitsUsersView
              units={units}
              users={users}
              roles={roles}
              onRefresh={loadAll}
              onNotify={notify}
            />
          )}

          {activeNav === 'catalog' && (
            <CatalogView
              incidentTypes={incidentTypes}
              roles={roles}
              onRefresh={loadAll}
              onNotify={notify}
            />
          )}

          {activeNav === 'profile' && (
            <ProfileView
              currentUser={currentUser}
              incidents={incidents}
              unreadCount={unreadCount}
              dutyBusy={dutyBusy}
              onDutyUpdate={handleDutyUpdate}
              onUserUpdated={(updated) => {
                setCurrentUser(updated);
                loadAll();
              }}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <CreateIncidentModal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setCreatePreset(null);
        }}
        incidentTypes={incidentTypes}
        currentUser={currentUser}
        pickedLocation={pickedLocation}
        preset={createPreset}
        onRequestMapPick={() => {
          setCreateOpen(false);
          setActiveNav('map');
          setPickMode(true);
        }}
        onCreated={(created) => {
          notify(`Đã tạo sự cố ${created.code}`, 'success');
          setSelectedIncidentId(created.id);
          loadAll();
        }}
      />

      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkRead={async (id) => {
          await api.markNotificationRead(id);
          loadNotifications();
        }}
        onMarkAllRead={async () => {
          if (!currentUser?.id) return;
          await api.markAllNotificationsRead(currentUser.id);
          loadNotifications();
        }}
        onDelete={async (id) => {
          await api.deleteNotification(id);
          loadNotifications();
        }}
        onOpenIncident={openIncidentFromAnywhere}
      />

      <AnnouncementManagerModal
        open={announceOpen}
        onClose={() => setAnnounceOpen(false)}
        onChanged={loadAnnouncement}
        onNotify={notify}
      />

      {!isAdmin && (
        <SupportChatWidget currentUser={currentUser} chatTick={chatTick} onNotify={notify} />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-4 z-[1300] rounded-lg border px-4 py-2.5 text-xs font-medium shadow-xl lg:left-[88px] ${
            toast.type === 'error'
              ? 'border-red-500/60 bg-red-950 text-red-100'
              : 'border-emerald-500/60 bg-emerald-950 text-emerald-100'
          }`}
        >
          {toast.message}
        </div>
      )}
      </div>
    </div>
  );
}
