import { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  Crosshair,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Save,
  Shield,
  UserCircle,
} from 'lucide-react';
import { api } from '../api';
import { DUTY_STATUS_META, formatTime } from '../constants';

function getInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function ProfileView({
  currentUser,
  incidents,
  unreadCount,
  dutyBusy,
  onDutyUpdate,
  onUserUpdated,
  onNotify,
}) {
  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    setFullName(currentUser?.fullName || '');
    setPhone(currentUser?.phone || '');
    setEmail(currentUser?.email || '');
    setAvatarUrl(currentUser?.avatarUrl || '');
    setAvatarFailed(false);
  }, [currentUser]);

  const myReportedCount = incidents.filter((i) => i.reporterId === currentUser?.id).length;
  const isStaff = currentUser?.roleCode && currentUser.roleCode !== 'user';
  const dutyMeta = DUTY_STATUS_META[currentUser?.dutyStatus] || DUTY_STATUS_META.OFFLINE;

  async function handleProfileSubmit(e) {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) {
      onNotify('Vui lòng nhập đầy đủ họ tên và số điện thoại.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await api.updateMyProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
      });
      onUserUpdated(updated);
      onNotify('Đã cập nhật thông tin tài khoản thành công.', 'success');
    } catch (err) {
      onNotify(err.message || 'Không thể cập nhật hồ sơ.', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      onNotify('Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.', 'error');
      return;
    }
    if (newPassword.length < 6) {
      onNotify('Mật khẩu mới phải có ít nhất 6 ký tự.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotify('Xác nhận mật khẩu mới không khớp.', 'error');
      return;
    }
    setSavingPwd(true);
    try {
      await api.changeMyPassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('Đổi mật khẩu thành công.', 'success');
    } catch (err) {
      onNotify(err.message || 'Không thể đổi mật khẩu.', 'error');
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Top Identity Banner Card */}
      <section className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {avatarUrl && !avatarFailed ? (
              <img
                src={avatarUrl}
                alt={currentUser?.fullName || 'Avatar'}
                className="h-16 w-16 shrink-0 rounded-2xl border-2 border-[#22C55E]/70 object-cover shadow-lg"
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#22C55E]/60 bg-gradient-to-br from-emerald-500/25 to-sky-500/20 font-mono text-xl font-bold text-emerald-300 shadow-lg">
                {getInitials(currentUser?.fullName)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-bold text-white sm:text-xl">
                  {currentUser?.fullName}
                </h2>
                <span className="rounded-md border border-emerald-500/50 bg-emerald-950/60 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                  {currentUser?.roleName || currentUser?.roleCode}
                </span>
                <span className="rounded-md border border-slate-600 bg-[#0F172A] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                  {currentUser?.status || 'ACTIVE'}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span className="font-mono text-slate-300">{currentUser?.phone || '—'}</span>
                </span>
                {currentUser?.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>{currentUser.email}</span>
                  </span>
                )}
                {currentUser?.unitName && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span className="text-sky-300">{currentUser.unitName}</span>
                  </span>
                )}
                {currentUser?.createdAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>Tham gia: {formatTime(currentUser.createdAt)}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Mini Activity Summary */}
          <div className="grid grid-cols-2 gap-2.5 sm:shrink-0">
            <div className="rounded-lg border border-slate-700/80 bg-[#0F172A] px-3.5 py-2.5 text-center">
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Sự cố đã báo</div>
              <div className="mt-1 font-mono text-xl font-bold text-white">{myReportedCount}</div>
            </div>
            <div className="rounded-lg border border-slate-700/80 bg-[#0F172A] px-3.5 py-2.5 text-center">
              <div className="text-[10px] tracking-wider text-slate-400 uppercase">Thông báo mới</div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-400">{unreadCount}</div>
            </div>
          </div>
        </div>

        {/* Duty & GPS Bar for Staff / Admin */}
        {isStaff && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/70 pt-4 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                <Shield className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
                Trạng thái trực ca:
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-600 bg-[#0F172A] px-2.5 py-1 font-semibold"
                style={{ color: dutyMeta.color }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: dutyMeta.color }}
                  aria-hidden="true"
                />
                {dutyMeta.label}
              </span>
              {currentUser?.currentLat != null && currentUser?.currentLng != null && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  {Number(currentUser.currentLat).toFixed(5)}, {Number(currentUser.currentLng).toFixed(5)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Đổi trạng thái trực trong hồ sơ"
                disabled={dutyBusy}
                value={currentUser?.dutyStatus || 'OFFLINE'}
                onChange={(e) => onDutyUpdate(e.target.value, false)}
                className="h-10 rounded-lg border border-slate-600 bg-[#0F172A] px-3 text-xs font-medium text-slate-100"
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
                onClick={() => onDutyUpdate(null, true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-950/50 px-3 text-xs font-semibold text-emerald-300 hover:border-emerald-400 disabled:opacity-50"
              >
                <Crosshair className="h-4 w-4" aria-hidden="true" />
                Cập nhật GPS
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Two-Column Forms: Personal Info + Change Password */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Form 1: Update Profile */}
        <section className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-5">
          <div className="mb-4 flex items-center gap-2">
            <UserCircle className="h-5 w-5 text-[#22C55E]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-white">Thông tin cá nhân</h3>
              <p className="text-[11px] text-slate-400">
                Cập nhật họ tên, số điện thoại, email và ảnh đại diện của tài khoản.
              </p>
            </div>
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-3.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-300">Họ và tên *</span>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-slate-600 bg-[#0F172A] px-3 text-sm text-slate-100"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Số điện thoại *</span>
              <input
                type="tel"
                required
                maxLength={20}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-slate-600 bg-[#0F172A] px-3 font-mono text-sm text-slate-100"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Email</span>
              <input
                type="email"
                maxLength={150}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@example.com"
                className="mt-1 h-11 w-full rounded-lg border border-slate-600 bg-[#0F172A] px-3 text-sm text-slate-100"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Đường dẫn ảnh đại diện (Avatar URL)</span>
              <input
                type="url"
                maxLength={500}
                value={avatarUrl}
                onChange={(e) => {
                  setAvatarUrl(e.target.value);
                  setAvatarFailed(false);
                }}
                placeholder="https://..."
                className="mt-1 h-11 w-full rounded-lg border border-slate-600 bg-[#0F172A] px-3 text-sm text-slate-100"
              />
            </label>

            <div className="pt-1">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#22C55E] px-4 text-sm font-semibold text-[#0F172A] transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
              </button>
            </div>
          </form>
        </section>

        {/* Form 2: Change Password */}
        <section className="rounded-xl border border-slate-700/80 bg-[#1B2336] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-bold text-white">Bảo mật & Đổi mật khẩu</h3>
                <p className="text-[11px] text-slate-400">
                  Mật khẩu mới tối thiểu 6 ký tự và được mã hóa bằng BCrypt.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              aria-label={showPwd ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-600 bg-[#0F172A] text-slate-300 hover:text-white"
            >
              {showPwd ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-300">Mật khẩu hiện tại *</span>
              <input
                type={showPwd ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className="mt-1 h-11 w-full rounded-lg border border-slate-600 bg-[#0F172A] px-3 text-sm text-slate-100"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Mật khẩu mới *</span>
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className="mt-1 h-11 w-full rounded-lg border border-slate-600 bg-[#0F172A] px-3 text-sm text-slate-100"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Xác nhận mật khẩu mới *</span>
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className="mt-1 h-11 w-full rounded-lg border border-slate-600 bg-[#0F172A] px-3 text-sm text-slate-100"
              />
            </label>

            <div className="pt-1">
              <button
                type="submit"
                disabled={savingPwd}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-amber-400/60 bg-amber-500/20 px-4 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/30 disabled:opacity-60 sm:w-auto"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                {savingPwd ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
