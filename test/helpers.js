// Test helpers: a fake My AcuRite cloud (no network) and a ready-made service.

import { readFile } from 'node:fs/promises';
import { createAcuRiteClient } from '../src/acurite/client.js';
import { createAcuRiteService } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';

export const DASHBOARD = JSON.parse(
  await readFile(new URL('./fixtures/hub-dashboard.json', import.meta.url), 'utf8'),
);

// "Now" in the tests: a few minutes after the fixture check-ins.
export const NOW = Date.parse('2026-12-01T22:00:00.000Z');

export const CREDENTIALS = { email: 'user@example.com', password: 'secret-password' };

export const TEST_CONFIG = normalizeConfig(CREDENTIALS);

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * A fake marapi.myacurite.com, as a `fetch` replacement. `cloud.dashboard`
 * can be edited between two reads; `cloud.requests` records every call.
 */
export function createFakeCloud({ dashboard = structuredClone(DASHBOARD) } = {}) {
  const cloud = {
    dashboard,
    hubs: [{ id: 4321, name: 'Home' }],
    password: CREDENTIALS.password,
    token: 'token-1',
    // Next status to answer to an authenticated request (e.g. 401), once.
    failNext: null,
    down: false,
    requests: [],
    async fetch(url, init = {}) {
      const { pathname } = new URL(url);
      const token = init.headers?.['x-one-vue-token'];
      cloud.requests.push({ method: init.method ?? 'GET', path: pathname, token });
      if (cloud.down) {
        throw new TypeError('fetch failed');
      }
      if (pathname === '/users/login') {
        const body = JSON.parse(init.body);
        if (body.password !== cloud.password) {
          return json(401, { message: 'Invalid credentials' });
        }
        return json(200, { token_id: cloud.token, user: { account_users: [{ account_id: 777 }] } });
      }
      if (token !== cloud.token) {
        return json(401, { message: 'Unauthorized' });
      }
      if (cloud.failNext) {
        const status = cloud.failNext;
        cloud.failNext = null;
        return json(status, {});
      }
      if (pathname === '/accounts/777/dashboard/hubs') {
        return json(200, { account_hubs: cloud.hubs });
      }
      if (pathname === '/accounts/777/dashboard/hubs/4321') {
        return json(200, cloud.dashboard);
      }
      return json(404, {});
    },
  };
  return cloud;
}

/** A service wired to a fake cloud, with a controllable clock and no timer. */
export function createTestService(
  gladys,
  { cloud = createFakeCloud(), config = TEST_CONFIG } = {},
) {
  const clock = { now: NOW };
  const timers = [];
  const service = createAcuRiteService(gladys, {
    createClient: (credentials) =>
      createAcuRiteClient({ ...credentials, fetch: cloud.fetch, now: () => clock.now }),
    now: () => clock.now,
    setTimer: (fn, delay) => {
      const timer = { fn, delay };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      const index = timers.indexOf(timer);
      if (index !== -1) {
        timers.splice(index, 1);
      }
    },
  });
  service.configure(config);
  return { service, cloud, clock, timers };
}
