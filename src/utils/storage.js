// Safe wrappers around browser localStorage.
// All app data stored here is per-browser, not in MySQL.

export function safeStorageGet(key, fallback = null) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function safeStorageSet(key, value) {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// Example: getUserStorageKey('journey_saved', user) -> journey_saved_user@gmail.com
export function getUserStorageKey(prefix, user) {
  return `${prefix}_${user?.email || user?.id || 'user'}`;
}
