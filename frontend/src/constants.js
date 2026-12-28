export const SEVERITY_META = {
  CRITICAL: { label: 'Khẩn cấp', color: '#EF4444', badge: 'bg-red-500/20 text-red-300 border-red-500/50' },
  HIGH: { label: 'Cao', color: '#F97316', badge: 'bg-orange-500/20 text-orange-300 border-orange-500/50' },
  MEDIUM: { label: 'Trung bình', color: '#EAB308', badge: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/50' },
  LOW: { label: 'Thấp', color: '#38BDF8', badge: 'bg-sky-500/20 text-sky-300 border-sky-500/50' },
};

export const INCIDENT_STATUS_META = {
  PENDING: { label: 'Chờ duyệt', badge: 'bg-amber-500/20 text-amber-200 border-amber-500/40' },
  VERIFIED: { label: 'Đã xác minh', badge: 'bg-sky-500/20 text-sky-200 border-sky-500/40' },
  IN_PROGRESS: { label: 'Đang xử lý', badge: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/40' },
  RESOLVED: { label: 'Đã giải quyết', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40' },
  REJECTED: { label: 'Từ chối', badge: 'bg-slate-600/30 text-slate-300 border-slate-500/40' },
};

export const DISPATCH_STATUS_META = {
  ASSIGNED: { label: 'Đã giao', badge: 'bg-amber-500/20 text-amber-200 border-amber-500/40', next: ['ACCEPTED', 'CANCELLED'] },
  ACCEPTED: { label: 'Đã tiếp nhận', badge: 'bg-sky-500/20 text-sky-200 border-sky-500/40', next: ['EN_ROUTE', 'CANCELLED'] },
  EN_ROUTE: { label: 'Đang di chuyển', badge: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/40', next: ['ON_SCENE', 'CANCELLED'] },
  ON_SCENE: { label: 'Tại hiện trường', badge: 'bg-purple-500/20 text-purple-200 border-purple-500/40', next: ['COMPLETED', 'CANCELLED'] },
  COMPLETED: { label: 'Hoàn thành', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40', next: [] },
  CANCELLED: { label: 'Đã hủy', badge: 'bg-slate-600/30 text-slate-300 border-slate-500/40', next: [] },
};

export const AGENCY_META = {
  FIREFIGHTER: { label: 'PCCC & CNCH', color: '#F97316', short: 'PCCC' },
  MEDICAL: { label: 'Y tế 115', color: '#22C55E', short: '115' },
  TRAFFIC_POLICE: { label: 'CSGT', color: '#38BDF8', short: 'CSGT' },
  COMMAND_CENTER: { label: 'Trung tâm chỉ huy', color: '#A855F7', short: 'TTCH' },
};

export const DUTY_STATUS_META = {
  AVAILABLE: { label: 'Sẵn sàng', color: '#22C55E', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40' },
  BUSY: { label: 'Đang làm nhiệm vụ', color: '#F97316', badge: 'bg-orange-500/20 text-orange-200 border-orange-500/40' },
  OFFLINE: { label: 'Ngoại tuyến', color: '#64748B', badge: 'bg-slate-600/30 text-slate-300 border-slate-500/40' },
};

export const MEDIA_STAGE_LABELS = {
  REPORT_EVIDENCE: 'Bằng chứng báo cáo',
  ON_SCENE: 'Tại hiện trường',
  AFTER_RESOLVED: 'Sau khi xử lý',
};

export const FEEDBACK_CATEGORY_META = {
  SUGGESTION: { label: 'Đề xuất cải thiện', badge: 'bg-sky-500/20 text-sky-200 border-sky-500/40' },
  COMPLAINT: { label: 'Khiếu nại', badge: 'bg-red-500/20 text-red-300 border-red-500/40' },
  APP_BUG: { label: 'Báo lỗi hệ thống', badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40' },
  COMPLIMENT: { label: 'Khen ngợi', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40' },
};

export const FEEDBACK_STATUS_META = {
  OPEN: { label: 'Mới gửi', badge: 'bg-amber-500/20 text-amber-200 border-amber-500/40' },
  IN_REVIEW: { label: 'Đang xem xét', badge: 'bg-sky-500/20 text-sky-200 border-sky-500/40' },
  RESOLVED: { label: 'Đã phản hồi', badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40' },
};

export const DISPATCH_AGENCIES = ['FIREFIGHTER', 'MEDICAL', 'TRAFFIC_POLICE'];
export const ALL_AGENCIES = ['COMMAND_CENTER', 'FIREFIGHTER', 'MEDICAL', 'TRAFFIC_POLICE'];

export function formatTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function parseDefaultAgencies(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isResponderRole(roleCode) {
  return ['firefighter', 'medical', 'traffic_police'].includes(roleCode);
}
