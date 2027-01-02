import { useState } from 'react';
import {
  Activity,
  Eye,
  EyeOff,
  LogIn,
  MapPinned,
  ShieldAlert,
  Siren,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { api, authStorage } from '../api';
import TetDecorations from './TetDecorations';

const DEMO_ACCOUNTS = [
  { label: 'Admin', identifier: 'admin@security.vn' },
  { label: 'PCCC', identifier: 'hung.pccc@security.vn' },
  { label: 'Y tế 115', identifier: 'lan.115@security.vn' },
  { label: 'CSGT', identifier: 'tuan.csgt@security.vn' },
  { label: 'Người dân', identifier: 'khoi.tran@gmail.com' },
];

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [identifier, setIdentifier] = useState('admin@security.vn');
  const [password, setPassword] = useState('123456');
  const [showPassword, setShowPassword] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errorTick, setErrorTick] = useState(0);

  function triggerError(msg) {
    setError(msg);
    setErrorTick((t) => t + 1);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (password.length < 6) {
        triggerError('Mật khẩu phải có ít nhất 6 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        triggerError('Mật khẩu xác nhận không khớp.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ identifier: identifier.trim(), password })
          : await api.register({
              fullName: fullName.trim(),
              phone: phone.trim(),
              email: email.trim() || null,
              password,
            });
      authStorage.set(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      triggerError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 text-stone-900">
      {/* Festive Tết Ambient Orbs, Falling Hoa Mai/Đào Petals & Swaying Lanterns */}
      <TetDecorations enabled intensity="rich" showLanterns />
      <div
        className="auth-orb pointer-events-none fixed top-[-10%] left-[-6%] z-0 h-96 w-96 rounded-full bg-red-500/12 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="auth-orb-reverse pointer-events-none fixed right-[-6%] bottom-[-10%] z-0 h-96 w-96 rounded-full bg-amber-400/18 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2">
        {/* Festive Tết Hero Column with Staggered Entrance */}
        <section className="hidden lg:block">
          <div className="animate-fade-up stagger-1 mb-5 inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-gradient-to-r from-red-50 via-amber-50 to-orange-50 px-4 py-1.5 text-xs font-bold text-red-800 shadow-2xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            <span>Xuân Đinh Mùi 2027 · Trực chiến An ninh 24/7</span>
          </div>

          <div className="animate-fade-up stagger-2 flex items-center gap-4">
            <div className="brand-logo !h-14 !w-14 !rounded-2xl">
              <ShieldAlert className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-4xl leading-tight font-extrabold tracking-tight">
                <span className="text-gradient">URBAN SECURITY</span>
              </h1>
              <p className="text-xs font-semibold tracking-wider text-amber-700 uppercase">
                Bình An Đón Tết — Ứng Cứu Tức Thì
              </p>
            </div>
          </div>

          <p className="animate-fade-up stagger-3 mt-4 max-w-md text-base leading-relaxed text-stone-600">
            Nền tảng giám sát an ninh đô thị và điều phối ứng cứu khẩn cấp đa lực lượng theo thời gian thực, bảo vệ bình yên mùa lễ hội.
          </p>

          <ul className="mt-7 space-y-3">
            {[
              {
                icon: MapPinned,
                bg: 'bg-red-50 text-red-600 border border-red-100',
                title: 'Bản đồ trực quan Map-First',
                desc: 'Theo dõi sự cố, vùng ảnh hưởng, đơn vị và nhân sự trực Tết 24/7',
                stagger: 'stagger-3',
              },
              {
                icon: Siren,
                bg: 'bg-amber-50 text-amber-700 border border-amber-200',
                title: 'Xác minh & Điều phối PCCC · 115 · CSGT',
                desc: 'Kiểm soát chặt xác minh trước điều phối và 7 bước xử lý hiện trường',
                stagger: 'stagger-4',
              },
              {
                icon: Activity,
                bg: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
                title: 'Thông báo tập trung & Phân quyền RBAC',
                desc: 'Đa luồng thông báo realtime, 6 vai trò hệ thống và 12 quyền chi tiết',
                stagger: 'stagger-5',
              },
            ].map((f) => (
              <li key={f.title} className={`feature-tile animate-fade-up ${f.stagger} flex items-start gap-3.5 p-4`}>
                <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${f.bg}`}>
                  <f.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-stone-900">{f.title}</p>
                  <p className="mt-0.5 text-xs text-stone-500">{f.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Animated Festive White-Gold Glass Auth Card */}
        <div className="auth-card animate-fade-up stagger-2 relative mx-auto w-full max-w-md overflow-hidden rounded-3xl p-6 sm:p-8">
          {/* Decorative top gold-crimson accent line inside card */}
          <div
            className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-red-600 via-amber-400 to-red-600"
            aria-hidden="true"
          />

          <div className="mb-5 flex items-center justify-between gap-3 lg:hidden">
            <div className="flex items-center gap-3">
              <div className="brand-logo">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-gradient">URBAN SECURITY</h1>
                <p className="text-xs text-stone-500">Xuân 2027 · Giám sát & Điều phối</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
              <Sparkles className="h-3 w-3 text-amber-600" aria-hidden="true" />
              Tết 2027
            </span>
          </div>

          <div key={`heading-${mode}`} className={mode === 'login' ? 'auth-slide-left' : 'auth-slide-right'}>
            <h2 className="mb-1 hidden text-2xl font-extrabold text-stone-900 lg:block">
              {mode === 'login' ? 'Chào Xuân — Đăng nhập' : 'Tạo tài khoản mới'}
            </h2>
            <p className="mb-5 hidden text-xs text-stone-500 lg:block">
              {mode === 'login'
                ? 'Đăng nhập để truy cập bản đồ an ninh và trung tâm điều hành.'
                : 'Đăng ký nhanh tài khoản người dân để báo cáo sự cố và gửi tín hiệu SOS.'}
            </p>
          </div>

          {/* Sliding Capsule Mode Switch */}
          <div className="relative mb-5 grid grid-cols-2 rounded-full border border-amber-200/80 bg-orange-50/70 p-1">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-brand-500 shadow-sm transition-transform duration-300 ease-out ${
                mode === 'register' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`relative z-10 inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-colors ${
                mode === 'login' ? 'text-white' : 'text-stone-600 hover:text-red-700'
              }`}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setPassword('');
                setConfirmPassword('');
              }}
              className={`relative z-10 inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-bold transition-colors ${
                mode === 'register' ? 'text-white' : 'text-stone-600 hover:text-red-700'
              }`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Đăng ký
            </button>
          </div>

          {error && (
            <div
              key={errorTick}
              role="alert"
              className="auth-shake mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
            >
              {error}
            </div>
          )}

          <form
            key={mode}
            onSubmit={handleSubmit}
            className={`space-y-3.5 text-sm ${mode === 'login' ? 'auth-slide-left' : 'auth-slide-right'}`}
          >
            {mode === 'login' ? (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-stone-700">
                  Email hoặc số điện thoại *
                </span>
                <input
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@security.vn hoặc 0901000001"
                  className="h-11 w-full rounded-xl border border-stone-200 bg-orange-50/35 px-3.5 text-stone-900 placeholder:text-stone-400"
                />
              </label>
            ) : (
              <>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-stone-700">Họ và tên *</span>
                  <input
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn An"
                    className="h-11 w-full rounded-xl border border-stone-200 bg-orange-50/35 px-3.5 text-stone-900 placeholder:text-stone-400"
                  />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-stone-700">
                      Số điện thoại *
                    </span>
                    <input
                      required
                      maxLength={20}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0909123456"
                      className="h-11 w-full rounded-xl border border-stone-200 bg-orange-50/35 px-3.5 text-stone-900 placeholder:text-stone-400"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-stone-700">
                      Email (tùy chọn)
                    </span>
                    <input
                      type="email"
                      maxLength={150}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="an@gmail.com"
                      className="h-11 w-full rounded-xl border border-stone-200 bg-orange-50/35 px-3.5 text-stone-900 placeholder:text-stone-400"
                    />
                  </label>
                </div>
              </>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-stone-700">Mật khẩu *</span>
              <div className="relative">
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="h-11 w-full rounded-xl border border-stone-200 bg-orange-50/35 pr-11 pl-3.5 text-stone-900 placeholder:text-stone-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute top-1/2 right-1.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-stone-500 hover:bg-amber-100/70 hover:text-red-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>

            {mode === 'register' && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-stone-700">
                  Xác nhận mật khẩu *
                </span>
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="h-11 w-full rounded-xl border border-stone-200 bg-orange-50/35 px-3.5 text-stone-900 placeholder:text-stone-400"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="tet-shimmer-btn h-11 w-full rounded-xl bg-brand-500 text-sm font-bold text-white transition active:scale-[0.99] disabled:opacity-60"
            >
              {submitting
                ? 'Đang xử lý...'
                : mode === 'login'
                  ? 'Đăng nhập hệ thống'
                  : 'Tạo tài khoản người dân'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-5 border-t border-amber-100 pt-4">
              <p className="mb-2.5 text-[11px] font-medium text-stone-500">
                Chọn nhanh tài khoản mẫu (mật khẩu:{' '}
                <code className="rounded bg-red-50 px-1.5 py-0.5 font-mono font-bold text-red-700">
                  123456
                </code>
                ):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => {
                  const isSelected = identifier === acc.identifier;
                  return (
                    <button
                      key={acc.identifier}
                      type="button"
                      onClick={() => {
                        setIdentifier(acc.identifier);
                        setPassword('123456');
                        setError('');
                      }}
                      className={`h-8 rounded-full border px-3 text-xs font-semibold transition hover:-translate-y-0.5 ${
                        isSelected
                          ? 'border-red-400 bg-red-50 text-red-700 shadow-2xs'
                          : 'border-stone-200 bg-orange-50/40 text-stone-700 hover:border-amber-300 hover:bg-amber-50 hover:text-red-700'
                      }`}
                    >
                      {acc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
