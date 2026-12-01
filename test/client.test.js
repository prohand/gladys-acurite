import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AcuRiteApiError, AcuRiteAuthError, createAcuRiteClient } from '../src/acurite/client.js';
import { CREDENTIALS, NOW, createFakeCloud } from './helpers.js';

const clientFor = (cloud, clock = { now: NOW }, credentials = CREDENTIALS) =>
  createAcuRiteClient({ ...credentials, fetch: cloud.fetch, now: () => clock.now });

test('logs in once, then reads the hubs and a dashboard with the session token', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  assert.deepEqual(await client.getHubs(), cloud.hubs);
  const dashboard = await client.getHubDashboard(4321);
  assert.equal(dashboard.devices.length, 2);
  assert.deepEqual(
    cloud.requests.map(({ method, path }) => `${method} ${path}`),
    [
      'POST /users/login',
      'GET /accounts/777/dashboard/hubs',
      'GET /accounts/777/dashboard/hubs/4321',
    ],
  );
  assert.equal(cloud.requests[2].token, 'token-1');
});

test('logs in again when the session expired', async () => {
  const cloud = createFakeCloud();
  const clock = { now: NOW };
  const client = clientFor(cloud, clock);
  await client.getHubs();
  clock.now += 60 * 60 * 1000;
  await client.getHubs();
  assert.equal(cloud.requests.filter((r) => r.path === '/users/login').length, 2);
});

test('logs in again, once, when the API rejects a cached session', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  await client.getHubs();
  cloud.token = 'token-2'; // the server revoked token-1
  assert.deepEqual(await client.getHubs(), cloud.hubs);
  assert.equal(cloud.requests.filter((r) => r.path === '/users/login').length, 2);
});

test('a refused password is an AcuRiteAuthError', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud, undefined, { ...CREDENTIALS, password: 'wrong' });
  await assert.rejects(client.getHubs(), AcuRiteAuthError);
});

test('missing credentials fail without any request', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud, undefined, { email: '', password: '' });
  await assert.rejects(client.getHubs(), AcuRiteAuthError);
  assert.equal(cloud.requests.length, 0);
});

test('a network failure or a server error is an AcuRiteApiError, never an auth error', async () => {
  const cloud = createFakeCloud();
  cloud.down = true;
  await assert.rejects(clientFor(cloud).getHubs(), (err) => {
    assert.ok(err instanceof AcuRiteApiError);
    assert.ok(!(err instanceof AcuRiteAuthError));
    return true;
  });
  const failing = createFakeCloud();
  const client = clientFor(failing);
  await client.login();
  failing.failNext = 503;
  await assert.rejects(
    client.getHubs(),
    (err) => err instanceof AcuRiteApiError && err.status === 503,
  );
});

test('the password and the token never appear in an error message', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud, undefined, { ...CREDENTIALS, password: 'wrong-secret' });
  await assert.rejects(client.getHubs(), (err) => {
    assert.ok(!err.message.includes('wrong-secret'));
    return true;
  });
  const ok = createFakeCloud();
  const authed = clientFor(ok);
  await authed.login();
  ok.failNext = 500;
  await assert.rejects(authed.getHubs(), (err) => !err.message.includes('token-1'));
});
