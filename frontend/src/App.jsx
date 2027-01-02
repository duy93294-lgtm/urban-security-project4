import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  Clock,
  Crosshair,
  Download,
  FileDown,
  FileText,
  Headphones,
  Hourglass,
  ListChecks,
  LogOut,
  Map as MapIcon,
  MapPin,
  Megaphone,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { API_BASE, api, authStorage } from './api';
import { exportIncidentsListDoc, exportIncidentsListPdf } from './exportReport';
import {
  DUTY_STATUS_META,
  INCIDENT_STATUS_META,
  SEVERITY_META,
  formatTime,
  hasPermission,
  isAdminOrDispatcher,
} from './constants';
import {
  getAreaLabel,
  getRolePrefix,
  pathForNav,
  resolveRouteForUser,
} from './routes';
import { EMPTY_INCIDENT_DRAFT, clearUserDraft, loadUserDraft, saveUserDraft } from './sessionDrafts';
import AuthPage from './components/AuthPage';
import TetDecorations from './components/TetDecorations';
import { AnnouncementManagerModal, AnnouncementTicker } from './components/AnnouncementBanner';

const SecurityMap = lazy(() => import('./components/SecurityMap'));
const IncidentDetailPanel = lazy(() => import('./components/IncidentDetailPanel'));
const CreateIncidentModal = lazy(() => import('./components/CreateIncidentModal'));
const DispatchesView = lazy(() => import('./components/DispatchesView'));
const AnalyticsView = lazy(() => import('./components/AnalyticsView'));
const UnitsUsersView = lazy(() => import('./components/UnitsUsersView'));
const CatalogView = lazy(() => import('./components/CatalogView'));
const RolesPermissionsView = lazy(() => import('./components/RolesPermissionsView'));
const NotificationsView = lazy(() => import('./components/NotificationsView'));
const FeedbacksView = lazy(() => import('./components/FeedbacksView'));
const SupportChatAdminView = lazy(() => import('./components/SupportChatAdminView'));
const SupportChatWidget = lazy(() => import('./components/SupportChatWidget'));
const ProfileView = lazy(() => import('./components/ProfileView'));
const NotificationDrawer = lazy(() => import('./components/NotificationDrawer'));
const CommandPalette = lazy(() => import('./components/CommandPalette'));

function ViewFallback({ label = 'Đang tải giao diện...' }) {
  return (
    <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-amber-200/60 bg-white/80 text-xs font-semibold text-stone-500 shadow-xs">
      {label}
    </div>
  );
}

const SEVERITY_RANK = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
const STATUS_RANK = { PENDING: 4, NEEDS_INFO: 4, IN_PROGRESS: 3, VERIFIED: 2, RESOLVED: 1, REJECTED: 0 };

const NAV_ITEMS = [
  { id: 'map', label: 'Bản đồ & Sự cố', icon: MapIcon, adminAreaOnly: false },
  { id: 'dispatches', label: 'Điều phối & Nhiệm vụ', employeeLabel: 'Công việc được giao', icon: Send, staffOnly: true },
  { id: 'notifications', label: 'Thông báo', icon: Bell, adminAreaOnly: false },
  { id: 'analytics', label: 'Thống kê & Phân tích', icon: BarChart3, staffOnly: true, requiredPerm: 'REPORT_VIEW' },
  { id: 'feedbacks', label: 'Góp ý & Phản hồi', icon: MessageSquare, adminAreaOnly: false },
  { id: 'support-chat', label: 'Chat hỗ trợ', icon: Headphones, adminAreaOnly: true, requiredPerm: 'NOTIFICATION_MANAGE' },
  { id: 'units-users', label: 'Đơn vị & Nhân sự', icon: Building2, adminAreaOnly: true, requiredPerm: 'USER_MANAGE' },
  { id: 'roles', label: 'Vai trò & Phân quyền', icon: ShieldCheck, adminAreaOnly: true, requiredPerm: 'SYSTEM_CONFIG' },
  { id: 'catalog', label: 'Danh mục hệ thống', icon: Settings, adminAreaOnly: true, requiredPerm: 'SYSTEM_CONFIG' },
  { id: 'profile', label: 'Hồ sơ cá nhân', icon: UserCircle, adminAreaOnly: false },
];

function getInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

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
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname || '/');
  const [routeTransitionTick, setRouteTransitionTick] = useState(0);
  const [tetEffects, setTetEffects] = useState(() => localStorage.getItem('urban_sec_tet_fx') !== 'off');
  const [routeGuardNotice, setRouteGuardNotice] = useState('');
  const [incidents, setIncidents] = useState([]);
  const [units, setUnits] = useState([]);
  const [users, setUsers] = useState([]);
  const [incidentTypes, setIncidentTypes] = useState([]);
  const [roles, setRoles] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [incidentSearch, setIncidentSearch] = useState('');
  const [sortMode, setSortMode] = useState('priority');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [cmdOpen, setCmdOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [incidentDraft, setIncidentDraft] = useState({ ...EMPTY_INCIDENT_DRAFT });
  const [pickMode, setPickMode] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = useState(null);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [chatTick, setChatTick] = useState(0);
  const [loading, setLoading] = useState(false);
  const [dutyBusy, setDutyBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [sidebarTouchExpanded, setSidebarTouchExpanded] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const sidebarRef = useRef(null);
  const accountMenuRef = useRef(null);
  const exportMenuRef = useRef(null);
  const sidebarExpanded = sidebarHovered || sidebarTouchExpanded;

  const selectedIncident = incidents.find((i) => i.id === selectedIncidentId) || null;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isAdmin = currentUser?.roleCode === 'admin';
  const isAdminArea = isAdminOrDispatcher(currentUser?.roleCode);
  const isCitizen = currentUser?.roleCode === 'user';
  const canManageBroadcast = hasPermission(currentUser, 'NOTIFICATION_MANAGE');

  const visibleNavItems = useMemo(
    () =>
      NAV_ITEMS.filter((n) => {
        if (n.adminAreaOnly && !isAdminArea) return false;
        if (n.staffOnly && isCitizen) return false;
        if (n.requiredPerm && !hasPermission(currentUser, n.requiredPerm)) return false;
        return true;
      }).map((n) => ({
        ...n,
        label: !isAdminArea && n.employeeLabel ? n.employeeLabel : n.label,
      })),
    [currentUser, isAdminArea, isCitizen]
  );

  const updateIncidentDraft = useCallback(
    (patch) => {
      setIncidentDraft((prev) => {
        const next = { ...prev, ...patch };
        if (currentUser?.id) {
          saveUserDraft(currentUser.id, 'incident_create', next);
        }
        return next;
      });
    },
    [currentUser?.id]
  );

  const resetIncidentDraft = useCallback(() => {
    if (currentUser?.id) {
      clearUserDraft(currentUser.id, 'incident_create');
    }
    setIncidentDraft({
      ...EMPTY_INCIDENT_DRAFT,
      incidentTypeId: incidentTypes[0] ? String(incidentTypes[0].id) : '',
    });
  }, [currentUser?.id, incidentTypes]);

  const clearSessionState = useCallback(() => {
    setIncidents([]);
    setUnits([]);
    setUsers([]);
    setRoles([]);
    setNotifications([]);
    setSelectedIncidentId(null);
    setStatusFilter('');
    setSeverityFilter('');
    setIncidentSearch('');
    setSortMode('priority');
    setLastSyncedAt(null);
    setCmdOpen(false);
    setCreateOpen(false);
    setPickMode(false);
    setNotifOpen(false);
    setAnnounceOpen(false);
    setAccountMenuOpen(false);
    setExportMenuOpen(false);
    setMobileNavOpen(false);
    setRouteGuardNotice('');
    setIncidentDraft({ ...EMPTY_INCIDENT_DRAFT });
  }, []);

  // Load ONLY the logged-in user's own isolated incident draft when currentUser changes
  useEffect(() => {
    if (!currentUser?.id) {
      setIncidentDraft({ ...EMPTY_INCIDENT_DRAFT });
      return;
    }
    setIncidentDraft(loadUserDraft(currentUser.id, 'incident_create', EMPTY_INCIDENT_DRAFT));
  }, [currentUser?.id, currentUser?.roleCode]);

  const navigateToPath = useCallback(
    (targetPath, { replace = false } = {}) => {
      if (!currentUser) {
        const next = '/login';
        if (window.location.pathname !== next) {
          window.history.replaceState(null, '', next);
        }
        setCurrentPath(next);
        return;
      }
      const res = resolveRouteForUser(targetPath, currentUser);
      const finalPath = res.redirectTo || res.route?.path || getRolePrefix(currentUser);
      if (window.location.pathname !== finalPath) {
        if (replace || res.redirectTo) {
          window.history.replaceState(null, '', finalPath);
        } else {
          window.history.pushState(null, '', finalPath);
        }
      }
      setCurrentPath(finalPath);
      setRouteTransitionTick((t) => t + 1);
      if (res.route?.nav) setActiveNav(res.route.nav);
      if (!res.allowed && res.reason) {
        setRouteGuardNotice(res.reason);
      } else if (!replace) {
        setRouteGuardNotice('');
      }
    },
    [currentUser]
  );

  const navigateToNav = useCallback(
    (navId) => {
      const path = pathForNav(navId, currentUser);
      navigateToPath(path);
    },
    [currentUser, navigateToPath]
  );

  // Sync browser URL on auth resolution & popstate (Back/Forward)
  useEffect(() => {
    if (authChecking) return;
    if (!currentUser) {
      if (window.location.pathname !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
      setCurrentPath('/login');
      document.title = 'Đăng nhập — Urban Security';
      return;
    }
    navigateToPath(window.location.pathname, { replace: true });
    const onPopState = () => navigateToPath(window.location.pathname, { replace: true });
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [authChecking, currentUser, navigateToPath]);

  const activeRouteInfo = useMemo(() => {
    if (!currentUser) return { path: '/login', title: 'Đăng nhập', breadcrumb: 'Đăng nhập' };
    const resolved = resolveRouteForUser(currentPath, currentUser);
    return resolved.route || { path: getRolePrefix(currentUser), title: 'Urban Security', breadcrumb: 'Tổng quan' };
  }, [currentPath, currentUser]);

  useEffect(() => {
    if (activeRouteInfo?.title) {
      document.title = `${activeRouteInfo.title} — Urban Security`;
    }
  }, [activeRouteInfo?.title]);

  // Close popovers & touch-expanded sidebar on outside click or Escape
  useEffect(() => {
    const onDown = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) setAccountMenuOpen(false);
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) setExportMenuOpen(false);
      if (sidebarRef.current && !sidebarRef.current.contains(e.target)) setSidebarTouchExpanded(false);
    };
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setAccountMenuOpen(false);
        setExportMenuOpen(false);
        return;
      }
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setExportMenuOpen(false);
        setSidebarTouchExpanded(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // Notify Leaflet map & Chart.js canvases to smoothly re-measure after push-sidebar transition
  useEffect(() => {
    const t = window.setTimeout(() => window.dispatchEvent(new Event('resize')), 260);
    return () => window.clearTimeout(t);
  }, [sidebarExpanded]);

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

  const canReadRoles =
    hasPermission(currentUser, 'USER_MANAGE') || hasPermission(currentUser, 'SYSTEM_CONFIG');

  // Split rarely-changing static catalogs from live operational data to avoid redundant API calls
  const loadCatalogs = useCallback(async () => {
    if (!currentUser) return;
    try {
      const [unitData, typeData, roleData] = await Promise.all([
        api.getUnits(),
        api.getIncidentTypes(),
        canReadRoles ? api.getRoles() : Promise.resolve([]),
      ]);
      setUnits(unitData || []);
      setIncidentTypes(typeData || []);
      setRoles(roleData || []);
    } catch (err) {
      if (err.status === 401) {
        clearSessionState();
        setCurrentUser(null);
      } else {
        notify(err.message, 'error');
      }
    }
  }, [currentUser, canReadRoles, notify, clearSessionState]);

  const loadLiveData = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const [incData, userData] = await Promise.all([
        api.getIncidents({ status: statusFilter, severity: severityFilter }),
        isCitizen ? Promise.resolve([]) : api.getUsers(),
      ]);
      setIncidents(incData || []);
      setUsers(userData || []);
      setLastSyncedAt(new Date());
    } catch (err) {
      if (err.status === 401) {
        clearSessionState();
        setCurrentUser(null);
      } else {
        notify(err.message, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser, isCitizen, statusFilter, severityFilter, notify, clearSessionState]);

  const loadAll = useCallback(async () => {
    await Promise.all([loadLiveData(), loadCatalogs()]);
  }, [loadLiveData, loadCatalogs]);

  const loadNotifications = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      const list = await api.getNotifications();
      setNotifications(list || []);
    } catch {
      // Non-blocking notification fetch
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadCatalogs();
  }, [loadCatalogs]);

  useEffect(() => {
    loadLiveData();
  }, [loadLiveData]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Live Realtime SSE subscription authenticated per user session (re-binds on login/logout/switch)
  useEffect(() => {
    const token = currentUser?.id ? authStorage.get() : null;
    const streamUrl = token
      ? `${API_BASE}/api/events/stream?token=${encodeURIComponent(token)}`
      : `${API_BASE}/api/events/stream`;
    const es = new EventSource(streamUrl);
    let liveTimer = null;
    let notifTimer = null;
    const scheduleLiveSync = () => {
      if (liveTimer) window.clearTimeout(liveTimer);
      liveTimer = window.setTimeout(() => {
        loadLiveData();
        loadNotifications();
        setRealtimeTick((n) => n + 1);
      }, 250);
    };
    const scheduleNotifSync = () => {
      if (notifTimer) window.clearTimeout(notifTimer);
      notifTimer = window.setTimeout(() => {
        loadNotifications();
        setRealtimeTick((n) => n + 1);
      }, 250);
    };

    es.addEventListener('CONNECTED', () => setSseConnected(true));
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);

    es.addEventListener('ANNOUNCEMENT_CHANGED', () => loadAnnouncement());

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
      scheduleLiveSync();
    });

    es.addEventListener('DISPATCH_CHANGED', () => scheduleLiveSync());

    es.addEventListener('FEEDBACK_CHANGED', () => setRealtimeTick((n) => n + 1));
    es.addEventListener('NOTIFICATION_CHANGED', (e) => {
      try {
        const data = JSON.parse(e.data || '{}');
        if (currentUser?.id && data.userId && Number(data.userId) !== Number(currentUser.id)) {
          return;
        }
      } catch {
        // Fallback: reload current user's own notifications
      }
      scheduleNotifSync();
    });
    es.addEventListener('SUPPORT_CHAT_CHANGED', () => setChatTick((n) => n + 1));

    return () => {
      if (liveTimer) window.clearTimeout(liveTimer);
      if (notifTimer) window.clearTimeout(notifTimer);
      es.close();
    };
  }, [currentUser?.id, loadLiveData, loadNotifications, loadAnnouncement, notify]);

  function handleLogout() {
    authStorage.clear();
    clearSessionState();
    setCurrentUser(null);
    setActiveNav('map');
    window.history.replaceState(null, '', '/login');
    setCurrentPath('/login');
  }

  function handleQuickSos() {
    const openWithLoc = (lat, lng, address) => {
      updateIncidentDraft({
        incidentTypeId: incidentDraft.incidentTypeId || (incidentTypes[0] ? String(incidentTypes[0].id) : ''),
        severity: 'CRITICAL',
        title: 'SOS KHẨN CẤP — Cần hỗ trợ ngay',
        address,
        lat: String(lat),
        lng: String(lng),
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

  function handleExportCsv(list) {
    const headers = ['Mã', 'Tiêu đề', 'Loại sự cố', 'Mức độ', 'Trạng thái', 'Địa chỉ', 'Lat', 'Lng', 'Người báo', 'Thời gian tạo'];
    const escapeCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = list.map((i) =>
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
    notify(`Đã xuất ${list.length} sự cố ra file CSV.`, 'success');
  }

  const displayedIncidents = useMemo(() => {
    const list = incidentSearch.trim()
      ? incidents.filter((inc) => {
          const q = incidentSearch.trim().toLowerCase();
          return (
            inc.code?.toLowerCase().includes(q) ||
            inc.title?.toLowerCase().includes(q) ||
            inc.address?.toLowerCase().includes(q) ||
            inc.incidentTypeName?.toLowerCase().includes(q)
          );
        })
      : [...incidents];
    return list.sort((a, b) => {
      if (sortMode === 'priority') {
        const aOpen = a.status !== 'RESOLVED' && a.status !== 'REJECTED' ? 1 : 0;
        const bOpen = b.status !== 'RESOLVED' && b.status !== 'REJECTED' ? 1 : 0;
        if (aOpen !== bOpen) return bOpen - aOpen;
        const sevDiff = (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0);
        if (sevDiff !== 0) return sevDiff;
        const stDiff = (STATUS_RANK[b.status] || 0) - (STATUS_RANK[a.status] || 0);
        if (stDiff !== 0) return stDiff;
      }
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [incidents, incidentSearch, sortMode]);

  const kpis = useMemo(
    () => ({
      total: incidents.length,
      pending: incidents.filter((i) => i.status === 'PENDING' || i.status === 'NEEDS_INFO').length,
      active: incidents.filter((i) => i.status === 'IN_PROGRESS' || i.status === 'VERIFIED').length,
      critical: incidents.filter(
        (i) => i.severity === 'CRITICAL' && i.status !== 'RESOLVED' && i.status !== 'REJECTED'
      ).length,
      availableResponders: users.filter((u) => u.dutyStatus === 'AVAILABLE').length,
    }),
    [incidents, users]
  );

  const handleMapPickLocation = useCallback(
    (loc) => {
      updateIncidentDraft({
        lat: String(loc.lat),
        lng: String(loc.lng),
        ...(loc.address ? { address: loc.address } : {}),
      });
      setPickMode(false);
      setCreateOpen(true);
    },
    [updateIncidentDraft]
  );

  const handleMapCancelPick = useCallback(() => {
    setPickMode(false);
    setCreateOpen(true);
  }, []);

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm font-medium text-slate-600">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="flex min-h-screen flex-col">
        <div className="tet-top-ribbon" aria-hidden="true" />
        <AnnouncementTicker announcement={activeAnnouncement} isAdmin={false} />
        <div className="flex-1">
          <AuthPage
            onAuthenticated={(user) => {
              clearSessionState();
              setCurrentUser(user);
              const home = getRolePrefix(user);
              window.history.replaceState(null, '', home);
              setCurrentPath(home);
              setRouteTransitionTick((t) => t + 1);
              setActiveNav('map');
              notify(`Chào Xuân 2027 — Xin chào ${user.fullName}!`, 'success');
            }}
          />
        </div>
      </div>
    );
  }

  function openIncidentFromAnywhere(incidentId) {
    navigateToNav('map');
    setSelectedIncidentId(incidentId);
  }

  const dutyMeta = DUTY_STATUS_META[currentUser.dutyStatus] || DUTY_STATUS_META.OFFLINE;
  const hasQuickFilter = Boolean(statusFilter || severityFilter || incidentSearch.trim());

  function handleKpiClick(kind) {
    if (kind === 'all') {
      setStatusFilter('');
      setSeverityFilter('');
      setIncidentSearch('');
    } else if (kind === 'pending') {
      setSeverityFilter('');
      setStatusFilter((prev) => (prev === 'PENDING' ? '' : 'PENDING'));
    } else if (kind === 'active') {
      setSeverityFilter('');
      setStatusFilter((prev) => (prev === 'IN_PROGRESS' ? '' : 'IN_PROGRESS'));
    } else if (kind === 'critical') {
      setStatusFilter('');
      setSeverityFilter((prev) => (prev === 'CRITICAL' ? '' : 'CRITICAL'));
    } else if (kind === 'responders' && isAdminArea && hasPermission(currentUser, 'USER_MANAGE')) {
      navigateToNav('units-users');
    }
  }

  const sessionKey = `${currentUser.id}:${currentUser.roleCode}`;

  return (
    <div key={sessionKey} className="relative z-10 flex min-h-screen flex-col text-stone-900">
      {routeTransitionTick > 0 && (
        <div key={routeTransitionTick} className="route-progress-bar" aria-hidden="true" />
      )}
      <TetDecorations enabled={tetEffects} intensity="subtle" />
      <div className="tet-top-ribbon" aria-hidden="true" />
      <AnnouncementTicker
        announcement={activeAnnouncement}
        isAdmin={isAdmin}
        onOpenManager={() => setAnnounceOpen(true)}
      />

      {/* Mobile Drawer (< md) */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-[1200] flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-76 max-w-[85vw] flex-col overflow-y-auto border-r border-slate-200 bg-white p-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="brand-logo">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="leading-tight">
                  <div className="text-sm font-extrabold tracking-tight text-gradient">
                    URBAN SEC
                  </div>
                  <div className="text-[11px] text-slate-500">Giám sát & Điều phối</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Đóng menu điều hướng"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600"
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
                      navigateToNav(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`inline-flex h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-brand-500 text-white'
                        : 'border border-slate-200/80 bg-slate-50/70 text-slate-700 hover:bg-brand-50 hover:text-brand-700'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto space-y-2 border-t border-slate-200 pt-3">
              {!isCitizen && (
                <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1.5 text-xs">
                  <select
                    aria-label="Trạng thái trực di động"
                    disabled={dutyBusy}
                    value={currentUser.dutyStatus || 'OFFLINE'}
                    onChange={(e) => handleDutyUpdate(e.target.value, false)}
                    className="h-9 flex-1 rounded-lg bg-white px-2 text-xs font-medium text-slate-800"
                  >
                    {Object.entries(DUTY_STATUS_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={dutyBusy}
                    onClick={() => handleDutyUpdate(null, true)}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-white"
                  >
                    <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                    GPS
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-600 hover:bg-rose-100"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Đăng xuất
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* App Shell: Fixed/Sticky Left Hover-Expand Push Sidebar + Auto-Adjusting Main Column */}
      <div className="flex min-h-0 flex-1">
        {/* Desktop & Tablet Collapsible Hover-Expand Push Sidebar (72px -> 248px, touch-tap toggle on non-hover devices) */}
        <aside
          ref={sidebarRef}
          aria-label="Thanh điều hướng bên trái"
          onMouseEnter={() => setSidebarHovered(true)}
          onMouseLeave={() => setSidebarHovered(false)}
          className={`collapsible-sidebar hidden shrink-0 flex-col md:sticky md:top-0 md:z-[1060] md:flex md:h-screen md:self-start ${
            sidebarExpanded ? 'is-expanded p-3.5' : 'p-3'
          }`}
        >
          {/* Brand Header (tap on touch devices to toggle expand/collapse) */}
          <button
            type="button"
            onClick={() => {
              const isTouch = window.matchMedia?.('(hover: none)').matches;
              if (isTouch) {
                setSidebarTouchExpanded((v) => !v);
              } else {
                navigateToNav('map');
              }
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              setSidebarTouchExpanded((v) => !v);
            }}
            title={sidebarExpanded ? 'Urban Security' : 'Urban Security (Chạm để mở rộng / thu gọn)'}
            aria-label="Urban Security — Mở rộng hoặc thu gọn thanh điều hướng"
            aria-expanded={sidebarExpanded}
            className="mb-5 flex w-full items-center gap-3 rounded-2xl p-1 text-left transition hover:bg-slate-100/80"
          >
            <div className="brand-logo shrink-0">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="sidebar-label min-w-0 leading-tight">
              <div className="text-sm font-extrabold tracking-tight text-gradient">
                URBAN SEC
              </div>
              <div className="text-[11px] font-semibold text-amber-700">
                Xuân 2027 · Điều phối
              </div>
            </div>
          </button>

          {/* Navigation Items (Icons when collapsed + Tooltip; Full Icon + Label when expanded) */}
          <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col gap-1.5">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={!sidebarExpanded ? item.label : undefined}
                  aria-label={item.label}
                  onClick={() => {
                    navigateToNav(item.id);
                    setSidebarTouchExpanded(false);
                  }}
                  className={`sidebar-item relative flex h-11 w-full items-center rounded-xl text-[13px] font-bold transition ${
                    sidebarExpanded ? 'justify-start gap-3 px-3.5' : 'justify-center px-0'
                  } ${
                    isActive
                      ? 'bg-brand-500 text-white shadow-md'
                      : 'text-slate-600 hover:bg-brand-50/80 hover:text-brand-700'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="sidebar-label">{item.label}</span>
                  <span className="sidebar-tooltip" role="tooltip">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Live SSE Status Footer */}
          <div
            title={sseConnected ? 'Hệ thống trực tuyến · Realtime SSE' : 'Đang kết nối lại...'}
            className={`mt-auto flex items-center rounded-xl border border-slate-200/80 bg-slate-50 py-2.5 text-[11px] ${
              sidebarExpanded ? 'justify-between gap-2 px-3' : 'justify-center px-0'
            }`}
          >
            <span className="inline-flex items-center gap-2 font-semibold text-emerald-700">
              <span
                className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${
                  sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                }`}
                aria-hidden="true"
              />
              <span className="sidebar-label">
                {sseConnected ? 'LIVE SSE' : 'Đang nối...'}
              </span>
            </span>
            {sidebarExpanded && (
              <span className="sidebar-label font-mono text-[10px] text-slate-400">MySQL</span>
            )}
          </div>
        </aside>

        {/* Right Main Column (Automatically adjusts width/position as Sidebar expands/collapses) */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Single-Row Sticky Utility Topbar */}
          <header className="glass-header sticky top-0 z-[1050] w-full">
            <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  aria-label="Mở menu điều hướng"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 md:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="brand-logo shrink-0 md:hidden">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="min-w-0 leading-tight">
                  <nav aria-label="Breadcrumb" className="hidden items-center gap-1 whitespace-nowrap text-[11px] font-medium text-slate-500 sm:flex">
                    <button
                      type="button"
                      onClick={() => navigateToNav('map')}
                      className="hover:text-brand-600"
                    >
                      {getAreaLabel(getRolePrefix(currentUser))}
                    </button>
                    <ChevronRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    <span className="truncate font-semibold text-slate-700">
                      {activeRouteInfo.breadcrumb}
                    </span>
                    <span className="ml-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-600">
                      {currentPath}
                    </span>
                  </nav>
                  <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                    {activeRouteInfo.title}
                  </h1>
                </div>
              </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Linear/Vercel-style Ctrl+K Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Tìm nhanh và lệnh tắt (Ctrl+K)"
              className="hidden h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50/90 px-3 text-xs font-medium text-slate-500 transition hover:border-brand-300 hover:bg-white hover:text-slate-800 2xl:inline-flex"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Tìm nhanh...</span>
              <kbd className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                Ctrl K
              </kbd>
            </button>

            {canManageBroadcast && (
              <button
                type="button"
                onClick={() => setAnnounceOpen(true)}
                title="Quản lý thông báo lớn chạy đầu trang"
                aria-label="Quản lý thông báo lớn"
                className="hidden h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-700 hover:bg-amber-100 xl:inline-flex"
              >
                <Megaphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Thông báo lớn</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setTetEffects((v) => {
                  const next = !v;
                  localStorage.setItem('urban_sec_tet_fx', next ? 'on' : 'off');
                  return next;
                });
              }}
              aria-pressed={tetEffects}
              title={tetEffects ? 'Tắt hiệu ứng hoa mai/đào rơi' : 'Bật hiệu ứng hoa mai/đào rơi'}
              aria-label={tetEffects ? 'Tắt hiệu ứng Tết' : 'Bật hiệu ứng Tết'}
              className={`hidden h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 text-xs font-semibold transition md:inline-flex ${
                tetEffects
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  : 'border-slate-200 bg-white text-slate-500 hover:border-amber-200 hover:text-amber-700'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
              <span className="hidden 2xl:inline">Xuân 2027</span>
            </button>

            <button
              type="button"
              onClick={handleQuickSos}
              className="tet-shimmer-btn inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-3 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(225,29,72,0.55)] transition hover:bg-rose-700 sm:px-3.5"
            >
              <Siren className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>SOS</span>
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              title="Báo cáo sự cố mới"
              aria-label="Báo cáo sự cố mới"
              className="tet-shimmer-btn inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-brand-500 px-3 text-xs font-bold text-white sm:px-3.5"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Báo cáo sự cố</span>
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label={`Mở thông báo (${unreadCount} chưa đọc)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-600"
            >
              <Bell className="h-4.5 w-4.5" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Account Popover (Duty/GPS, Refresh, Logout) */}
            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-label="Mở menu tài khoản"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 text-xs transition hover:border-brand-300 sm:pr-3"
              >
                <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-500 font-mono text-[10px] font-bold text-white">
                  {getInitials(currentUser.fullName)}
                  {!isCitizen && (
                    <span
                      className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white"
                      style={{ backgroundColor: dutyMeta.color }}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="hidden max-w-[140px] truncate font-semibold text-slate-800 sm:inline">
                  {currentUser.fullName}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition ${accountMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute top-12 right-0 z-[1100] w-72 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl"
                >
                  <div className="flex items-center gap-3 pb-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 font-mono text-xs font-bold text-white">
                      {getInitials(currentUser.fullName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-slate-900">{currentUser.fullName}</div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="rounded-md bg-brand-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-700">
                          {currentUser.roleCode}
                        </span>
                        {currentUser.unitName && <span className="truncate">{currentUser.unitName}</span>}
                      </div>
                    </div>
                  </div>

                  {!isCitizen && (
                    <div className="mb-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-600">Trạng thái trực ca</span>
                        <span className="font-semibold" style={{ color: dutyMeta.color }}>
                          ● {dutyMeta.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Trạng thái trực của tôi"
                          disabled={dutyBusy}
                          value={currentUser.dutyStatus || 'OFFLINE'}
                          onChange={(e) => handleDutyUpdate(e.target.value, false)}
                          className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800"
                        >
                          {Object.entries(DUTY_STATUS_META).map(([k, v]) => (
                            <option key={k} value={k}>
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
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-500 px-2.5 text-[11px] font-semibold text-white disabled:opacity-50"
                        >
                          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                          GPS
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1 border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        navigateToNav('profile');
                        setAccountMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <UserCircle className="h-4 w-4 text-brand-500" aria-hidden="true" />
                      Hồ sơ cá nhân & Đổi mật khẩu
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setAnnounceOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50 lg:hidden"
                      >
                        <Megaphone className="h-4 w-4" aria-hidden="true" />
                        Thông báo lớn đầu trang
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        loadAll();
                        loadNotifications();
                        setAccountMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RefreshCw className={`h-4 w-4 text-slate-500 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                      Làm mới dữ liệu
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-4 sm:px-5 sm:py-5">
        {routeGuardNotice && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
          >
            <span>{routeGuardNotice}</span>
            <button
              type="button"
              onClick={() => setRouteGuardNotice('')}
              aria-label="Đóng cảnh báo quyền truy cập"
              className="rounded-lg px-2 py-1 text-rose-600 hover:bg-rose-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
        <div key={activeNav} className="page-transition-enter">
        <Suspense fallback={<ViewFallback />}>
        {activeNav === 'map' && (
          <div className="space-y-4">
            {/* Interactive Bento KPI Bar (Click a card to filter immediately!) */}
            <div
              className={`grid grid-cols-2 gap-2.5 ${
                isCitizen ? 'lg:grid-cols-4' : 'lg:grid-cols-5'
              }`}
            >
              {[
                {
                  kind: 'all',
                  label: 'Tổng sự cố',
                  val: kpis.total,
                  valCls: 'text-stone-900',
                  pillBg: 'bg-red-50 text-red-600',
                  color: '#DC2626',
                  icon: ListChecks,
                  active: !statusFilter && !severityFilter,
                },
                {
                  kind: 'pending',
                  label: 'Chờ duyệt',
                  val: kpis.pending,
                  valCls: 'text-amber-600',
                  pillBg: 'bg-amber-50 text-amber-600',
                  color: '#F59E0B',
                  icon: Hourglass,
                  active: statusFilter === 'PENDING',
                },
                {
                  kind: 'active',
                  label: 'Đang xử lý',
                  val: kpis.active,
                  valCls: 'text-sky-600',
                  pillBg: 'bg-sky-50 text-sky-600',
                  color: '#0EA5E9',
                  icon: Activity,
                  active: statusFilter === 'IN_PROGRESS',
                },
                {
                  kind: 'critical',
                  label: 'Khẩn cấp đang mở',
                  val: kpis.critical,
                  valCls: 'text-rose-600',
                  pillBg: 'bg-rose-50 text-rose-600',
                  color: '#F43F5E',
                  icon: Siren,
                  active: severityFilter === 'CRITICAL',
                },
                ...(!isCitizen
                  ? [
                      {
                        kind: 'responders',
                        label: 'Nhân sự sẵn sàng',
                        val: kpis.availableResponders,
                        valCls: 'text-emerald-600',
                        pillBg: 'bg-emerald-50 text-emerald-600',
                        color: '#10B981',
                        icon: Users,
                        spanTwoOnMobile: true,
                        active: false,
                      },
                    ]
                  : []),
              ].map((k, idx) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => handleKpiClick(k.kind)}
                  title={
                    k.kind === 'responders'
                      ? isAdmin
                        ? 'Mở quản lý nhân sự'
                        : 'Số nhân sự đang sẵn sàng'
                      : `Bấm để lọc: ${k.label}`
                  }
                  className={`kpi-card animate-fade-up stagger-${idx + 1} flex items-center justify-between gap-3 text-left ${
                    k.spanTwoOnMobile ? 'col-span-2 lg:col-span-1' : ''
                  } ${k.active ? 'ring-2 ring-brand-500/70 border-brand-300' : ''}`}
                  style={{ '--kpi-color': k.color }}
                >
                  <div>
                    <div className="text-[11px] font-semibold tracking-wide text-slate-500">
                      {k.label}
                    </div>
                    <div className={`mt-0.5 font-mono text-2xl font-extrabold tracking-tight sm:text-3xl ${k.valCls}`}>
                      {k.val}
                    </div>
                  </div>
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${k.pillBg}`}>
                    <k.icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                </button>
              ))}
            </div>

            {/* Map-First Split Canvas: Map (8 cols) + Live Stream / Detail (4 cols) */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div className="xl:col-span-8">
                <SecurityMap
                  incidents={displayedIncidents}
                  units={units}
                  users={users}
                  selectedIncidentId={selectedIncidentId}
                  onSelectIncident={setSelectedIncidentId}
                  pickMode={pickMode}
                  onPickLocation={handleMapPickLocation}
                  onCancelPick={handleMapCancelPick}
                />
              </div>

              <div className="xl:col-span-4">
                {selectedIncident ? (
                  <IncidentDetailPanel
                    incident={selectedIncident}
                    incidentTypes={incidentTypes}
                    units={units}
                    users={users}
                    currentUser={currentUser}
                    realtimeTick={realtimeTick}
                    onClose={() => setSelectedIncidentId(null)}
                    onRefresh={async () => {
                      await loadAll();
                      await loadNotifications();
                    }}
                    onNotify={notify}
                  />
                ) : (
                  <section className="bento-card flex h-[548px] flex-col overflow-hidden lg:h-[584px]">
                    <div className="space-y-2.5 border-b border-slate-100 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h2 className="text-sm font-bold text-slate-900">Sự cố trực tuyến</h2>
                              <span className="rounded-full bg-brand-50 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-600">
                                {displayedIncidents.length}
                              </span>
                            </div>
                            {lastSyncedAt && (
                              <div className="text-[10px] font-medium text-slate-400">
                                Đồng bộ lúc {lastSyncedAt.toLocaleTimeString('vi-VN')}
                              </div>
                            )}
                          </div>
                          {hasQuickFilter && (
                            <button
                              type="button"
                              onClick={() => handleKpiClick('all')}
                              className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-200"
                            >
                              Xóa lọc
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[10px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setSortMode('priority')}
                              className={`rounded-lg px-2 py-1 transition ${
                                sortMode === 'priority'
                                  ? 'bg-white text-brand-600 shadow-2xs'
                                  : 'text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              Ưu tiên
                            </button>
                            <button
                              type="button"
                              onClick={() => setSortMode('latest')}
                              className={`rounded-lg px-2 py-1 transition ${
                                sortMode === 'latest'
                                  ? 'bg-white text-brand-600 shadow-2xs'
                                  : 'text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              Mới nhất
                            </button>
                          </div>

                          <div className="relative" ref={exportMenuRef}>
                          <button
                            type="button"
                            disabled={displayedIncidents.length === 0}
                            onClick={() => setExportMenuOpen((v) => !v)}
                            aria-expanded={exportMenuOpen}
                            className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:border-brand-300 hover:text-brand-700 disabled:opacity-40"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Xuất</span>
                            <ChevronDown className="h-3 w-3" aria-hidden="true" />
                          </button>

                          {exportMenuOpen && (
                            <div className="absolute top-9 right-0 z-[1040] w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                              <button
                                type="button"
                                onClick={() => {
                                  setExportMenuOpen(false);
                                  handleExportCsv(displayedIncidents);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                Xuất bảng CSV
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  setExportMenuOpen(false);
                                  try {
                                    await exportIncidentsListDoc(displayedIncidents);
                                    notify(`Đã xuất ${displayedIncidents.length} sự cố ra file DOCX.`, 'success');
                                  } catch (err) {
                                    notify(`Không thể xuất DOCX: ${err.message}`, 'error');
                                  }
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                              >
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                Xuất Word (.docx)
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  setExportMenuOpen(false);
                                  try {
                                    await exportIncidentsListPdf(displayedIncidents);
                                    notify(`Đã xuất ${displayedIncidents.length} sự cố ra file PDF.`, 'success');
                                  } catch (err) {
                                    notify(`Không thể xuất PDF: ${err.message}`, 'error');
                                  }
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                              >
                                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                                Xuất báo cáo PDF
                              </button>
                            </div>
                          )}
                        </div>
                        </div>
                      </div>

                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={incidentSearch}
                          onChange={(e) => setIncidentSearch(e.target.value)}
                          placeholder="Tìm nhanh theo mã, tiêu đề, địa chỉ..."
                          aria-label="Tìm nhanh sự cố"
                          className="h-8 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label="Lọc trạng thái sự cố"
                          value={statusFilter}
                          onChange={(e) => setStatusFilter(e.target.value)}
                          className="h-8 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700"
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
                          className="h-8 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700"
                        >
                          <option value="">Tất cả mức độ</option>
                          {Object.entries(SEVERITY_META).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                      {displayedIncidents.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                          Không có sự cố nào phù hợp bộ lọc.
                        </div>
                      ) : (
                        displayedIncidents.map((inc) => {
                          const sev = SEVERITY_META[inc.severity] || SEVERITY_META.MEDIUM;
                          const st = INCIDENT_STATUS_META[inc.status] || INCIDENT_STATUS_META.PENDING;
                          return (
                            <button
                              key={inc.id}
                              type="button"
                              onClick={() => setSelectedIncidentId(inc.id)}
                              style={{ borderLeftColor: sev.color }}
                              className="group w-full rounded-2xl border border-l-4 border-slate-200/80 bg-white p-3.5 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-brand-600">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: sev.color }}
                                    aria-hidden="true"
                                  />
                                  {inc.code}
                                </span>
                                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badge}`}>
                                  {st.label}
                                </span>
                              </div>

                              <h3 className="mt-1.5 line-clamp-1 text-sm font-bold text-slate-900 group-hover:text-brand-600">
                                {inc.title}
                              </h3>

                              <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                                <MapPin className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                                <span className="truncate">{inc.address || 'Chưa cập nhật địa chỉ'}</span>
                              </div>

                              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
                                <div className="flex items-center gap-1.5">
                                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sev.badge}`}>
                                    {sev.label}
                                  </span>
                                  <span className="truncate text-slate-500">{inc.incidentTypeName}</span>
                                </div>
                                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-slate-400">
                                  <Clock className="h-3 w-3" aria-hidden="true" />
                                  {formatTime(inc.createdAt)}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </section>
                )}
              </div>
            </div>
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

        {activeNav === 'notifications' && (
          <NotificationsView
            currentUser={currentUser}
            users={users}
            realtimeTick={realtimeTick}
            onOpenIncident={openIncidentFromAnywhere}
            onSyncedGlobal={(updatedItem) => {
              if (updatedItem?.id) {
                setNotifications((prev) =>
                  prev.map((x) => (x.id === updatedItem.id ? updatedItem : x))
                );
              }
              return loadNotifications();
            }}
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

        {activeNav === 'support-chat' && isAdminArea && (
          <SupportChatAdminView currentUser={currentUser} chatTick={chatTick} onNotify={notify} />
        )}

        {activeNav === 'units-users' && isAdminArea && (
          <UnitsUsersView
            units={units}
            users={users}
            roles={roles}
            currentUser={currentUser}
            onRefresh={loadAll}
            onNotify={notify}
          />
        )}

        {activeNav === 'roles' && isAdminArea && (
          <RolesPermissionsView
            currentUser={currentUser}
            roles={roles}
            onRefresh={async () => {
              await loadAll();
              const fresh = await api.me().catch(() => null);
              if (fresh) setCurrentUser(fresh);
            }}
            onNotify={notify}
          />
        )}

        {activeNav === 'catalog' && isAdminArea && (
          <CatalogView
            incidentTypes={incidentTypes}
            roles={roles}
            onOpenRoles={() => navigateToNav('roles')}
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
        </Suspense>
        </div>
      </main>
        </div>
      </div>

      {/* Modals & Drawers (Lazy-loaded on demand) */}
      <Suspense fallback={null}>
      {createOpen && (
      <CreateIncidentModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCancel={() => {
          setCreateOpen(false);
          setPickMode(false);
          resetIncidentDraft();
        }}
        incidentTypes={incidentTypes}
        currentUser={currentUser}
        draft={incidentDraft}
        onDraftChange={updateIncidentDraft}
        onRequestMapPick={() => {
          setCreateOpen(false);
          navigateToNav('map');
          setPickMode(true);
        }}
        onCreated={(created) => {
          notify(`Đã tạo sự cố ${created.code}`, 'success');
          setIncidents((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
          setSelectedIncidentId(created.id);
          loadLiveData();
          loadNotifications();
        }}
      />
      )}

      {notifOpen && (
      <NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkRead={async (id) => {
          await api.markNotificationRead(id);
          loadNotifications();
        }}
        onUpdateActionStatus={async (id, actionStatus) => {
          await api.updateNotificationActionStatus(id, actionStatus);
          loadNotifications();
          notify('Đã cập nhật trạng thái xử lý thông báo.', 'success');
        }}
        onMarkAllRead={async () => {
          if (!currentUser?.id) return;
          await api.markAllNotificationsRead();
          loadNotifications();
        }}
        onDelete={async (id) => {
          await api.deleteNotification(id);
          loadNotifications();
        }}
        onOpenIncident={openIncidentFromAnywhere}
        onOpenFullPage={() => navigateToNav('notifications')}
      />
      )}

      {announceOpen && (
      <AnnouncementManagerModal
        open={announceOpen}
        onClose={() => setAnnounceOpen(false)}
        onChanged={loadAnnouncement}
        onNotify={notify}
      />
      )}

      {cmdOpen && (
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        navItems={visibleNavItems}
        incidents={incidents}
        isAdmin={canManageBroadcast}
        onSelectNav={navigateToNav}
        onSelectIncident={openIncidentFromAnywhere}
        onQuickSos={handleQuickSos}
        onOpenCreate={() => setCreateOpen(true)}
        onOpenNotifications={() => navigateToNav('notifications')}
        onOpenAnnouncements={() => setAnnounceOpen(true)}
        onRefresh={() => {
          loadAll();
          loadNotifications();
        }}
      />
      )}

      {!isAdminArea && (
        <SupportChatWidget currentUser={currentUser} chatTick={chatTick} onNotify={notify} />
      )}
      </Suspense>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 left-4 z-[1300] rounded-2xl border px-4 py-2.5 text-xs font-semibold shadow-xl md:left-[88px] ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
