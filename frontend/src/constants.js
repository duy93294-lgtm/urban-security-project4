export const SEVERITY_META = {
  CRITICAL: { label: 'Khẩn cấp', color: '#F43F5E', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  HIGH: { label: 'Cao', color: '#F97316', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  MEDIUM: { label: 'Trung bình', color: '#F59E0B', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  LOW: { label: 'Thấp', color: '#0EA5E9', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
};

export const INCIDENT_STATUS_META = {
  PENDING: { label: 'Chờ xác minh', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  NEEDS_INFO: { label: 'Cần bổ sung', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  VERIFIED: { label: 'Đã xác minh', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  IN_PROGRESS: { label: 'Đang xử lý', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  RESOLVED: { label: 'Đã giải quyết', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Từ chối', badge: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const DISPATCH_STATUS_STEPS = [
  'ASSIGNED',
  'ACCEPTED',
  'EN_ROUTE',
  'ON_SCENE',
  'IN_PROGRESS',
  'COMPLETED',
];

export const DISPATCH_STATUS_META = {
  ASSIGNED: {
    label: 'Chờ tiếp nhận',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    next: ['ACCEPTED', 'CANCELLED'],
    primaryNext: 'ACCEPTED',
  },
  ACCEPTED: {
    label: 'Đã tiếp nhận',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    next: ['EN_ROUTE', 'NEED_SUPPORT', 'CANCELLED'],
    primaryNext: 'EN_ROUTE',
  },
  EN_ROUTE: {
    label: 'Đang di chuyển',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    next: ['ON_SCENE', 'NEED_SUPPORT', 'CANCELLED'],
    primaryNext: 'ON_SCENE',
  },
  ON_SCENE: {
    label: 'Đã đến địa điểm',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    next: ['IN_PROGRESS', 'NEED_SUPPORT', 'CANCELLED'],
    primaryNext: 'IN_PROGRESS',
  },
  IN_PROGRESS: {
    label: 'Đang xử lý',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    next: ['COMPLETED', 'NEED_SUPPORT', 'CANCELLED'],
    primaryNext: 'COMPLETED',
  },
  COMPLETED: {
    label: 'Đã hoàn thành',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    next: [],
    primaryNext: null,
  },
  NEED_SUPPORT: {
    label: 'Không thể xử lý / Cần hỗ trợ',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    next: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    primaryNext: 'IN_PROGRESS',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    next: [],
    primaryNext: null,
  },
};

export const NOTIFICATION_TYPE_META = {
  INCIDENT_REPORT: { label: 'Báo cáo sự cố', group: 'INCIDENT', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  DISPATCH_REQUEST: { label: 'Yêu cầu điều phối', group: 'DISPATCH', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  DISPATCH_STATUS: { label: 'Tiến độ điều phối', group: 'DISPATCH', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  VERIFICATION: { label: 'Xác minh & Phê duyệt', group: 'VERIFICATION', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  STAFF_STATUS: { label: 'Trạng thái nhân sự', group: 'STAFF', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  FEEDBACK: { label: 'Góp ý & Phản hồi', group: 'FEEDBACK', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  SUPPORT_CHAT: { label: 'Chat hỗ trợ', group: 'SUPPORT', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  SYSTEM: { label: 'Hệ thống', group: 'SYSTEM', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export const NOTIFICATION_CATEGORY_META = {
  PERSONAL: { label: 'Cá nhân', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  WORK: { label: 'Công việc', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  ADMIN: { label: 'Quản trị', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  CHAT: { label: 'Trao đổi', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  SYSTEM: { label: 'Hệ thống', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  SYSTEM_BROADCAST: { label: 'Toàn hệ thống', badge: 'bg-amber-50 text-amber-800 border-amber-300' },
};

export const NOTIFICATION_ACTION_META = {
  PENDING: { label: 'Chờ xử lý', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  IN_PROGRESS: { label: 'Đang xử lý', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  COMPLETED: { label: 'Đã xử lý', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ARCHIVED: { label: 'Lưu trữ', badge: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const AGENCY_META = {
  FIREFIGHTER: { label: 'PCCC & CNCH', color: '#F97316', short: 'PCCC' },
  MEDICAL: { label: 'Y tế 115', color: '#10B981', short: '115' },
  TRAFFIC_POLICE: { label: 'CSGT', color: '#0EA5E9', short: 'CSGT' },
  COMMAND_CENTER: { label: 'Trung tâm chỉ huy', color: '#6366F1', short: 'TTCH' },
};

export const DUTY_STATUS_META = {
  AVAILABLE: { label: 'Sẵn sàng', color: '#10B981', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  BUSY: { label: 'Đang làm nhiệm vụ', color: '#F97316', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  OFFLINE: { label: 'Ngoại tuyến', color: '#64748B', badge: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const MEDIA_STAGE_LABELS = {
  REPORT_EVIDENCE: 'Bằng chứng báo cáo',
  ON_SCENE: 'Tại hiện trường',
  AFTER_RESOLVED: 'Sau khi xử lý',
};

export const FEEDBACK_CATEGORY_META = {
  SUGGESTION: { label: 'Đề xuất cải thiện', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  COMPLAINT: { label: 'Khiếu nại', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  APP_BUG: { label: 'Báo lỗi hệ thống', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  COMPLIMENT: { label: 'Khen ngợi', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export const FEEDBACK_STATUS_META = {
  OPEN: { label: 'Mới gửi', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  IN_REVIEW: { label: 'Đang xem xét', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  RESOLVED: { label: 'Đã phản hồi', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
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

export function isAdminOrDispatcher(roleCode) {
  return ['admin', 'dispatcher'].includes(roleCode);
}

export function hasPermission(user, permCode) {
  if (!user) return false;
  if (user.roleCode === 'admin') return true;
  return Array.isArray(user.permissions) && user.permissions.includes(permCode);
}
