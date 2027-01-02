import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { AGENCY_META, ALL_AGENCIES, DUTY_STATUS_META } from '../constants';

const EMPTY_UNIT = { name: '', agencyType: 'FIREFIGHTER', phone: '', address: '', lat: '', lng: '', isActive: true };
const EMPTY_USER = {
  roleId: '',
  unitId: '',
  fullName: '',
  email: '',
  phone: '',
  password: '',
  dutyStatus: 'AVAILABLE',
  currentLat: '',
  currentLng: '',
  status: 'ACTIVE',
};

export default function UnitsUsersView({ units, users, roles, currentUser, onRefresh, onNotify }) {
  const [subTab, setSubTab] = useState('units');
  const [agencyFilter, setAgencyFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [dutyFilter, setDutyFilter] = useState('');

  // Unit form
  const [unitForm, setUnitForm] = useState(EMPTY_UNIT);
  const [editingUnitId, setEditingUnitId] = useState(null);

  // User form
  const [userForm, setUserForm] = useState(EMPTY_USER);
  const [editingUserId, setEditingUserId] = useState(null);

  const filteredUnits = agencyFilter ? units.filter((u) => u.agencyType === agencyFilter) : units;
  const filteredUsers = users.filter((u) => {
    if (roleFilter && u.roleCode !== roleFilter) return false;
    if (dutyFilter && u.dutyStatus !== dutyFilter) return false;
    return true;
  });

  async function saveUnit(e) {
    e.preventDefault();
    try {
      const payload = {
        name: unitForm.name.trim(),
        agencyType: unitForm.agencyType,
        phone: unitForm.phone.trim() || null,
        address: unitForm.address.trim() || null,
        lat: unitForm.lat !== '' ? Number(unitForm.lat) : null,
        lng: unitForm.lng !== '' ? Number(unitForm.lng) : null,
        isActive: Boolean(unitForm.isActive),
      };
      if (editingUnitId) {
        await api.updateUnit(editingUnitId, payload);
        onNotify('Đã cập nhật đơn vị.', 'success');
      } else {
        await api.createUnit(payload);
        onNotify('Đã thêm đơn vị mới.', 'success');
      }
      setUnitForm(EMPTY_UNIT);
      setEditingUnitId(null);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  async function saveUser(e) {
    e.preventDefault();
    try {
      const payload = {
        roleId: Number(userForm.roleId || roles[0]?.id),
        unitId: userForm.unitId ? Number(userForm.unitId) : null,
        fullName: userForm.fullName.trim(),
        email: userForm.email.trim() || null,
        phone: userForm.phone.trim(),
        password: userForm.password.trim() || undefined,
        dutyStatus: userForm.dutyStatus,
        currentLat: userForm.currentLat !== '' ? Number(userForm.currentLat) : null,
        currentLng: userForm.currentLng !== '' ? Number(userForm.currentLng) : null,
        status: userForm.status,
      };
      if (editingUserId) {
        if (payload.password && payload.password.length < 6) {
          onNotify('Mật khẩu mới phải có ít nhất 6 ký tự.', 'error');
          return;
        }
        await api.updateUser(editingUserId, payload);
        onNotify('Đã cập nhật nhân sự.', 'success');
      } else {
        if (!payload.password || payload.password.length < 6) {
          onNotify('Mật khẩu phải có ít nhất 6 ký tự.', 'error');
          return;
        }
        await api.createUser(payload);
        onNotify('Đã thêm người dùng mới.', 'success');
      }
      setUserForm(EMPTY_USER);
      setEditingUserId(null);
      await onRefresh();
    } catch (err) {
      onNotify(err.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[
          { id: 'units', label: `Đơn vị trực thuộc (${units.length})` },
          { id: 'users', label: `Nhân sự & Người dùng (${users.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`h-10 rounded-md px-4 text-xs font-semibold transition ${
              subTab === t.id
                ? 'bg-brand-500 text-white'
                : 'border border-slate-200 bg-white shadow-xs text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'units' ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <form onSubmit={saveUnit} className="space-y-2.5 rounded-lg border border-slate-200 bg-white shadow-xs p-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              {editingUnitId ? 'Cập nhật đơn vị' : 'Thêm đơn vị mới'}
            </h3>
            <input
              required
              placeholder="Tên đơn vị *"
              value={unitForm.name}
              onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
            />
            <select
              value={unitForm.agencyType}
              onChange={(e) => setUnitForm({ ...unitForm, agencyType: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
            >
              {ALL_AGENCIES.map((ag) => (
                <option key={ag} value={ag}>
                  {AGENCY_META[ag].label}
                </option>
              ))}
            </select>
            <input
              placeholder="Số điện thoại"
              value={unitForm.phone}
              onChange={(e) => setUnitForm({ ...unitForm, phone: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
            />
            <input
              placeholder="Địa chỉ"
              value={unitForm.address}
              onChange={(e) => setUnitForm({ ...unitForm, address: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="any"
                placeholder="Lat"
                value={unitForm.lat}
                onChange={(e) => setUnitForm({ ...unitForm, lat: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2.5 font-mono text-slate-900"
              />
              <input
                type="number"
                step="any"
                placeholder="Lng"
                value={unitForm.lng}
                onChange={(e) => setUnitForm({ ...unitForm, lng: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2.5 font-mono text-slate-900"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1 rounded bg-brand-500 px-3 font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {editingUnitId ? 'Lưu thay đổi' : 'Thêm đơn vị'}
              </button>
              {editingUnitId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingUnitId(null);
                    setUnitForm(EMPTY_UNIT);
                  }}
                  className="h-9 rounded border border-slate-200 px-3 text-slate-600"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2.5 xl:col-span-2">
            <select
              aria-label="Lọc theo lực lượng"
              value={agencyFilter}
              onChange={(e) => setAgencyFilter(e.target.value)}
              className="h-9 rounded border border-slate-200 bg-white shadow-xs px-3 text-xs text-slate-900"
            >
              <option value="">Tất cả lực lượng</option>
              {ALL_AGENCIES.map((ag) => (
                <option key={ag} value={ag}>
                  {AGENCY_META[ag].label}
                </option>
              ))}
            </select>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full min-w-[640px] text-left">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Đơn vị</th>
                    <th className="w-[155px] px-4 py-3">Lực lượng</th>
                    <th className="px-4 py-3">SĐT & Địa chỉ</th>
                    <th className="w-[100px] px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUnits.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-100/70">
                      <td className="px-4 py-3.5 text-sm font-semibold text-slate-900">{u.name}</td>
                      <td className="px-4 py-3.5 text-xs font-medium text-brand-700">
                        {AGENCY_META[u.agencyType]?.label || u.agencyType}
                      </td>
                      <td className="px-4 py-3.5 text-[11px] leading-relaxed text-slate-500">
                        <div className="font-mono text-slate-600">{u.phone || '—'}</div>
                        <div className="mt-0.5">{u.address || '—'}</div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Sửa ${u.name}`}
                          onClick={() => {
                            setEditingUnitId(u.id);
                            setUnitForm({
                              name: u.name || '',
                              agencyType: u.agencyType,
                              phone: u.phone || '',
                              address: u.address || '',
                              lat: u.lat ?? '',
                              lng: u.lng ?? '',
                              isActive: u.isActive ?? true,
                            });
                          }}
                          className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded text-slate-600 hover:bg-slate-200"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Xóa ${u.name}`}
                          onClick={async () => {
                            if (!window.confirm(`Xóa đơn vị "${u.name}"?`)) return;
                            try {
                              await api.deleteUnit(u.id);
                              onNotify('Đã xóa đơn vị.', 'success');
                              await onRefresh();
                            } catch (err) {
                              onNotify(err.message, 'error');
                            }
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded text-rose-600 hover:bg-red-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <form onSubmit={saveUser} className="space-y-2.5 rounded-lg border border-slate-200 bg-white shadow-xs p-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              {editingUserId ? 'Cập nhật người dùng' : 'Thêm người dùng mới'}
            </h3>
            <input
              required
              placeholder="Họ và tên *"
              value={userForm.fullName}
              onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Số điện thoại *"
                value={userForm.phone}
                onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
              />
              <input
                type="email"
                placeholder="Email"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
              />
            </div>
            <input
              type="password"
              placeholder={editingUserId ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu (>= 6 ký tự) *'}
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              className="h-9 w-full rounded border border-slate-200 bg-slate-50 px-2.5 text-slate-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={userForm.roleId || roles[0]?.id || ''}
                onChange={(e) => setUserForm({ ...userForm, roleId: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2 text-slate-900"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select
                value={userForm.unitId}
                onChange={(e) => setUserForm({ ...userForm, unitId: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2 text-slate-900"
              >
                <option value="">-- Không thuộc đơn vị --</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Trạng thái trực nhân sự"
                value={userForm.dutyStatus}
                onChange={(e) => setUserForm({ ...userForm, dutyStatus: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2 text-slate-900"
              >
                {Object.entries(DUTY_STATUS_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Trạng thái tài khoản"
                value={userForm.status}
                onChange={(e) => setUserForm({ ...userForm, status: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2 text-slate-900"
              >
                <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
                <option value="LOCKED">Đã khóa (LOCKED)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="any"
                placeholder="Lat"
                value={userForm.currentLat}
                onChange={(e) => setUserForm({ ...userForm, currentLat: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2 font-mono text-slate-900"
              />
              <input
                type="number"
                step="any"
                placeholder="Lng"
                value={userForm.currentLng}
                onChange={(e) => setUserForm({ ...userForm, currentLng: e.target.value })}
                className="h-9 rounded border border-slate-200 bg-slate-50 px-2 font-mono text-slate-900"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1 rounded bg-brand-500 px-3 font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {editingUserId ? 'Lưu thay đổi' : 'Thêm người dùng'}
              </button>
              {editingUserId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingUserId(null);
                    setUserForm(EMPTY_USER);
                  }}
                  className="h-9 rounded border border-slate-200 px-3 text-slate-600"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2.5 xl:col-span-2">
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Lọc theo vai trò"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="h-9 rounded border border-slate-200 bg-white shadow-xs px-3 text-xs text-slate-900"
              >
                <option value="">Tất cả vai trò</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Lọc trạng thái trực"
                value={dutyFilter}
                onChange={(e) => setDutyFilter(e.target.value)}
                className="h-9 rounded border border-slate-200 bg-white shadow-xs px-3 text-xs text-slate-900"
              >
                <option value="">Tất cả trạng thái trực</option>
                {Object.entries(DUTY_STATUS_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full min-w-[640px] text-left">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Họ tên & SĐT</th>
                    <th className="px-4 py-3">Vai trò & Đơn vị</th>
                    <th className="w-[140px] px-4 py-3">Trạng thái trực</th>
                    <th className="w-[100px] px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const dm = DUTY_STATUS_META[u.dutyStatus] || DUTY_STATUS_META.OFFLINE;
                    return (
                      <tr key={u.id} className="hover:bg-slate-100/70">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                            <span>{u.fullName}</span>
                            {u.status === 'LOCKED' && (
                              <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-700 border border-rose-200">
                                KHÓA
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500">{u.phone}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-xs font-medium text-slate-800">{u.roleName}</div>
                          {u.unitName && <div className="mt-0.5 text-[11px] text-slate-500">{u.unitName}</div>}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${dm.badge}`}>
                            {dm.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            aria-label={`Sửa ${u.fullName}`}
                            onClick={() => {
                              setEditingUserId(u.id);
                              setUserForm({
                                roleId: String(u.roleId),
                                unitId: u.unitId ? String(u.unitId) : '',
                                fullName: u.fullName || '',
                                email: u.email || '',
                                phone: u.phone || '',
                                password: '',
                                dutyStatus: u.dutyStatus || 'OFFLINE',
                                currentLat: u.currentLat ?? '',
                                currentLng: u.currentLng ?? '',
                                status: u.status || 'ACTIVE',
                              });
                            }}
                            className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded text-slate-600 hover:bg-slate-200"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          {u.id !== currentUser?.id && (
                            <button
                              type="button"
                              aria-label={`Xóa ${u.fullName}`}
                              onClick={async () => {
                                if (!window.confirm(`Xóa người dùng "${u.fullName}"?`)) return;
                                try {
                                  await api.deleteUser(u.id);
                                  onNotify('Đã xóa người dùng.', 'success');
                                  await onRefresh();
                                } catch (err) {
                                  onNotify(err.message, 'error');
                                }
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded text-rose-600 hover:bg-red-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
