import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inQuietHours } from './worker.js';

// Israel is UTC+2 in December, so 21:30Z is 23:30 local.
const at = (iso) => new Date(iso);
const night = { from: '23:00', to: '06:00' };

test('quiet hours that cross midnight', () => {
  assert.equal(inQuietHours(night, at('2026-12-01T21:30:00Z')), true); // 23:30
  assert.equal(inQuietHours(night, at('2026-12-01T01:00:00Z')), true); // 03:00
  assert.equal(inQuietHours(night, at('2026-12-01T04:00:00Z')), false); // 06:00, the end is open
  assert.equal(inQuietHours(night, at('2026-12-01T10:00:00Z')), false); // 12:00
});

test('quiet hours inside one day, and no quiet hours', () => {
  assert.equal(inQuietHours({ from: '13:00', to: '15:00' }, at('2026-12-01T12:00:00Z')), true); // 14:00
  assert.equal(inQuietHours({ from: '13:00', to: '15:00' }, at('2026-12-01T14:00:00Z')), false); // 16:00
  assert.equal(inQuietHours(null, at('2026-12-01T01:00:00Z')), false);
  assert.equal(inQuietHours({ from: '22:00', to: '22:00' }, at('2026-12-01T20:00:00Z')), false);
});
