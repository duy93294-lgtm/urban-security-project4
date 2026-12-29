import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Activity,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  RefreshCw,
  Star,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api';
import { AGENCY_META, INCIDENT_STATUS_META, SEVERITY_META } from '../constants';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

const RANGE_OPTIONS = [
  { id: 'all', label: 'Tất cả' },
  { id: '30d', label: '30 ngày' },
  { id: '7d', label: '7 ngày' },
];

const TYPE_COLORS = ['#22C55E', '#38BDF8', '#F59E0B', '#EF4444', '#A855F7', '#14B8A6'];

const STATUS_COLORS = {
  PENDING: '#F59E0B',
  VERIFIED: '#38BDF8',
  IN_PROGRESS: '#6366F1',
  RESOLVED: '#22C55E',
  REJECTED: '#64748B',
};

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export default function AnalyticsView({ incidents, realtimeTick, onNotify }) {
  const [range, setRange] = useState('all');
  const [donutMode, setDonutMode] = useState('severity');
  const [dispatches, setDispatches] = useState([]);
  const [unitStats, setUnitStats] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadAnalyticsData = useCallback(async () => {
    setLoading(true);
    try {
      const [dispData, statData] = await Promise.all([
        api.getDispatches(),
        api.getUnitRatingStats(),
      ]);
      setDispatches(dispData || []);
      setUnitStats(statData || []);
    } catch (err) {
      onNotify?.(err.message || 'Không tải được dữ liệu thống kê', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData, realtimeTick]);

  const filteredIncidents = useMemo(() => {
    if (range === 'all') return incidents;
    const days = range === '7d' ? 7 : 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return incidents.filter((inc) => {
      if (!inc.createdAt) return false;
      const t = new Date(inc.createdAt).getTime();
      return !Number.isNaN(t) && t >= cutoff;
    });
  }, [incidents, range]);

  const filteredIncidentIds = useMemo(
    () => new Set(filteredIncidents.map((i) => i.id)),
    [filteredIncidents]
  );

  // KPI computations
  const kpis = useMemo(() => {
    const total = filteredIncidents.length;
    const resolved = filteredIncidents.filter((i) => i.status === 'RESOLVED').length;
    const criticalOpen = filteredIncidents.filter(
      (i) => i.severity === 'CRITICAL' && i.status !== 'RESOLVED' && i.status !== 'REJECTED'
    ).length;
    const resolveRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    // Average arrival time (assignedAt -> arrivedAt) in minutes; fallback to incident resolution duration
    const arrivalMins = dispatches
      .filter((d) => filteredIncidentIds.has(d.incidentId) && d.assignedAt && d.arrivedAt)
      .map((d) => (new Date(d.arrivedAt).getTime() - new Date(d.assignedAt).getTime()) / 60000)
      .filter((m) => Number.isFinite(m) && m >= 0);

    const resolveMins = filteredIncidents
      .filter((i) => i.createdAt && i.resolvedAt)
      .map((i) => (new Date(i.resolvedAt).getTime() - new Date(i.createdAt).getTime()) / 60000)
      .filter((m) => Number.isFinite(m) && m >= 0);

    const durationSamples = arrivalMins.length > 0 ? arrivalMins : resolveMins;
    const avgMinutes =
      durationSamples.length > 0
        ? Math.round(durationSamples.reduce((a, b) => a + b, 0) / durationSamples.length)
        : null;
    const avgLabel = arrivalMins.length > 0 ? 'Thời gian tới hiện trường TB' : 'Thời gian xử lý TB';

    const totalReviews = unitStats.reduce((sum, u) => sum + Number(u.reviewCount || 0), 0);
    const weightedRating =
      totalReviews > 0
        ? unitStats.reduce((sum, u) => sum + Number(u.avgRating || 0) * Number(u.reviewCount || 0), 0) /
          totalReviews
        : null;

    return { total, resolved, criticalOpen, resolveRate, avgMinutes, avgLabel, totalReviews, weightedRating };
  }, [filteredIncidents, filteredIncidentIds, dispatches, unitStats]);

  const animDuration = prefersReducedMotion() ? 0 : 500;

  // 1. Daily trend Line chart
  const trendData = useMemo(() => {
    const byDay = new Map();
    filteredIncidents.forEach((inc) => {
      if (!inc.createdAt) return;
      const key = String(inc.createdAt).slice(0, 10);
      byDay.set(key, (byDay.get(key) || 0) + 1);
    });
    let sortedKeys = Array.from(byDay.keys()).sort();
    // Pad to 7 consecutive days ending at the latest incident date so a 1-day dataset renders a clean curve
    if (sortedKeys.length > 0 && sortedKeys.length < 7) {
      const end = new Date(`${sortedKeys[sortedKeys.length - 1]}T00:00:00`);
      const padded = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(end);
        d.setDate(end.getDate() - i);
        padded.push(d.toISOString().slice(0, 10));
      }
      sortedKeys = padded;
    }
    const labels = sortedKeys.map((k) => {
      const [, m, d] = k.split('-');
      return `${d}/${m}`;
    });
    return {
      labels: labels.length ? labels : ['Chưa có dữ liệu'],
      datasets: [
        {
          label: 'Số sự cố',
          data: sortedKeys.length ? sortedKeys.map((k) => byDay.get(k) || 0) : [0],
          borderColor: '#22C55E',
          backgroundColor: 'rgba(34, 197, 94, 0.16)',
          pointBackgroundColor: '#22C55E',
          pointBorderColor: '#0F172A',
          pointBorderWidth: 2,
          pointRadius: 4,
          fill: true,
          tension: 0.35,
        },
      ],
    };
  }, [filteredIncidents]);

  // 2. Category Bar chart
  const typeData = useMemo(() => {
    const counts = new Map();
    filteredIncidents.forEach((inc) => {
      const name = inc.incidentTypeName || 'Khác';
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    return {
      labels: entries.length ? entries.map(([k]) => k) : ['Chưa có dữ liệu'],
      datasets: [
        {
          label: 'Sự cố',
          data: entries.length ? entries.map(([, v]) => v) : [0],
          backgroundColor: entries.map((_, idx) => TYPE_COLORS[idx % TYPE_COLORS.length]),
          borderRadius: 6,
          maxBarThickness: 28,
        },
      ],
    };
  }, [filteredIncidents]);

  // 3. Severity / Status Doughnut chart
  const donutData = useMemo(() => {
    if (donutMode === 'severity') {
      const keys = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
      const counts = keys.map((k) => filteredIncidents.filter((i) => i.severity === k).length);
      return {
        labels: keys.map((k) => SEVERITY_META[k]?.label || k),
        datasets: [
          {
            data: counts,
            backgroundColor: keys.map((k) => SEVERITY_META[k]?.color || '#64748B'),
            borderColor: '#1B2336',
            borderWidth: 2,
          },
        ],
      };
    }
    const keys = ['PENDING', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
    const counts = keys.map((k) => filteredIncidents.filter((i) => i.status === k).length);
    return {
      labels: keys.map((k) => INCIDENT_STATUS_META[k]?.label || k),
      datasets: [
        {
          data: counts,
          backgroundColor: keys.map((k) => STATUS_COLORS[k] || '#64748B'),
          borderColor: '#1B2336',
          borderWidth: 2,
        },
      ],
    };
  }, [filteredIncidents, donutMode]);

  const commonAxisOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: animDuration },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A',
          borderColor: '#334155',
          borderWidth: 1,
          titleColor: '#F8FAFC',
          bodyColor: '#CBD5E1',
          padding: 10,
        },
      },
      scales: {
        x: {
          ticks: { color: '#94A3B8', font: { family: 'Fira Code, monospace', size: 11 } },
          grid: { color: 'rgba(148, 163, 184, 0.08)' },
        },
        y: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
            color: '#94A3B8',
            font: { family: 'Fira Code, monospace', size: 11 },
          },
          grid: { color: 'rgba(148, 163, 184, 0.1)' },
        },
      },
    }),
    [animDuration]
  );

  const horizontalBarOptions = useMemo(
    () => ({
      ...commonAxisOptions,
      indexAxis: 'y',
      scales: {
        x: {
          beginAtZero: true,
          ticks: { stepSize: 1, color: '#94A3B8', font: { family: 'Fira Code, monospace', size: 11 } },
          grid: { color: 'rgba(148, 163, 184, 0.1)' },
        },
        y: {
          ticks: { color: '#E2E8F0', font: { family: 'Fira Sans, sans-serif', size: 12 } },
          grid: { display: false },
        },
      },
    }),
    [commonAxisOptions]
  );

  const donutOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: animDuration },
      cutout: '62%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#CBD5E1',
            boxWidth: 12,
            padding: 12,
            font: { family: 'Fira Sans, sans-serif', size: 12 },
          },
        },
        tooltip: {
          backgroundColor: '#0F172A',
          borderColor: '#334155',
          borderWidth: 1,
          titleColor: '#F8FAFC',
          bodyColor: '#CBD5E1',
          padding: 10,
        },
      },
    }),
    [animDuration]
  );

  const sortedUnits = useMemo(
    () => [...unitStats].sort((a, b) => Number(b.avgRating || 0) - Number(a.avgRating || 0)),
    [unitStats]
  );

  return (
    <div className="space-y-5">
      {/* Header & Time Range Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-[#1B2336] p-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <BarChart3 className="h-5 w-5 text-[#22C55E]" aria-hidden="true" />
            Thống kê & Phân tích An ninh
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Tổng hợp hiệu suất ứng cứu, xu hướng sự cố và đánh giá chất lượng các đơn vị theo thời gian thực.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Lọc theo khoảng thời gian"
            className="inline-flex rounded-lg border border-slate-700 bg-[#0F172A] p-1"
          >
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`min-h-[36px] cursor-pointer rounded-md px-3 text-xs font-semibold transition ${
                  range === opt.id
                    ? 'bg-[#22C55E] text-[#0F172A]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadAnalyticsData}
            disabled={loading}
            aria-label="Làm mới dữ liệu thống kê"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-600 bg-[#272F42] px-3 text-xs font-medium text-slate-100 transition hover:border-slate-400 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tổng sự cố trong kỳ</span>
            <Activity className="h-4 w-4 text-sky-400" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">{kpis.total}</div>
          <div className="mt-1 text-[11px] text-slate-400">
            Khẩn cấp đang mở:{' '}
            <span className="font-mono font-semibold text-red-400">{kpis.criticalOpen}</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tỷ lệ đã giải quyết</span>
            <CheckCircle2 className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-[#22C55E]">{kpis.resolveRate}%</div>
          <div className="mt-1 text-[11px] text-slate-400">
            Hoàn tất: <span className="font-mono font-semibold text-slate-200">{kpis.resolved}/{kpis.total}</span> sự cố
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{kpis.avgLabel}</span>
            <Clock className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {kpis.avgMinutes !== null ? `${kpis.avgMinutes} phút` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Tính trên các lệnh điều phối & hồ sơ đã có mốc thời gian
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Điểm hài lòng trung bình</span>
            <Star className="h-4 w-4 text-amber-400" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300">
            {kpis.weightedRating !== null ? `${kpis.weightedRating.toFixed(1)} / 5.0` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Tổng lượt đánh giá từ người dân:{' '}
            <span className="font-mono font-semibold text-slate-200">{kpis.totalReviews}</span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Line chart: Daily Trend */}
        <section className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <TrendingUp className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
              Xu hướng sự cố theo ngày
            </h3>
            <span className="font-mono text-[11px] text-slate-400">{kpis.total} bản ghi</span>
          </div>
          <div className="h-64">
            <Line data={trendData} options={commonAxisOptions} />
          </div>
        </section>

        {/* Doughnut chart: Severity / Status */}
        <section className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Tỷ lệ phân bố</h3>
            <div className="inline-flex rounded-md border border-slate-700 bg-[#0F172A] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setDonutMode('severity')}
                className={`cursor-pointer rounded px-2 py-1 font-medium transition ${
                  donutMode === 'severity' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Mức độ
              </button>
              <button
                type="button"
                onClick={() => setDonutMode('status')}
                className={`cursor-pointer rounded px-2 py-1 font-medium transition ${
                  donutMode === 'status' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Trạng thái
              </button>
            </div>
          </div>
          <div className="h-64">
            <Doughnut data={donutData} options={donutOptions} />
          </div>
        </section>
      </div>

      {/* Bottom Grid: Category Bar Chart + Unit Rating Leaderboard */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-4">
          <h3 className="mb-3 text-sm font-semibold text-white">Phân bố theo loại sự cố</h3>
          <div className="h-64">
            <Bar data={typeData} options={horizontalBarOptions} />
          </div>
        </section>

        <section className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Award className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Bảng xếp hạng chất lượng ứng cứu các đơn vị
            </h3>
            <span className="font-mono text-[11px] text-slate-400">{sortedUnits.length} đơn vị</span>
          </div>

          {sortedUnits.length === 0 ? (
            <p className="rounded-lg border border-slate-700/70 bg-[#0F172A] p-4 text-xs text-slate-400">
              Chưa có lượt đánh giá nào từ người dân để xếp hạng đơn vị.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-700 text-[11px] text-slate-400 uppercase">
                  <tr>
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-2">Đơn vị</th>
                    <th className="py-2 pr-2 text-right">Tổng</th>
                    <th className="py-2 pr-2 text-right">Tốc độ</th>
                    <th className="py-2 pr-2 text-right">Chuyên nghiệp</th>
                    <th className="py-2 text-right">Lượt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {sortedUnits.map((u, idx) => {
                    const ag = AGENCY_META[u.agencyType];
                    return (
                      <tr key={u.unitId} className="hover:bg-[#272F42]/50">
                        <td className="py-2.5 pr-2 font-mono font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 pr-2">
                          <div className="font-semibold text-slate-100">{u.unitName}</div>
                          <div className="text-[11px] text-slate-400">
                            {ag?.label || u.agencyType}
                          </div>
                        </td>
                        <td className="py-2.5 pr-2 text-right font-mono font-bold text-amber-300">
                          {Number(u.avgRating || 0).toFixed(1)}★
                        </td>
                        <td className="py-2.5 pr-2 text-right font-mono text-slate-200">
                          {Number(u.avgResponseSpeedRating || 0).toFixed(1)}
                        </td>
                        <td className="py-2.5 pr-2 text-right font-mono text-slate-200">
                          {Number(u.avgProfessionalismRating || 0).toFixed(1)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-slate-400">
                          {u.reviewCount}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
