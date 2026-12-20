import { parseBackup, STORAGE_WRITE_ERROR } from './operations.js';

export const guestKey = 'bike-rent-pro:guest';

export function saveGuest(data, revision) {
  const next = { ...parseBackup(data), revision: revision + 1 };
  try {
    sessionStorage.setItem(guestKey, JSON.stringify(next));
  } catch {
    throw new Error(STORAGE_WRITE_ERROR);
  }
  return next;
}
