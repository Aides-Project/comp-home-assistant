# Changelog

## Unreleased

## 1.1.0

### Added

- Select Hue lamps, temperature and illuminance sensors or SmartThings lamps, temperature and humidity sensors through the existing Home Assistant connection. Match each selected entity with its exact voice aliases and mapping.
- Check the reported brightness and sensor units. Use the separate history grant for timestamped readings.

### Security

- Keep Hue groups read-only. Reject ambiguous targets, strip segments and unsupported actions. Review the measured state after each approved change.
- Existing room and history grants remain separate. Keep the previous package on a host without mapping support. No vendor credentials are needed in Aides.

## 1.0.0

### Added

- Check a selected room, review a single lamp change or lighting preset and open a read-only room widget in English or Simplified Chinese.
- Chart one sensor’s recent history through a separate REST connection. Missing intervals stay visible.

### Security

- Require reviewed Device control tools and an approved OAuth connection. Keep unavailable logins closed and remote scenes display-only.
- Recheck the room and target before changing a light. Stop after an uncertain result.
