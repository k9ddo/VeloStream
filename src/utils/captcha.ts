const STORAGE_KEY = 'VeloFlix_verified_at';
const VERIFY_DURATION_MS = 24 * 60 * 60 * 1000;

export const isVerified = (): boolean => {
  const verified = localStorage.getItem(STORAGE_KEY);
  if (!verified) return false;
  return Date.now() - parseInt(verified, 10) < VERIFY_DURATION_MS;
};

export const setVerified = (): void => {
  localStorage.setItem(STORAGE_KEY, Date.now().toString());
};
