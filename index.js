// -----------------------------------------------------------------------------
// Entry point of the AcuRite integration for Gladys.
//
// SDK wiring only: the cloud reads live in src/service.js, the devices in
// src/devices/, the scene actions in src/scenes.js, the dashboard widget in
// src/widgets.js. Handlers are registered BEFORE connect().
//
// Environment variables provided by the Gladys supervisor (read by the SDK):
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createAcuRiteService } from './src/service.js';
import { ACTIONS } from './src/actions.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = createAcuRiteService(gladys, { onRefreshed: () => refreshWidgets(gladys) });

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading My AcuRite');
  try {
    await service.scan();
  } catch (err) {
    // No account or cloud down: nothing to discover. The reason is already
    // shown in the Configuration screen (setConnectionStatus).
    logger.warn(`Scan failed: ${err.message}`);
    if (service.getStations().length === 0) {
      await gladys.publishDiscoveredDevices([]);
    }
  }
});

// --- Manifest actions: buttons of the Configuration screen -------------------
for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, (fields) => handler({ gladys, service, fields }));
}

// --- Scene actions -----------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler({ gladys, service, fields }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get({ gladys, service, ...request }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action({ gladys, service, actionKey, params, settings }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  service.configure(normalizeConfig(newConfig));
  // New account, units or interval: read again now, then at the new pace.
  service.start();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    service.configure(normalizeConfig(await gladys.getConfig()));
    // The first read publishes the devices, their states and the connection
    // status (connected to My AcuRite, or why not).
    service.start();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, prüfen Sie die Logs der Integration.',
        es: 'La inicialización falló, revise los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.on('disconnected', () => {
  service.stop();
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  service.stop();
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the AcuRite integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
