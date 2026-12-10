import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monthOf } from '../src/system-one.ts';

test('a month name becomes the most recent such month', () => {
  assert.equal(monthOf('November', '2026-12-10'), '2026-11');
  assert.equal(monthOf('December', '2026-12-10'), '2026-12');
  assert.equal(monthOf('Dec', '2027-01-05'), '2026-12');
  assert.equal(monthOf('this month', '2026-12-10'), undefined);
});
