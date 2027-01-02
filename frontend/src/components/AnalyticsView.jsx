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

const TYPE_COLORS = ['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#F43F5E', '#8B5CF6'];

const STATUS_COLORS = {
  PENDING: '#F59E0B',
  NEEDS_INFO: '#EA580C',
  VERIFIED: '#0EA5E9',
  IN_PROGRESS: '#2563EB',
  RESOLVED: '#10B981',
  REJECTED: '#94A3B8',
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

  const kpis = useMemo(() => {
    const total = filteredIncidents.length;
    const resolved = filteredIncidents.filter((i) => i.status === 'RESOLVED').length;
    const criticalOpen = filteredIncidents.filter(
      (i) => i.severity === 'CRITICAL' && i.status !== 'RESOLVED' && i.status !== 'REJECTED'
    ).length;
    const resolveRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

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

  const trendData = useMemo(() => {
    const byDay = new Map();
    filteredIncidents.forEach((inc) => {
      if (!inc.createdAt) return;
      const key = String(inc.createdAt).slice(0, 10);
      byDay.set(key, (byDay.get(key) || 0) + 1);
    });
    let sortedKeys = Array.from(byDay.keys()).sort();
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
          borderColor: '#DC2626',
          backgroundColor: 'rgba(220, 38, 38, 0.10)',
          pointBackgroundColor: '#DC2626',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 2,
          pointRadius: 5,
          fill: true,
          tension: 0.35,
        },
      ],
    };
  }, [filteredIncidents]);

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
          borderRadius: 8,
          maxBarThickness: 28,
        },
      ],
    };
  }, [filteredIncidents]);

  const donutData = useMemo(() => {
    if (donutMode === 'severity') {
      const keys = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
      const counts = keys.map((k) => filteredIncidents.filter((i) => i.severity === k).length);
      return {
        labels: keys.map((k) => SEVERITY_META[k]?.label || k),
        datasets: [
          {
            data: counts,
            backgroundColor: keys.map((k) => SEVERITY_META[k]?.color || '#94A3B8'),
            borderColor: '#FFFFFF',
            borderWidth: 3,
          },
        ],
      };
    }
    const keys = ['PENDING', 'NEEDS_INFO', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
    const counts = keys.map((k) => filteredIncidents.filter((i) => i.status === k).length);
    return {
      labels: keys.map((k) => INCIDENT_STATUS_META[k]?.label || k),
      datasets: [
        {
          data: counts,
          backgroundColor: keys.map((k) => STATUS_COLORS[k] || '#94A3B8'),
          borderColor: '#FFFFFF',
          borderWidth: 3,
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
          titleColor: '#F8FAFC',
          bodyColor: '#E2E8F0',
          padding: 10,
          cornerRadius: 10,
        },
      },
      scales: {
        x: {
          ticks: { color: '#64748B', font: { family: 'JetBrains Mono, monospace', size: 11 } },
          grid: { color: 'rgba(15, 23, 42, 0.05)' },
        },
        y: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
            color: '#64748B',
            font: { family: 'JetBrains Mono, monospace', size: 11 },
          },
          grid: { color: 'rgba(15, 23, 42, 0.06)' },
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
          ticks: { stepSize: 1, color: '#64748B', font: { family: 'JetBrains Mono, monospace', size: 11 } },
          grid: { color: 'rgba(15, 23, 42, 0.06)' },
        },
        y: {
          ticks: { color: '#1E293B', font: { family: 'Plus Jakarta Sans, sans-serif', size: 12, weight: 600 } },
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
      cutout: '64%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: '#334155',
            boxWidth: 12,
            padding: 14,
            font: { family: 'Plus Jakarta Sans, sans-serif', size: 12, weight: 500 },
          },
        },
        tooltip: {
          backgroundColor: '#0F172A',
          titleColor: '#F8FAFC',
          bodyColor: '#E2E8F0',
          padding: 10,
          cornerRadius: 10,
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
      <div className="bento-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </span>
            Thống kê & Phân tích An ninh
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Tổng hợp hiệu suất ứng cứu, xu hướng sự cố và đánh giá chất lượng các đơn vị theo thời gian thực.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Lọc theo khoảng thời gian"
            className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-1"
          >
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`min-h-[34px] rounded-full px-3.5 text-xs font-semibold transition ${
                  range === opt.id
                    ? 'bg-brand-500 text-white'
                    : 'text-slate-600 hover:text-slate-900'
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
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-brand-300 hover:text-brand-600 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="bento-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tổng sự cố trong kỳ</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-slate-900">{kpis.total}</div>
          <div className="mt-1 text-xs text-slate-500">
            Khẩn cấp đang mở:{' '}
            <span className="font-mono font-bold text-rose-600">{kpis.criticalOpen}</span>
          </div>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Tỷ lệ đã giải quyết</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-emerald-600">{kpis.resolveRate}%</div>
          <div className="mt-1 text-xs text-slate-500">
            Hoàn tất: <span className="font-mono font-bold text-slate-800">{kpis.resolved}/{kpis.total}</span> sự cố
          </div>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{kpis.avgLabel}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-slate-900">
            {kpis.avgMinutes !== null ? `${kpis.avgMinutes} phút` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Tính trên các lệnh điều phối & hồ sơ đã có mốc thời gian
          </div>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Điểm hài lòng trung bình</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
              <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-amber-600">
            {kpis.weightedRating !== null ? `${kpis.weightedRating.toFixed(1)} / 5.0` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Tổng lượt đánh giá từ người dân:{' '}
            <span className="font-mono font-bold text-slate-800">{kpis.totalReviews}</span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="bento-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <TrendingUp className="h-4 w-4 text-brand-500" aria-hidden="true" />
              Xu hướng sự cố theo ngày
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
              {kpis.total} bản ghi
            </span>
          </div>
          <div className="h-64">
            <Line data={trendData} options={commonAxisOptions} />
          </div>
        </section>

        <section className="bento-card p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Tỷ lệ phân bố</h3>
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setDonutMode('severity')}
                className={`rounded-full px-2.5 py-1 font-semibold transition ${
                  donutMode === 'severity' ? 'bg-white text-brand-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Mức độ
              </button>
              <button
                type="button"
                onClick={() => setDonutMode('status')}
                className={`rounded-full px-2.5 py-1 font-semibold transition ${
                  donutMode === 'status' ? 'bg-white text-brand-600 shadow-xs' : 'text-slate-500 hover:text-slate-800'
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

      {/* Bottom Grid: Category Bar + Unit Leaderboard */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="bento-card p-5">
          <h3 className="mb-4 text-sm font-bold text-slate-900">Phân bố theo loại sự cố</h3>
          <div className="h-64">
            <Bar data={typeData} options={horizontalBarOptions} />
          </div>
        </section>

        <section className="bento-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Award className="h-4 w-4 text-amber-500" aria-hidden="true" />
              Bảng xếp hạng chất lượng ứng cứu các đơn vị
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
              {sortedUnits.length} đơn vị
            </span>
          </div>

          {sortedUnits.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-xs text-slate-500">
              Chưa có lượt đánh giá nào từ người dân để xếp hạng đơn vị.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 pr-2">#</th>
                    <th className="py-2.5 pr-2">Đơn vị</th>
                    <th className="py-2.5 pr-2 text-right">Tổng</th>
                    <th className="py-2.5 pr-2 text-right">Tốc độ</th>
                    <th className="py-2.5 pr-2 text-right">Chuyên nghiệp</th>
                    <th className="py-2.5 text-right">Lượt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedUnits.map((u, idx) => {
                    const ag = AGENCY_META[u.agencyType];
                    return (
                      <tr key={u.unitId} className="hover:bg-slate-50">
                        <td className="py-3 pr-2 font-mono font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-3 pr-2">
                          <div className="font-semibold text-slate-900">{u.unitName}</div>
                          <div className="text-[11px] text-slate-500">
                            {ag?.label || u.agencyType}
                          </div>
                        </td>
                        <td className="py-3 pr-2 text-right font-mono font-bold text-amber-600">
                          {Number(u.avgRating || 0).toFixed(1)}★
                        </td>
                        <td className="py-3 pr-2 text-right font-mono font-medium text-slate-700">
                          {Number(u.avgResponseSpeedRating || 0).toFixed(1)}
                        </td>
                        <td className="py-3 pr-2 text-right font-mono font-medium text-slate-700">
                          {Number(u.avgProfessionalismRating || 0).toFixed(1)}
                        </td>
                        <td className="py-3 text-right font-mono text-slate-500">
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
