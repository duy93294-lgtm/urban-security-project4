import { useState } from 'react';
import { ArrowRight, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../api';
import { AGENCY_META, DISPATCH_AGENCIES, parseDefaultAgencies } from '../constants';

export default function CatalogView({ incidentTypes, roles, onOpenRoles, onRefresh, onNotify }) {
  // Incident Types state
  const [typeForm, setTypeForm] = useState({ code: '', name: '', agencies: ['FIREFIGHTER'] });
  const [editingTypeId, setEditingTypeId] = useState(null);

  // Roles state
  const [roleForm, setRoleForm] = useState({ code: '', name: '' });
  const [editingRoleId, setEditingRoleId] = useState(null);

  async function saveType(e) {
    e.preventDefault();
    try {
      const payload = {
        code: typeForm.code.trim().toUpperCase(),
        name: typeForm.name.trim(),
        defaultAgencies: JSON.stringify(typeForm.agencies),
      };
      if (editingTypeId) {
        await api.updateIncidentType(editingTypeId, payload);
        onNotify('Đã cập nhật loại sự cố.', 'success');
      } else {
        await api.createIncidentType(payload);
        onNotify('Đã thêm loại sự cố.', 'success');
      }
      setTypeForm({ code: '', name: '', agencies: ['FIREFIGHTER'] });
      setEditingTypeId(null);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function saveRole(e) {
    e.preventDefault();
    try {
      const payload = { code: roleForm.code.trim().toLowerCase(), name: roleForm.name.trim() };
      if (editingRoleId) {
        await api.updateRole(editingRoleId, payload);
        onNotify('Đã cập nhật vai trò.', 'success');
      } else {
        await api.createRole(payload);
        onNotify('Đã thêm vai trò.', 'success');
      }
      setRoleForm({ code: '', name: '' });
      setEditingRoleId(null);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {/* Incident Types */}
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white shadow-xs p-4 text-xs">
        <h3 className="text-sm font-bold text-slate-900">
          Loại sự cố ({incidentTypes.length})
        </h3>

        <form onSubmit={saveType} className="space-y-2 rounded-md bg-slate-50 p-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Mã (VD: FLOOD)"
              value={typeForm.code}
              onChange={(e) => setTypeForm({ ...typeForm, code: e.target.value })}
              className="h-9 rounded border border-slate-200 bg-white shadow-xs px-2.5 font-mono text-slate-900"
            />
            <input
              required
              placeholder="Tên loại sự cố *"
              value={typeForm.name}
              onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
              className="h-9 rounded border border-slate-200 bg-white shadow-xs px-2.5 text-slate-900"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="text-slate-500">Lực lượng mặc định:</span>
            {DISPATCH_AGENCIES.map((ag) => (
              <label key={ag} className="inline-flex cursor-pointer items-center gap-1.5 text-slate-800">
                <input
                  type="checkbox"
                  checked={typeForm.agencies.includes(ag)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...typeForm.agencies, ag]
                      : typeForm.agencies.filter((x) => x !== ag);
                    setTypeForm({ ...typeForm, agencies: next });
                  }}
                  className="h-3.5 w-3.5 accent-brand-500"
                />
                {AGENCY_META[ag].short}
              </label>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded bg-brand-500 px-3 font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {editingTypeId ? 'Lưu loại sự cố' : 'Thêm loại sự cố'}
            </button>
            {editingTypeId && (
              <button
                type="button"
                onClick={() => {
                  setEditingTypeId(null);
                  setTypeForm({ code: '', name: '', agencies: ['FIREFIGHTER'] });
                }}
                className="h-8 rounded border border-slate-200 px-3 text-slate-600"
              >
                Hủy
              </button>
            )}
          </div>
        </form>

        <div className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-slate-50">
          {incidentTypes.map((t) => {
            const ags = parseDefaultAgencies(t.defaultAgencies);
            return (
              <div key={t.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-brand-600">{t.code}</span>
                    <span className="font-medium text-slate-900">{t.name}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Mặc định: {ags.map((a) => AGENCY_META[a]?.short || a).join(', ') || '—'}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label={`Sửa ${t.name}`}
                    onClick={() => {
                      setEditingTypeId(t.id);
                      setTypeForm({ code: t.code, name: t.name, agencies: ags });
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-600 hover:bg-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Xóa ${t.name}`}
                    onClick={async () => {
                      if (!window.confirm(`Xóa loại sự cố "${t.name}"?`)) return;
                      try {
                        await api.deleteIncidentType(t.id);
                        onNotify('Đã xóa loại sự cố.', 'success');
                        await onRefresh();
                      } catch (err) {
                        onNotify(err.message, 'error');
                      }
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-rose-600 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Roles summary & shortcut to full Permission Matrix */}
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white shadow-xs p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">Vai trò hệ thống ({roles.length})</h3>
          </div>
          {onOpenRoles && (
            <button
              type="button"
              onClick={onOpenRoles}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-white hover:opacity-90"
            >
              Ma trận phân quyền
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <form onSubmit={saveRole} className="space-y-2 rounded-md bg-slate-50 p-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Mã (VD: dispatcher)"
              value={roleForm.code}
              onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })}
              className="h-9 rounded border border-slate-200 bg-white shadow-xs px-2.5 font-mono text-slate-900"
            />
            <input
              required
              placeholder="Tên vai trò *"
              value={roleForm.name}
              onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
              className="h-9 rounded border border-slate-200 bg-white shadow-xs px-2.5 text-slate-900"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded bg-brand-500 px-3 font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {editingRoleId ? 'Lưu vai trò' : 'Thêm vai trò'}
            </button>
            {editingRoleId && (
              <button
                type="button"
                onClick={() => {
                  setEditingRoleId(null);
                  setRoleForm({ code: '', name: '' });
                }}
                className="h-8 rounded border border-slate-200 px-3 text-slate-600"
              >
                Hủy
              </button>
            )}
          </div>
        </form>

        <div className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-slate-50">
          {roles.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
              <div>
                <span className="font-mono font-semibold text-brand-600">{r.code}</span>
                <span className="ml-2 text-slate-900">{r.name}</span>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label={`Sửa ${r.name}`}
                  onClick={() => {
                    setEditingRoleId(r.id);
                    setRoleForm({ code: r.code, name: r.name });
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-600 hover:bg-slate-200"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Xóa ${r.name}`}
                  onClick={async () => {
                    if (!window.confirm(`Xóa vai trò "${r.name}"?`)) return;
                    try {
                      await api.deleteRole(r.id);
                      onNotify('Đã xóa vai trò.', 'success');
                      await onRefresh();
                    } catch (err) {
                      onNotify(err.message, 'error');
                    }
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-rose-600 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
