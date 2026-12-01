// -----------------------------------------------------------------------------
// Manifest actions: the buttons of the Configuration screen (manifest
// `actions`). Each handler receives `{ gladys, service, fields }` and resolves
// the message displayed under the button.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { AcuRiteAuthError } from './acurite/client.js';
import { STATUS_MESSAGES } from './service.js';

const logger = createLogger({ name: 'actions' });

export const ACTIONS = {
  // Log in, read every hub and publish the sensors right away: the user sees
  // at once whether the account works and what it holds.
  async test_connection({ service }) {
    logger.info('Action test_connection -> reading My AcuRite');
    if (!service.getStatus().configured) {
      return STATUS_MESSAGES.missingCredentials;
    }
    try {
      const { hubs, stations } = await service.refresh({ emitEvents: false });
      return {
        en: `Connected to My AcuRite: ${hubs} hub(s), ${stations} sensor(s).`,
        fr: `Connecté à My AcuRite : ${hubs} hub(s), ${stations} capteur(s).`,
        de: `Mit My AcuRite verbunden: ${hubs} Hub(s), ${stations} Sensor(en).`,
        es: `Conectado a My AcuRite: ${hubs} hub(s), ${stations} sensor(es).`,
      };
    } catch (err) {
      if (err instanceof AcuRiteAuthError) {
        return STATUS_MESSAGES.authFailed;
      }
      return STATUS_MESSAGES.unreachable;
    }
  },
};
