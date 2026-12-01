import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { STATION_OVERVIEW_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeCloud, createTestService } from './helpers.js';

const widget = WIDGETS[STATION_OVERVIEW_WIDGET];

const getContent = (gladys, service, settings = {}, language = 'en') =>
  widget.get({ gladys, service, settings, language, units: 'metric' });

test('the station_overview content is rendered exactly as sent', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  for (const language of ['en', 'fr', 'de', 'es']) {
    const content = await getContent(gladys, service, {}, language);
    assert.deepEqual(validateWidgetContent(content), [], language);
  }
});

test('it shows the first sensor by default, the chosen one otherwise', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  const first = await getContent(gladys, service);
  assert.equal(first.components[0].text, 'Backyard');
  const chosen = await getContent(gladys, service, {
    device: gladys.externalIds('sensor', '123456').device,
  });
  assert.equal(chosen.components[0].text, 'Small Bath');
  assert.deepEqual(validateWidgetContent(chosen), []);
  const battery = chosen.components
    .find((c) => c.type === 'status')
    .items.find((item) => item.icon === 'battery');
  assert.equal(battery.color, 'warning', 'a low battery is a warning');
});

test('computed tiles before the device is added, live tiles after', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  const before = await getContent(gladys, service);
  const tiles = before.components.filter((c) => c.type === 'value');
  assert.equal(tiles.length, 5);
  assert.deepEqual(tiles[0], {
    type: 'value',
    label: tiles[0].label,
    icon: 'thermometer',
    value: 20,
    unit: '°C',
  });
  // The user adds the device in Gladys: the tiles now follow its features.
  await gladys.fake.deviceCreated({
    external_id: gladys.externalIds('sensor', '987654').device,
    name: 'Backyard',
    features: [],
  });
  const after = await getContent(gladys, service);
  const live = after.components.filter((c) => c.type === 'value');
  assert.ok(
    live.every((tile) =>
      tile.device_feature?.startsWith(gladys.externalIds('sensor', '987654').device),
    ),
  );
  const published = new Set(
    gladys.fake.discoveredDevices.flatMap((d) => d.features.map((f) => f.external_id)),
  );
  for (const tile of live) {
    assert.ok(published.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('without an account, the widget says what to do', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys, { config: normalizeConfig() });
  const content = await getContent(gladys, service);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
  assert.match(content.components[0].text.en, /My AcuRite/);
});

test('a cloud outage is shown, and not retried on every display', async () => {
  const gladys = createFakeGladys();
  const cloud = createFakeCloud();
  cloud.down = true;
  const { service } = createTestService(gladys, { cloud });
  const content = await getContent(gladys, service);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.match(content.components[0].text.en, /cannot be reached/);
  const requests = cloud.requests.length;
  await getContent(gladys, service);
  assert.equal(cloud.requests.length, requests);
});

test('the refresh button reads the cloud and answers a short toast', async () => {
  const gladys = createFakeGladys();
  const { service, cloud } = createTestService(gladys);
  const content = await getContent(gladys, service);
  const buttons = content.components.filter((c) => c.type === 'button' && c.action);
  assert.equal(buttons.length, 1);
  const requests = cloud.requests.length;
  const toast = await widget.action({
    gladys,
    service,
    actionKey: buttons[0].action.key,
    params: {},
  });
  assert.ok(cloud.requests.length > requests, 'the cloud was read again');
  for (const language of ['en', 'fr', 'de', 'es']) {
    assert.ok(toast[language] && toast[language].length <= 200);
  }
  await assert.rejects(
    widget.action({ gladys, service, actionKey: 'unknown', params: {} }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
