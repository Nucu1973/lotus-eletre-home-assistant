/* ---------- Lotus Eletre: card + foi de detalii ----------
   Datele vin din add-onul lotus2mqtt (nxt67/ha-lotus2mqtt-addon) prin MQTT; fiecare câmp al mașinii
   e un senzor „brut” sensor.lotus_r_<grup>_<câmp>, iar codurile sunt traduse aici (probate pe mașină, 13.12.2026).
   Comenzile (climatizare, încălzire scaune față, volan) trec prin script.lotus_comanda. */
const LX = 'sensor.lotus_r_', LX_PLATE = 'ELETRE', LX_IMG = 'img/lotus/', LX_CMD = 'script.lotus_comanda', LX_RES = 'sensor.lotus_eletre_rezultat_comanda';
const lx = k => { const v = st(LX + k); return v == null || v === '' || v === 'unknown' || v === 'unavailable' ? null : v; };
const lxn = k => { const v = parseFloat(lx(k)); return isNaN(v) ? null : v; };
const lxOn = k => { const v = lx(k); return v === 'true' || v === '1'; };
const LX_POS = [['driver', 'față stânga'], ['passenger', 'față dreapta'], ['driverrear', 'spate stânga'], ['passengerrear', 'spate dreapta']];
const lxUi = { temp: 22, pick: null, arm: 0, pend: null, sig: null, sigT: 0, lim: null };
const lxDir = { v: null, live: false, at: 0 }, lxHist = { at: 0, soc: null, v12: null }, lxZones = { at: 0, ids: [] };
const lxWhen = ms => {
  if (!ms) return '–';
  const d = new Date(+ms), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const df = Math.round((day(n) - day(d)) / 864e5), hm = d.toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
  return (df === 0 ? 'azi' : df === 1 ? 'ieri' : d.toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })) + ', ' + hm;
};
const lxDist = (a, b, c, d) => { const R = 6371000, p = Math.PI / 180, x = (d - b) * p * Math.cos((a + c) / 2 * p), y = (c - a) * p; return R * Math.sqrt(x * x + y * y); };
function lxPlace(lat, lon) {
  if (lat == null || lon == null) return null;
  if (Date.now() - lxZones.at > 6e5) { lxZones.at = Date.now(); lxZones.ids = Object.keys(hass().states).filter(id => id.indexOf('zone.') === 0); }
  let best = null;
  for (const id of lxZones.ids) { const a = S(id)?.attributes; if (!a || a.latitude == null) continue; const d = lxDist(lat, lon, a.latitude, a.longitude); if (d <= Math.max(a.radius || 100, 60) && (!best || d < best.d)) best = { d, n: id === 'zone.home' ? 'Acasă' : a.friendly_name }; }
  if (best) return best.n;
  const h = S('zone.home')?.attributes; if (!h) return 'În deplasare';
  const km = lxDist(lat, lon, h.latitude, h.longitude) / 1000; return 'La ' + fmt(km, km < 10 ? 1 : 0) + ' km de casă';
}
function lxState() {
  const C = 'climatestatus_', D = 'drivingsafetystatus_', M = 'maintenancestatus_', E = 'electricvehiclestatus_', P = 'basic_position_';
  const o = { upd: lxn('updatetime') }; o.ok = o.upd != null;
  const cl = lx(D + 'centrallockingstatus'); o.locked = cl == null ? null : cl !== '0';
  o.usage = lxn('basic_usagemode'); o.speed = lxn('basic_speed') || 0; o.run = lx('basic_enginestatus') === 'engine_running';
  o.doors = LX_POS.map(([k, n]) => ({ n, open: lx(D + 'dooropenstatus' + k) === '1', locked: lx(D + 'doorlockstatus' + k) !== '0' }));
  o.wins = LX_POS.map(([k, n]) => { const p = lxn(C + 'winpos' + k) || 0, s = lx(C + 'winstatus' + k); return { n, pos: Math.min(100, p), open: s != null && s !== '2' && p > 5 }; });
  o.trunk = lx(D + 'trunkopenstatus') === '1'; o.trunkLocked = lx(D + 'trunklockstatus') !== '0'; o.hood = lx(D + 'enginehoodopenstatus') === '1';
  o.lid = lx(E + 'chargeliddcacstatus') === '1'; o.brake = lx(D + 'electricparkbrakestatus') === '1';
  o.soc = lxn(E + 'chargelevel'); o.range = lxn(E + 'distancetoemptyonbatteryonly'); o.r100 = lxn(E + 'distancetoemptyonbattery100soc');
  const lim = lxn('soc_soc'); o.limit = lim != null ? lim / 10 : null;
  o.plug = (lxn(E + 'statusofchargerconnection') || 0) > 0; o.chg = [2, 15].includes(lxn(E + 'chargerstate'));
  const ttf = lxn(E + 'timetofullycharged'); o.ttf = ttf != null && ttf > 0 && ttf < 2047 ? ttf : null;
  o.preheat = lxOn(E + 'hvbatterypreheatingactive'); o.dcdc = lx(E + 'dcdcactvd') === '1';
  o.tin = lxn(C + 'interiortemp'); o.tout = lxn(C + 'exteriortemp');
  o.tyres = LX_POS.map(([k]) => ({ p: lxn(M + 'tyrestatus' + k), t: lxn(M + 'tyretemp' + k), w: ((lxn(M + 'tyreprewarning' + k) || 0) + (lxn(M + 'tyretempwarning' + k) || 0)) > 0 }));
  o.v12 = lxn(M + 'mainbatterystatus_voltage'); o.l12 = lxn(M + 'mainbatterystatus_chargelevel');
  o.km = lxn(M + 'odometer'); o.days = lxn(M + 'daystoservice'); o.kmS = lxn(M + 'distancetoservice'); o.hS = lxn(M + 'enginehrstoservice');
  o.brakeFl = lx(M + 'brakefluidlevelstatus'); o.washFl = lx(M + 'washerfluidlevelstatus'); o.svcW = (lxn(M + 'servicewarningstatus') || 0) > 0;
  o.heat = ['drvheatsts', 'passheatingsts', 'rlheatingsts', 'rrheatingsts'].map(k => Math.min(3, lxn(C + k) || 0));
  o.vent = ['drv', 'pass', 'rl', 'rr'].map(k => lx(C + k + 'ventsts') === '1' ? Math.min(3, lxn(C + k + 'ventdetail') || 1) : 0);
  o.wheel = lx(C + 'steerwhlheatingsts') === '1';
  o.clim = lxOn(C + 'preclimateactive'); o.defrost = lxOn(C + 'defrost'); o.overheat = lxOn(C + 'climateoverheatproactive'); o.frag = lxOn(C + 'fragactive');
  const la = lxn(P + 'latitude'), lo = lxn(P + 'longitude');
  o.lat = la ? la / 3600000 : null; o.lon = lo ? lo / 3600000 : null; o.alt = lxn(P + 'altitude'); o.gps = lx(P + 'poscanbetrusted') === 'true';
  o.place = lxPlace(o.lat, o.lon); o.park = lxn('parktime_status');
  const dir = lxn('basic_direction'); if (dir != null) { lxDir.v = dir; lxDir.live = true; } else lxDir.live = false;
  o.pm = lxn('pollutionstatus_interiorpm25'); o.pmIn = lxn('pollutionstatus_interiorpm25level'); o.pmOut = lxn('pollutionstatus_exteriorpm25level');
  return o;
}
const lxMiniCompass = h => `<svg width="34" height="34" viewBox="-17 -17 34 34"><circle r="15.5" fill="none" stroke="rgba(255,255,255,.28)"/>${h == null ? '<circle r="2.5" fill="#f5e04b"/>' : `<g transform="rotate(${h})"><path d="M0 -11 L3.6 0 L-3.6 0Z" fill="#f5e04b"/><path d="M0 11 L3.6 0 L-3.6 0Z" fill="rgba(255,255,255,.32)"/></g>`}</svg>`;

function eletreCard() {
  if (!S(LX + 'updatetime')) return '';
  const o = lxState(), inCar = inEletre();
  if (!o.ok) return `<div class="lx-card"><div class="lx-hero"><div class="lx-plate"><b>${LX_PLATE}</b><small>Lotus Eletre</small></div></div><div class="lx-body"><div class="lx-wait">${mdi('cloud-sync-outline')}Aștept primele date de la mașină…</div></div></div>`;
  const openD = o.doors.filter(d => d.open), openW = o.wins.filter(w => w.open);
  const tp = o.tyres.map(t => t.p).filter(p => p != null), tyreW = o.tyres.some(t => t.w), tyreMin = tp.length ? Math.min(...tp) / 100 : null;
  const seats = o.heat.filter(Boolean).length + o.vent.filter(Boolean).length;
  const chip = (ic, t, c = '') => `<span class="lx-chip ${c}">${mdi(ic)}${t}</span>`;
  const stt = (ic, t, warn) => `<span class="${warn ? 'w' : ''}">${mdi(ic)}${t}</span>`;
  return `<div class="lx-card">
    <div class="lx-hero" data-lx="stare">
      <div class="lx-plate"><b>${LX_PLATE}</b><small>Lotus Eletre · ${lxWhen(o.upd)}</small></div>
      <div class="lx-chips">${o.locked == null ? '' : o.locked ? chip('lock', 'Încuiată', 'ok') : chip('lock-open-variant', 'Descuiată', 'warn')}${o.speed > 0 ? chip('speedometer', 'În mers · ' + fmt(o.speed) + ' km/h') : o.usage >= 2 || inCar ? chip('account', inCar ? 'Ești în mașină' : 'În folosință') : chip('parking', 'Parcată')}${o.chg ? chip('lightning-bolt', 'Se încarcă', 'ok') : ''}</div>
      <div class="lx-more">Starea mașinii ${mdi('chevron-right')}</div>
    </div>
    <div class="lx-body">
      <div class="lx-ctl">
        <button data-lx="clima" class="${o.clim ? 'on' : ''}">${mdi('fan')}<span>Climatizare</span></button>
        <button data-lx="clima" class="${seats ? 'on' : ''}">${mdi('car-seat-heater')}<span>Scaune · ${seats ? seats + ' pornite' : '4'}</span></button>
        <button data-lx="clima" class="${o.wheel ? 'on' : ''}">${mdi('steering')}<span>Volan</span></button>
        <button data-lx="aer">${mdi('air-filter')}<span>Aer${o.pm != null ? ' · ' + fmt(o.pm) : ''}</span></button>
      </div>
      <div class="lx-state">${stt('car-door', openD.length ? (openD.length === 1 ? 'Ușă deschisă: ' + openD[0].n : openD.length + ' uși deschise') : 'Uși închise', openD.length)}${stt('window-closed-variant', openW.length ? (openW.length === 1 ? 'Geam deschis: ' + openW[0].n : openW.length + ' geamuri deschise') : 'Geamuri închise', openW.length)}${stt('car-back', o.trunk ? 'Portbagaj deschis' : 'Portbagaj închis', o.trunk)}</div>
      <div class="lx-tiles">
        <button class="lx-tile" data-lx="baterie"><h4>Baterie</h4><div class="lx-big">${fmt(o.soc)}<small>%</small></div>
          <div class="lx-pbar"><i style="width:${o.soc ?? 0}%"></i>${o.limit != null ? `<u style="left:${o.limit}%"></u>` : ''}</div>
          <div class="lx-sub">${fmt(o.range)} km${o.chg ? ' · se încarcă' : o.limit != null ? ' · limită ' + fmt(o.limit) + ' %' : ''}</div></button>
        <button class="lx-tile" data-lx="clima"><h4>În mașină</h4><div class="lx-big">${fmt(o.tin, 1)}<small>°C</small></div>
          <div class="lx-sub lx-sub2">Afară ${fmt(o.tout, 1)} °C</div></button>
      </div>
      <button class="lx-loc" data-lx="pozitie">${lxMiniCompass(lxDir.v)}<span>${esc(o.place || 'Poziție necunoscută')}<small>${o.lat == null ? 'mașina nu a trimis încă poziția' : (o.alt != null ? fmt(o.alt) + ' m altitudine · ' : '') + (o.gps ? 'semnal GPS sigur' : 'semnal GPS slab')}</small></span>${mdi('chevron-right')}</button>
      <div class="lx-st4" data-lx="stare">
        <div>${mdi('counter')}<b>${fmt(o.km)}</b><small>km</small></div>
        <div>${mdi('wrench-clock')}<b>${fmt(o.days)} zile</b><small>până la revizie</small></div>
        <div>${mdi('tire')}<b class="${tyreW ? 'warn' : 'ok'}">${fmt(tyreMin, 1)} bar</b><small>${tyreW ? 'verifică roțile' : 'roți în regulă'}</small></div>
        <div>${mdi('car-battery')}<b>${fmt(o.v12, 1)} V</b><small>baterie 12 V</small></div>
      </div>
    </div>
  </div>`;
}

const lxRow = (ic, label, val, cls = '', tag = '') => `<div class="lx-rw">${mdi(ic)}<span>${label}${tag ? `<em class="lx-tag ${tag === 'ÎN PLUS' ? 'new' : ''}">${tag}</em>` : ''}</span><b class="${cls}">${val}</b></div>`;
const lxHead = (t, s) => `<div class="lx-sh"><h2>${t}</h2><small>${s}</small></div>`;
// Butoane de comandă. Cele care deschid ceva (descuiere, geamuri, portbagaj) cer a doua apăsare în 5 secunde.
const lxArm = v => lxUi.sig === v && Date.now() - lxUi.sigT < 5000;
const lxAct = (v, ic, t, n, two) => `<button class="lx-sigb ${lxArm(v) ? 'arm' : ''}" data-lx="${two ? 'act2' : 'act'}" data-v="${v}" data-n="${esc(n)}">${mdi(ic)}<span>${lxArm(v) ? (two === 2 ? 'Confirmă' : 'Apasă din nou') : t}</span></button>`;
function lxPend() {
  const u = lxUi, res = S(LX_RES), ra = res?.attributes || {};
  return u.pend && Date.now() - u.pend.t < 18e4 ? `<div class="lx-pend">${mdi('progress-clock')}Comandă trimisă ${lxWhen(u.pend.t)}; mașina răspunde în cam un minut.</div>`
    : ra.ora ? `<div class="lx-pend mu">${mdi(res.state === 'acceptată' ? 'check-circle-outline' : 'alert-circle-outline')}Ultima comandă: ${esc(res.state)} · ${lxWhen(new Date(ra.ora).getTime())}${ra.mesaj ? ' · ' + esc(ra.mesaj) : ''}</div>` : '';
}

function lxStareHtml() {
  const o = lxState(), openD = o.doors.filter(d => d.open), openW = o.wins.filter(w => w.open), unl = o.doors.filter(d => !d.locked).length;
  const ty = (t, c) => `<div class="lx-tyre ${c}"><b>${t.p == null ? '–' : fmt(t.p / 100, 1)}<small>bar</small></b>${/ l /.test(' ' + c + ' ') ? `${fmt(t.t)} °C <i class="${t.w ? 'w' : ''}">●</i>` : `<i class="${t.w ? 'w' : ''}">●</i> ${fmt(t.t)} °C`}</div>`;
  const dot = (x, y, open) => `<span class="lx-dot ${open ? 'w' : ''}" style="left:${x}%;top:${y}%"></span>`;
  const warnN = o.tyres.filter(t => t.w).length;
  // Geamurile coborâte doar pentru aerisire (sub 10 %) se închid cu perechea comenzii de aerisire.
  const vent = openW.length > 0 && openW.every(w => w.pos <= 10);
  return lxHead('Starea mașinii', lxWhen(o.upd)) + `<div class="lx-top">
      <div class="lx-topcar"><img src="${LX_IMG}eletre-sus.jpg?v=1" alt="" draggable="false">
        ${dot(18, 43, o.doors[0].open)}${dot(82, 43, o.doors[1].open)}${dot(18, 62, o.doors[2].open)}${dot(82, 62, o.doors[3].open)}${dot(50, 7, o.hood)}${dot(50, 94, o.trunk)}
        <div class="lx-roof ${o.locked === false ? 'w' : ''}">${mdi(o.locked === false ? 'lock-open-variant' : 'lock')}</div></div>
      ${ty(o.tyres[0], 'l f')}${ty(o.tyres[1], 'r f')}${ty(o.tyres[2], 'l b')}${ty(o.tyres[3], 'r b')}
    </div>
    <div class="lx-grp first">Comenzi</div>
    <div class="lx-sig x3">${lxAct('lock|LOCK', 'lock', 'Încuie', 'Încuiere')}${lxAct('lock|UNLOCK', 'lock-open-variant', 'Descuie', 'Descuiere', 2)}${lxAct('trunk|OPEN', 'car-back', 'Portbagaj', 'Portbagaj: deschidere', 2)}</div>
    <div class="lx-sig x3 nx">${lxAct('window_vent|ON', 'window-open-variant', 'Aerisire', 'Geamuri: aerisire', 2)}${lxAct('windows|OPEN', 'window-open', 'Deschide', 'Geamuri: deschidere', 2)}${lxAct(vent ? 'window_vent|OFF' : 'windows|CLOSE', 'window-closed', 'Închide', 'Geamuri: închidere')}</div>
    ${lxPend()}
    <div class="lx-grp">Uși și încuietori</div><div class="lx-rows">
      ${lxRow('lock-outline', 'Închidere centralizată', o.locked == null ? '–' : o.locked ? 'încuiată' : 'descuiată', o.locked ? 'ok' : 'warn')}
      ${lxRow('car-door', 'Uși · 4', openD.length ? 'deschisă: ' + openD.map(d => d.n).join(', ') : 'închise' + (unl ? ', descuiate' : ', încuiate'), openD.length ? 'warn' : 'ok')}
      ${lxRow('car-back', 'Portbagaj', (o.trunk ? 'deschis' : 'închis') + (o.trunk ? '' : o.trunkLocked ? ', încuiat' : ', descuiat'), o.trunk ? 'warn' : 'ok')}
      ${lxRow('car-outline', 'Capotă', o.hood ? 'deschisă' : 'închisă', o.hood ? 'warn' : 'ok')}
      ${lxRow('window-closed-variant', 'Geamuri · 4', openW.length ? openW.map(w => w.n + ' ' + fmt(w.pos) + ' %').join(', ') : 'închise', openW.length ? 'warn' : 'ok')}
      ${lxRow('ev-plug-type2', 'Capacul prizei', o.lid ? 'deschis' : 'închis', o.lid ? 'warn' : 'ok')}
      ${lxRow('car-brake-parking', 'Frâna de parcare', o.brake ? 'trasă' : 'eliberată')}
    </div>
    <div class="lx-grp">Întreținere și roți</div><div class="lx-rows">
      ${lxRow('counter', 'Kilometraj total', fmt(o.km) + ' km')}
      ${lxRow('wrench-clock', 'Revizie', fmt(o.days) + ' zile · ' + fmt(o.kmS) + ' km', o.svcW ? 'warn' : '')}
      ${lxRow('timer-sand', 'Ore până la revizie', fmt(o.hS) + ' h')}
      ${lxRow('tire', 'Avertizări roți', warnN ? warnN + (warnN === 1 ? ' roată' : ' roți') : 'niciuna', warnN ? 'warn' : 'ok')}
      ${lxRow('car-brake-fluid-level', 'Lichid de frână', o.brakeFl == null ? '–' : o.brakeFl === '3' ? 'în regulă' : 'cod ' + esc(o.brakeFl), 'mu', 'DE CONFIRMAT')}
      ${lxRow('wiper-wash', 'Lichid de parbriz', o.washFl == null ? '–' : o.washFl === '0' ? 'în regulă' : 'cod ' + esc(o.washFl), 'mu', 'DE CONFIRMAT')}
    </div>`;
}

function lxSpark(pts, color, unit, dec) {
  if (!pts || pts.length < 2) return '';
  const t0 = Date.now() - 7 * 864e5, t1 = Date.now(), vs = pts.map(p => p[1]), lo = Math.min(...vs), hi = Math.max(...vs), sp = (hi - lo) || 1;
  const d = pts.map(p => (Math.max(0, (p[0] - t0) / (t1 - t0)) * 300).toFixed(1) + ',' + (34 - (p[1] - lo) / sp * 28).toFixed(1)).join(' ');
  return `<div class="lx-spark"><svg viewBox="0 0 300 40" preserveAspectRatio="none"><polyline points="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><span>${fmt(lo, dec)}–${fmt(hi, dec)} ${unit}</span></div>`;
}
async function lxLoadHist() {
  if (Date.now() - lxHist.at < 3e5) return; lxHist.at = Date.now();
  try {
    const a = LX + 'electricvehiclestatus_chargelevel', b = LX + 'maintenancestatus_mainbatterystatus_voltage';
    const r = await hass().callWS({ type: 'history/history_during_period', start_time: new Date(Date.now() - 7 * 864e5).toISOString(), entity_ids: [a, b], minimal_response: true, no_attributes: true });
    const cv = id => (r[id] || []).map(x => [(x.lu || x.lc || 0) * 1000, parseFloat(x.s)]).filter(x => x[0] && !isNaN(x[1]));
    lxHist.soc = cv(a); lxHist.v12 = cv(b);
  } catch (e) { }
}
function lxBatHtml() {
  const o = lxState();
  const note = o.chg ? ['ev-station', 'Se încarcă' + (o.ttf ? ' · încă ' + (o.ttf >= 60 ? Math.floor(o.ttf / 60) + ' h ' : '') + (o.ttf % 60) + ' min până la limită' : '')] : o.plug ? ['power-plug-outline', 'Cablul e conectat, dar nu încarcă.'] : ['power-plug-off-outline', 'Cablul de încărcare nu e conectat.'];
  const s1 = lxSpark(lxHist.soc, '#f5e04b', '%', 0), s2 = lxSpark(lxHist.v12, '#8fd3ff', 'V', 1);
  const lim = lxUi.lim ?? o.limit ?? 80, limNew = lxUi.lim != null && lxUi.lim !== o.limit;
  return lxHead('Baterie', lxWhen(o.upd)) + `<div class="lx-side"></div>
    <div class="lx-range"><b>${fmt(o.range)}</b><small>km</small></div>
    <div class="lx-lvl"><div class="r"><span>Acum</span><b>${fmt(o.soc)} %</b></div>
      <div class="lx-pbar"><i style="width:${o.soc ?? 0}%"></i>${o.limit != null ? `<u style="left:${o.limit}%"></u>` : ''}</div>
      <div class="leg"><span>0</span>${o.limit != null ? `<em>limită de încărcare ${fmt(o.limit)} %</em>` : ''}<span>100</span></div></div>
    <div class="lx-note ${o.chg ? 'on' : ''}">${mdi(note[0])}${note[1]}</div>
    <div class="lx-rows">
      ${lxRow('map-marker-distance', 'Autonomie la 100 %', fmt(o.r100) + ' km')}
      ${lxRow('heat-wave', 'Preîncălzirea bateriei', o.preheat ? 'pornită' : 'oprită', o.preheat ? 'ok' : 'mu')}
    </div>
    <div class="lx-grp">Comenzi</div>
    <div class="lx-temp nb"><span>Limită de încărcare</span><div><button data-lx="lim" data-v="-5">${mdi('chevron-left')}</button><b>${fmt(lim)}<small> %</small></b><button data-lx="lim" data-v="5">${mdi('chevron-right')}</button></div></div>
    ${limNew ? `<button class="lx-go" data-lx="act" data-v="charge_limit|${lim}" data-n="Limită de încărcare ${lim} %">${mdi('battery-charging-high')}Setează limita la ${fmt(lim)} %</button>` : ''}
    ${o.preheat ? `<div class="lx-note on">${mdi('heat-wave')}Bateria se încălzește. Se oprește singură la temperatura potrivită; mai devreme, doar din aplicația Lotus.</div>`
      : `<div class="lx-sig">${lxAct('battery_preheat|ON', 'heat-wave', 'Preîncălzește bateria', 'Preîncălzirea bateriei', 1)}</div>`}
    <div class="lx-sig nx">${lxAct('charge_lid|OPEN', 'ev-plug-type2', 'Deschide priza', 'Capacul prizei: deschidere', 1)}${lxAct('charge_lid|CLOSE', 'ev-plug-type2', 'Închide priza', 'Capacul prizei: închidere')}</div>
    ${lxPend()}
    <div class="lx-grp">Bateria de 12 V</div><div class="lx-rows">
      ${lxRow('car-battery', 'Tensiune', fmt(o.v12, 1) + ' V', o.v12 != null && o.v12 < 11.8 ? 'warn' : '')}
      ${lxRow('battery-charging-outline', 'Stare', o.dcdc ? 'se încarcă din bateria mare' : 'în repaus', o.dcdc ? 'ok' : 'mu')}
      ${lxRow('gauge', 'Nivel', o.l12 == null ? '–' : fmt(o.l12) + ' %', 'mu', 'DE CONFIRMAT')}
    </div>
    <div class="lx-grp">Ultimele 7 zile</div>
    ${s1 || s2 ? `<div class="lx-sparks">${s1 ? '<label>Baterie</label>' + s1 : ''}${s2 ? '<label>12 V</label>' + s2 : ''}</div>` : '<div class="lx-empty">Se adună date; graficul apare după primele drumuri.</div>'}`;
}

function lxClimaHtml() {
  const o = lxState(), u = lxUi;
  const sb = (ic, lvl, kind, act, v) => `<button class="lx-sb ${lvl ? kind + lvl : ''} ${u.pick === v && act === 'pick' ? 'sel' : ''}" data-lx="${act}" data-v="${v}">${mdi(ic)}<em><i></i><i></i><i></i></em></button>`;
  const seat = i => sb('car-seat-cooler', o.vent[i], 'v', 'ro', 'v' + i) + sb('car-seat-heater', o.heat[i], 'h', i < 2 ? 'pick' : 'ro', 'h' + i);
  const seg = (cmd, opts, cur, nm) => `<div class="lx-seg">${opts.map(([val, t]) => `<button class="${String(cur) === String(val) ? 'on' : ''}" data-lx="cmd" data-v="${cmd}|${val}" data-n="${esc(nm + ': ' + t.toLowerCase())}">${t}</button>`).join('')}</div>`;
  const lv = [[0, 'Oprit'], [1, '1'], [2, '2'], [3, '3']];
  const pick = u.pick === 'h0' ? `<div class="lx-pick"><span>Încălzire scaun șofer</span>${seg('seat_heat_driver', lv, o.heat[0], 'Scaun șofer')}</div>`
    : u.pick === 'h1' ? `<div class="lx-pick"><span>Încălzire scaun pasager</span>${seg('seat_heat_passenger', lv, o.heat[1], 'Scaun pasager')}</div>`
      : u.pick === 'w' ? `<div class="lx-pick"><span>Încălzire volan</span>${seg('steering_wheel_heat', [['OFF', 'Oprit'], ['ON', 'Pornit']], o.wheel ? 'ON' : 'OFF', 'Volan')}</div>` : '';
  const armed = Date.now() - u.arm < 5000;
  const go = o.clim ? (armed ? 'Apasă din nou ca să o opresc' : 'Oprește climatizarea') : (armed ? `Apasă din nou: pornesc la ${fmt(u.temp, 1)} °C, 15 minute` : 'Pornește climatizarea');
  const pend = lxPend();
  const tag = (i, n) => `${n}${o.heat[i] ? ' · căldură ' + o.heat[i] : ''}${o.vent[i] ? ' · aer ' + o.vent[i] : ''}`;
  return lxHead('Climatizare', `în mașină ${fmt(o.tin, 1)} °C · afară ${fmt(o.tout, 1)} °C`) + `<div class="lx-cab">
      <div class="lx-sg l">${seat(0)}<small>${tag(0, 'Șofer')}</small></div>
      <div class="lx-sg c"><button class="lx-sb ${o.wheel ? 'h3' : ''} ${u.pick === 'w' ? 'sel' : ''}" data-lx="pick" data-v="w">${mdi('steering')}<em><i></i></em></button><small>Volan${o.wheel ? ' · cald' : ''}</small></div>
      <div class="lx-sg r">${seat(1)}<small>${tag(1, 'Pasager')}</small></div>
    </div>
    <div class="lx-rear"><span>Spate</span><div class="lx-sg">${seat(2)}</div><div class="lx-sg">${seat(3)}</div></div>
    ${pick}
    <div class="lx-temp"><span>Temperatura dorită</span><div><button data-lx="temp" data-v="-0.5">${mdi('chevron-left')}</button><b>${fmt(u.temp, 1)}</b><button data-lx="temp" data-v="0.5">${mdi('chevron-right')}</button></div></div>
    <button class="lx-go ${armed ? 'arm' : ''} ${o.clim ? 'off' : ''}" data-lx="go">${mdi('power')}${go}</button>
    ${pend}
    <div class="lx-grp">Stare</div><div class="lx-rows">
      ${lxRow('fan', 'Climatizare de la distanță', o.clim ? 'pornită' : 'oprită', o.clim ? 'ok' : 'mu')}
      ${lxRow('car-defrost-front', 'Dezaburire', o.defrost ? 'pornită' : 'oprită', o.defrost ? 'ok' : 'mu')}
      ${lxRow('sun-thermometer-outline', 'Protecție la supraîncălzire', o.overheat ? 'pornită' : 'oprită', o.overheat ? 'ok' : 'mu')}
      ${lxRow('scent', 'Parfum', o.frag ? 'pornit' : 'oprit', o.frag ? 'ok' : 'mu')}
    </div>
    <div class="lx-grp">Geamuri</div>
    <div class="lx-wins">${o.wins.map(w => `<div class="lx-win ${w.open ? 'w' : ''}"><u><i style="height:${100 - w.pos}%"></i></u><b>${w.open ? fmt(w.pos) + ' %' : 'închis'}</b>${w.n}</div>`).join('')}</div>`;
}

function lxAerHtml() {
  const o = lxState(), pm = o.pm;
  const q = pm == null ? ['–', ''] : pm <= 12 ? ['Aer curat', 'ok'] : pm <= 35 ? ['Acceptabil', ''] : pm <= 55 ? ['Încărcat', 'warn'] : ['Poluat', 'warn'];
  const lvl = v => v == null ? '–' : v === 0 ? '0 · bun' : 'treapta ' + fmt(v);
  return lxHead('Aerul din mașină', lxWhen(o.upd)) + `<div class="lx-pm"><b>${fmt(pm)}<small>µg/m³</small></b><span class="${q[1]}">${q[0]}</span></div>
    <div class="lx-scale"><i style="left:${Math.min(100, (pm || 0) / 150 * 100)}%"></i></div>
    <div class="lx-scale-l"><span>0</span><span>praf fin · PM2.5</span><span>150</span></div>
    <div class="lx-rows">
      ${lxRow('car-side', 'Treapta din habitaclu', lvl(o.pmIn), o.pmIn === 0 ? 'ok' : '')}
      ${lxRow('weather-windy', 'Treapta de afară', lvl(o.pmOut), o.pmOut === 0 ? 'ok' : '')}
      ${lxRow('water-percent', 'Umiditate', '–', 'mu', 'DE CONFIRMAT')}
    </div>`;
}

const LX_CARD = ['NORD', 'NORD-EST', 'EST', 'SUD-EST', 'SUD', 'SUD-VEST', 'VEST', 'NORD-VEST'];
function lxCompass(h) {
  let o = '<circle r="124" fill="none" stroke="rgba(255,255,255,.07)"/><circle r="78" fill="rgba(0,0,0,.28)" stroke="rgba(255,255,255,.08)"/>';
  for (let a = 0; a < 360; a += 5) { const big = a % 90 === 0, mid = a % 30 === 0; o += `<line x1="0" y1="${big ? -118 : mid ? -116 : -113}" x2="0" y2="-108" transform="rotate(${a})" stroke="${a === 0 ? '#f5e04b' : 'rgba(255,255,255,' + (big ? .85 : mid ? .5 : .2) + ')'}" stroke-width="${big ? 2 : 1}" stroke-linecap="round"/>`; }
  [['N', 0], ['E', 90], ['S', 180], ['V', 270]].forEach(([t, a]) => { o += `<text x="${(94 * Math.sin(a * Math.PI / 180)).toFixed(1)}" y="${(-94 * Math.cos(a * Math.PI / 180) + 5).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="${t === 'N' ? '#f5e04b' : '#c9cad0'}">${t}</text>`; });
  [30, 60, 120, 150, 210, 240, 300, 330].forEach(a => { o += `<text x="${(95 * Math.sin(a * Math.PI / 180)).toFixed(1)}" y="${(-95 * Math.cos(a * Math.PI / 180) + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="rgba(255,255,255,.34)">${a}</text>`; });
  if (h != null) o += `<g class="lx-needle" style="transform:rotate(${h}deg)"><path d="M0 -106 L7 -84 L0 -89 L-7 -84Z" fill="#f5e04b"/><line x1="0" y1="-84" x2="0" y2="-78" stroke="#f5e04b" stroke-width="1.5"/><line x1="0" y1="78" x2="0" y2="104" stroke="rgba(255,255,255,.25)" stroke-width="1.5" stroke-linecap="round"/></g>`;
  return `<svg viewBox="-126 -126 252 252">${o}</svg><div class="lx-cmp-c"><b>${h == null ? '–' : Math.round(h) + '°'}</b><small>${h == null ? 'APARE ÎN MERS' : LX_CARD[Math.round(h / 45) % 8]}</small>${h != null && !lxDir.live ? '<i>ultima direcție</i>' : ''}</div>`;
}
async function lxLoadDir() {
  if (lxDir.v != null) { try { localStorage.setItem('acasa-lx-dir', lxDir.v); } catch (e) { } return; }
  try { const s = localStorage.getItem('acasa-lx-dir'); if (s != null && s !== '' && !isNaN(+s)) { lxDir.v = +s; return; } } catch (e) { }
  if (Date.now() - lxDir.at < 6e5) return; lxDir.at = Date.now();
  try {
    const id = LX + 'basic_direction';
    const r = await hass().callWS({ type: 'history/history_during_period', start_time: new Date(Date.now() - 10 * 864e5).toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true });
    const a = (r[id] || []).map(x => parseFloat(x.s)).filter(x => !isNaN(x)); if (a.length) lxDir.v = a[a.length - 1];
  } catch (e) { }
}
function lxPosSheet() {
  const upd = () => {
    const c = sheet.querySelector('#lx-cmp'); if (!c) return;
    const o = lxState(), set = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
    set(sheet.querySelector('#lx-pw'), esc(o.place || '') + ' · ' + lxWhen(o.upd));
    set(c, lxCompass(lxDir.v));
    const m = sheet.querySelector('#lx-map'), key = o.lat == null ? '' : o.lat.toFixed(4) + ',' + o.lon.toFixed(4);
    if (m.dataset.k !== key) {
      m.dataset.k = key; m.querySelector('iframe')?.remove();
      if (key) { const f = document.createElement('iframe'); f.loading = 'lazy'; f.referrerPolicy = 'no-referrer'; f.src = `https://maps.google.com/maps?ll=${o.lat.toFixed(5)},${o.lon.toFixed(5)}&z=17&output=embed`; m.prepend(f); }
      m.classList.toggle('none', !key);
    }
    set(sheet.querySelector('#lx-pst'), `<div>${mdi('map-marker-outline')}<b>${esc(o.place || '–')}</b><small>poziția mașinii</small></div>
      <div>${mdi('image-filter-hdr')}<b>${fmt(o.alt)} m</b><small>altitudine</small></div>
      <div>${mdi('crosshairs-gps')}<b class="${o.gps ? 'ok' : 'warn'}">${o.gps ? 'sigur' : 'slab'}</b><small>semnal GPS</small></div>
      <div data-lx="trasee">${mdi('map-marker-path')}<b>Trasee ${mdi('chevron-right')}</b><small>drumurile mașinilor</small></div>`);
    // Găsește mașina: semnal luminos și claxon, cu a doua apăsare în 5 secunde.
    const arm = v => lxUi.sig === v && Date.now() - lxUi.sigT < 5000;
    const sg = (v, ic, t) => `<button class="lx-sigb ${arm(v) ? 'arm' : ''}" data-lx="sig" data-v="${v}">${mdi(ic)}<span>${arm(v) ? 'Apasă din nou' : t}</span></button>`;
    set(sheet.querySelector('#lx-sig'), `<div class="lx-grp">Găsește mașina</div><div class="lx-sig">${sg('flash', 'car-light-high', 'Lumini')}${sg('horn', 'bullhorn-outline', 'Claxon')}</div>`);
  };
  openSheet(`<div class="lx-sh"><h2>Poziție</h2><small id="lx-pw"></small></div><div class="lx-pos"><div class="lx-cmp" id="lx-cmp"></div><div class="lx-map" id="lx-map"><div class="lx-pin"></div><span>Mașina nu a trimis încă poziția.</span></div></div><div class="lx-st4" id="lx-pst"></div><div id="lx-sig"></div>`, upd);
  sheet.dataset.kind = 'lxw'; upd(); lxLoadDir().then(upd);
}
function lxSheet(kind) {
  if (kind === 'pozitie') return lxPosSheet();
  const build = { stare: lxStareHtml, baterie: lxBatHtml, clima: lxClimaHtml, aer: lxAerHtml }[kind]; if (!build) return;
  let last = build();
  openSheet(last, () => { const h = build(); if (h === last) return; last = h; const top = sheet.scrollTop; sheet.innerHTML = '<div class="grab"></div>' + h; sheet.scrollTop = top; });
  sheet.dataset.kind = 'lx';
  if (kind === 'baterie') lxLoadHist().then(() => sheetRefresh && sheetRefresh());
}
function lxCmd(c, val, label) {
  if (!S(LX_CMD)) return toast('Comenzile către mașină nu sunt pregătite în Home Assistant');
  lxUi.pend = { c, val: String(val), t: Date.now() }; lxUi.pick = null; lxUi.arm = 0; lxUi.sig = null; lxUi.lim = null;
  call('script', 'turn_on', { variables: { comanda: c, valoare: String(val) } }, { entity_id: LX_CMD }).then(r => r && toast(label + ' · trimis'));
  if (sheetRefresh) sheetRefresh();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-lx]'); if (!b) return;
  const a = b.dataset.lx, v = b.dataset.v, u = lxUi; haptic();
  if (['stare', 'baterie', 'clima', 'pozitie', 'aer'].includes(a)) return lxSheet(a);
  if (a === 'trasee') { closeSheet(); return go('trasee'); }
  if (a === 'ro') return toast('Aici se vede doar starea; comanda se dă din mașină sau din aplicația Lotus');
  if (a === 'pick') u.pick = u.pick === v ? null : v;
  else if (a === 'temp') { u.temp = Math.min(28, Math.max(16, u.temp + (+v))); u.arm = 0; }
  else if (a === 'cmd') { const [c, val] = v.split('|'); return lxCmd(c, val, b.dataset.n || 'Comandă'); }
  else if (a === 'lim') u.lim = Math.min(100, Math.max(50, Math.round(((u.lim ?? lxState().limit ?? 80) + (+v)) / 5) * 5));
  else if (a === 'act' || a === 'act2') {
    const [c, val] = v.split('|');
    if (a === 'act' || lxArm(v)) return lxCmd(c, val, b.dataset.n || 'Comandă');
    u.sig = v; u.sigT = Date.now(); setTimeout(() => { if (sheetRefresh) sheetRefresh(); }, 5100);
  }
  else if (a === 'sig') {
    if (u.sig === v && Date.now() - u.sigT < 5000) { u.sig = null; return lxCmd(v, 'PRESS', v === 'horn' ? 'Claxon' : 'Semnal luminos'); }
    u.sig = v; u.sigT = Date.now(); setTimeout(() => { if (sheetRefresh) sheetRefresh(); }, 5100);
  }
  else if (a === 'go') {
    const on = lxOn('climatestatus_preclimateactive');
    if (Date.now() - u.arm < 5000) return lxCmd('climate', on ? 'OFF' : u.temp.toFixed(1), on ? 'Climatizare: oprire' : 'Climatizare la ' + fmt(u.temp, 1) + ' °C');
    u.arm = Date.now(); setTimeout(() => { if (sheetRefresh) sheetRefresh(); }, 5100);
  }
  if (sheetRefresh) sheetRefresh();
});
