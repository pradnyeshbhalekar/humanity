// Web: SecureStore is not available, fall back to localStorage.
export const storage = {
  get: async (key: string) => (typeof window === 'undefined' ? null : window.localStorage.getItem(key)),
  set: async (key: string, value: string) => window.localStorage.setItem(key, value),
  remove: async (key: string) => window.localStorage.removeItem(key),
};
