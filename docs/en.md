# AcuRite

Bring the AcuRite weather stations and sensors (Atlas, 5-in-1, Iris, indoor sensors, lightning detector…) of your **My AcuRite** account into Gladys.

## Requirements

- An Internet-connected AcuRite hub (**AcuRite Access** or **smartHUB**) uploading your sensors' readings to My AcuRite.
- Your [My AcuRite](https://www.myacurite.com) account (email and password).

AcuRite offers no local access to its hubs: the integration reads the same cloud service as the My AcuRite dashboard, so an Internet connection is required.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **AcuRite** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

In the **Configuration** tab of the integration:

| Field            | Purpose                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| Email, Password  | The credentials of your My AcuRite account.                                                                           |
| Units            | Metric (°C, km/h, mm, km) or imperial (°F, mph, in, mi), whatever My AcuRite displays. The pressure is always in hPa. |
| Refresh interval | How often My AcuRite is read, in seconds (300 by default). The hubs upload about every five minutes.                  |
| Offline after    | Minutes without a report after which a sensor is considered offline (120 by default).                                 |

Save, then click **Test the connection**: the message tells how many hubs and sensors were found. On an error (password refused, service unreachable), the connection status at the top of the screen explains it. A refused password is not retried automatically: fix it and save.

## Devices

Each device of your hubs becomes a Gladys device, to add from the **Discover** tab. Depending on the model, it offers:

- temperature, humidity, dew point, feels like, heat index, wind chill;
- barometric pressure (hPa);
- wind speed, average wind speed, gusts, wind direction (degrees);
- rainfall, UV index, light intensity (lux);
- distance of the last lightning strike;
- low battery and signal strength.

Every value is read-only and kept in the history. The transport badge shows **Cloud**, or **Unreachable** when My AcuRite does not answer or the sensor stopped reporting.

## Scenes and dashboards

**Triggers**

- **Lightning detected**: a lightning sensor counted new strikes since the previous refresh. Filter: the sensor. Variables: number of new strikes, distance of the last strike and its unit, sensor name.
- **Sensor online or offline**: a sensor stopped reporting (after the "Offline after" delay), or reports again. Filters: the sensor, the new status. Variables: new status, sensor name, time of the last report.

**Actions**

- **Refresh the AcuRite sensors**: reads My AcuRite right away. Outputs: number of sensors read, number of offline sensors.
- **Get the AcuRite readings**: the last readings of a sensor. Outputs: a one-line summary (for example "20 °C · 54 % · SW 16.1 km/h · 1013.2 hPa · 3 mm"), temperature, humidity, wind speed, rainfall, pressure, online, low battery, last report. Handy to send the garden weather in a message.

**"AcuRite station" widget**

Add it to a dashboard and pick a sensor (the first of the account otherwise): name, five main values, connection status, battery, wind direction, time of the last report, hub, and a **Refresh** button.

## Good to know

- AcuRite publishes no official API: the integration uses the one of the My AcuRite dashboard. If AcuRite changes it, an update of the integration may be needed.
- The AcuRite lightning counter restarts every day: the integration only counts the new strikes.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-acurite/issues).
