# Lotus Eletre in Home Assistant: decoded fields and a dashboard card

What the Lotus cloud actually tells you about an Eletre, decoded field by field on a real car, plus a dashboard card built from it.

![The card and its detail sheets](docs/card.png)

Everything here sits on top of [nxt67/ha-lotus2mqtt-addon](https://github.com/nxt67/ha-lotus2mqtt-addon), the Home Assistant add-on that signs in to the Lotus cloud and republishes the car's status over MQTT. That add-on does the hard part; this repository documents the data and shows one way to use it.

## What is in here

| Path | What it is |
|---|---|
| [FIELDS.md](FIELDS.md) | The ~200 status fields with their meaning and value codes. Each one is marked as confirmed on the car, borrowed from sibling-brand projects, or unknown. |
| [ha/create-raw-sensors.js](ha/create-raw-sensors.js) | Creates one Home Assistant sensor per field, so history records every change. |
| [ha/script-lotus-command.yaml](ha/script-lotus-command.yaml) | A script that forwards climate, seat-heating and steering-wheel commands to the add-on. |
| [ha/result-sensor.json](ha/result-sensor.json) | A sensor showing whether the last command was accepted. |
| [card/](card/) | The dashboard card: battery, climate with all four seats, doors and locks, tyres, service, 12 V battery, cabin air, and a position sheet with a compass next to a Google map. |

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

**Commands are wired but had not been tested on the car when this was published.** Starting climate takes two taps on purpose.

## Privacy

Nothing here contains a VIN, a plate, an account or a real position. The map in the screenshot is centred on Lotus in Hethel. If you publish your own captures, remember that the `temStatus` group carries SIM and telematics-module identifiers.

## Credits

- Built by the repository owner together with **Claude**, Anthropic's AI model, working through Claude Code: Claude reviewed the add-on, ran the in-car decoding session with the owner, wrote the field dictionary, the card and this documentation.
- [nxt67](https://github.com/nxt67) for the add-on, and the lotus2mqtt authors it builds on.
- The value tables borrowed for untested fields come from the open-source smart, Zeekr, Lynk & Co and Geely clients, notably `pysmarthashtag`, the SmartHashtag and Zeekr Home Assistant integrations, and evcc.

Not affiliated with Lotus. Licensed under the MIT License.
