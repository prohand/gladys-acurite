// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`), registered by index.js with
// `gladys.onWidgetGet` / `gladys.onWidgetAction`.
//
// `station_overview`: the main readings of one AcuRite sensor (the one picked
// in the widget settings, or the first of the account), its connection,
// battery and last report, and a button to read My AcuRite now.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { findStation } from './devices/index.js';
import { isBatteryLow, isOnline, stationIds } from './devices/station.js';
import { QUANTITIES } from './acurite/sensors.js';
import { unitSymbol, valueOf, windDirectionLabel } from './summary.js';
import { STATUS_MESSAGES } from './service.js';
import { dateFormatter } from './dateFormatter.js';

const logger = createLogger({ name: 'widgets' });

export const STATION_OVERVIEW_WIDGET = 'station_overview';

const WIDGET_ACTIONS = { REFRESH: 'refresh' };

// The tiles, in order of importance: the first five the sensor measures are
// shown (with the heading, the status list and the button, the content stays
// within the 8 components of the widget budget).
const TILES = [
  {
    key: 'temperature',
    quantity: QUANTITIES.TEMPERATURE,
    icon: 'thermometer',
    label: { en: 'Temperature', fr: 'Température', de: 'Temperatur', es: 'Temperatura' },
  },
  {
    key: 'humidity',
    quantity: QUANTITIES.HUMIDITY,
    icon: 'droplet',
    label: { en: 'Humidity', fr: 'Humidité', de: 'Luftfeuchtigkeit', es: 'Humedad' },
  },
  {
    key: 'wind_speed',
    quantity: QUANTITIES.SPEED,
    icon: 'wind',
    label: { en: 'Wind', fr: 'Vent', de: 'Wind', es: 'Viento' },
  },
  {
    key: 'rainfall',
    quantity: QUANTITIES.RAIN,
    icon: 'cloud-rain',
    label: { en: 'Rain', fr: 'Pluie', de: 'Regen', es: 'Lluvia' },
  },
  {
    key: 'pressure',
    quantity: QUANTITIES.PRESSURE,
    icon: 'activity',
    label: { en: 'Pressure', fr: 'Pression', de: 'Luftdruck', es: 'Presión' },
  },
  {
    key: 'uv_index',
    quantity: QUANTITIES.UV,
    icon: 'sun',
    label: { en: 'UV index', fr: 'Indice UV', de: 'UV-Index', es: 'Índice UV' },
  },
  {
    key: 'feels_like',
    quantity: QUANTITIES.TEMPERATURE,
    icon: 'thermometer',
    label: { en: 'Feels like', fr: 'Ressenti', de: 'Gefühlt', es: 'Sensación' },
  },
  {
    key: 'dew_point',
    quantity: QUANTITIES.TEMPERATURE,
    icon: 'droplet',
    label: { en: 'Dew point', fr: 'Point de rosée', de: 'Taupunkt', es: 'Punto de rocío' },
  },
];
const MAX_TILES = 5;

const TEXTS = {
  noSensor: {
    en: 'No AcuRite sensor found in the My AcuRite account yet.',
    fr: 'Aucun capteur AcuRite trouvé dans le compte My AcuRite pour le moment.',
    de: 'Im My-AcuRite-Konto wurde noch kein AcuRite-Sensor gefunden.',
    es: 'Todavía no se ha encontrado ningún sensor AcuRite en la cuenta My AcuRite.',
  },
  connection: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
  unknown: { en: 'Unknown', fr: 'Inconnue', de: 'Unbekannt', es: 'Desconocida' },
  battery: { en: 'Battery', fr: 'Pile', de: 'Batterie', es: 'Batería' },
  batteryOk: { en: 'Normal', fr: 'Normale', de: 'Normal', es: 'Normal' },
  batteryLow: { en: 'Low', fr: 'Faible', de: 'Schwach', es: 'Baja' },
  windDirection: {
    en: 'Wind direction',
    fr: 'Direction du vent',
    de: 'Windrichtung',
    es: 'Dirección del viento',
  },
  lastReport: { en: 'Last report', fr: 'Dernier relevé', de: 'Letzte Meldung', es: 'Último dato' },
  hub: { en: 'Hub', fr: 'Hub', de: 'Hub', es: 'Hub' },
  refresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
  refreshed: {
    en: 'AcuRite readings updated.',
    fr: 'Relevés AcuRite mis à jour.',
    de: 'AcuRite-Messwerte aktualisiert.',
    es: 'Datos de AcuRite actualizados.',
  },
};

// "01/12/2026, 14:05" in the viewer's language, in the hub's time zone.
function formatCheckIn(isoDate, language, timeZone) {
  const date = new Date(isoDate ?? '');
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const options = { dateStyle: 'short', timeStyle: 'short' };
  try {
    return dateFormatter(language || 'en', { ...options, timeZone }).format(date);
  } catch {
    // Unknown language or time zone: fall back to the defaults.
    return dateFormatter('en', options).format(date);
  }
}

// A live tile when the device exists in Gladys (it follows the published
// states in real time); a computed one otherwise (sensor not added yet).
function buildTile(gladys, station, tile, config, createdDevices) {
  const ids = stationIds(gladys, station);
  if (createdDevices.has(ids.device)) {
    return {
      type: 'value',
      label: tile.label,
      icon: tile.icon,
      device_feature: ids.feature(tile.key),
    };
  }
  const component = {
    type: 'value',
    label: tile.label,
    icon: tile.icon,
    value: valueOf(station, tile.key, config),
  };
  if (tile.quantity !== QUANTITIES.UV) {
    component.unit = unitSymbol(tile.quantity, config);
  }
  return component;
}

function statusItems(station, config, language, now) {
  const online = isOnline(station, config, now);
  const items = [
    {
      label: TEXTS.connection,
      icon: 'wifi',
      ...(online === null
        ? { value: TEXTS.unknown, color: WIDGET_COLORS.NEUTRAL }
        : online
          ? { value: TEXTS.online, color: WIDGET_COLORS.SUCCESS }
          : { value: TEXTS.offline, color: WIDGET_COLORS.DANGER }),
    },
  ];
  if (station.battery) {
    const low = isBatteryLow(station);
    items.push({
      label: TEXTS.battery,
      icon: 'battery',
      value: low ? TEXTS.batteryLow : TEXTS.batteryOk,
      color: low ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS,
    });
  }
  const direction = windDirectionLabel(station, config);
  if (direction) {
    items.push({
      label: TEXTS.windDirection,
      icon: 'navigation',
      value: direction,
      color: WIDGET_COLORS.INFO,
    });
  }
  const checkIn = formatCheckIn(station.lastCheckIn, language, station.timezone ?? undefined);
  if (checkIn) {
    items.push({
      label: TEXTS.lastReport,
      icon: 'clock',
      value: checkIn,
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  items.push({
    label: TEXTS.hub,
    icon: 'home',
    value: String(station.hubName).slice(0, 40),
    color: WIDGET_COLORS.NEUTRAL,
  });
  return items;
}

const message = (text) => ({
  ttl_seconds: 300,
  components: [{ type: 'text', variant: 'body', text }],
});

export const WIDGETS = {
  [STATION_OVERVIEW_WIDGET]: {
    async get({ gladys, service, settings = {}, language }) {
      logger.debug(`onWidgetGet <- ${STATION_OVERVIEW_WIDGET}`);
      const status = service.getStatus();
      if (!status.configured) {
        return message(STATUS_MESSAGES.missingCredentials);
      }
      if (status.lastRefreshAt === null && status.lastError === null) {
        // Not read yet (startup): read once, with no scene event. Never after
        // a failure: a refused password is not retried from a dashboard.
        try {
          await service.refresh({ emitEvents: false });
        } catch {
          // Shown below from the empty list and the connection status.
        }
      }
      const stations = service.getStations();
      const station =
        (settings.device && findStation(gladys, stations, settings.device)) || stations[0];
      if (!station) {
        const error = service.getStatus().lastError;
        return message(error ? STATUS_MESSAGES.unreachable : TEXTS.noSensor);
      }
      const config = service.getConfig();
      const createdDevices = new Set((gladys.devices ?? []).map((device) => device.external_id));
      const tiles = TILES.filter((tile) => valueOf(station, tile.key, config) !== null)
        .slice(0, MAX_TILES)
        .map((tile) => buildTile(gladys, station, tile, config, createdDevices));
      return {
        // Each read of My AcuRite nudges the widget (see index.js): the TTL is
        // only a safety net, aligned on the default refresh interval.
        ttl_seconds: 300,
        components: [
          { type: 'text', variant: 'heading', text: String(station.name).slice(0, 40) },
          ...tiles,
          { type: 'status', items: statusItems(station, config, language, service.now()) },
          {
            type: 'button',
            label: TEXTS.refresh,
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: WIDGET_ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action({ service, actionKey }) {
      logger.info(`onWidgetAction <- ${STATION_OVERVIEW_WIDGET}.${actionKey}`);
      if (actionKey === WIDGET_ACTIONS.REFRESH) {
        // A tap is a user request: no scene event from this read.
        await service.refresh({ emitEvents: false });
        return TEXTS.refreshed;
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now (after each read of My AcuRite). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
