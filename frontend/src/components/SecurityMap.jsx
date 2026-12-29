import { useEffect, useRef, useState } from 'react';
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
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics',
  },
  street: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri, OpenStreetMap contributors',
  },
};

function createIncidentIcon(severity, status, isSelected) {
  const color = SEVERITY_META[severity]?.color || '#38BDF8';
  const isCriticalActive =
    severity === 'CRITICAL' && status !== 'RESOLVED' && status !== 'REJECTED';
  const ring = isSelected ? 'outline: 3px solid #FFFFFF; outline-offset: 2px;' : '';
  const size = isSelected ? 30 : 24;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div class="${isCriticalActive ? 'critical-marker-pulse' : ''}" style="
      width:${size}px;height:${size}px;border-radius:9999px;
      background:${color};border:2px solid #0F172A;${ring}
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 2px 8px rgba(0,0,0,0.6);
    ">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0F172A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    </div>`,
  });
}

function createUnitIcon(agencyType) {
  const meta = AGENCY_META[agencyType] || { color: '#94A3B8', short: 'DV' };
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="
      width:28px;height:28px;border-radius:6px;
      background:#1B2336;border:2px solid ${meta.color};color:${meta.color};
      font:700 9px 'Fira Code',monospace;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 2px 8px rgba(0,0,0,0.6);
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

export default function SecurityMap({
  incidents,
  units,
  users,
  selectedIncidentId,
  onSelectIncident,
  pickMode,
  onPickLocation,
}) {
  const containerRef = useRef(null);
  const mapWrapperRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const layersRef = useRef({ incidents: null, units: null, responders: null, search: null });

  const [mapStyle, setMapStyle] = useState('satellite');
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
    const map = L.map(containerRef.current, { zoomControl: true, scrollWheelZoom: false }).setView([10.7725, 106.698], 13);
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
    const provider = TILE_PROVIDERS[mapStyle];
    tileRef.current = L.tileLayer(provider.url, {
      maxZoom: 19,
      attribution: provider.attribution,
    }).addTo(map);
  }, [mapStyle]);

  // Handle click-to-pick coordinates for creating a new incident
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handler = (e) => {
      if (!pickMode || !onPickLocation) return;
      onPickLocation({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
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
              <div style="font:600 12px 'Fira Code',monospace;color:#22C55E">${agency}</div>
              <div style="font-weight:600;margin-top:2px">${u.name}</div>
              <div style="font-size:12px;color:#94A3B8;margin-top:4px">${u.address || 'Chưa cập nhật địa chỉ'}</div>
              ${u.phone ? `<div style="font-size:12px;margin-top:2px">ĐT: ${u.phone}</div>` : ''}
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
              <div style="font-weight:600">${u.fullName}</div>
              <div style="font-size:12px;color:#94A3B8">${u.roleName}${u.unitName ? ` · ${u.unitName}` : ''}</div>
              <div style="font-size:12px;margin-top:4px">Trạng thái: <strong>${duty}</strong></div>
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
      color: '#22C55E',
      fillColor: '#22C55E',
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
    <div className="flex flex-col gap-2">
      {/* Toolbar: ArcGIS Search + GPS + Layers + Alarm */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-700 bg-[#1B2336] p-2">
        <form onSubmit={handleSearch} className="relative flex min-w-[220px] flex-1 gap-1.5">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm địa chỉ (VD: 125 Lê Lợi, Quận 1, TP.HCM)"
              aria-label="Tìm địa chỉ trên bản đồ"
              className="h-10 w-full rounded-md border border-slate-600 bg-[#0F172A] pr-3 pl-8 text-sm text-slate-100 placeholder:text-slate-400"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="h-10 rounded-md bg-[#22C55E] px-3 text-xs font-semibold text-[#0F172A] transition hover:opacity-90 disabled:opacity-60"
          >
            {searching ? 'Đang tìm...' : 'Tìm'}
          </button>

          {searchResults.length > 0 && (
            <div className="absolute top-11 left-0 z-[1100] w-full rounded-md border border-slate-600 bg-[#1B2336] p-1 shadow-xl">
              {searchResults.map((r, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => focusSearchPoint(r)}
                  className="block w-full rounded px-2.5 py-2 text-left text-xs text-slate-100 hover:bg-[#272F42]"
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
          className="inline-flex h-10 items-center gap-1.5 rounded-md border border-slate-600 bg-[#272F42] px-3 text-xs font-medium text-slate-100 transition hover:border-slate-400"
        >
          <Crosshair className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
          <span className="hidden sm:inline">GPS</span>
        </button>

        {/* 3 DB Layer toggles */}
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-md border border-slate-700 bg-[#0F172A] px-2 py-1"
          role="group"
          aria-label="Lớp dữ liệu bản đồ"
        >
          <Layers className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          {[
            { key: 'incidents', label: `Sự cố (${incidents.length})`, dot: '#EF4444' },
            { key: 'units', label: `Đơn vị (${units.length})`, dot: '#38BDF8' },
            ...(users.length > 0
              ? [
                  {
                    key: 'responders',
                    label: `Nhân sự (${users.filter((u) => u.currentLat != null).length})`,
                    dot: '#22C55E',
                  },
                ]
              : []),
          ].map((layer) => (
            <label
              key={layer.key}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded px-1.5 py-1 text-xs text-slate-200 hover:bg-[#1B2336]"
            >
              <input
                type="checkbox"
                checked={showLayers[layer.key]}
                onChange={(e) =>
                  setShowLayers((prev) => ({ ...prev, [layer.key]: e.target.checked }))
                }
                className="h-3.5 w-3.5 accent-[#22C55E]"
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

        {/* Critical Alarm toggle (inherited from main.html) */}
        <button
          type="button"
          onClick={() => setAlarmOn((v) => !v)}
          aria-pressed={alarmOn}
          className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition ${
            alarmOn
              ? 'border-red-400 bg-red-600 text-white'
              : 'border-slate-600 bg-[#272F42] text-slate-200 hover:border-red-400'
          }`}
        >
          {alarmOn ? (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{alarmOn ? 'Tắt còi' : 'Còi báo'}</span>
        </button>
      </div>

      {/* Banners */}
      {alarmOn && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-md border border-red-500/60 bg-red-950/70 px-3 py-2 text-xs font-semibold text-red-200"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-400" aria-hidden="true" />
            TÍN HIỆU CẢNH BÁO KHẨN CẤP ĐANG BẬT ({criticalCount} sự cố mức Khẩn cấp đang mở)
          </span>
          <button
            type="button"
            onClick={() => setAlarmOn(false)}
            className="rounded bg-red-500/30 px-2 py-1 text-xs text-red-100 hover:bg-red-500/50"
          >
            Tắt
          </button>
        </div>
      )}

      {pickMode && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/50 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
          <MapPin className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <span>Chế độ chọn tọa độ: Nhấp trực tiếp lên bản đồ hoặc tìm địa chỉ để điền tọa độ sự cố.</span>
        </div>
      )}

      {/* Map container (click-to-activate scroll zoom) */}
      <div
        ref={mapWrapperRef}
        onMouseDown={(e) => {
          if (e.button === 0) setMapActive(true);
        }}
        onTouchStart={() => setMapActive(true)}
        className={`relative h-[420px] w-full overflow-hidden rounded-lg border bg-[#0B1220] lg:h-[460px] ${
          mapActive ? 'map-active' : 'map-inactive'
        }`}
      >
        <div ref={containerRef} className="h-full w-full" />

        {/* Map Interaction State Indicator */}
        <div
          aria-live="polite"
          className={`pointer-events-none absolute bottom-3 left-3 z-[1000] inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur transition-all duration-200 ${
            mapActive
              ? 'border-emerald-400/80 bg-emerald-950/90 text-emerald-200 shadow-[0_0_16px_rgba(34,197,94,0.45)]'
              : 'border-slate-600/80 bg-[#0F172A]/85 text-slate-200'
          }`}
        >
          {mapActive ? (
            <>
              <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" aria-hidden="true" />
              <span>ĐANG TƯƠNG TÁC VỚI BẢN ĐỒ</span>
              <span className="hidden text-[10px] font-normal text-emerald-300/80 sm:inline">
                · Cuộn để phóng to/thu nhỏ · Nhấn ra ngoài để thoát
              </span>
            </>
          ) : (
            <>
              <MousePointerClick className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Nhấn vào bản đồ để bật chế độ tương tác</span>
            </>
          )}
        </div>

        {/* Satellite / Street Switcher */}
        <div
          className="absolute top-3 right-3 z-[1000] inline-flex gap-1 rounded-lg border border-slate-600 bg-[#0F172A]/90 p-1 backdrop-blur"
          role="group"
          aria-label="Kiểu nền bản đồ"
        >
          {[
            { id: 'street', label: 'Đường phố' },
            { id: 'satellite', label: 'Vệ tinh' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setMapStyle(s.id)}
              aria-pressed={mapStyle === s.id}
              className={`h-8 rounded px-2.5 text-xs font-semibold transition ${
                mapStyle === s.id
                  ? 'bg-[#22C55E] text-[#0F172A]'
                  : 'text-slate-300 hover:bg-[#1B2336]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <p className="text-xs text-slate-400" role="status" aria-live="polite">
          {statusMsg}
        </p>
      )}
    </div>
  );
}
