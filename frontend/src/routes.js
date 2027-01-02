import { hasPermission, isAdminOrDispatcher } from './constants';

export function getRolePrefix(user) {
  if (!user) return '/login';
  if (isAdminOrDispatcher(user.roleCode)) return '/admin';
  if (user.roleCode === 'user') return '/citizen';
  return '/employee';
}

export function getAreaLabel(prefix) {
  if (prefix === '/admin') return 'Quản trị hệ thống';
  if (prefix === '/employee') return 'Khu vực nhân viên';
  if (prefix === '/citizen') return 'Cổng người dân';
  return 'Đăng nhập';
}

export const ROUTE_TABLE = [
  // Admin & Dispatcher area
  { path: '/admin', nav: 'map', area: 'admin', title: 'Tổng quan Admin', breadcrumb: 'Tổng quan & Bản đồ' },
  { path: '/admin/incidents', nav: 'map', area: 'admin', title: 'Quản lý báo cáo sự cố', breadcrumb: 'Báo cáo sự cố' },
  { path: '/admin/dispatch', nav: 'dispatches', area: 'admin', title: 'Quản lý điều phối', breadcrumb: 'Điều phối lực lượng' },
  { path: '/admin/notifications', nav: 'notifications', area: 'admin', title: 'Quản lý thông báo', breadcrumb: 'Thông báo' },
  { path: '/admin/analytics', nav: 'analytics', area: 'admin', title: 'Thống kê & Phân tích', breadcrumb: 'Thống kê', requiredPerm: 'REPORT_VIEW' },
  { path: '/admin/feedbacks', nav: 'feedbacks', area: 'admin', title: 'Góp ý & Phản hồi', breadcrumb: 'Góp ý' },
  { path: '/admin/chat', nav: 'support-chat', area: 'admin', title: 'Chat hỗ trợ', breadcrumb: 'Chat hỗ trợ', requiredPerm: 'NOTIFICATION_MANAGE' },
  { path: '/admin/users', nav: 'units-users', area: 'admin', title: 'Quản lý người dùng & Đơn vị', breadcrumb: 'Người dùng & Đơn vị', requiredPerm: 'USER_MANAGE' },
  { path: '/admin/roles', nav: 'roles', area: 'admin', title: 'Vai trò & Phân quyền', breadcrumb: 'Vai trò & Phân quyền', requiredPerm: 'SYSTEM_CONFIG' },
  { path: '/admin/catalog', nav: 'catalog', area: 'admin', title: 'Danh mục loại sự cố', breadcrumb: 'Danh mục hệ thống', requiredPerm: 'SYSTEM_CONFIG' },
  { path: '/admin/profile', nav: 'profile', area: 'admin', title: 'Hồ sơ quản trị viên', breadcrumb: 'Hồ sơ cá nhân' },

  // Employee (Responder) area
  { path: '/employee', nav: 'map', area: 'employee', title: 'Tổng quan nhân viên', breadcrumb: 'Bản đồ & Sự cố' },
  { path: '/employee/tasks', nav: 'dispatches', area: 'employee', title: 'Công việc được giao', breadcrumb: 'Công việc được giao' },
  { path: '/employee/notifications', nav: 'notifications', area: 'employee', title: 'Thông báo nhân viên', breadcrumb: 'Thông báo' },
  { path: '/employee/analytics', nav: 'analytics', area: 'employee', title: 'Thống kê & Hiệu suất', breadcrumb: 'Thống kê', requiredPerm: 'REPORT_VIEW' },
  { path: '/employee/feedbacks', nav: 'feedbacks', area: 'employee', title: 'Góp ý & Phản hồi', breadcrumb: 'Góp ý' },
  { path: '/employee/profile', nav: 'profile', area: 'employee', title: 'Hồ sơ nhân viên', breadcrumb: 'Hồ sơ cá nhân' },

  // Citizen area
  { path: '/citizen', nav: 'map', area: 'citizen', title: 'Bản đồ an ninh & Sự cố', breadcrumb: 'Bản đồ & Sự cố' },
  { path: '/citizen/notifications', nav: 'notifications', area: 'citizen', title: 'Thông báo của tôi', breadcrumb: 'Thông báo' },
  { path: '/citizen/feedbacks', nav: 'feedbacks', area: 'citizen', title: 'Góp ý & Phản hồi', breadcrumb: 'Góp ý' },
  { path: '/citizen/profile', nav: 'profile', area: 'citizen', title: 'Hồ sơ cá nhân', breadcrumb: 'Hồ sơ cá nhân' },
];

export function pathForNav(navId, user) {
  const prefix = getRolePrefix(user);
  const area = prefix.replace('/', '');
  const match = ROUTE_TABLE.find((r) => r.area === area && r.nav === navId);
  return match ? match.path : prefix;
}

export function normalizePath(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export function resolveRouteForUser(pathname, user) {
  const clean = normalizePath(pathname);
  const defaultPath = getRolePrefix(user);
  if (!user) {
    return { allowed: true, route: { path: '/login', nav: 'login', area: 'auth', title: 'Đăng nhập', breadcrumb: 'Đăng nhập' }, redirectTo: clean === '/login' ? null : '/login' };
  }

  const userArea = defaultPath.replace('/', '');

  if (clean === '/' || clean === '/login') {
    const home = ROUTE_TABLE.find((r) => r.path === defaultPath);
    return { allowed: true, route: home, redirectTo: defaultPath };
  }

  const matched = ROUTE_TABLE.find((r) => r.path === clean);
  if (!matched) {
    const home = ROUTE_TABLE.find((r) => r.path === defaultPath);
    return {
      allowed: false,
      route: home,
      redirectTo: defaultPath,
      reason: `Đường dẫn "${clean}" không tồn tại — đã chuyển về trang chính của bạn.`,
    };
  }

  // Area isolation guard (citizen/employee cannot access /admin/* directly)
  if (matched.area === 'admin' && userArea !== 'admin') {
    const home = ROUTE_TABLE.find((r) => r.path === defaultPath);
    return {
      allowed: false,
      route: home,
      redirectTo: defaultPath,
      reason: `Bạn không có quyền truy cập khu vực quản trị (${clean}).`,
    };
  }

  if (matched.area === 'employee' && userArea === 'citizen') {
    const home = ROUTE_TABLE.find((r) => r.path === defaultPath);
    return {
      allowed: false,
      route: home,
      redirectTo: defaultPath,
      reason: `Bạn không có quyền truy cập khu vực nhân viên (${clean}).`,
    };
  }

  // Permission guard inside area
  if (matched.requiredPerm && !hasPermission(user, matched.requiredPerm)) {
    const home = ROUTE_TABLE.find((r) => r.path === defaultPath);
    return {
      allowed: false,
      route: home,
      redirectTo: defaultPath,
      reason: `Tài khoản của bạn chưa được cấp quyền (${matched.requiredPerm}) để mở trang ${matched.title}.`,
    };
  }

  return { allowed: true, route: matched, redirectTo: null };
}
