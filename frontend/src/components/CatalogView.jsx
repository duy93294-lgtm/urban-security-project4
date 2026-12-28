import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { AGENCY_META, DISPATCH_AGENCIES, parseDefaultAgencies } from '../constants';

export default function CatalogView({ incidentTypes, roles, onRefresh, onNotify }) {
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
      <section className="space-y-3 rounded-lg border border-slate-700 bg-[#1B2336] p-4 text-xs">
        <h3 className="text-sm font-bold text-slate-100">
          Loại sự cố ({incidentTypes.length})
        </h3>

        <form onSubmit={saveType} className="space-y-2 rounded-md bg-[#0F172A] p-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Mã (VD: FLOOD)"
              value={typeForm.code}
              onChange={(e) => setTypeForm({ ...typeForm, code: e.target.value })}
              className="h-9 rounded border border-slate-600 bg-[#1B2336] px-2.5 font-mono text-slate-100"
            />
            <input
              required
              placeholder="Tên loại sự cố *"
              value={typeForm.name}
              onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
              className="h-9 rounded border border-slate-600 bg-[#1B2336] px-2.5 text-slate-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="text-slate-400">Lực lượng mặc định:</span>
            {DISPATCH_AGENCIES.map((ag) => (
              <label key={ag} className="inline-flex cursor-pointer items-center gap-1.5 text-slate-200">
                <input
                  type="checkbox"
                  checked={typeForm.agencies.includes(ag)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...typeForm.agencies, ag]
                      : typeForm.agencies.filter((x) => x !== ag);
                    setTypeForm({ ...typeForm, agencies: next });
                  }}
                  className="h-3.5 w-3.5 accent-[#22C55E]"
                />
                {AGENCY_META[ag].short}
              </label>
            ))}
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded bg-[#22C55E] px-3 font-semibold text-[#0F172A]"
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
                className="h-8 rounded border border-slate-600 px-3 text-slate-300"
              >
                Hủy
              </button>
            )}
          </div>
        </form>

        <div className="divide-y divide-slate-700/70 rounded-md border border-slate-700 bg-[#0F172A]">
          {incidentTypes.map((t) => {
            const ags = parseDefaultAgencies(t.defaultAgencies);
            return (
              <div key={t.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-emerald-400">{t.code}</span>
                    <span className="font-medium text-slate-100">{t.name}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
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
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-300 hover:bg-slate-700"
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
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-red-300 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Roles */}
      <section className="space-y-3 rounded-lg border border-slate-700 bg-[#1B2336] p-4 text-xs">
        <h3 className="text-sm font-bold text-slate-100">Vai trò hệ thống ({roles.length})</h3>

        <form onSubmit={saveRole} className="space-y-2 rounded-md bg-[#0F172A] p-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Mã (VD: dispatcher)"
              value={roleForm.code}
              onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })}
              className="h-9 rounded border border-slate-600 bg-[#1B2336] px-2.5 font-mono text-slate-100"
            />
            <input
              required
              placeholder="Tên vai trò *"
              value={roleForm.name}
              onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
              className="h-9 rounded border border-slate-600 bg-[#1B2336] px-2.5 text-slate-100"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded bg-[#22C55E] px-3 font-semibold text-[#0F172A]"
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
                className="h-8 rounded border border-slate-600 px-3 text-slate-300"
              >
                Hủy
              </button>
            )}
          </div>
        </form>

        <div className="divide-y divide-slate-700/70 rounded-md border border-slate-700 bg-[#0F172A]">
          {roles.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
              <div>
                <span className="font-mono font-semibold text-emerald-400">{r.code}</span>
                <span className="ml-2 text-slate-100">{r.name}</span>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label={`Sửa ${r.name}`}
                  onClick={() => {
                    setEditingRoleId(r.id);
                    setRoleForm({ code: r.code, name: r.name });
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-300 hover:bg-slate-700"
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
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-red-300 hover:bg-red-500/20"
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
