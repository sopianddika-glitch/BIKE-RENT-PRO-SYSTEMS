import { useCallback, useEffect, useRef, useState } from 'react';
import { requestOperations } from './cloud.js';
import { saveGuest } from './guest.js';

export default function useOperations(userId, initial) {
  const [snapshot, setSnapshot] = useState(initial);
  const latest = useRef(initial);
  const writes = useRef(Promise.resolve());
  const [storageError, setError] = useState('');
  const accept = useCallback((next) => {
    if (next.revision > latest.current.revision) {
      latest.current = next;
      setSnapshot(next);
    }
    setError('');
  }, []);

  useEffect(() => {
    if (userId === 'guest') return;
    const refresh = () => requestOperations(userId).then(accept).catch(error => setError(error.message));
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [userId, accept]);

  const update = useCallback((updater, { expectedRevision } = {}) => {
    function prepare(current) {
      if (expectedRevision != null && expectedRevision !== current.revision) {
        throw new Error('Data berubah sejak pratinjau dibuka. Buka kembali dan unduh backup terbaru.');
      }
      return updater(current);
    }

    // Apply edits from this tab in order, using the revision acknowledged by the server.
    const pending = writes.current.then(async () => {
      const current = latest.current;
      const { result, ...data } = prepare(current);
      try {
        const next = userId === 'guest'
          ? saveGuest(data, current.revision)
          : await requestOperations(userId, { ...data, revision: current.revision });
        accept(next);
        return result || { success: true };
      } catch (error) {
        if (error.status === 409) {
          const fresh = await requestOperations(userId);
          accept(fresh);
          // Surface a specific domain error without replaying the rejected write.
          prepare(fresh);
        }
        setError(error.message);
        throw error;
      }
    });
    writes.current = pending.catch(() => {});
    return pending;
  }, [userId, accept]);

  return { ...snapshot, storageError, readError: '', update };
}
