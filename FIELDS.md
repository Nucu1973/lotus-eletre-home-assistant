# Lotus Eletre vehicle-status fields, decoded

What each field published by [lotus2mqtt](https://github.com/nxt67/ha-lotus2mqtt-addon) means on a real Lotus Eletre.

The values were decoded on 13 December 2026 by sitting in the car, changing one thing at a time (a window, a door, a seat heater…) and watching which MQTT topic moved. Where nothing could be tested, the meaning is borrowed from open-source clients of sibling brands that use the same cloud platform (smart, Zeekr, Lynk & Co, Geely), and marked as such.

| Mark | Meaning |
|---|---|
| ✅ | Confirmed on the car: the value was seen changing when the thing was operated. |
| 📚 | Taken from sibling-brand projects. Plausible, not verified on a Lotus. |
| ❓ | Unknown, constant, or of no use on this car. |

Topics are `lotus/<VIN>/<group>/<field>`.

## How the car reports

- **Polling does not wake the car.** While it sleeps, the cloud returns the last snapshot; `updateTime` stays old.
- **Awake, the car uploads about once a minute.** Anything switched on and off between two uploads is never seen.
- **Position needs "Fully activate Lotus connectivity"** in the car's settings. Until then latitude, longitude and altitude are 0 or empty.
- **Not reported at all:** climate and defrost started from the dashboard, the electrochromic glass roof, the driver's seat belt, the steering-wheel heating level.

## basicVehicleStatus

| Field | Meaning | Values | |
|---|---|---|---|
| `usageMode` | Vehicle state | `0` asleep · `1` parked, awake · `2` unlocked / in use. Higher values expected while driving. | ✅ |
| `engineStatus` | Drive on/off | `engine_off`, `engine_running`. Stayed `engine_off` with the car switched on at standstill. | 📚 |
| `speed` | Speed, km/h | | 📚 |
| `speedValidity` | Speed value is valid | bool | 📚 |
| `direction` | Heading, degrees | Empty while standing still; only sent when moving. | 📚 |
| `distanceToEmpty` | Fuel range | `0` on an EV; use `distanceToEmptyOnBatteryOnly`. | 📚 |
| `carMode` | — | Always `0`. | ❓ |

### position

| Field | Meaning | Values | |
|---|---|---|---|
| `latitude`, `longitude` | Position in milliarcseconds | Degrees = value ÷ 3 600 000. Checked: lands 16 m from the real parking spot. | ✅ |
| `altitude` | Altitude, m | | ✅ |
| `posCanBeTrusted` | GPS fix is reliable | `true` / `false` | ✅ |
| `carLocatorStatUploadEn` | Position sharing enabled | Turned `true` the moment full connectivity was activated in the car. | ✅ |
| `marsCoordinates` | Coordinates are GCJ-02 (China) | `false` = WGS-84 | 📚 |

## additionalVehicleStatus / maintenanceStatus

| Field | Meaning | Values | |
|---|---|---|---|
| `odometer` | Odometer, km | | ✅ |
| `daysToService` | Days to next service | Refreshed when the car wakes. | ✅ |
| `distanceToService` | Km to next service | | ✅ |
| `engineHrsToService` | Operating hours to service | `500` | 📚 |
| `serviceWarningStatus` | Service reminder | `0` none | 📚 |
| `tyreStatusDriver`, `…Passenger`, `…DriverRear`, `…PassengerRear` | Tyre pressure, **kPa** | ÷ 100 = bar. Matches the app. Driver = front left on LHD. | ✅ |
| `tyreTemp*` | Tyre temperature, °C | | ✅ |
| `tyrePreWarning*` | Pressure warning | `0` none, non-zero = problem | 📚 |
| `tyreTempWarning*` | Temperature warning | `0` none, non-zero = problem | 📚 |
| `brakeFluidLevelStatus` | Brake fluid level | `3` on a healthy car; enum undocumented. | ❓ |
| `washerFluidLevelStatus` | Washer fluid level | `0` here; enum undocumented. | ❓ |

### mainBatteryStatus (the 12 V battery)

| Field | Meaning | Values | |
|---|---|---|---|
| `voltage` | 12 V battery voltage | ~13.3 V asleep, 13.85–14.1 V while the car is awake and charging it. | ✅ |
| `chargeLevel` | Nominally charge level, % | Not trustworthy: read 99.6 asleep, then 55–59 and 85 within an hour of the car waking. | ✅ |
| `stateOfCharge` | — | Always `1`. | ❓ |
| `stateOfHealth`, `energyLevel`, `powerLevel` | — | Always `0`. | ❓ |

## additionalVehicleStatus / electricVehicleStatus

| Field | Meaning | Values | |
|---|---|---|---|
| `chargeLevel` | Traction battery, % | Same as the app. | ✅ |
| `distanceToEmptyOnBatteryOnly` | Remaining range, km | Same as the app. | ✅ |
| `distanceToEmptyOnBattery100Soc` | Range at 100 %, km | | ✅ |
| `distanceToEmptyOnBattery20Soc` | Range at 20 %, km | | 📚 |
| `chargeLidDcAcStatus` | Charge-port lid | `1` open · `2` closed | ✅ |
| `chargeLidAcStatus` | Second charge lid | Always `0`; probably not fitted. | ❓ |
| `dcDcActvd` | DC/DC converter charging the 12 V battery | `1` whenever the car is awake, `0` asleep. | ✅ |
| `statusOfChargerConnection` | Charging cable | `0` not connected. `1`–`3` mean connected, but sources disagree on which is which. | 📚 |
| `chargerState` | Charging state | `0` idle. From sources: `2` AC charging, `15` DC charging; other codes conflict. | 📚 |
| `timeToFullyCharged` | Minutes to charge limit | `2047` = not charging | 📚 |
| `timeToTargetDisCharged` | Minutes to discharge target | `2047` = nothing | 📚 |
| `chargeIAct`, `chargeUAct` | AC charge current (A) / voltage (V) | | 📚 |
| `dcChargeIAct` | High-voltage current, A | 1–4 A while awake with no cable. | 📚 |
| `dcChargeUAct` | Probably pack voltage | ~749 V idle (800 V car). A guess. | ❓ |
| `dcDcConnectStatus` | DC charger connection | From sources: `3` connected | 📚 |
| `hvBatteryPreHeatingActive` | Battery pre-heating running | bool | 📚 |
| `averPowerConsumption` | Average consumption | kWh/100 km fits (36.4); sources disagree on the unit. | 📚 |
| `ptReady` | Powertrain ready | `1` ready. Stayed `0` at standstill. | 📚 |
| `dcChargeSts`, `disCharge*`, `bookChargeSts`, `wptFineAlignt`, `indPowerConsumption` | — | `0` | ❓ |

`additionalVehicleStatus/chargeHvSts` is always `1` — unknown.

The separate `soc/soc` topic is the **charge limit × 10** (`850` = 85 %, matching the app). ✅

## additionalVehicleStatus / runningStatus

| Field | Meaning | Values | |
|---|---|---|---|
| `loBeam` | Low beam | `1` on | ✅ |
| `posLiFrnt`, `posLiRe` | Front / rear position lights | `1` on (come on together with low beam) | ✅ |
| `stopLi` | Brake light | `1` while the brake pedal is pressed | ✅ |
| `trunIndrLe`, `trunIndrRi` | Left / right indicators | Both `1` with hazards on, and briefly at every lock/unlock. | ✅ |
| `hiBeam`, `drl`, `frntFog`, `reFog`, `reverseLi` | High beam, DRL, fog lights, reverse light | `0` / `1` | 📚 |
| `afs`, `ahbc`, `ahl`, `allwl`, `approach`, `welcome`, `goodbye`, `homeSafe`, `cornrgLi`, `dbl`, `flash`, `hwl`, `ltgShow` | Adaptive and comfort lighting flags | `0` / `1` | 📚 |
| `avgSpeed` | Average speed, km/h | | 📚 |
| `tripMeter1`, `tripMeter2` | Trip meters, km | | 📚 |
| `engineCoolantLevelStatus` | Coolant level | `3` on a healthy car; enum undocumented. | ❓ |
| `fuel*`, `aveFuelConsumption`, `indFuelConsumption` | Fuel fields | Unused on an EV. | ❓ |

## additionalVehicleStatus / climateStatus

### Temperatures and climate

| Field | Meaning | Values | |
|---|---|---|---|
| `interiorTemp`, `exteriorTemp` | Cabin / outside temperature, °C | | ✅ |
| `preClimateActive` | Remote climate running | Confirmed by other Eletre owners; **climate started from the dashboard does not set it**. | 📚 |
| `airBlowerActive`, `cdsClimateActive` | Blower / climate active | Did not change with dashboard climate on. | ❓ |
| `defrost` | Windscreen defrost | Did not change with dashboard defrost on. | ❓ |
| `climateOverHeatProActive` | Cabin overheat protection | bool | 📚 |
| `fragActive` | Fragrance | bool | 📚 |

### Seats and steering wheel

The Eletre has four climatised seats. Front-left values were tested; the others follow the same pattern.

| Field | Meaning | Values | |
|---|---|---|---|
| `drvHeatSts` | Driver seat heating level | `0` off · `1`–`3` level | ✅ |
| `drvHeatDetail` | Driver seat heating on/off | `1` on · `2` off | ✅ |
| `drvVentSts` | Driver seat ventilation on/off | `1` on · `2` off | ✅ |
| `drvVentDetail` | Driver seat ventilation level | `0` off · `1`–`3` | ✅ |
| `passHeatingSts`, `passHeatingDetail`, `passVentSts`, `passVentDetail` | Passenger seat, same scheme | | 📚 |
| `rlHeatingSts`, `rlHeatingDetail`, `rlVentSts`, `rlVentDetail` | Rear left seat | | 📚 |
| `rrHeatingSts`, `rrHeatingDetail`, `rrVentSts`, `rrVentDetail` | Rear right seat | | 📚 |
| `steerWhlHeatingSts` | Steering wheel heating | `1` on · `2` off. The level (1–3) is not sent. | ✅ |

Note the naming trap: for heating, `…Sts` is the level and `…Detail` the on/off flag; for ventilation it is the other way round.

### Windows and roof

| Field | Meaning | Values | |
|---|---|---|---|
| `winStatusDriver`, `winStatusPassenger` | Window state | `2` closed · `1` open | ✅ |
| `winPosDriver`, `winPosPassenger` | Window opening, **%** | `0` closed · `48` half · `100` fully open. `4` is the short drop the frameless window makes when its door opens — ignore values up to about 5. | ✅ |
| `winStatusDriverRear`, `winStatusPassengerRear`, `winPosDriverRear`, `winPosPassengerRear` | Rear windows, same scheme | | 📚 |
| `sunroofOpenStatus`, `sunroofPos`, `curtainOpenStatus`, `curtainPos`, `sunCurtainRearOpenStatus`, `sunCurtainRearPos` | Sunroof and blinds | Stay at `1` / `101` on a car with the electrochromic roof; switching the glass between clear and opaque changes nothing. | ❓ |
| `winCloseReminder` | — | Always `1`. | ❓ |

## additionalVehicleStatus / drivingSafetyStatus

| Field | Meaning | Values | |
|---|---|---|---|
| `centralLockingStatus` | Central locking | `1` locked · `0` unlocked | ✅ |
| `doorLockStatusDriver`, `…Passenger`, `…DriverRear`, `…PassengerRear` | Door locks | `2` locked · `0` unlocked | ✅ |
| `doorOpenStatusDriver` | Driver door | `1` open · `0` closed | ✅ |
| `doorOpenStatusPassenger`, `…DriverRear`, `…PassengerRear` | Other doors | `1` open · `0` closed | 📚 |
| `trunkOpenStatus` | Tailgate | `1` open · `0` closed | ✅ |
| `trunkLockStatus` | Tailgate lock | `1` locked · `0` unlocked | ✅ |
| `engineHoodOpenStatus` | Bonnet | `1` open · `0` closed | 📚 |
| `electricParkBrakeStatus` | Parking brake | `1` applied | 📚 |
| `seatBeltStatusDriver` | Driver seat belt | **Not reported**: stayed `false` with the belt fastened. | ✅ |
| `seatBeltStatus*` | Other belts | Assume equally unreliable. | ❓ |
| `doorPos*` | — | Stayed `0` with a door open. | ❓ |
| `tankFlapStatus` | Fuel flap | Did not move with the charge lid; unused. | ❓ |
| `srsCrashStatus` | Airbag / crash | `0` | 📚 |
| `vehicleAlarm/alrmSt` | Alarm state | `1` both locked and unlocked; enum unknown. | ❓ |
| `vehicleAlarm/alrmTrgSrc` | Alarm trigger source | `0` | ❓ |

A real lock/unlock looks like this, all in the same upload: central `1→0`, four door locks `2→0`, tailgate lock `1→0`, `usageMode` `1→2`, both indicators flash.

## additionalVehicleStatus / pollutionStatus

| Field | Meaning | Values | |
|---|---|---|---|
| `interiorPM25` | Cabin PM2.5, µg/m³ | 3–5 on a clean day | 📚 |
| `interiorPM25Level`, `interiorSecondPM25Level`, `exteriorPM25Level` | Air quality levels | `0`; scale undocumented | ❓ |
| `relHumSts` | Humidity | 129–148 seen, so not a plain percentage. Scale unknown. | ❓ |

## Other

| Field | Meaning | Values | |
|---|---|---|---|
| `updateTime` | When the car last uploaded | Epoch ms | ✅ |
| `parkTime/status` | Named like "last park time" | Epoch ms, but it showed a date a week old right after parking. Do not use as park time. | ❓ |
| `drivingBehaviourStatus/*` | Gear, motor speed | `0` when parked; not yet seen while driving. | ❓ |
| `trailerStatus/*` | Trailer lamps | `0` | 📚 |
| `configuration/propulsionType`, `fuelType` | Drivetrain type | `4` on this EV | ❓ |
| `theftNotification/*`, `eg/*`, `notification/*`, `temStatus/*` | Telematics housekeeping | Not decoded. `temStatus` holds SIM and module identifiers — treat as private. | ❓ |

## Commands the add-on accepts

From the add-on's source (`RunCommand.cs`), not all tested on the car:

| Topic | Payload | Effect |
|---|---|---|
| `lotus/<VIN>/cmd/climate` | `ON`, `OFF`, or `16`–`28` (rounded to 0.5) | Start for 15 minutes at that temperature (`ON` = 22.0), or stop |
| `lotus/<VIN>/cmd/seat_heat_driver` | `0`–`3` | Front-left seat heating level, `0` stops |
| `lotus/<VIN>/cmd/seat_heat_passenger` | `0`–`3` | Front-right seat heating level |
| `lotus/<VIN>/cmd/steering_wheel_heat` | `ON` / `OFF` | Steering wheel heating |

Rear seats, seat ventilation, locking, windows and charging cannot be commanded. The result arrives on `lotus/<VIN>/cmd_result` as JSON (`command`, `payload`, `time`, `success`, `message`); `success` only means the cloud accepted the request — the status fields above show whether the car acted.

## Still open

Help welcome — open an issue if you can confirm any of these on your car:

- The fluid-level enums (`brakeFluidLevelStatus`, `washerFluidLevelStatus`, `engineCoolantLevelStatus`).
- `statusOfChargerConnection` and `chargerState` during AC and DC charging.
- `usageMode`, `engineStatus`, `direction`, `gearAutoStatus` while driving.
- The scale of `relHumSts`.
- `alrmSt` with the alarm armed, triggered and disarmed.
