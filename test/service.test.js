import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { AcuRiteAuthError } from '../src/acurite/client.js';
import { normalizeConfig } from '../src/config.js';
import { SCENE_TRIGGERS, STATUS_MESSAGES, MissingCredentialsError } from '../src/service.js';
import { TEST_CONFIG, createFakeCloud, createTestService } from './helpers.js';

const backyardOf = (cloud) => cloud.dashboard.devices[0];
const lightningCount = (cloud) =>
  backyardOf(cloud).sensors.find((s) => s?.sensor_code === 'Lightning Strike Count');

test('a read publishes the devices, their states, the transports and the connection status', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  const summary = await service.refresh();
  assert.deepEqual(summary, { hubs: 1, stations: 2, offline: 0 });
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  assert.equal(
    gladys.fake.lastState(gladys.externalIds('sensor', '987654').feature('temperature')),
    20,
  );
  assert.ok(gladys.fake.transports.length >= 2);
  assert.ok(gladys.fake.transports.every((entry) => entry.transport === DEVICE_TRANSPORTS.CLOUD));
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read only records the baseline');
});

test('the devices are re-published only when their structure changes', async () => {
  const gladys = createFakeGladys();
  const { service, cloud } = createTestService(gladys);
  await service.refresh();
  await service.refresh();
  const publications = () =>
    gladys.fake.requests.filter((r) => r.method === 'POST' && r.path.includes('discover')).length;
  const before = publications();
  assert.ok(before >= 1);
  backyardOf(cloud).sensors.push({
    sensor_code: 'Feels Like',
    last_reading_value: '66',
    chart_unit: 'F',
  });
  await service.refresh();
  assert.equal(publications(), before + 1);
});

test('unchanged values are not published again', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  await service.refresh();
  const count = gladys.fake.states.length;
  await service.refresh();
  assert.equal(gladys.fake.states.length, count);
});

test('new lightning strikes fire lightning_detected, once per change', async () => {
  const gladys = createFakeGladys();
  const { service, cloud } = createTestService(gladys);
  await service.refresh();
  lightningCount(cloud).last_reading_value = '5';
  await service.refresh();
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, SCENE_TRIGGERS.LIGHTNING_DETECTED);
  assert.equal(data.device, gladys.externalIds('sensor', '987654').device);
  assert.equal(data.strikes, 3);
  assert.equal(data.distance, 9.7);
  assert.equal(data.distance_unit, 'km');
  assert.equal(data.station, 'Backyard');
});

test('a daily reset of the lightning counter counts the new strikes only', async () => {
  const gladys = createFakeGladys();
  const { service, cloud } = createTestService(gladys);
  await service.refresh();
  lightningCount(cloud).last_reading_value = '0';
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0, 'a reset to 0 is no strike');
  lightningCount(cloud).last_reading_value = '1';
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.at(-1).data.strikes, 1);
});

test('a sensor that stops reporting fires station_status_changed offline, then online', async () => {
  const gladys = createFakeGladys();
  const { service, cloud, clock } = createTestService(gladys);
  await service.refresh();
  clock.now += 3 * 60 * 60 * 1000;
  await service.refresh();
  const offline = gladys.fake.sceneEvents.filter(
    (event) => event.key === SCENE_TRIGGERS.STATION_STATUS_CHANGED,
  );
  assert.equal(offline.length, 2, 'both sensors went quiet');
  assert.ok(offline.every((event) => event.data.status === 'offline'));
  assert.ok(
    gladys.fake.transports.slice(-2).every((e) => e.transport === DEVICE_TRANSPORTS.UNREACHABLE),
  );
  backyardOf(cloud).last_check_in_at = new Date(clock.now).toISOString();
  await service.refresh();
  const last = gladys.fake.sceneEvents.at(-1);
  assert.equal(last.data.status, 'online');
  assert.equal(last.data.station, 'Backyard');
});

test('a read asked by a scene or a user fires no event, the next scheduled read does', async () => {
  const gladys = createFakeGladys();
  const { service, cloud } = createTestService(gladys);
  await service.refresh();
  lightningCount(cloud).last_reading_value = '4';
  await service.refresh({ emitEvents: false });
  assert.equal(gladys.fake.sceneEvents.length, 0);
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].data.strikes, 2);
});

test('a refused password is reported, and not retried by the timer', async () => {
  const gladys = createFakeGladys();
  const cloud = createFakeCloud();
  cloud.password = 'changed';
  const { service, timers } = createTestService(gladys, { cloud });
  service.start();
  assert.equal(timers.length, 1);
  await timers.shift().fn();
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.deepEqual(gladys.fake.connectionStatus.message, STATUS_MESSAGES.authFailed);
  assert.equal(timers.length, 0, 'no new attempt before the configuration changes');
  assert.ok(service.getStatus().lastError instanceof AcuRiteAuthError);
});

test('a cloud outage is reported, the sensors marked unreachable, and retried later', async () => {
  const gladys = createFakeGladys();
  const { service, cloud, timers } = createTestService(gladys);
  await service.refresh();
  cloud.down = true;
  service.start();
  await timers.shift().fn();
  assert.deepEqual(gladys.fake.connectionStatus.message, STATUS_MESSAGES.unreachable);
  assert.ok(
    gladys.fake.transports.slice(-2).every((e) => e.transport === DEVICE_TRANSPORTS.UNREACHABLE),
  );
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, TEST_CONFIG.poll_frequency * 1000);
  cloud.down = false;
  await timers.shift().fn();
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('without an account, nothing is requested and the user is told what to fill in', async () => {
  const gladys = createFakeGladys();
  const { service, cloud } = createTestService(gladys, { config: normalizeConfig() });
  await assert.rejects(service.refresh(), MissingCredentialsError);
  assert.equal(cloud.requests.length, 0);
  assert.deepEqual(gladys.fake.connectionStatus.message, STATUS_MESSAGES.missingCredentials);
  assert.equal(service.getStatus().configured, false);
});

test('the timer reads at the configured interval and stops on stop()', async () => {
  const gladys = createFakeGladys();
  const { service, timers } = createTestService(gladys, {
    config: normalizeConfig({ ...TEST_CONFIG, poll_frequency: 600 }),
  });
  service.start();
  assert.equal(timers[0].delay, 0, 'first read right away');
  await timers.shift().fn();
  assert.equal(timers[0].delay, 600_000);
  service.stop();
  assert.equal(timers.length, 0);
});

test('changing the account starts from scratch', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  await service.refresh();
  assert.equal(service.getStations().length, 2);
  service.configure(normalizeConfig({ email: 'other@example.com', password: 'x' }));
  assert.equal(service.getStations().length, 0);
  assert.equal(service.getStatus().lastRefreshAt, null);
});

test('reads never overlap', async () => {
  const gladys = createFakeGladys();
  const { service, cloud } = createTestService(gladys);
  await Promise.all([service.refresh(), service.refresh()]);
  const logins = cloud.requests.filter((r) => r.path === '/users/login').length;
  assert.equal(logins, 1, 'the second read reuses the session of the first');
});
