import { Idb } from './idb';
import { OFFLINE_OWNER_KEY, OfflineStoreService, QueuedOp } from './offline-store.service';

/** A throwaway database per test, deleted afterwards. */
export function useTestDb(store: OfflineStoreService): () => Promise<void> {
  const name = 'big-offline-test-' + Math.random().toString(36).slice(2);
  store.idb = new Idb(name);
  return () => new Promise<void>(resolve => {
    store.idb.close();
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

export function op(partial: Partial<QueuedOp> = {}): QueuedOp {
  return {
    opId: 'op-' + Math.random().toString(36).slice(2),
    userId: 'u1', kind: 'test', label: 'Test action', method: 'POST', url: '/x', body: { a: 1 },
    createdAt: new Date().toISOString(), attempts: 0, state: 'pending',
    ...partial
  };
}

describe('OfflineStoreService', () => {
  let store: OfflineStoreService;
  let drop: () => Promise<void>;

  beforeEach(() => {
    localStorage.removeItem(OFFLINE_OWNER_KEY);
    store = new OfflineStoreService();
    drop = useTestDb(store);
  });

  afterEach(async () => {
    await drop();
    localStorage.removeItem(OFFLINE_OWNER_KEY);
  });

  it('keeps queued actions per user, oldest first', async () => {
    await store.putOp(op({ opId: 'b', createdAt: '2026-12-01T10:05:00.000Z' }));
    await store.putOp(op({ opId: 'a', createdAt: '2026-12-01T10:00:00.000Z' }));
    await store.putOp(op({ opId: 'c', userId: 'u2' }));
    const mine = await store.opsFor('u1');
    expect(mine.map(o => o.opId)).toEqual(['a', 'b']);
    expect(await store.pendingCount('u2')).toBe(1);
  });

  it('removes one action', async () => {
    await store.putOp(op({ opId: 'a' }));
    await store.removeOp('a');
    expect(await store.opsFor('u1')).toEqual([]);
  });

  it('counts only pending actions', async () => {
    await store.putOp(op());
    await store.putOp(op({ state: 'failed', error: 'No' }));
    expect(await store.pendingCount('u1')).toBe(1);
  });

  it('keeps a saved copy per user with its time', async () => {
    const at = new Date('2026-12-01T10:42:00.000Z');
    await store.putCache('u1', 'dashboard', { n: 5 }, at);
    const entry = await store.getCache<{ n: number }>('u1', 'dashboard');
    expect(entry?.data).toEqual({ n: 5 });
    expect(entry?.asOf).toBe(at.toISOString());
    expect(await store.getCache('u2', 'dashboard')).toBeUndefined();
  });

  it('clearCache keeps the queue (session expiry)', async () => {
    await store.putOp(op({ opId: 'a' }));
    await store.putCache('u1', 'k', 1);
    await store.clearCache();
    expect(await store.getCache('u1', 'k')).toBeUndefined();
    expect((await store.opsFor('u1')).length).toBe(1);
  });

  it('clearAll removes everything and forgets the owner', async () => {
    await store.claimFor('u1');
    await store.putOp(op());
    await store.putCache('u1', 'k', 1);
    await store.clearAll();
    expect(await store.opsFor('u1')).toEqual([]);
    expect(await store.getCache('u1', 'k')).toBeUndefined();
    expect(localStorage.getItem(OFFLINE_OWNER_KEY)).toBeNull();
  });

  it('claimFor a different user wipes the previous user\'s data', async () => {
    await store.claimFor('u1');
    await store.putOp(op());
    await store.putCache('u1', 'k', 1);
    await store.claimFor('u2');
    expect(await store.opsFor('u1')).toEqual([]);
    expect(await store.getCache('u1', 'k')).toBeUndefined();
    expect(localStorage.getItem(OFFLINE_OWNER_KEY)).toBe('u2');
  });

  it('claimFor the same user keeps the data', async () => {
    await store.claimFor('u1');
    await store.putOp(op());
    await store.claimFor('u1');
    expect((await store.opsFor('u1')).length).toBe(1);
  });

  it('reads give nothing when the database cannot be used', async () => {
    const real = store.idb;
    store.idb = { getAll: () => Promise.reject(new Error('x')), get: () => Promise.reject(new Error('x')) } as any;
    expect(await store.opsFor('u1')).toEqual([]);
    expect(await store.getCache('u1', 'k')).toBeUndefined();
    store.idb = real;
  });
});
