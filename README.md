# AcuRite

AcuRite weather stations and sensors in [Gladys Assistant](https://gladysassistant.com), through the My AcuRite cloud: temperature, humidity, pressure, wind, rain, UV, light, lightning, battery and signal of every sensor uploaded by an AcuRite Access or smartHUB.

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-acurite/issues).

AcuRite publishes no official API and its hubs have no local one: the integration reads the JSON of the My AcuRite dashboard (`marapi.myacurite.com`), the route the community drivers take.

## Layout

```
index.js                SDK wiring
src/acurite/client.js   My AcuRite cloud client (login, hubs, hub dashboard)
src/acurite/sensors.js  recognized AcuRite sensors and unit conversions
src/devices/            Gladys devices and states of the AcuRite sensors
src/service.js          periodic read, states, transports, scene triggers
src/scenes.js           scene actions
src/widgets.js          dashboard widget
src/actions.js          Configuration screen button
```

## Install

From Gladys: **Integrations** → external integrations store → **AcuRite** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-acurite · Open in a codespace: https://codespaces.new/prohand/gladys-acurite

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-acurite:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
