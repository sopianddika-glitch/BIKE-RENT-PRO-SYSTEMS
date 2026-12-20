import { readOperations, updateOperations } from '/src/lib/operations.js';

// This module is served by Playwright at the cloud client's URL.
// Browser storage shares the fixture between tabs, but never between tests.
const user = { id: 'test', name: 'Test', email: 'test@example.invalid', emailVerified: true };
export const auth = { useSession: () => ({ data: { user } }) };

export async function requestOperations(userId, data) {
  if (userId !== user.id) throw new Error('Unexpected user');
  if (!data) return readOperations();
  const { snapshot } = await updateOperations(current => {
    if (current.revision !== data.revision) throw Object.assign(new Error('Data sudah berubah'), { status: 409 });
    return data;
  }, { requireLock: true });
  return snapshot;
}
