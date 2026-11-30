import test from 'node:test';
import assert from 'node:assert/strict';
import { paginateAll } from '../src/services/staff/paginateAll.ts';

test('fetches every page in order and respects the server total', async () => {
  const calls = [];
  const values = await paginateAll(async (page, pageSize) => {
    calls.push([page, pageSize]);
    const data = Array.from({ length: Math.min(pageSize, 205 - (page - 1) * pageSize) }, (_, i) => (page - 1) * pageSize + i);
    return { data, page, pageSize, total: 205 };
  });
  assert.equal(values.length, 205);
  assert.deepEqual(calls, [[1, 100], [2, 100], [3, 100]]);
  assert.deepEqual(values, Array.from({ length: 205 }, (_, i) => i));
});

test('returns empty data without requesting nonexistent pages', async () => {
  let calls = 0;
  const values = await paginateAll(async (page, pageSize) => { calls++; return { data: [], page, pageSize, total: 0 }; });
  assert.deepEqual(values, []);
  assert.equal(calls, 1);
});

test('propagates page errors instead of returning a partial list', async () => {
  await assert.rejects(() => paginateAll(async (page, pageSize) => {
    if (page === 2) throw new Error('page failed');
    return { data: [page], page, pageSize, total: 250 };
  }), /page failed/);
});
