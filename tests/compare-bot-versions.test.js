const test = require('node:test');
const assert = require('node:assert/strict');
const { compare } = require('../commands/ai/battle-training/compare-bot-versions');

const old = { id: 'ver_1', label: 'first', games: 4, active: false, smoke_ok: true, created_at: 1, rating: 900 };
const last = { ...old, id: 'ver_2', label: 'second', created_at: 2, rating: 980 };
const active = { ...old, id: 'ver_3', label: 'current', active: true, created_at: 3, rating: 950 };
const versions = [old, active, last];

test('omitting the baseline still uses the most recent eligible release', () => {
  assert.match(compare(versions), /Rating difference: -30/);
  assert.equal(compare(versions, '  '), compare(versions));
  assert.match(compare([active]), /No earlier tested version/);
});

test('an exact label or ID selects an older baseline', () => {
  assert.match(compare(versions, ' first '), /Rating difference: \+50/);
  assert.equal(compare(versions, 'ver_1'), compare(versions, 'first'));
});

test('never falls back for missing, active or ineligible versions', () => {
  for (const selector of ['unknown', 'current', 'fir']) {
    assert.throws(() => compare(versions, selector), /No matching/);
  }
  for (const change of [{ games: 0 }, { smoke_ok: false }, { created_at: 4 }]) {
    assert.throws(() => compare([active, last, { ...old, ...change }], 'first'), /No matching/);
  }
});

test('duplicate labels report the matching IDs and allow disambiguation', () => {
  const duplicate = [active, old, { ...last, label: 'first' }];
  assert.throws(() => compare(duplicate, 'first'), /Ambiguous.*ver_2.*ver_1/s);
  assert.match(compare(duplicate, 'ver_2'), /Rating difference: -30/);
});

test('suggestions are bounded and do not echo terminal control characters', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ ...old, label: '\x1b[31m', id: 'ver_' + i }));
  assert.throws(() => compare([active, ...many], 'missing'), error =>
    !error.message.includes('\x1b') && error.message.split('\n').length === 7);
});
