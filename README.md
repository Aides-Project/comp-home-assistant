# Home Assistant for Aides

[简体中文](README.zh-Hans.md)

## Overview

Check the last 1, 6, 24 or 72 hours of readings from one Home Assistant sensor. Only the read-only history connection is available. Room controls, Chat and the room widget require a separate device connection. English and Simplified Chinese are included.

**Device control stays unavailable until Aides can verify the instance, client metadata, token identity and tool versions.** The current Home Assistant token response does not by itself establish the audience, subject and grants required for this login. A separate history connection works independently on a compatible host.

## Features

- **Sensor history** plots one selected sensor over 1, 6, 24 or 72 hours. Each of 24 intervals shows its last reported value. A dash marks an interval with no sample or a reported outage. The chart uses UTC. The table includes the interval start in local time and the sample time in UTC.

- **Room status preview** shows a sample study in three sizes. Small shows the temperature. Medium adds humidity and the desk lamp state. Large also shows illuminance. The preview works offline and never reads your devices. Live room readings remain unavailable.

### Device control only after approval

- **Room controls (unavailable)** shows the selected home, room, observation time, lamp state, brightness when reported, and readings with units. Supported sensors measure temperature, humidity, illuminance, energy or power. The time is when the workspace host read the room. The Assist snapshot does not report when each reading changed.
- **Room status (unavailable)** is a read-only dashboard widget. Open it to inspect the room. Chat can check the room and propose one light change with a selected local model.
- Turn a light on or off, set brightness from 1 to 100 percent, or apply a reviewed single-light preset. Aides checks the selected light before the operation and reads it again afterward. Remote scene actions cannot be inspected through Device control. Those scenes appear by name only. Review them in Home Assistant.

## Getting started

1. Enable the component in your Area on a compatible Aides host. Use a separate binding for each home and room. Confirm that the workspace host can reach the exact HTTPS base, including any port and tenant path. Use a trusted certificate and explicitly approve a private network when needed.
2. For history, check [History and Recorder](https://www.home-assistant.io/integrations/history/). Use a dedicated non-administrator identity authorized to read the sensor. In Settings → Accounts choose **Home Assistant history**, bind the instance and enter a separate [access token](https://contributors.home-assistant.io/core/internals/auth-api/) in the protected field. Select only `history.read`. In the Area bind one sensor such as `sensor.study_temperature` and enable **Sensor history**.

### Device control only after approval

1. For devices, enable [Model Context Protocol](https://www.home-assistant.io/integrations/mcp_server/) in Home Assistant. Expose only the chosen entities to voice assistants. Assign them to one uniquely named room and add each exact entity ID as a voice alias. Keep the display name first. For example, use **Desk** and **light.desk** for one lamp. These aliases disambiguate text snapshots that omit entity IDs.
2. Once an approved login is available, choose **Home Assistant devices** in Accounts. Check the individual Device control address ending in `/api/mcp/assist` and sign in with OAuth and PKCE. If the individual URL, login or tool is missing, update Home Assistant and Aides and check support. Do not use the main MCP URL or an administrator token.
3. Grant `assist.read` and select one room resource such as `Study|light.desk=Desk|sensor.study=Temperature`. Use exact names, unique per type within the room, and lowercase IDs. Labels may contain letters, numbers, spaces and simple punctuation such as hyphens. Keep the resource within 512 UTF-8 bytes and 16 entries. Link the room View, Skill and widget as needed. Enable only the operations you want.

#### Select devices behind a bridge

Keep each approved instance and location in its own binding. In Home Assistant, confirm the physical device behind a single entity, its area and its capabilities. For a mapped entity, add its exact ID and one alias beginning with `aides.` after the display name. In the room resource put the same mapping after `@`. For example, the entry `light.desk=Desk@hue.dim` matches **Desk**, **light.desk** and **aides.hue.dim**. Do this only for entities you can verify. Choose one route per lamp. Assist does not provide a physical device ID to match aliases across integrations.

A marked entity needs the same mapping in Aides. A missing marker, conflicting alias, changed area, incompatible unit or hidden entity can make the room incomplete. Correct the binding or exposure and refresh. Never drop a marker to bypass a restriction. The observation time belongs to the whole room. Check the independently authorized sensor history for timestamped readings. Assist may omit device timestamps.

#### Philips Hue via Home Assistant

In Home Assistant add [Philips Hue](https://www.home-assistant.io/integrations/hue/) and pair the selected bridge. Confirm each lamp and motion sensor’s temperature or light level entity there. Try `Study|light.desk=Desk@hue.dim|sensor.lux=Daylight@hue.illuminance|sensor.temp=Air@hue.temperature`. Use `@hue.power` for a single on/off lamp, `@hue.dim` for a dimmable one. Temperature uses °C, °F or K. Illuminance uses lx. Confirm the correct bridge again after replacing it.

Hue room and zone groups are disabled by default in Home Assistant. To display a group, enable it there, expose it separately and use `@hue.group` with `aides.hue.group`. Group members cannot be reviewed in an Assist snapshot, so controls stay disabled. Never select a strip segment. Switching or dimming it can change the whole strip. This component uses only Home Assistant. It does not connect to the Hue API or handle Hue credentials.

#### SmartThings via Home Assistant

Check your Samsung account, the [API plan and availability in your region](https://developer.smartthings.com/smartthingsapi), remaining quota and the exact test location. In the [Home Assistant SmartThings integration](https://www.home-assistant.io/integrations/smartthings/) select that location. If setup requests a 24-hour Applications PAT, enter it only in Home Assistant. Keep all Samsung credentials out of Aides. Recheck the same location when reconnecting. If you change location, remove the old binding and aliases before selecting devices again.

Choose a single real HA light for on/off (`@smartthings.power`) or a dimmable lamp for level changes (`@smartthings.dim`). Never tag a group, plug, ordinary switch or a light that represents several loads. For dimming, turn it on separately and refresh to check its reported brightness. Select temperature (`@smartthings.temperature`, °C, °F or K) or relative humidity (`@smartthings.humidity`, %) sensors. Example room binding `Study|light.desk=Desk@smartthings.dim|sensor.air=Air@smartthings.temperature|sensor.hum=Humidity@smartthings.humidity`. Give Desk the voice aliases `light.desk` and `aides.smartthings.dim` and repeat using each entity's ID and mapping. Verify the original device and location yourself. These aliases describe the mapping you chose. Assist does not independently identify the vendor or SmartThings location. If feedback is delayed, check the state in Home Assistant and refresh before requesting another change. Disconnect from Aides first, then remove unused exposure, aliases and the integration in Home Assistant if it is no longer needed.

## Examples

- Choose six hours in **Sensor history**. For missing intervals check Recorder and connectivity. A missing sensor, unavailable history endpoint and empty history have separate statuses.

### Device control only after approval

- Ask “Which study lights are still on?” or “书房还有哪盏灯亮着？” Check the instance, room, time and any missing devices. A partial result cannot establish that every light is off.
- To set the desk lamp to 60%, select its row, enter 60 and review the light ID and proposed brightness. A changed scope or stale snapshot requires a new read. For a mapped dimmer, turn it on separately and refresh until the brightness is visible. The confirmed level may differ by one percentage point after device rounding. An unchanged previous level that misses the target stays unconfirmed. If the device does not confirm, check it in Home Assistant before deciding whether to make another request.
- Append `|preset.focus=Focus>light.desk@70` to the room resource to review a preset that sets the selected desk lamp to 70%. Append `|scene.read=Reading` to display a separately exposed remote scene. Locks, alarm systems, garage doors, scripts and mixed actions cannot be selected.

## Requirements

Use Aides 0.8.6 or later with ecosystem services capability 2 and `widgetPresentation:1` on both client and workspace host. The reviewed Device control descriptors target Home Assistant Core 2026.12.3. This integration requires a configured instance, a permitted user and working network access. It does not purchase cloud hosting or remote access. Your provider may charge for those services. Instance policies and rate limits apply. Wait after rate limiting and shorten dense history requests.

## Permissions

The separate REST token may carry **broader provider permissions** than the Aides history grant. Aides only checks the selected sensor and reads its history. Never paste a token into Chat. History is View-only. Room data can reach an approved local model only after explicit selection and authorization. Cloud models, indexing, long-term storage and background actions are excluded.

### Device control only after approval

The workspace host contacts only the selected instance. Device control can perform writes even when the main MCP endpoint is read-only. Aides restricts the connection to selected resources, approved tools and Area operations. Add `assist.light` for lights and also `assist.scene` for local presets. These are Aides permission names. Keep room reads and light controls enabled for changes, and enable presets separately for preset actions. A room snapshot may include other exposed entities before local filtering. Keep exposure narrow.

### Upgrades and removal

Version 1.1.0 preserves unmarked room bindings, history and disabled operations. New mappings require a host with the matching room checks. To roll back, remove new mappings and their aliases and restore the previous package and bindings. On upgrade check grants again and retain the previous working package if the host lacks support. Reauthorize after switching instance, port or tenant. To disconnect, remove the Area binding, revoke the connection in Accounts and revoke the corresponding tokens in Home Assistant. Remove unused voice aliases and exposure. Removing the package leaves the instance, devices and Recorder database intact.

## Development

Use Node.js 24.12 or later. For this unreleased source, set AIDES_COMPONENT_CLI to the absolute path of cli/index.mts in a local tools checkout supporting `connectors/` and `widgetPresentation:1`. The workflow still uses the [previous tools revision](https://github.com/Aides-Project/components/tree/62a415fbe88026cf3556d43ffaf778fe7aac7020). Use the CLI and SDK from that same revision. Test with an isolated host. Only component/ enters the archive.

~~~sh
node "$AIDES_COMPONENT_CLI" inspect component
node "$AIDES_COMPONENT_CLI" validate component
node "$AIDES_COMPONENT_CLI" locales component
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" publication check
node "$AIDES_COMPONENT_CLI" publication check --version 1.1.0
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Preview views/room.json and widgets/roomstatus.json with test/fixtures/room.json and test/fixtures/mapped.json, and views/history.json with test/fixtures/history.json. Repeat in normal, empty, error and denied states in both languages. Run the EcoN01, GroupX02a, GroupX02b and GroupHueReadback host tests with synthetic devices. Do not change a real home for a test.

## Contributing

Read [the contributor guide](CONTRIBUTING.md). Submit synthetic fixtures for protocol changes and independently review tool descriptors, account isolation and permissions. Proposed repository description wording is “View recorded readings and gaps for one Home Assistant sensor over the past 1, 6, 24 or 72 hours.”

## License

[MIT](LICENSE) covers the component. Home Assistant is a separate project.
