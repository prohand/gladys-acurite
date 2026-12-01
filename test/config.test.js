import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, hasCredentials, normalizeConfig } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the email', () => {
  const config = normalizeConfig({ email: ' me@example.com ', password: 'pw', units: 'imperial' });
  assert.equal(config.email, 'me@example.com');
  assert.equal(config.password, 'pw');
  assert.equal(config.units, 'imperial');
});

test('normalizeConfig coerces and bounds the numbers coming from a form', () => {
  const config = normalizeConfig({ poll_frequency: '600', offline_after: '30' });
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.offline_after, 30);
  assert.equal(normalizeConfig({ poll_frequency: 5 }).poll_frequency, 60);
  assert.equal(normalizeConfig({ offline_after: 99999 }).offline_after, 1440);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});

test('an unknown unit system falls back to metric', () => {
  assert.equal(normalizeConfig({ units: 'kelvin' }).units, 'metric');
});

test('hasCredentials needs both the email and the password', () => {
  assert.equal(hasCredentials(normalizeConfig({ email: 'a@b.c' })), false);
  assert.equal(hasCredentials(normalizeConfig({ email: 'a@b.c', password: 'x' })), true);
});
