# Changelog

## Unreleased

### Added

- Preview Room status in three sizes using a sample study. No device requests or additional grants are needed for the preview. Live room readings and controls remain unavailable.

### Upgrade

- This package requires Aides 0.8.6 or later on both ends. Keep the previous package on older hosts. Existing device and history permissions stay separate.

## 1.1.0

### Added

- Check timestamped readings for one sensor through the independent, read-only history connection.
- Add Hue and SmartThings mapping checks for a future approved device connection. Room status and light controls remain unavailable pending identity and tool verification.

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
