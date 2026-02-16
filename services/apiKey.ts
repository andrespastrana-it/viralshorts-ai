const STORAGE_KEY = 'viralshorts.apiKey';

const getLocalStorage = () => (typeof window === 'undefined' ? null : window.localStorage);

export const getStoredApiKey = () => getLocalStorage()?.getItem(STORAGE_KEY)?.trim() || '';

export const setStoredApiKey = (value: string) => {
  const trimmed = value.trim();
  const storage = getLocalStorage();
  if (!storage) return;
  if (!trimmed) {
    storage.removeItem(STORAGE_KEY);
    return;
  }
  storage.setItem(STORAGE_KEY, trimmed);
};

export const clearStoredApiKey = () => {
  getLocalStorage()?.removeItem(STORAGE_KEY);
};

export const getApiKey = () => getStoredApiKey() || process.env.API_KEY || '';

export const hasApiKey = () => Boolean(getApiKey());

