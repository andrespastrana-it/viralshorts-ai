const STORAGE_KEY = 'viralshorts.elevenlabs.apiKey';

const getLocalStorage = () => (typeof window === 'undefined' ? null : window.localStorage);

export const getStoredElevenLabsApiKey = () => getLocalStorage()?.getItem(STORAGE_KEY)?.trim() || '';

export const setStoredElevenLabsApiKey = (value: string) => {
  const trimmed = value.trim();
  const storage = getLocalStorage();
  if (!storage) return;
  if (!trimmed) {
    storage.removeItem(STORAGE_KEY);
    return;
  }
  storage.setItem(STORAGE_KEY, trimmed);
};

export const clearStoredElevenLabsApiKey = () => {
  getLocalStorage()?.removeItem(STORAGE_KEY);
};

export const getElevenLabsApiKey = () =>
  getStoredElevenLabsApiKey() || process.env.ELEVENLABS_API_KEY || '';

export const hasElevenLabsApiKey = () => Boolean(getElevenLabsApiKey());

