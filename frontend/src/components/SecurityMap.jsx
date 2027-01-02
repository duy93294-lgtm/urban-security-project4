import { memo, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Layers,
  MapPin,
  MousePointerClick,
  Search,
  Volume2,
  VolumeX,
  AlertTriangle,
} from 'lucide-react';
import {
  AGENCY_META,
  DUTY_STATUS_META,
  INCIDENT_STATUS_META,
  SEVERITY_META,
} from '../constants';

const TILE_PROVIDERS = {
  voyager: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors',
  },
  minimal: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics',
  },
};

function createIncidentIcon(severity, status, isSelected) {
  const color = SEVERITY_META[severity]?.color || '#0EA5E9';
  const isCriticalActive =
    severity === 'CRITICAL' && status !== 'RESOLVED' && status !== 'REJECTED';
  const ring = isSelected ? 'outline: 3px solid #2563EB; outline-offset: 2px;' : '';
  const size = isSelected ? 32 : 26;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="${isCriticalActive ? 'critical-marker-pulse' : ''}" style="
      width:${size}px;height:${size}px;border-radius:9999px;
      background:${color};border:2.5px solid #FFFFFF;${ring}
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 4px 12px rgba(15,23,42,0.32);
    ">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    </div>`,
  });
}

function createUnitIcon(agencyType) {
  const meta = AGENCY_META[agencyType] || { color: '#64748B', short: 'DV' };
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="
      width:28px;height:28px;border-radius:8px;
      background:#FFFFFF;border:2px solid ${meta.color};color:${meta.color};
      font:700 9px 'JetBrains Mono',monospace;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 4px 10px rgba(15,23,42,0.18);
    ">${meta.short}</div>`,
  });
}

function createResponderIcon(dutyStatus) {
  const color = DUTY_STATUS_META[dutyStatus]?.color || '#64748B';
  return L.divIcon({
    className: '',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div style="
      width:18px;height:18px;border-radius:9999px;
      background:${color};border:2px solid #F8FAFC;
      box-shadow:0 2px 6px rgba(0,0,0,0.65);
    "></div>`,
  });
}

function playAlarmBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    osc.onended = () => ctx.close();
  } catch {
    // Ignore autoplay restriction errors
  }
}

function SecurityMap({
  incidents,
  units,
  users,
  selectedIncidentId,
  onSelectIncident,
  pickMode,
  onPickLocation,
  onCancelPick,
}) {
  const containerRef = useRef(null);
  const mapWrapperRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const layersRef = useRef({ incidents: null, units: null, responders: null, search: null });

  const [mapStyle, setMapStyle] = useState('voyager');
  const [mapActive, setMapActive] = useState(false);
  const [showLayers, setShowLayers] = useState({ incidents: true, units: true, responders: true });
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [alarmOn, setAlarmOn] = useState(false);

  const criticalCount = incidents.filter(
    (i) => i.severity === 'CRITICAL' && i.status !== 'RESOLVED' && i.status !== 'REJECTED'
  ).length;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: false, scrollWheelZoom: false }).setView([10.7725, 106.698], 13);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    mapRef.current = map;
    layersRef.current = {
      incidents: L.layerGroup().addTo(map),
      units: L.layerGroup().addTo(map),
      responders: L.layerGroup().addTo(map),
      search: L.layerGroup().addTo(map),
    };
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync Leaflet scrollWheelZoom with click-to-activate state
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (mapActive) {
      map.scrollWheelZoom.enable();
    } else {
      map.scrollWheelZoom.disable();
    }
  }, [mapActive]);

  // Deactivate map interaction when clicking outside or pressing Escape
  useEffect(() => {
    if (!mapActive) return;
    const handleOutside = (e) => {
      if (mapWrapperRef.current && !mapWrapperRef.current.contains(e.target)) {
        setMapActive(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setMapActive(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [mapActive]);

  // Switch Esri Satellite / Street tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    const provider = TILE_PROVIDERS[mapStyle] || TILE_PROVIDERS.voyager;
    tileRef.current = L.tileLayer(provider.url, {
      maxZoom: 19,
      attribution: provider.attribution,
      ...(provider.subdomains ? { subdomains: provider.subdomains } : {}),
    }).addTo(map);
  }, [mapStyle]);

  // Handle click-to-pick coordinates for creating a new incident
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handler = async (e) => {
      if (!pickMode || !onPickLocation) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      let resolvedAddress = '';
      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 2000);
        const res = await fetch(
          `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${lng},${lat}&f=json`,
          { signal: controller.signal }
        );
        window.clearTimeout(timeout);
        if (res.ok) {
          const data = await res.json();
          resolvedAddress = data?.address?.LongLabel || data?.address?.Match_addr || '';
        }
      } catch {
        // Fallback: keep user's existing address if reverse geocode unavailable
      }
      onPickLocation({ lat, lng, ...(resolvedAddress ? { address: resolvedAddress } : {}) });
    };
    map.on('click', handler);
    return () => map.off('click', handler);
  }, [pickMode, onPickLocation]);

  // Render 3 DB layers
  useEffect(() => {
    const { incidents: incLayer, units: unitLayer, responders: respLayer } = layersRef.current;
    if (!incLayer || !unitLayer || !respLayer) return;

    incLayer.clearLayers();
    if (showLayers.incidents) {
      const dangerRadius = { CRITICAL: 350, HIGH: 220, MEDIUM: 140, LOW: 80 };
      incidents.forEach((inc) => {
        if (inc.lat == null || inc.lng == null) return;
        const coords = [Number(inc.lat), Number(inc.lng)];
        const sevColor = SEVERITY_META[inc.severity]?.color || '#38BDF8';
        const isOpen = inc.status !== 'RESOLVED' && inc.status !== 'REJECTED';

        // Danger zone circle for active incidents
        if (isOpen) {
          L.circle(coords, {
            radius: dangerRadius[inc.severity] || 140,
            color: sevColor,
            weight: 1.5,
            dashArray: inc.severity === 'CRITICAL' ? undefined : '5 5',
            fillColor: sevColor,
            fillOpacity: inc.severity === 'CRITICAL' ? 0.22 : 0.13,
            interactive: false,
          }).addTo(incLayer);
        }

        const marker = L.marker(coords, {
          icon: createIncidentIcon(inc.severity, inc.status, inc.id === selectedIncidentId),
        });
        const sevLabel = SEVERITY_META[inc.severity]?.label || inc.severity;
        const stLabel = INCIDENT_STATUS_META[inc.status]?.label || inc.status;
        marker.bindTooltip(`${inc.code} · ${inc.title} (${sevLabel} / ${stLabel})`, {
          direction: 'top',
          offset: [0, -10],
        });
        marker.on('click', () => onSelectIncident(inc.id));
        marker.addTo(incLayer);
      });
    }

    unitLayer.clearLayers();
    if (showLayers.units) {
      units.forEach((u) => {
        if (u.lat == null || u.lng == null) return;
        const agency = AGENCY_META[u.agencyType]?.label || u.agencyType;
        L.marker([Number(u.lat), Number(u.lng)], { icon: createUnitIcon(u.agencyType) })
          .bindPopup(
            `<div style="min-width:180px">
              <div style="font:700 11px 'JetBrains Mono',monospace;color:#2563EB">${agency}</div>
              <div style="font-weight:700;color:#0F172A;margin-top:2px">${u.name}</div>
              <div style="font-size:12px;color:#64748B;margin-top:4px">${u.address || 'Chưa cập nhật địa chỉ'}</div>
              ${u.phone ? `<div style="font-size:12px;color:#334155;margin-top:2px">ĐT: ${u.phone}</div>` : ''}
            </div>`
          )
          .addTo(unitLayer);
      });
    }

    respLayer.clearLayers();
    if (showLayers.responders) {
      users.forEach((u) => {
        if (u.currentLat == null || u.currentLng == null) return;
        const duty = DUTY_STATUS_META[u.dutyStatus]?.label || u.dutyStatus;
        L.marker([Number(u.currentLat), Number(u.currentLng)], {
          icon: createResponderIcon(u.dutyStatus),
        })
          .bindPopup(
            `<div style="min-width:170px">
              <div style="font-weight:700;color:#0F172A">${u.fullName}</div>
              <div style="font-size:12px;color:#64748B">${u.roleName}${u.unitName ? ` · ${u.unitName}` : ''}</div>
              <div style="font-size:12px;color:#334155;margin-top:4px">Trạng thái: <strong>${duty}</strong></div>
            </div>`
          )
          .addTo(respLayer);
      });
    }
  }, [incidents, units, users, showLayers, selectedIncidentId, onSelectIncident]);

  // Pan & re-center after split layout resize when selecting/closing an incident
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => {
      map.invalidateSize();
      if (!selectedIncidentId) return;
      const target = incidents.find((i) => i.id === selectedIncidentId);
      if (target && target.lat != null && target.lng != null) {
        map.panTo([Number(target.lat), Number(target.lng)], { animate: true });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selectedIncidentId, incidents]);

  // Audio alarm interval (inherited from main.html)
  useEffect(() => {
    if (!alarmOn) return;
    playAlarmBeep();
    const timer = window.setInterval(playAlarmBeep, 1800);
    return () => window.clearInterval(timer);
  }, [alarmOn]);

  async function handleSearch(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearching(true);
    setSearchResults([]);
    setStatusMsg(`Đang tìm "${trimmed}"...`);
    try {
      const params = new URLSearchParams({
        SingleLine: trimmed,
        countryCode: 'VNM',
        outFields: 'Match_addr,LongLabel,Type',
        maxLocations: '5',
        f: 'json',
      });
      const res = await fetch(
        `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?${params}`
      );
      if (!res.ok) throw new Error('Geocoding failed');
      const data = await res.json();
      const results = (data.candidates || []).map((c) => ({
        lat: Number(c.location.y),
        lng: Number(c.location.x),
        label: c.attributes?.LongLabel || c.attributes?.Match_addr || c.address,
      }));
      if (!results.length) {
        setStatusMsg(`Không tìm thấy "${trimmed}".`);
      } else if (results.length === 1) {
        focusSearchPoint(results[0]);
      } else {
        setSearchResults(results);
        setStatusMsg(`Tìm thấy ${results.length} địa điểm.`);
      }
    } catch {
      setStatusMsg('Không thể tìm địa chỉ lúc này. Kiểm tra kết nối mạng.');
    } finally {
      setSearching(false);
    }
  }

  function focusSearchPoint(item) {
    const map = mapRef.current;
    if (!map) return;
    map.setView([item.lat, item.lng], 16, { animate: true });
    layersRef.current.search?.clearLayers();
    L.circleMarker([item.lat, item.lng], {
      radius: 8,
      color: '#2563EB',
      fillColor: '#2563EB',
      fillOpacity: 0.35,
    })
      .bindPopup(item.label)
      .addTo(layersRef.current.search)
      .openPopup();
    setSearchResults([]);
    setStatusMsg(`Đã định vị: ${item.label}`);
    if (pickMode && onPickLocation) {
      onPickLocation({
        lat: Number(item.lat.toFixed(6)),
        lng: Number(item.lng.toFixed(6)),
        address: item.label,
      });
    }
  }

  function handleLocateMe() {
    if (!navigator.geolocation) {
      setStatusMsg('Trình duyệt không hỗ trợ định vị GPS.');
      return;
    }
    setStatusMsg('Đang lấy tọa độ GPS thiết bị...');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = {
          lat: Number(coords.latitude.toFixed(6)),
          lng: Number(coords.longitude.toFixed(6)),
          label: `Vị trí của bạn (${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)})`,
        };
        focusSearchPoint(point);
      },
      () => setStatusMsg('Không lấy được GPS (kiểm tra quyền truy cập vị trí).'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {/* Contextual Alert Banners */}
      {alarmOn && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-500" aria-hidden="true" />
            TÍN HIỆU CẢNH BÁO KHẨN CẤP ĐANG BẬT ({criticalCount} sự cố mức Khẩn cấp đang mở)
          </span>
          <button
            type="button"
            onClick={() => setAlarmOn(false)}
            className="rounded-lg bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-600"
          >
            Tắt
          </button>
        </div>
      )}

      {pickMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-xs font-medium text-brand-700">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-brand-500" aria-hidden="true" />
            <span>
              Chế độ chọn tọa độ: Nhấp trực tiếp lên bản đồ hoặc tìm địa chỉ để cập nhật tọa độ (dữ liệu form vẫn được giữ nguyên).
            </span>
          </div>
          {onCancelPick && (
            <button
              type="button"
              onClick={onCancelPick}
              className="h-8 shrink-0 rounded-xl border border-brand-300 bg-white px-3 text-xs font-semibold text-brand-700 hover:bg-brand-100"
            >
              Quay lại form
            </button>
          )}
        </div>
      )}

      {/* Apple Maps / Samsara-style Full-Height Canvas with Floating Glass HUD */}
      <div
        ref={mapWrapperRef}
        onMouseDown={(e) => {
          if (e.button === 0) setMapActive(true);
        }}
        onTouchStart={() => setMapActive(true)}
        className={`relative h-[548px] w-full overflow-hidden rounded-3xl border bg-slate-100 lg:h-[584px] ${
          mapActive ? 'map-active' : 'map-inactive'
        }`}
      >
        <div ref={containerRef} className="h-full w-full" />

        {/* TOP-LEFT FLOATING HUD: Search Address + GPS Pill */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute top-3 left-3 z-[1000] flex w-[calc(100%-24px)] max-w-[360px] items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/92 p-1.5 shadow-lg backdrop-blur-md"
        >
          <form onSubmit={handleSearch} className="relative flex flex-1 items-center gap-1">
            <Search
              className="pointer-events-none absolute left-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm địa chỉ (VD: Quận 1, TP.HCM)..."
              aria-label="Tìm địa chỉ trên bản đồ"
              className="h-9 w-full rounded-xl bg-slate-50/90 pr-2 pl-8 text-xs font-medium text-slate-900 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={searching}
              className="h-9 shrink-0 rounded-xl bg-brand-500 px-3 text-xs font-semibold text-white disabled:opacity-60"
            >
              {searching ? '...' : 'Tìm'}
            </button>

            {searchResults.length > 0 && (
              <div className="absolute top-11 left-0 z-[1100] w-full rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl">
                {searchResults.map((r, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => focusSearchPoint(r)}
                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}
          </form>

          <button
            type="button"
            onClick={handleLocateMe}
            title="Định vị GPS của tôi"
            aria-label="Định vị GPS của tôi"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-600 hover:border-brand-300 hover:bg-brand-50"
          >
            <Crosshair className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* TOP-RIGHT FLOATING HUD: 3-Mode Map Style Switcher + Alarm Toggle */}
        <div
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute top-16 right-3 z-[1000] flex flex-wrap items-center justify-end gap-1.5 sm:top-3"
        >
          <div
            className="inline-flex gap-0.5 rounded-full border border-slate-200/90 bg-white/92 p-1 shadow-lg backdrop-blur-md"
            role="group"
            aria-label="Kiểu nền bản đồ"
          >
            {[
              { id: 'voyager', label: 'Hiện đại' },
              { id: 'minimal', label: 'Tối giản' },
              { id: 'satellite', label: 'Vệ tinh' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setMapStyle(s.id)}
                aria-pressed={mapStyle === s.id}
                className={`h-7 rounded-full px-2.5 text-[11px] font-semibold transition ${
                  mapStyle === s.id
                    ? 'bg-brand-500 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAlarmOn((v) => !v)}
            aria-pressed={alarmOn}
            title={alarmOn ? 'Tắt còi báo động' : 'Bật còi báo động sự cố khẩn cấp'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold shadow-lg backdrop-blur-md transition ${
              alarmOn
                ? 'border-rose-500 bg-rose-500 text-white'
                : 'border-slate-200/90 bg-white/92 text-slate-700 hover:border-rose-300 hover:text-rose-600'
            }`}
          >
            {alarmOn ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{alarmOn ? 'Tắt còi' : 'Còi báo'}</span>
          </button>
        </div>

        {/* BOTTOM-LEFT FLOATING HUD: Layer Toggles + Click-to-Activate Status Pill */}
        <div className="absolute bottom-3 left-3 z-[1000] flex max-w-[calc(100%-64px)] flex-col items-start gap-1.5">
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="flex flex-wrap items-center gap-1 rounded-full border border-slate-200/90 bg-white/92 px-2.5 py-1 shadow-lg backdrop-blur-md"
            role="group"
            aria-label="Lớp dữ liệu bản đồ"
          >
            <Layers className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {[
              { key: 'incidents', label: `Sự cố (${incidents.length})`, dot: '#F43F5E' },
              { key: 'units', label: `Đơn vị (${units.length})`, dot: '#0EA5E9' },
              ...(users.length > 0
                ? [
                    {
                      key: 'responders',
                      label: `Nhân sự (${users.filter((u) => u.currentLat != null).length})`,
                      dot: '#10B981',
                    },
                  ]
                : []),
            ].map((layer) => (
              <label
                key={layer.key}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <input
                  type="checkbox"
                  checked={showLayers[layer.key]}
                  onChange={(e) =>
                    setShowLayers((prev) => ({ ...prev, [layer.key]: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 accent-brand-500"
                />
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: layer.dot }}
                  aria-hidden="true"
                />
                <span>{layer.label}</span>
              </label>
            ))}
          </div>

          <div
            aria-live="polite"
            className={`pointer-events-none inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-md transition-all duration-200 ${
              mapActive
                ? 'border-brand-400 bg-brand-600/95 text-white shadow-[0_8px_20px_-4px_rgba(37,99,235,0.55)]'
                : 'border-slate-200/90 bg-white/92 text-slate-700 shadow-md'
            }`}
          >
            {mapActive ? (
              <>
                <span className="h-2 w-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
                <span>ĐANG TƯƠNG TÁC VỚI BẢN ĐỒ</span>
                <span className="hidden text-[10px] font-normal text-blue-100 md:inline">
                  · Cuộn để phóng to/thu nhỏ · Nhấn ra ngoài để thoát
                </span>
              </>
            ) : (
              <>
                <MousePointerClick className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                <span>Nhấn vào bản đồ để bật chế độ tương tác</span>
              </>
            )}
          </div>
        </div>
      </div>

      {statusMsg && (
        <p className="text-xs font-medium text-slate-500" role="status" aria-live="polite">
          {statusMsg}
        </p>
      )}
    </div>
  );
}

export default memo(SecurityMap);
