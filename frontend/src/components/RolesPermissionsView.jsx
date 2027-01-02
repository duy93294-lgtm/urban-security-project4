import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Plus, Save, Shield, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { hasPermission } from '../constants';

const CORE_ROLES = new Set(['user', 'admin', 'firefighter', 'medical', 'traffic_police', 'dispatcher']);

export default function RolesPermissionsView({ currentUser, roles, onRefresh, onNotify }) {
  const [catalog, setCatalog] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [draftPerms, setDraftPerms] = useState(new Set());
  const [metaForm, setMetaForm] = useState({ name: '', description: '', scope: '' });
  const [saving, setSaving] = useState(false);

  // Create new custom role
  const [showAdd, setShowAdd] = useState(false);
  const [newRole, setNewRole] = useState({ code: '', name: '', description: '', scope: '' });

  const canConfigure = hasPermission(currentUser, 'SYSTEM_CONFIG');

  useEffect(() => {
    api
      .getPermissionsCatalog()
      .then((list) => setCatalog(list || []))
      .catch((err) => onNotify(err.message, 'error'));
  }, [onNotify]);

  useEffect(() => {
    if (roles.length && !selectedRoleId) {
      setSelectedRoleId(roles[0].id);
    }
  }, [roles, selectedRoleId]);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || roles[0] || null;

  useEffect(() => {
    if (!selectedRole) return;
    setDraftPerms(new Set(selectedRole.permissions || []));
    setMetaForm({
      name: selectedRole.name || '',
      description: selectedRole.description || '',
      scope: selectedRole.scope || '',
    });
  }, [selectedRole?.id, selectedRole?.permissions, selectedRole?.name, selectedRole?.description, selectedRole?.scope]);

  const groupedCatalog = useMemo(() => {
    const map = new Map();
    catalog.forEach((p) => {
      const mod = p.module || 'Khác';
      if (!map.has(mod)) map.set(mod, []);
      map.get(mod).push(p);
    });
    return Array.from(map.entries());
  }, [catalog]);

  const isDirty = useMemo(() => {
    if (!selectedRole) return false;
    const orig = new Set(selectedRole.permissions || []);
    if (orig.size !== draftPerms.size) return true;
    for (const p of draftPerms) if (!orig.has(p)) return true;
    return (
      metaForm.name !== (selectedRole.name || '') ||
      metaForm.description !== (selectedRole.description || '') ||
      metaForm.scope !== (selectedRole.scope || '')
    );
  }, [selectedRole, draftPerms, metaForm]);

  function togglePerm(code) {
    if (!canConfigure || !selectedRole) return;
    if (selectedRole.code === 'admin' && (code === 'SYSTEM_CONFIG' || code === 'USER_MANAGE')) {
      onNotify('Vai trò Admin bắt buộc giữ quyền SYSTEM_CONFIG và USER_MANAGE để tránh khóa hệ thống.', 'error');
      return;
    }
    setDraftPerms((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  async function handleSaveAll() {
    if (!selectedRole || !canConfigure) return;
    setSaving(true);
    try {
      await api.updateRole(selectedRole.id, {
        code: selectedRole.code,
        name: metaForm.name.trim() || selectedRole.name,
        description: metaForm.description.trim(),
        scope: metaForm.scope.trim(),
        permissions: Array.from(draftPerms),
      });
      await onRefresh();
      onNotify(`Đã lưu cấu hình phân quyền cho vai trò "${metaForm.name || selectedRole.name}".`, 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateRole(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await api.createRole({
        code: newRole.code.trim().toLowerCase(),
        name: newRole.name.trim(),
        description: newRole.description.trim(),
        scope: newRole.scope.trim(),
        permissions: ['DATA_VIEW'],
      });
      setNewRole({ code: '', name: '', description: '', scope: '' });
      setShowAdd(false);
      await onRefresh();
      if (created?.id) setSelectedRoleId(created.id);
      onNotify(`Đã tạo vai trò "${created.name}".`, 'success');
    } catch (err) {
      onNotify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Summary */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Vai trò hệ thống ({roles.length}) & Ma trận phân quyền
            </h2>
            <p className="text-xs text-slate-500">
              Phân quyền chi tiết theo từng module chức năng — kiểm tra đồng bộ tại cả Frontend và Backend API.
            </p>
          </div>
        </div>

        {canConfigure && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Thêm vai trò mới
          </button>
        )}
      </section>

      {showAdd && canConfigure && (
        <form
          onSubmit={handleCreateRole}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-brand-200 bg-white p-4 shadow-xs sm:grid-cols-4"
        >
          <input
            required
            placeholder="Mã vai trò (VD: auditor)"
            value={newRole.code}
            onChange={(e) => setNewRole({ ...newRole, code: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900"
          />
          <input
            required
            placeholder="Tên vai trò *"
            value={newRole.name}
            onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900"
          />
          <input
            placeholder="Phạm vi hoạt động"
            value={newRole.scope}
            onChange={(e) => setNewRole({ ...newRole, scope: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="h-10 flex-1 rounded-xl bg-brand-500 px-3 text-xs font-semibold text-white hover:opacity-90"
            >
              Tạo vai trò
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600"
            >
              Hủy
            </button>
          </div>
          <input
            placeholder="Mô tả chi tiết vai trò..."
            value={newRole.description}
            onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
            className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 sm:col-span-4"
          />
        </form>
      )}

      {/* Split Layout: 6 Roles List (left) + Granular Permission Matrix (right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-4">
          {roles.map((r) => {
            const active = selectedRole?.id === r.id;
            const permCount = (r.permissions || []).length;
            const isCore = CORE_ROLES.has(r.code);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleId(r.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-brand-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900">{r.name}</span>
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-700">
                        {r.code}
                      </span>
                    </div>
                    {r.scope && (
                      <p className="mt-1 text-[11px] font-medium text-brand-700">
                        Phạm vi: {r.scope}
                      </p>
                    )}
                    {r.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">{r.description}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                      permCount === catalog.length && catalog.length > 0
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {permCount}/{catalog.length || 12}
                  </span>
                </div>
                {isCore && (
                  <div className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                    <Shield className="h-3 w-3" aria-hidden="true" />
                    Vai trò hệ thống mặc định
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Right: Role Info + Permission Toggles */}
        <div className="lg:col-span-8">
          {selectedRole ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">{selectedRole.name}</h3>
                    <span className="rounded-lg bg-brand-50 px-2 py-0.5 font-mono text-xs font-bold text-brand-700">
                      {selectedRole.code}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Đang bật <strong className="text-emerald-700">{draftPerms.size}</strong> /{' '}
                    {catalog.length || 12} quyền · Chưa cấp{' '}
                    <strong className="text-slate-600">{Math.max(0, (catalog.length || 12) - draftPerms.size)}</strong> quyền
                  </p>
                </div>

                {canConfigure && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDraftPerms(new Set(catalog.map((c) => c.code)))}
                      className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Cấp tất cả
                    </button>
                    {selectedRole.code !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => setDraftPerms(new Set(['DATA_VIEW']))}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Chỉ xem dữ liệu
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={saving || !isDirty}
                      onClick={handleSaveAll}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      {saving ? 'Đang lưu...' : 'Lưu phân quyền'}
                    </button>
                  </div>
                )}
              </div>

              {/* Editable Role Metadata */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600">Tên hiển thị</span>
                  <input
                    disabled={!canConfigure}
                    value={metaForm.name}
                    onChange={(e) => setMetaForm((p) => ({ ...p, name: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 disabled:opacity-70"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-600">Phạm vi hoạt động</span>
                  <input
                    disabled={!canConfigure}
                    value={metaForm.scope}
                    onChange={(e) => setMetaForm((p) => ({ ...p, scope: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 disabled:opacity-70"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-slate-600">Mô tả vai trò</span>
                  <input
                    disabled={!canConfigure}
                    value={metaForm.description}
                    onChange={(e) => setMetaForm((p) => ({ ...p, description: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 disabled:opacity-70"
                  />
                </label>
              </div>

              {/* Grouped Permissions Matrix */}
              <div className="space-y-4">
                {groupedCatalog.map(([moduleName, perms]) => (
                  <div key={moduleName} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <h4 className="mb-2.5 text-xs font-extrabold tracking-wide text-slate-700 uppercase">
                      {moduleName}
                    </h4>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {perms.map((p) => {
                        const granted = draftPerms.has(p.code);
                        const locked =
                          selectedRole.code === 'admin' &&
                          (p.code === 'SYSTEM_CONFIG' || p.code === 'USER_MANAGE');
                        return (
                          <label
                            key={p.code}
                            className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition ${
                              granted
                                ? 'border-emerald-200 bg-white shadow-2xs'
                                : 'border-slate-200/80 bg-slate-100/60 opacity-85'
                            } ${!canConfigure ? 'cursor-not-allowed' : 'hover:border-brand-300'}`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-900">{p.label}</span>
                                {locked && (
                                  <Lock
                                    className="h-3 w-3 text-amber-600"
                                    title="Quyền cốt lõi không thể thu hồi khỏi Admin"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span className="font-mono text-[10px] text-slate-500">{p.code}</span>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                    granted
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {granted ? 'Đang cấp' : 'Chưa cấp'}
                                </span>
                              </div>
                            </div>

                            <input
                              type="checkbox"
                              disabled={!canConfigure || locked}
                              checked={granted}
                              onChange={() => togglePerm(p.code)}
                              aria-label={`${p.label} (${p.code})`}
                              className="h-4.5 w-4.5 shrink-0 cursor-pointer accent-brand-500"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {isDirty && canConfigure && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                  <span>Bạn có thay đổi phân quyền chưa lưu cho vai trò này.</span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveAll}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-500 px-3 font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Lưu ngay
                  </button>
                </div>
              )}
            </section>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Chọn một vai trò để xem và cấu hình phân quyền.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
