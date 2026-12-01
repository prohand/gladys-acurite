import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ACTIONS } from '../src/actions.js';
import { STATUS_MESSAGES } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';
import { CREDENTIALS, createFakeCloud, createTestService } from './helpers.js';

const LANGUAGES = ['en', 'fr', 'de', 'es'];

test('test_connection reports the hubs and sensors found, in every language', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  const message = await ACTIONS.test_connection({ gladys, service, fields: {} });
  for (const language of LANGUAGES) {
    assert.match(message[language], /1 hub.*2 /i, language);
  }
  assert.equal(gladys.fake.discoveredDevices.length, 2, 'the sensors are published at once');
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('test_connection explains a refused password, a missing account and an outage', async () => {
  const gladys = createFakeGladys();
  const refused = createFakeCloud();
  refused.password = 'other';
  const { service } = createTestService(gladys, { cloud: refused });
  assert.deepEqual(await ACTIONS.test_connection({ service }), STATUS_MESSAGES.authFailed);

  const empty = createTestService(gladys, { config: normalizeConfig() });
  assert.deepEqual(
    await ACTIONS.test_connection({ service: empty.service }),
    STATUS_MESSAGES.missingCredentials,
  );

  const down = createFakeCloud();
  down.down = true;
  const outage = createTestService(gladys, {
    cloud: down,
    config: normalizeConfig(CREDENTIALS),
  });
  assert.deepEqual(
    await ACTIONS.test_connection({ service: outage.service }),
    STATUS_MESSAGES.unreachable,
  );
});

test('every status message exists in every language', () => {
  for (const message of Object.values(STATUS_MESSAGES)) {
    for (const language of LANGUAGES) {
      assert.ok(message[language], language);
    }
  }
});
