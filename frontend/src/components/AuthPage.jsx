import { useState } from 'react';
import { Activity, LogIn, MapPinned, ShieldAlert, Siren, UserPlus } from 'lucide-react';
import { api, authStorage } from '../api';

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

  // Register fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (password.length < 6) {
        setError('Mật khẩu phải có ít nhất 6 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Mật khẩu xác nhận không khớp.');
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
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-8 text-[#F8FAFC]">
      <div className="grid w-full max-w-5xl items-center gap-8 lg:grid-cols-2">
        {/* Hero */}
        <section className="animate-fade-up hidden lg:block">
          <div className="brand-logo animate-float-soft mb-6 !h-16 !w-16 !rounded-2xl">
            <ShieldAlert className="h-9 w-9" aria-hidden="true" />
          </div>
          <h1 className="font-mono-heading text-4xl leading-tight font-bold">
            <span className="text-gradient">URBAN SECURITY</span>
          </h1>
          <p className="mt-3 max-w-md text-base text-slate-300">
            Nền tảng giám sát an ninh đô thị và điều phối ứng cứu khẩn cấp đa lực lượng theo thời gian thực.
          </p>
          <ul className="mt-8 space-y-3">
            {[
              { icon: MapPinned, title: 'Bản đồ trực tiếp', desc: 'Sự cố, đơn vị và nhân sự trực trên vệ tinh' },
              { icon: Siren, title: 'Điều phối PCCC · 115 · CSGT', desc: 'Một lệnh, nhiều lực lượng, theo dõi từng bước' },
              { icon: Activity, title: 'Nhật ký & đánh giá minh bạch', desc: 'Mọi thao tác đều được ghi lại và chấm điểm' },
            ].map((f) => (
              <li key={f.title} className="feature-tile flex items-start gap-3 p-3.5">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#22C55E]/15 text-[#4ADE80]">
                  <f.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-100">{f.title}</p>
                  <p className="text-xs text-slate-400">{f.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Auth card */}
      <div className="auth-card animate-fade-up mx-auto w-full max-w-md rounded-2xl p-6 sm:p-7">
        {/* Brand */}
        <div className="mb-6 flex items-center gap-3 lg:hidden">
          <div className="brand-logo">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-mono-heading text-lg font-bold text-gradient">URBAN SECURITY</h1>
            <p className="text-xs text-slate-400">
              Nền tảng Giám sát An ninh & Điều phối Khẩn cấp
            </p>
          </div>
        </div>
        <h2 className="mb-4 hidden text-xl font-bold text-white lg:block">
          {mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản mới'}
        </h2>

        {/* Mode Switch */}
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg border border-slate-700 bg-[#0F172A] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
              mode === 'login'
                ? 'bg-[#22C55E] text-[#0F172A]'
                : 'text-slate-300 hover:text-white'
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
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition ${
              mode === 'register'
                ? 'bg-[#22C55E] text-[#0F172A]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Đăng ký
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-md border border-red-500/50 bg-red-950/60 px-3 py-2 text-xs text-red-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          {mode === 'login' ? (
            <label className="block">
              <span className="mb-1 block text-xs text-slate-300">Email hoặc số điện thoại *</span>
              <input
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@security.vn hoặc 0901000001"
                className="h-11 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 text-slate-100 placeholder:text-slate-500"
              />
            </label>
          ) : (
            <>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-300">Họ và tên *</span>
                <input
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn An"
                  className="h-11 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 text-slate-100 placeholder:text-slate-500"
                />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-300">Số điện thoại *</span>
                  <input
                    required
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0909123456"
                    className="h-11 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 text-slate-100 placeholder:text-slate-500"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-300">Email (tùy chọn)</span>
                  <input
                    type="email"
                    maxLength={150}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="an@gmail.com"
                    className="h-11 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 text-slate-100 placeholder:text-slate-500"
                  />
                </label>
              </div>
            </>
          )}

          <label className="block">
            <span className="mb-1 block text-xs text-slate-300">Mật khẩu *</span>
            <input
              required
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="h-11 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 text-slate-100 placeholder:text-slate-500"
            />
          </label>

          {mode === 'register' && (
            <label className="block">
              <span className="mb-1 block text-xs text-slate-300">Xác nhận mật khẩu *</span>
              <input
                required
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="h-11 w-full rounded-md border border-slate-600 bg-[#0F172A] px-3 text-slate-100 placeholder:text-slate-500"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-md bg-[#22C55E] text-sm font-semibold text-[#0F172A] transition hover:opacity-90 disabled:opacity-60"
          >
            {submitting
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập hệ thống'
                : 'Tạo tài khoản người dân'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-5 border-t border-slate-700 pt-4">
            <p className="mb-2 text-[11px] text-slate-400">
              Chọn nhanh tài khoản mẫu (mật khẩu: <code className="font-mono text-emerald-400">123456</code>):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.identifier}
                  type="button"
                  onClick={() => {
                    setIdentifier(acc.identifier);
                    setPassword('123456');
                    setError('');
                  }}
                  className="h-8 rounded border border-slate-600 bg-[#0F172A] px-2.5 text-xs text-slate-200 hover:border-[#22C55E] hover:text-emerald-300"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
