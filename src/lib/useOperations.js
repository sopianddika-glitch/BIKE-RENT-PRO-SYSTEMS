import { useCallback, useEffect, useState } from 'react';
import { requestOperations } from './cloud.js';
import { saveGuest } from './guest.js';

export default function useOperations(userId, initial) {
  const [snapshot, setSnapshot] = useState(initial);
  const [storageError, setError] = useState('');
  const accept = useCallback((next) => {
    setSnapshot(current => next.revision > current.revision ? next : current);
    setError('');
  }, []);

  useEffect(() => {
    if (userId === 'guest') return;
    const refresh = () => requestOperations(userId).then(accept).catch(error => setError(error.message));
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [userId, accept]);

  const update = useCallback(async (updater, { expectedRevision } = {}) => {
    if (expectedRevision != null && expectedRevision !== snapshot.revision) {
      throw new Error('Data berubah. Buka kembali pratinjau.');
    }
    const { result, ...data } = updater(snapshot);
    try {
      const next = userId === 'guest'
        ? saveGuest(data, snapshot.revision)
        : await requestOperations(userId, { ...data, revision: snapshot.revision });
      accept(next);
      return result || { success: true };
    } catch (error) {
      setError(error.message);
      throw error;
    }
  }, [userId, snapshot, accept]);

  return { ...snapshot, storageError, readError: '', update };
}
