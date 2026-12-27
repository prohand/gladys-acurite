# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-27

### Fixed

- Memory growth: the date formatters are now reused instead of being created again for every date, which could fill the memory of the container over time.

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-01

### Added

- First version of the AcuRite integration, created from the Gladys JavaScript template.
- My AcuRite cloud account (email, password): every device of every hub of the account becomes a Gladys device, with its temperature, humidity, dew point, feels like, heat index, wind chill, pressure, wind speed, average wind speed, gusts, wind direction, rainfall, UV index, light intensity, last lightning strike distance, low battery and signal strength.
- Metric or imperial units chosen in Gladys, whatever My AcuRite displays (pressure always in hPa).
- Configurable refresh interval and offline delay; cloud / unreachable transport badge per sensor; connection status explaining a refused password or an outage.
- "Test the connection" button in the Configuration screen.
- Scene triggers "Lightning detected" and "Sensor online or offline".
- Scene actions "Refresh the AcuRite sensors" and "Get the AcuRite readings".
- "AcuRite station" dashboard widget.
- Documentation in English, French, German and Spanish, and a cover image.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1, already the one of the template).

### Removed

- The template's demo devices (weather station, switch, light, plug, motion sensor, camera), the Open-Meteo example, the `identify` action, the `motion_detected` trigger, the `identify_device` scene action and the `demo_status` widget.

[Unreleased]: https://github.com/prohand/gladys-acurite/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/prohand/gladys-acurite/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/prohand/gladys-acurite/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-acurite/releases/tag/v1.1.0
