// Creates one Home Assistant sensor per topic that lotus2mqtt publishes, through MQTT discovery.
//
// Why: the add-on publishes ~200 leaf topics but creates no entities. With one "raw" sensor per field,
// Home Assistant keeps the history of every value, so you can decode a field afterwards by looking at
// what changed when you opened a window or plugged in the cable.
//
// How to run: open Home Assistant in a desktop browser as an administrator, open the developer console
// (F12), paste this file and press Enter. It listens for 90 seconds (the add-on must be polling), then
// publishes the discovery configs. Entities are named sensor.lotus_r_<group>_<field>, for example
// sensor.lotus_r_climatestatus_drvheatsts or sensor.lotus_r_basic_usagemode.
//
// To remove them again, publish an empty retained payload to each
// homeassistant/sensor/lotus_eletre_r/<id>/config topic.
(async () => {
  const hass = document.querySelector('home-assistant').hass;
  const seen = {};
  const unsub = await hass.connection.subscribeMessage(m => { seen[m.topic] = m.payload; }, { type: 'mqtt/subscribe', topic: 'lotus/#' });
  console.log('Listening to lotus/# for 90 s…');
  await new Promise(r => setTimeout(r, 90000));
  unsub();

  const first = Object.keys(seen)[0];
  if (!first) return console.warn('No lotus/ topics seen. Is the add-on running and connected to MQTT?');
  const vin = first.split('/')[1], pre = `lotus/${vin}/`;
  const device = { identifiers: ['lotus_eletre'], name: 'Lotus Eletre', manufacturer: 'Lotus', model: 'Eletre' };
  // Skipped on purpose: the VIN, SIM and telematics-module identifiers, and command results.
  const skip = /^temStatus|configuration\/vin|cmd_result|^cmd\//;
  const ids = new Set();
  let n = 0;
  for (const topic of Object.keys(seen).filter(t => t.startsWith(pre))) {
    const key = topic.slice(pre.length);
    if (skip.test(key)) continue;
    const short = key.replace(/^additionalVehicleStatus\//, '').replace(/^basicVehicleStatus\//, 'basic/');
    let id = short.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (ids.has(id)) id += '_2';
    ids.add(id);
    await hass.callService('mqtt', 'publish', {
      topic: `homeassistant/sensor/lotus_eletre_r/${id}/config`,
      retain: true, qos: 1,
      payload: JSON.stringify({
        name: 'Raw · ' + short,
        unique_id: 'lotus_eletre_r_' + id,
        default_entity_id: 'sensor.lotus_r_' + id,
        state_topic: topic,
        device, entity_category: 'diagnostic', icon: 'mdi:code-braces',
      }),
    });
    n++;
  }
  console.log(`Created ${n} raw sensors. They fill in at the add-on's next poll.`);
})();
