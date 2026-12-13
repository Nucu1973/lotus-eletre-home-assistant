# Lotus Eletre in Home Assistant: decoded fields and a dashboard card

What the Lotus cloud actually tells you about an Eletre, decoded field by field on a real car, plus a dashboard card built from it.

![The card and its detail sheets](docs/card.png)

Everything here sits on top of [nxt67/ha-lotus2mqtt-addon](https://github.com/nxt67/ha-lotus2mqtt-addon), the Home Assistant add-on that signs in to the Lotus cloud and republishes the car's status over MQTT. That add-on does the hard part; this repository documents the data and shows one way to use it.

## What is in here

| Path | What it is |
|---|---|
| [FIELDS.md](FIELDS.md) | The ~200 status fields with their meaning and value codes. Each one is marked as confirmed on the car, borrowed from sibling-brand projects, or unknown. |
| [ha/create-raw-sensors.js](ha/create-raw-sensors.js) | Creates one Home Assistant sensor per field, so history records every change. |
| [ha/script-lotus-command.yaml](ha/script-lotus-command.yaml) | A script that forwards commands to the add-on: climate, seat and steering-wheel heating, flash and horn, locks, windows, trunk, charge limit, battery preheat, charge lid. |
| [ha/result-sensor.json](ha/result-sensor.json) | A sensor showing whether the last command was accepted. |
| [card/](card/) | The dashboard card: battery, climate with all four seats, doors and locks, tyres, service, 12 V battery, cabin air, a position sheet with a compass next to a Google map, and command buttons (see [Commands](#commands)). |

## How the fields were decoded

On 13 December 2026 the add-on was set to poll every 30 seconds while the owner sat in the car and changed one thing at a time: a window half open, then fully open; the seat heater on level 1, then 3; the charge lid; the hazards. A recorder on the MQTT side logged every topic that moved.

A few findings that are easy to get wrong:

- **Polling does not wake the car.** Asleep, you get the last snapshot. Awake, the car uploads about once a minute.
- **Coordinates are in milliarcseconds.** Divide by 3 600 000 to get degrees. Position stays empty until "Fully activate Lotus connectivity" is switched on in the car.
- **Tyre "status" is the pressure in kPa**, not a status code.
- **`winPos` is a percentage**, and a value of 4 is only the short drop a frameless window makes when its door opens.
- **Seat heating and ventilation use opposite conventions** for their `Sts` and `Detail` fields.
- **Climate started from the dashboard, the glass roof and the seat belt are not reported.**

The full list, with what is still unknown, is in [FIELDS.md](FIELDS.md). If you can confirm an open item on your own car, please open an issue.

## Using it

1. Install and sign in to the [add-on](https://github.com/nxt67/ha-lotus2mqtt-addon). Review its code first, as with any add-on that holds your car account.
2. Run [ha/create-raw-sensors.js](ha/create-raw-sensors.js) from the browser console to get the `sensor.lotus_r_*` entities.
3. For commands, add [ha/script-lotus-command.yaml](ha/script-lotus-command.yaml) with your VIN filled in.

### About the card

The card in [card/](card/) is the one running on the author's own dashboard. That dashboard is a hand-written single-page app shown in Home Assistant through an iframe, not a Lovelace custom card, so `lotus-card.js` is a module fragment rather than a drop-in plugin. It expects a few small helpers from its host:

| Helper | Does |
|---|---|
| `hass()`, `S(id)`, `st(id)`, `at(id, attr)` | Access to the Home Assistant object, an entity, its state, an attribute |
| `fmt(value, decimals)`, `esc(text)`, `mdi(name)` | Number formatting, HTML escaping, a Material Design icon span |
| `call(domain, service, data, target)`, `toast(text)`, `haptic()` | Service call, a short message, a vibration |
| `openSheet(html, onRefresh)`, `closeSheet()`, `sheet`, `sheetRefresh` | A bottom sheet that is redrawn when states change |
| `inEletre()`, `go(page)` | Host-specific: phone-in-car presence and page navigation; stub them out |

`build.py` shows how the fragment is spliced into the host files between `LOTUS-CARD` markers. The interface text is in Romanian. Treat the card as a reference for turning the raw codes into something readable — the translation logic is all in `lxState()`.

**Car pictures are not included.** The renders in the Lotus app belong to Lotus. `card/lotus-crop.py` cuts the four views out of your own app screenshots; put the results in `img/lotus/`.

The screenshot above predates the command buttons.

## Commands

Climate and heating commands work with the original add-on. Everything else in the table needs the fork [Nucu1973/ha-lotus2mqtt-addon](https://github.com/Nucu1973/ha-lotus2mqtt-addon) (0.5.0 or newer), where each group sits behind its own switch and is off by default.

All of these were sent on 13 December 2026 with the owner standing next to the car and confirming each result by eye. The cloud answers "accepted" to every command, including the ones that do nothing, so that answer is not proof.

| Command | Result on the car |
|---|---|
| `flash`, `horn` | Work. |
| `lock` LOCK / UNLOCK | Works. |
| `windows` OPEN / CLOSE | Works. |
| `window_vent` ON / OFF | Works: all windows drop about 8 % and close again. |
| `trunk` OPEN | Works only while the car is locked. |
| `trunk` CLOSE | Accepted, nothing happens. Not in the card. |
| `charge_limit` 50–100 | Works; the new limit reads back within a minute. |
| `charge_lid` OPEN / CLOSE | Works. The lid sensors do not change. |
| `battery_preheat` ON | Works; `hvBatteryPreheatingActive` turns true. |
| `battery_preheat` OFF | Accepted, heating continues. The car stops by itself at temperature; the Lotus app can stop it earlier. |
| `sunshade` (glass roof opacity) | Accepted, nothing happens. Not in the card. |
| `sentry` | Could not be verified; the feature is not visible in this car's app. Not in the card. |
| Charging start / stop, charge schedule | Not tested yet (needs a charger). Not in the card. |
| Climate, seat and steering-wheel heating | Wired since the first version; not part of this test session. |

In the card, anything that opens the car or starts something — unlock, trunk, windows, vent, charge lid, battery preheat, climate, flash, horn — takes a second tap within five seconds. Lock and close go on the first tap. Remote engine start is deliberately not offered anywhere.

## Privacy

Nothing here contains a VIN, a plate, an account or a real position. The map in the screenshot is centred on Lotus in Hethel. If you publish your own captures, remember that the `temStatus` group carries SIM and telematics-module identifiers.

## Credits

- Built by the repository owner together with **Claude**, Anthropic's AI model, working through Claude Code: Claude reviewed the add-on, ran the in-car decoding session with the owner, wrote the field dictionary, the card and this documentation.
- [nxt67](https://github.com/nxt67) for the add-on, and the lotus2mqtt authors it builds on.
- The value tables borrowed for untested fields come from the open-source smart, Zeekr, Lynk & Co and Geely clients, notably `pysmarthashtag`, the SmartHashtag and Zeekr Home Assistant integrations, and evcc.

Not affiliated with Lotus. Licensed under the MIT License.
