import { simulation, trials, courtyard } from './physics.js';
import { sound } from './sound.js';
import { track, cityExit, gates, pointAt } from './circuit.js';

const $ = selector => document.querySelector(selector);
const canvas = $('#city'), catalog = $('#catalog'), dialog = $('dialog');
const stops = [...catalog.querySelectorAll('details')].map(item => Object.assign(item, {
  x: Number(item.dataset.x), z: Number(item.dataset.z)
}));
const sim = simulation(stops);
const audio = sound($('#sound'));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let raining=true, lastLaps=0, lastGate=0, wasRacing=false;
const gatePoints=gates.map(pointAt);
const clock=$('#clock'), sector=$('#sector'), best=$('#best'), next=$('#next');
function formatTime(seconds) {
  const ticks=Math.round(seconds*100);
  return `${Math.floor(ticks/6000)}:${((ticks%6000)/100).toFixed(2).padStart(5,'0')}`;
}
const input = {gas:0, turn:0, turbo:false};
const padInput = {gas:0, turn:0, turbo:false};
const neutral = {gas:0, turn:0, turbo:false};
const axis = value => Math.abs(value) > .16 ? value : 0;
const standard = pad => pad?.mapping==='standard';
const keys = new Set(), pointers = new Map();
const controls = new AbortController();
const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: controls.signal });
const driveKeys = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space'];
function down(a,b) {
  if (keys.has(a) || (b && keys.has(b))) return true;
  for (const value of pointers.values()) if (value===a || value===b) return true;
  return false;
}
let city, frame, last, lastDraw = 0, dirty = true, snap = true, lastZone, lastScore = -1;
const padButtons = [];
let padReleased = true, started = false;
let lastGoals = 0;
const panels = [$('#help'), $('#courses'), $('#list')];
const touch = navigator.maxTouchPoints > 0;
const stick = $('#stick'), steer = $('#steer'), pedal = $('#pedal');
let stickId, center, gas = 0, turn = 0;

function stickInput(x,y) {
  const length = Math.max(1,Math.hypot(x,y));
  turn = x/length;
  gas = y/length;
  steer.value = Math.round(turn*100);
  pedal.value = Math.round(gas*100);
  $('#thumb').style.transform = `translate(${turn*75}%,${-gas*75}%)`;
  wake();
}

function releaseStick() {
  const id = stickId;
  stickId = undefined;
  if (id !== undefined && stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
  stick.classList.remove('held');
  stickInput(0,0);
}

function bindStick() {
  function move(event) {
    if (event.pointerId !== stickId) return;
    const x = (event.clientX-center.x)/center.radius;
    const y = (center.y-event.clientY)/center.radius;
    const radius = Math.hypot(x,y);
    const deadZone = .14;
    const scale = radius <= deadZone ? 0 : (radius-deadZone)/((1-deadZone)*radius);
    stickInput(x*scale,y*scale);
  }
  listen(stick,'pointerdown',event => {
    if (stickId !== undefined || event.button !== 0) return;
    event.preventDefault();
    const box = stick.getBoundingClientRect();
    center = { x:box.x+box.width/2, y:box.y+box.height/2, radius:box.width*.3 };
    stickId = event.pointerId;
    stick.setPointerCapture(stickId);
    stick.classList.add('held');
    move(event);
  });
  listen(stick,'pointermove',move);
  listen(stick,'contextmenu',event => event.preventDefault());
  for (const name of ['pointerup','pointercancel','lostpointercapture']) listen(stick,name,event => {
    if (event.pointerId===stickId) releaseStick();
  });
  for (const axis of [steer,pedal]) {
    listen(axis,'input',() => stickInput(steer.valueAsNumber/100,pedal.valueAsNumber/100));
    listen(axis,'blur',releaseStick);
    listen(axis,'keyup',releaseStick);
  }
}

function clearInput() {
  keys.clear();
  if (touch) releaseStick();
  for (const [id,key] of pointers) {
    const button = $(`[data-key="${key}"]`);
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
  }
  pointers.clear();
  for (const button of document.querySelectorAll('.held')) button.classList.remove('held');
  padReleased = false;
  last = undefined;
}

function panel(which, title, stop) {
  clearInput();
  audio.pause(true);
  for (const element of panels) element.hidden = element.id !== which;
  if (stop) $('#title').replaceChildren(...[...stop.querySelector('summary').childNodes].map(node=>node.cloneNode(true)));
  else $('#title').textContent = title;
  $('#all').hidden = !stop;
  if (which==='courses') {
    const {best,record}=sim.lap;
    $('#records').textContent=`Best lap: ${best ? formatTime(best) : '—'} · Top speed: ${record} km/h`;
  }
  if (which === 'list') {
    catalog.classList.toggle('single',Boolean(stop));
    for (const item of stops) {
      item.hidden = Boolean(stop && item!==stop);
      item.open = item === stop;
    }
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  if (stop) {
    stop.querySelector('a').focus();
  } else $('#close').focus();
}

function resume() {
  dialog.close();
  audio.pause(false);
  clearInput();
  canvas.focus({ preventScroll: true, focusVisible: false });
  dirty = true;
  wake();
}

function park(zone) {
  sim.park(zone);
  snap = dirty = true;
  started = true;
  resume();
  audio.cue(320,540);
}

function interact() {
  const zone = sim.nearby();
  if (!zone) return;
  if (zone === courtyard) {
    sim.toggleFire();
    audio.cue(sim.lit ? 82 : 221,sim.lit ? 221 : 82,.48);
    dirty = true;
    wake();
  } else if (zone.goal) park(zone);
  else panel('list','Project',zone);
}

function toggle() {
  sim.car.hover = !sim.car.hover;
  audio.cue(sim.car.hover ? 120 : 440,sim.car.hover ? 440 : 120,.32);
  $('#hover').setAttribute('aria-pressed',String(sim.car.hover));
  dirty = true;
  wake();
}

function changeRain() {
  raining=!raining;
  $('#rain').setAttribute('aria-pressed',String(raining));
  dirty=true;
  wake();
}

const actions = {
  KeyP: () => panel('help','Paused'), Escape: () => panel('help','Paused'),
  KeyI: () => panel('list','Projects'), KeyM: () => panel('courses','Explore Bogotá'),
  Enter: interact, KeyH: toggle, KeyV:changeRain, Space: () => sim.jump(),
  KeyR: () => { sim.recover(); snap = dirty = true; clearInput(); wake(); }
};

function gamepad() {
  const pad = navigator.getGamepads?.().find(standard);
  if (!pad) {
    padButtons.length = 0;
    return null;
  }
  const held = pad.buttons;
  const pressed = i => held[i]?.pressed && !padButtons[i];
  if (pressed(9)) dialog.open ? resume() : actions.KeyP();
  else if (dialog.open) {
    if (pressed(1)) resume();
    else if (pressed(0)) document.activeElement.click();
    else if (pressed(12) || pressed(13)) {
      const items = [...dialog.querySelectorAll('button, summary, a')].filter(el => el.getClientRects().length);
      const next = items.indexOf(document.activeElement)+(held[12].pressed ? -1 : 1);
      items[(next+items.length)%items.length]?.focus();
    }
  } else if (padReleased) {
    if (pressed(0)) interact();
    else if (pressed(2)) sim.jump();
    else if (pressed(3)) toggle();
    else if (pressed(8)) actions.KeyR();
    else if (pressed(10)) changeRain();
  }
  let used=false;
  for (let i=0;i<held.length;i++) {
    padButtons[i]=held[i].pressed;
    used ||= padButtons[i];
  }
  const gas = axis(pad.buttons[7].value - pad.buttons[6].value) || -axis(pad.axes[1]);
  const turn = axis(pad.axes[0]);
  if (!gas && !turn && !used) padReleased = true;
  if (!padReleased) return neutral;
  padInput.gas=gas;
  padInput.turn=turn;
  padInput.turbo=held[5].pressed;
  return padInput;
}

function marker(zone) {
  const trial = Boolean(zone.goal);
  const node = document.createElementNS('http://www.w3.org/2000/svg', trial?'rect':'circle');
  node.setAttribute('transform',`translate(${zone.x} ${zone.z})`);
  node.setAttribute('fill', trial?'#ffdb5c':'#76eeff');
  if (trial) {
    for (const [name,value] of Object.entries({x:-4,y:-4,width:8,height:8})) node.setAttribute(name,value);
  } else node.setAttribute('r',3.5);
  $('#markers').append(node);
  return node;
}

function lapHud() {
  const {car,lap}=sim;
  const racing=car.x>52;
  if (wasRacing!==racing || dirty) {
    $('#map').setAttribute('viewBox',racing ? '35 -81 135 162' : '-55 -52 110 104');
    $('#route').classList.toggle('racing',racing);
    $('#timing').hidden=!racing;
    next.style.display = racing ? '' : 'none';
    wasRacing=racing;
    dirty=true;
  }
  if (!racing) { lastGate=0; return; }
  const target=gatePoints[lap.next%gates.length];
  if (lap.laps!==lastLaps) {
    audio.cue(440,880,.31,1175);
    lastLaps=lap.laps;
  } else if (lap.next && lap.next!==lastGate) audio.cue(493,740,.135);
  if (lap.next!==lastGate || dirty) {
    next.setAttribute('cx',target.x);
    next.setAttribute('cy',target.z);
  }
  lastGate=lap.next;
  const elapsed=sim.time-lap.start;
  const finished=lap.laps && lap.running && elapsed<3 && lap.next===1 && lap.last>0;
  clock.textContent=lap.wrong ? 'Wrong way' : !lap.running ? car.x<80 ? 'East pass' : 'Start line'
    : finished ? `Lap ${formatTime(lap.last)}` : formatTime(elapsed);
  const destination=!lap.running ? '↑ Clockwise' : lap.next===gates.length ? 'Finish' : `Gate ${lap.next}/4`;
  const record=lap.speed && lap.next===3 ? `Trap ${lap.speed} km/h` : lap.best ? `Best ${formatTime(lap.best)}` : '';
  if (sector.textContent!==destination) sector.textContent=destination;
  if (best.textContent!==record) best.textContent=record;
  const progress=`${Math.round(car.speed*3.6)} km/h`;
  if ($('#score').textContent!==progress) $('#score').textContent=progress;
}

function hud() {
  const { car, won } = sim;
  lapHud();
  $('#goal').hidden = sim.goalAge>=1.55;
  if (sim.goals!==lastGoals) {
    lastGoals=sim.goals;
    audio.cue(392,1046,.28,1568);
    lastScore = won.size;
    dirty = true;
  }
  const speed = String(Math.round(car.speed*3.6));
  if ($('#speed').textContent !== speed) $('#speed').textContent = speed;
  $('#car').setAttribute('transform',`translate(${car.x} ${car.z}) rotate(${car.angle*180/Math.PI})`);
  const zone = sim.nearby();
  if (lastZone === zone && lastScore === won.size && !dirty) return;
  if (lastScore >= 0 && won.size > lastScore) audio.cue(440,880,.36);
  else if (zone && zone!==lastZone) audio.cue(260,390);
  lastZone = zone;
  lastScore = won.size;
  $('#hover').setAttribute('aria-pressed',String(car.hover));
  if (!wasRacing) $('#score').textContent = `${won.size}/4 trials`;
  for (const t of trials) {
    t.button.textContent = `${won.has(t.id)?'✓ ':''}${t.name} · ${t.goal}`;
    t.marker.setAttribute('fill',won.has(t.id)?'#80ffa2':'#ffdb5c');
  }
  $('#action').hidden = !zone;
  const status = $('#status');
  if (zone === courtyard) {
    status.textContent = 'Courtyard of Spirits';
    $('#action span').textContent = touch ? (sim.lit ? 'Put out' : 'Ignite') : (sim.lit ? 'Extinguish flames' : 'Light the circle');
  } else if (zone?.goal) {
    status.textContent = won.size === trials.length ? 'All four complete! A hummingbird joined you.'
      : `${zone.name} · ${won.has(zone.id)?'Complete':zone.goal}`;
    $('#action span').textContent = touch ? 'Retry' : 'Retry trial';
  } else if (zone) {
    const name = zone.querySelector('summary').textContent;
    status.textContent = touch ? name : '';
    $('#action span').textContent = touch ? 'Visit' : `Visit ${name}`;
  } else {
    status.textContent = started ? '' : touch ? 'Drag to drive · Map for circuit' : 'WASD to drive · Shift to boost · M for circuit';
  }
  $('#action').title=$('#action span').textContent;
}

function wake() {
  if (!frame && city && !document.hidden) frame = requestAnimationFrame(loop);
}

function loop(now) {
  frame = undefined;
  if (document.hidden) return;
  const pad = gamepad();
  if (dialog.open) {
    if (pad) wake();
    return;
  }
  input.gas=Number(down('KeyW','ArrowUp'))-Number(down('KeyS','ArrowDown')) || gas || pad?.gas || 0;
  input.turn=Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')) || turn || pad?.turn || 0;
  input.turbo=down('ShiftLeft','ShiftRight') || pad?.turbo || false;
  if (!started && (input.gas || input.turn)) started = dirty = true;
  const reduced = motion.matches;
  const dt = Math.min(.1, (now-(last ?? now))/1000);
  last = now;
  sim.advance(dt,input);
  const car = sim.car;
  audio.update(car,raining,input.gas);
  const active = input.gas || input.turn || car.speed > .02 || Math.abs(car.vy) > .02 ||
    Math.abs(car.yawRate) > .002 || Math.abs(car.pitchRate) > .002 ||
    Math.abs(car.fold-Number(car.hover)) > .005 || (car.hover && !car.contact) || (!car.hover && car.vy !== 0) ||
    sim.goalAge<1.55 || !$('#goal').hidden || sim.lap.running ||
    sim.bodies.some(b => Math.abs(b.vx)+Math.abs(b.vz) > .02);
  if (dirty || active || (!reduced && now-lastDraw >= 1000/24)) {
    city.render(Math.min(.1,(now-lastDraw)/1000),reduced,snap,raining);
    lastDraw = now;
    hud();
    snap = dirty = false;
  }
  if (!reduced || active || pad || sim.charging) wake();
  else last = undefined;
}

function fallback(message) {
  cancelAnimationFrame(frame);
  controls.abort();
  audio.dispose();
  if (dialog.open) dialog.close();
  city?.dispose();
  city = undefined;
  canvas.hidden = $('nav').hidden = $('#hud').hidden = true;
  document.body.classList.remove('playing');
  $('#fallback').hidden = false;
  $('#fallback').textContent = message;
  catalog.classList.remove('single');
  for (const item of stops) item.hidden = false;
  for (const b of catalog.querySelectorAll('button')) b.remove();
  $('#fallback').after(catalog);
}

function bind() {
  if (touch) {
    document.body.classList.add('tactile');
    bindStick();
    if (screen.orientation) listen(screen.orientation,'change',clearInput);
  }
  for (const stop of stops) {
    marker(stop);
    listen(stop.querySelector('summary'),'click',event => {
      event.preventDefault();
      panel('list','Project',stop);
    });
    const b = document.createElement('button');
    b.textContent = 'Park here';
    listen(b,'click',() => park(stop));
    stop.append(b);
  }
  listen($('#all'),'click',actions.KeyI);
  listen($('#circuit'),'click',()=>park(track));
  listen($('#city-return'),'click',()=>park(cityExit));
  for (const gate of gatePoints) {
    const dot=marker(gate);
    dot.setAttribute('fill','#fff');
    $('#gates').append(dot);
  }
  for (const option of document.querySelectorAll('#garage button')) {
    listen(option,'click',async () => {
      if (option.getAttribute('aria-pressed')==='true') return;
      const classic = option.id==='classic';
      const state = $('#vehicle-state');
      state.textContent = classic ? 'Loading Classic…' : '';
      option.disabled = true;
      try {
        await city.selectClassic(classic);
        $('#classic').setAttribute('aria-pressed',String(classic));
        $('#gt').setAttribute('aria-pressed',String(!classic));
        state.textContent = `${option.textContent} selected`;
        dirty = true;
        wake();
      } catch (error) {
        console.error('Vehicle:',error);
        state.textContent = 'Could not load Classic. Cóndor GT is still selected.';
      } finally {
        option.disabled = false;
        if (dialog.open && !$('#help').hidden) option.focus();
      }
    });
  }
  for (const trial of trials) {
    trial.marker = marker(trial);
    trial.button = document.createElement('button');
    trial.button.id = trial.id;
    $('#courses').append(trial.button);
    listen(trial.button,'click',() => park(trial));
  }
  marker(courtyard).setAttribute('fill','#ff5367');
  const patio = document.createElement('button');
  patio.textContent = 'Detour · Courtyard of Spirits';
  patio.id = courtyard.id;
  $('#courses').append(patio);
  listen(patio,'click',() => park(courtyard));
  listen($('#sound'),'click',() => {
    audio.toggle();
    dirty = true;
    wake();
  });
  for (const [selector,code] of Object.entries({
    '#guide':'KeyP','#projects':'KeyI','#browse':'KeyI','#route':'KeyM',
    '#trials':'KeyM','#hover':'KeyH','#reset':'KeyR','#action':'Enter','#rain':'KeyV'
  })) listen($(selector),'click',() => {
    actions[code]();
    if (!dialog.open) canvas.focus({preventScroll:true,focusVisible:false});
  });
  listen($('#close'),'click',resume);
  listen(dialog,'cancel',event => { event.preventDefault(); resume(); });
  listen(window,'keydown',event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.code;
    if (dialog.open) {
      if (key === 'KeyP' && !event.repeat) resume();
      if (key === 'KeyI' && !event.repeat) actions.KeyI();
      return;
    }
    if (event.target.matches('input[type="range"]') && key.startsWith('Arrow')) return;
    if ((key==='Enter' || key==='Space') && event.target.closest('a,button,summary')) return;
    if (!driveKeys.includes(key) && !Object.hasOwn(actions,key)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (driveKeys.includes(key)) {
      keys.add(key);
      canvas.focus({preventScroll:true,focusVisible:false});
    }
    actions[key]?.();
    wake();
  });
  listen(window,'keyup',event => { keys.delete(event.code); });
  for (const b of document.querySelectorAll('[data-key]')) {
    listen(b,'pointerdown',e => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,b.dataset.key);
      b.classList.add('held');
      if (b.dataset.key === 'Space') sim.jump();
      wake();
    });
    const release = e => {
      pointers.delete(e.pointerId);
      if (!down(b.dataset.key)) b.classList.remove('held');
    };
    for (const name of ['pointerup','pointercancel','lostpointercapture']) listen(b,name,release);
    listen(b,'contextmenu',e => e.preventDefault());
    listen(b,'click',e => {
      if (e.detail !== 0) return;
      if (b.dataset.key === 'Space') sim.jump();
      else {
        keys.add(b.dataset.key);
        setTimeout(() => keys.delete(b.dataset.key),280);
      }
      wake();
    });
  }
  function pause() {
    clearInput();
    if (!dialog.open) actions.KeyP();
    cancelAnimationFrame(frame);
    frame = undefined;
  }
  listen(window,'blur',pause);
  listen(window,'focus',wake);
  listen(document,'visibilitychange',() => document.hidden ? pause() : wake());
  listen(window,'gamepadconnected',wake);
  listen(window,'gamepaddisconnected',clearInput);
  let landscape = innerWidth>innerHeight;
  function resize() {
    const next = innerWidth>innerHeight;
    if (touch && next!==landscape) clearInput();
    landscape = next;
    city.resize();
    dirty = true;
    wake();
  }
  listen(window,'resize',resize);
  if (window.visualViewport) listen(window.visualViewport,'resize',resize);
  listen(document,'dragstart',event => {
    if (event.target.closest('#hud, header, #city, button, details > a, #title img')) event.preventDefault();
  });
  listen(document,'contextmenu',event => {
    if (touch && event.target.closest('#hud, header button, #city, dialog button, details > a')) event.preventDefault();
  });
  listen(motion,'change',() => { dirty = true; wake(); });
  listen(window,'pagehide',e => {
    if (e.persisted) pause();
    else {
      cancelAnimationFrame(frame);
      controls.abort();
      audio.dispose();
      city.dispose();
    }
  });
  listen(window,'pageshow',wake);
}

async function start() {
  const context = canvas.getContext('webgl2',{ alpha:false, antialias:true });
  if (!context) return fallback('WebGL 2 is unavailable. All ten projects are below.');
  const [{ createCity }] = await Promise.all([
    import('./city.js'),
    document.fonts.load('700 16px "Space Grotesk"')
  ]);
  if (context.isContextLost()) return fallback('Graphics interrupted. Reload to drive again.');
  canvas.hidden = false;
  city = createCity(canvas,context,sim,stops);
  listen(canvas,'webglcontextlost',() => fallback('Graphics interrupted. Reload to drive again.'));
  bind();
  $('#list').prepend(catalog);
  $('#fallback').hidden = true;
  $('nav').hidden = $('#hud').hidden = false;
  document.body.classList.add('playing');
  city.render(0,motion.matches,true,raining);
  hud();
  performance.mark('drive-ready');
  wake();
}
start().catch(error => {
  console.error('Cordillera Drive:',error);
  fallback('The 3D city could not load. Browse all ten projects below.');
});

// Read-only diagnostics for the browser checks. No shortcuts into the simulation.
export function telemetry() {
  return {
    ...sim.car, time: sim.time, zone: sim.nearby()?.id, won: [...sim.won], lit: sim.lit,
    goals: sim.goals, goalAge:sim.goalAge, raining, flames:city?.flames,
    lap:{running:sim.lap.running,next:sim.lap.next,laps:sim.lap.laps,best:sim.lap.best,wrong:sim.lap.wrong},
    hits: sim.bodies.filter(body => body.hit).length,
    calls: city?.info.render.calls, triangles: city?.info.render.triangles
  };
}
