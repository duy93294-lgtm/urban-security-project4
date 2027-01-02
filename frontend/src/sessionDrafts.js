// Strict per-user draft store isolated by userId + formKey.
// - Never reads or overwrites another user's draft.
// - Keeps File objects in an in-memory Map keyed by userId:formKey.

export const EMPTY_INCIDENT_DRAFT = {
  incidentTypeId: '',
  title: '',
  description: '',
  severity: 'HIGH',
  source: 'USER_REPORT',
  address: '',
  lat: '10.7745',
  lng: '106.7009',
  file: null,
};

const PREFIX = 'urban_sec_draft';
const fileStore = new Map();

function storageKey(userId, formKey) {
  if (!userId || !formKey) return null;
  return `${PREFIX}:${String(userId)}:${formKey}`;
}

export function loadUserDraft(userId, formKey, fallback) {
  const key = storageKey(userId, formKey);
  if (!key) return { ...fallback };
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return { ...fallback };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || String(parsed.__ownerId) !== String(userId)) {
      return { ...fallback };
    }
    const { __ownerId, ...rest } = parsed;
    return {
      ...fallback,
      ...rest,
      file: fileStore.get(key) || null,
    };
  } catch {
    return { ...fallback };
  }
}

export function saveUserDraft(userId, formKey, data) {
  const key = storageKey(userId, formKey);
  if (!key || !data) return;
  try {
    const { file, ...serializable } = data;
    if (file) fileStore.set(key, file);
    else fileStore.delete(key);

    const hasMeaningfulInput = Boolean(
      (serializable.title && serializable.title.trim()) ||
        (serializable.description && serializable.description.trim()) ||
        (serializable.address && serializable.address.trim()) ||
        file
    );
    if (!hasMeaningfulInput) {
      sessionStorage.removeItem(key);
      return;
    }
    sessionStorage.setItem(
      key,
      JSON.stringify({
        ...serializable,
        __ownerId: String(userId),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearUserDraft(userId, formKey) {
  const key = storageKey(userId, formKey);
  if (!key) return;
  fileStore.delete(key);
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}
