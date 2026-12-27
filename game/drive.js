import { simulation, trials, courtyard, padOffset } from './physics.js';
import { sound } from './sound.js';
import { track, cityExit, gates, pointAt, launchGrid } from './circuit.js';
import { controller, glyphs } from './controller.js';
import { plaza, monument } from './plaza.js';
import {ascent,lookout,airport,exposure,escapeGates} from './west.js';

const $ = selector => document.querySelector(selector);
const canvas = $('#city'), catalog = $('#catalog'), dialog = $('dialog');
const video = $('video'), mediaStatus = $('#media-status span'), play = $('#play');
const driveLabel = canvas.getAttribute('aria-label');
const stops = [...catalog.querySelectorAll('details')].map(item => Object.assign(item, {
  x: Number(item.dataset.x), z: Number(item.dataset.z)
}));
const sim = simulation(stops);
const audio = sound($('#sound'));
let weather;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let raining=true, lastLaps=0, lastGate=-1, wasRacing, inspect=false, infernal=false;
const gatePoints=gates.map(pointAt);
const clock=$('#clock'), sector=$('#sector'), best=$('#best'), next=$('#next');
const carMarker=$('#car'), speedometer=$('#speed'), goal=$('#goal'), nearby=$('#nearby');
const bolt=$('#nitro'), charge=$('#charge'), directions=$('#directions');
let lastCharge=-1, guideTimer;
function showKeys() {
  clearTimeout(guideTimer);
  directions.hidden=device!=='keyboard';
  if (!directions.hidden) guideTimer=setTimeout(()=>{directions.hidden=true;},6500);
}
let markerX, markerZ, markerAngle, lastClock=-1;
function formatTime(seconds) {
  const ticks=Math.round(seconds*100);
  return `${Math.floor(ticks/6000)}:${((ticks%6000)/100).toFixed(2).padStart(5,'0')}`;
}
const input = {gas:0, turn:0, turbo:false, absolute:false, analog:false, heading:0};
const keys = new Set(), pointers = new Map();
const controls = new AbortController();
const listen = (target, type, fn, capture=false) => target.addEventListener(type, fn, { signal: controls.signal, capture });
let shiftReady=0;
const driveKeys = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyC','ShiftLeft','ShiftRight','Space'];
function down(a,b) {
  if (keys.has(a) || (b && keys.has(b))) return true;
  for (const value of pointers.values()) if (value===a || value===b) return true;
  return false;
}
let city, frame, last, lastDraw = 0, dirty = true, snap = true, lastZone, lastScore = -1;
let lastGoals=0, wasActive=false, tap;
const panels = [$('#help'), $('#courses'), $('#presentation'), $('#shortcuts')];
const closeButton=$('#close'), shortcuts=$('#shortcuts'), context=$('#context');
let parentButton;
const touch = navigator.maxTouchPoints > 0;
let device=touch ? 'touch' : 'keyboard';
const padReader=controller(type=>{
  if (type) setDevice(type);
  else if (document.body.dataset.pad) setDevice(touch ? 'touch' : 'keyboard');
},padAction);
const stick = $('#stick'), steer = $('#steer'), pedal = $('#pedal');
let stickId, center, gas = 0, turn = 0;

function setDevice(type) {
  if (device===type) return;
  device=type;
  document.body.dataset.input=type;
  showKeys();
  clearManual();
  if (type==='keyboard' || type==='touch') padReader.clear();
  input.absolute=false;
  glyphs(type);
  $('#pad-menu').hidden=!document.body.dataset.pad;
  document.body.classList.toggle('tactile',touch && !document.body.dataset.pad);
  if (dialog.open && type!=='touch' && (document.activeElement===dialog || !dialog.contains(document.activeElement))) {
    closeButton.focus();
  }
  dirty=true;
  wake();
}

function stickInput(x,y) {
  if (!sim.car.hover) y=0;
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
    const y = sim.car.hover ? (center.y-event.clientY)/center.radius : 0;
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

function clearManual() {
  keys.clear();
  if (touch && (stickId!==undefined || gas || turn)) releaseStick();
  for (const [id,key] of pointers) {
    const button = $(`[data-key="${key}"]`);
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
  }
  pointers.clear();
  for (const button of document.querySelectorAll('.held')) button.classList.remove('held');
}

function endDrag() {
  if (tap && canvas.hasPointerCapture(tap.id)) canvas.releasePointerCapture(tap.id);
  canvas.classList.remove('dragging');
  tap=null;
}

function follow() {
  if (!city.view.free && !tap) return;
  endDrag();
  city.view.follow();
  dirty=snap=true;
  wake();
}

function clearInput() {
  endDrag();
  clearManual();
  padReader.clear();
  input.absolute=false;
  input.gas=input.turn=0;
  input.turbo=input.drift=false;
  last = undefined;
}

function releaseVideo() {
  if (!video.hasAttribute('src')) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
  play.hidden=true;
  mediaStatus.textContent='';
}

function unavailable() {
  const focused=document.activeElement===video || document.activeElement===play;
  play.hidden=true;
  video.hidden=true;
  mediaStatus.textContent='Video unavailable. Open the project below.';
  if (focused) catalog.querySelector('details[open] a').focus();
}

function playVideo() {
  video.play().catch(error=>{
    if (error.name==='AbortError' || !video.hasAttribute('src')) return;
    if (error.name!=='NotAllowedError') return unavailable();
    play.hidden=false;
    if (device!=='touch') play.focus();
  });
}

function panel(which, title, stop, from) {
  if (inspect) viewArt(false);
  clearInput();
  audio.pause(true);
  parentButton=from;
  context.textContent='';
  for (const element of panels) element.hidden = element.id !== which;
  dialog.classList.toggle('map',which==='courses');
  dialog.classList.toggle('nested',Boolean(from));
  closeButton.title=from ? 'Back' : which==='courses' ? 'Close map' : 'Resume';
  closeButton.setAttribute('aria-label',closeButton.title);
  $('#mute-hint').hidden=!stop;
  $('#confirm').textContent=stop ? 'Play / pause' : 'Select';
  if (stop) {
    const icon=stop.querySelector('img').cloneNode();
    icon.src=icon.dataset.src;
    $('#title').replaceChildren(icon,stop.querySelector('summary').textContent);
  }
  else $('#title').textContent = title;
  if (stop) {
    for (const item of stops) {
      item.hidden = item!==stop;
      item.open = item === stop;
    }
    video.hidden=false;
    video.muted=true;
    video.src=stop.querySelector('.clip').href;
  }
  if (!dialog.open) dialog.showModal();
  if (stop) playVideo();
  dialog.scrollTop = 0;
  if (device==='touch') dialog.focus({preventScroll:true});
  else if (stop) video.focus({preventScroll:true});
  else closeButton.focus();
}

function back() {
  if (!parentButton) return resume();
  const from=parentButton;
  actions.KeyP();
  if (device!=='touch') from.focus();
}

function resume() {
  releaseVideo();
  dialog.close();
  audio.pause(false);
  clearInput();
  canvas.focus({ preventScroll: true, focusVisible: false });
  dirty = true;
  wake();
}

function park(zone) {
  follow();
  viewArt(false);
  sim.park(zone);
  syncMode();
  snap = dirty = true;
  resume();
  audio.cue(320,540);
}

function viewArt(active) {
  if (inspect===active) return;
  inspect=active;
  $('#art-back').hidden=!active;
  document.body.classList.toggle('inspecting',active);
  canvas.setAttribute('aria-label',active ? 'Bronze sculpture of Juan with two dogs and a motorcycle. Escape to return.' :
    driveLabel);
  canvas.focus({preventScroll:true,focusVisible:false});
  clearInput();
  audio.pause(active);
  dirty=snap=true;
  wake();
}

function restoreNight() {
  const refocus=document.activeElement===$('#restore');
  sim.world.restore();
  sim.cancelEscape();
  dirty=true;
  $('#restore').hidden=true;
  $('#escape').hidden=true;
  $('#rain').disabled=false;
  $('#rain').setAttribute('aria-pressed',String(raining));
  if (refocus) $('#rain').focus();
  wake();
}

function interact() {
  if (city.view.free) return;
  const zone = sim.interaction();
  if (!zone) return;
  if (zone===monument) viewArt(!inspect);
  else if (zone===plaza) { sim.sign.reset(); park(plaza); }
  else if (zone.goal) { sim.retry(zone); audio.cue(380,690); dirty=true; wake(); }
  else panel('presentation','',zone);
}

function syncMode() {
  const {hover}=sim.car;
  $('#hover').setAttribute('aria-pressed',String(hover));
  document.body.classList.toggle('road',!hover);
  pedal.hidden=!hover;
  stick.setAttribute('aria-label',hover ? 'Drive joystick' : 'Steering');
}

function toggle() {
  follow();
  clearInput();
  sim.car.hover = !sim.car.hover;
  audio.cue(sim.car.hover ? 120 : 440,sim.car.hover ? 440 : 120,.32);
  syncMode();
  dirty = true;
  wake();
}

function changeRain() {
  if (sim.world.active) return;
  raining=!raining;
  $('#rain').setAttribute('aria-pressed',String(raining));
  dirty=true;
  wake();
}

const actions = {
  KeyP: () => panel('help','Paused'), Escape: () => panel('help','Paused'),
  KeyM: () => panel('courses','Map'),
  Enter: interact, KeyE: interact, KeyH: toggle, KeyV:changeRain, Space: () => sim.jump(),
  KeyR: () => { follow(); clearInput(); sim.recover(); syncMode(); snap = dirty = true; wake(); }
};

const arrows=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
function padDirection(mask) {
  return mask&(1<<12) ? 0 : mask&(1<<13) ? 1 : mask&(1<<14) ? 2 : 3;
}

function navigate(direction,root=dialog) {
  const current=document.activeElement;
  if (root===dialog && !shortcuts.hidden) {
    dialog.scrollBy(0,direction%2 ? 88 : -88);
    return;
  }
  if (!root.contains(current) || current===root) {
    (root===dialog ? closeButton : root.querySelector('summary')).focus();
    return;
  }
  if (direction===1 && current.matches('details[open] > summary')) {
    current.parentElement.querySelector('a').focus();
    return;
  }
  const origin=current.getBoundingClientRect();
  const horizontal=direction>=2;
  const sign=direction%2 ? 1 : -1;
  let nearest, distance=Infinity;
  for (const item of root.querySelectorAll('button:enabled,video,a,summary')) {
    if (item===current || item.matches('details:not([open]) a')) continue;
    const r=item.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const dx=(r.left+r.right-origin.left-origin.right)/2;
    const dy=(r.top+r.bottom-origin.top-origin.bottom)/2;
    const ahead=sign*(horizontal ? dx : dy);
    if (ahead<1) continue;
    const offset=horizontal ? Math.abs(dy) : Math.abs(dx);
    const gap=offset-(horizontal ? r.height+origin.height : r.width+origin.width)/2;
    if (gap>0 && (horizontal || offset>ahead*2 && item!==closeButton)) continue;
    const cost=ahead+Math.max(0,gap)*4+(current===video || current.tagName==='SUMMARY' ? 0 : offset*.5);
    if (cost<distance-1) { nearest=item; distance=cost; }
  }
  nearest?.focus();
}

function padAction(mask) {
  if (navigator.userActivation?.hasBeenActive) audio.unlock();
  const pressed = i => mask & (1<<i);
  if (inspect && !pressed(9)) {
    if (pressed(0) || pressed(1)) viewArt(false);
    return;
  }
  if (pressed(9)) dialog.open ? resume() : actions.KeyP();
  else if (dialog.open) {
    if (pressed(1)) back();
    else if (pressed(0) && document.activeElement===video) video.paused ? playVideo() : video.pause();
    else if (pressed(2) && !video.hidden && video.hasAttribute('src')) video.muted=!video.muted;
    else if (pressed(0)) dialog.querySelector(':focus')?.click();
    else if (mask & 0xf000) {
      navigate(padDirection(mask));
    }
  } else {
    if (pressed(0)) interact();
    else if (pressed(2)) { follow(); sim.jump(); }
    else if (pressed(3)) toggle();
    else if (pressed(8)) actions.KeyR();
    else if (pressed(10)) changeRain();
    else if (pressed(11)) actions.KeyM();
  }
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

let westMap=false;
let wasEscaping=false, lastPortal=-1;
function lapHud() {
  const {car,lap,escape}=sim;
  const racing=car.x>52;
  const west=car.x<-56 || escape.active;
  const escaping=escape.active || escape.showingResult;
  if (wasRacing!==racing || westMap!==west || wasEscaping!==escaping) {
    wasEscaping=escaping;
    westMap=west;
    $('#map').setAttribute('viewBox',racing ? '31 -103 140 206' : west ? '-214 -55 184 158' : '-70 -74 126 148');
    $('#route').classList.toggle('racing',racing || escaping);
    $('#timing').hidden=!(racing || escaping);
    next.style.display = racing || escape.active ? '' : 'none';
    wasRacing=racing;
    dirty=true;
  }
  if (escaping) {
    lastGate=-1;
    if (escape.showingResult) {
      const duration=escape.finished-escape.start;
      const result=!escape.failed ? 'Escaped' : duration>12 ? 'Time up' : 'Off course';
      if (clock.textContent!==result) {
        clock.textContent=result;
        sector.textContent=escape.failed ? 'Retry in Pause' : formatTime(duration);
        best.textContent='';
        next.style.display='none';
        if (!escape.failed) audio.cue(392,784,.26,1175);
      }
      return;
    }
    const tick=Math.ceil(Math.max(0,12-(sim.time-escape.start))*10);
    const text=`${(tick/10).toFixed(1)} s`;
    if (clock.textContent!==text) clock.textContent=text;
    if (lastPortal!==escape.next || dirty) {
      if (escape.next!==lastPortal && escape.next) audio.cue(420,880,.18);
      lastPortal=escape.next;
      sector.textContent=`Escape ${escape.next+1}/${escapeGates.length}`;
      best.textContent='';
      next.setAttribute('cx',escapeGates[escape.next]);
      next.setAttribute('cy',0);
      next.style.display='';
    }
    return;
  }
  lastPortal=-1;
  if (!racing) { lastGate=-1; return; }
  const target=gatePoints[lap.next%gates.length];
  if (lap.laps!==lastLaps) {
    audio.cue(440,880,.31,1175);
    lastLaps=lap.laps;
  } else if (lap.next && lap.next!==lastGate) audio.cue(493,740,.135);
  if (lap.next!==lastGate) {
    next.setAttribute('cx',target.x);
    next.setAttribute('cy',target.z);
  }
  lastGate=lap.next;
  const elapsed=sim.time-lap.start;
  const finished=lap.laps && lap.running && elapsed<3 && lap.next===1 && lap.last>0;
  // The lap timer still samples every physics step. Only refresh its live digits at 20 Hz.
  const live=lap.running && !finished && !lap.wrong;
  if (!live || elapsed<lastClock || elapsed-lastClock>=.05) {
    const value=lap.wrong ? 'Wrong way' : !lap.running ? car.x<80 ? 'East pass' : car.x>130 ? 'Sky Run' : 'Start line'
      : finished ? `Lap ${formatTime(lap.last)}` : formatTime(elapsed);
    if (clock.textContent!==value) clock.textContent=value;
    lastClock=live ? elapsed : -1;
  }
  const destination=!lap.running ? '' : lap.next===gates.length ? 'Finish' : `Gate ${lap.next}/4`;
  const record=lap.landed && lap.speed && lap.next===3 ? `Trap ${lap.speed} km/h` : lap.best ? `Best ${formatTime(lap.best)}` : '';
  if (sector.textContent!==destination) sector.textContent=destination;
  if (best.textContent!==record) best.textContent=record;
}

function hud() {
  const { car, won } = sim;
  lapHud();
  const hideGoal=sim.goalAge>=1.55;
  if (goal.hidden!==hideGoal) goal.hidden=hideGoal;
  const scored=sim.goals!==lastGoals;
  if (scored) {
    lastGoals=sim.goals;
    audio.cue(392,1046,.28,1568);
    dirty = true;
  }
  const speed = String(Math.round(car.speed*3.6));
  if (speedometer.textContent!==speed) speedometer.textContent=speed;
  const x=Math.round(car.x*10), z=Math.round(car.z*10), angle=Math.round(car.angle*180/Math.PI);
  if (markerX!==x || markerZ!==z || markerAngle!==angle) {
    carMarker.setAttribute('transform',`translate(${x/10} ${z/10}) rotate(${angle})`);
    markerX=x; markerZ=z; markerAngle=angle;
  }
  const zone=inspect || city.view.free ? null : sim.interaction();
  if (lastZone===zone && lastScore===won.size && !dirty) return;
  if (!scored && lastScore >= 0 && won.size > lastScore) audio.cue(440,880,.36);
  else if (zone && zone!==lastZone) audio.cue(260,390);
  lastZone = zone;
  if (lastScore!==won.size) for (const t of trials) {
    t.button.classList.toggle('won',won.has(t.id));
    t.button.setAttribute('aria-label',won.has(t.id) ? `${t.name}, completed` : t.name);
    t.marker.setAttribute('fill',won.has(t.id)?'#80ffa2':'#ffdb5c');
  }
  lastScore=won.size;
  const label=!zone ? '' : zone===monument ? 'Sculpture' : zone===plaza ? 'Reset letters'
    : zone.goal ? `Reset ${zone.name}` : zone.querySelector('summary').textContent;
  nearby.hidden=!label;
  nearby.querySelector('span').textContent=label;
}

function wake() {
  if (!frame && city && !document.hidden) frame = requestAnimationFrame(loop);
}

function loop(now) {
  frame = undefined;
  if (document.hidden) return;
  const pad = padReader.poll(!sim.car.hover,dialog.open,now);
  if (dialog.open) {
    if (pad) wake();
    return;
  }
  if (inspect) {
    if (dirty) {
      city.render(0,true,true,weather,true);
      hud();
      dirty=snap=false;
    }
    if (pad) wake();
    return;
  }
  const car=sim.car;
  const padActive=Boolean(document.body.dataset.pad);
  const x=padActive ? pad?.x || 0 : turn, up=padActive ? pad?.up || 0 : gas;
  const trigger=padActive ? pad?.pedal || 0 : 0;
  const magnitude=Math.min(1,Math.hypot(x,up));
  input.analog=device!=='keyboard';
  input.absolute=car.hover && input.analog && (magnitude>0 || (!trigger && input.absolute));
  input.turbo=down('ShiftLeft','ShiftRight') || (padActive && pad?.turbo) || false;
  input.drift=down('KeyC') || (padActive && pad?.drift) || false;
  if ((city.view.free || tap?.drag) && (magnitude || trigger || input.turbo || input.drift)) {
    follow();
    city.render(0,motion.matches,true,weather);
  }
  if (input.absolute) {
    if (magnitude) input.heading=city.heading(x,up);
    input.gas=magnitude*(1+Math.min(0,trigger));
    input.turn=0;
  } else if (!car.hover && !padActive && (device==='touch' || down('Gas') || down('Brake'))) {
    input.gas=down('Brake') ? -1 : Number(down('Gas'));
    input.turn=x;
  } else if (input.analog) {
    input.gas=!car.hover && up<0 && trigger>=0 ? up : trigger || up;
    input.turn=x;
  } else {
    const reverse=down('KeyS','ArrowDown');
    input.gas=!car.hover && reverse ? -1 : Number(down('KeyW','ArrowUp'))-Number(reverse);
    input.turn=Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft'));
  }
  const launch=!car.hover && input.turbo && !car.empty && input.gas===0;
  const pendingShift=launch && device==='keyboard' && now<shiftReady;
  if (launch && !pendingShift) input.gas=1;
  const reduced = motion.matches;
  const dt = Math.min(.1, (now-(last ?? now))/1000);
  last = now;
  const falls=sim.flight.falls, rings=sim.flight.rings, landed=sim.flight.completed;
  sim.advance(dt,input);
  if (sim.flight.falls!==falls) {
    clearInput();
    snap=dirty=true;
    audio.cue(215,55,.45);
  } else if (sim.flight.completed!==landed) audio.cue(530,1040,.22,1410);
  else if (sim.flight.rings>rings) audio.cue(330+80*rings,680+110*rings,.14);
  const percent=Math.round(car.nitro*100);
  if (percent!==lastCharge || bolt.classList.contains('empty')!==Boolean(car.empty)) {
    lastCharge=percent;
    charge.style.transform=`scaleX(${percent/100})`;
    bolt.setAttribute('aria-label',`Nitro ${percent}%${car.empty ? ', release to rearm' : ''}`);
    bolt.classList.toggle('empty',Boolean(car.empty));
  }
  if (bolt.classList.contains('boosting')!==car.turbo) bolt.classList.toggle('boosting',car.turbo);
  if (sim.world.active!==infernal) {
    infernal=sim.world.active;
    $('#restore').hidden=!infernal;
    $('#escape').hidden=!infernal;
    $('#rain').disabled=infernal;
    $('#rain').setAttribute('aria-pressed',String(!infernal && raining));
    audio.cue(infernal?330:110,infernal?62:440,.65);
    dirty=true;
  }
  if (infernal && $('#escape').disabled!==sim.escape.active) $('#escape').disabled=sim.escape.active;
  const wet=raining && !sim.world.active;
  weather.update(sim.time,wet,infernal,reduced,audio);
  audio.update(car,weather.rain*(.14+.86*exposure(car.x,car.z)),input.gas);
  if (wasEscaping && !sim.escape.active && !sim.escape.showingResult) dirty=true;
  const active = input.gas || input.turn || car.speed > .02 || Math.abs(car.vy) > .02 ||
    Math.abs(car.yawRate) > .002 || Math.abs(car.pitchRate) > .002 ||
    Math.abs(car.fold-Number(car.hover)) > .005 || (car.hover && !car.contact) || (!car.hover && car.vy !== 0) ||
    sim.goalAge<1.55 || !goal.hidden || sim.lap.running || sim.escape.active || sim.world.changing ||
    sim.sign.moving || city.changing || tap?.drag || input.drift || car.drift>.005 || car.crossing ||
    sim.world.blend!==city.blend ||
    sim.bodies.some(b => Math.abs(b.vx)+Math.abs(b.vz) > .02);
  if (dirty || active || wasActive || (!reduced && now-lastDraw >= 1000/24)) {
    city.render(Math.min(.1,(now-lastDraw)/1000),reduced,snap,weather);
    lastDraw = now;
    if (active || dirty || wasActive) hud();
    snap = dirty = false;
  }
  wasActive=active;
  if (!reduced || active || pad || sim.charging || pendingShift || sim.escape.showingResult) wake();
  else last = undefined;
}

function fallback(message) {
  cancelAnimationFrame(frame);
  controls.abort();
  clearTimeout(guideTimer);
  audio.dispose();
  releaseVideo();
  if (dialog.open) dialog.close();
  city?.dispose();
  city = undefined;
  canvas.hidden = $('nav').hidden = $('#hud').hidden = true;
  nearby.hidden=true;
  document.body.classList.remove('playing','tactile','inspecting');
  $('#fallback').hidden = false;
  $('#fallback').textContent = message;
  catalog.classList.remove('single');
  for (const icon of catalog.querySelectorAll('img[data-src]')) icon.src=icon.dataset.src;
  for (const item of stops) item.hidden = item.open = false;
  catalog.hidden=false;
  $('#fallback').after(catalog);
  fallbackNavigation();
}

function fallbackNavigation() {
  function leave() {
    const item=document.activeElement.closest('details[open]');
    if (item) {
      item.open=false;
      item.querySelector('summary').focus();
    } else $('.home').focus();
  }
  const reader=controller(type=>glyphs(type),mask=>{
    const active=document.activeElement;
    if (mask&2) leave();
    else if (mask&1) {
      if (active.matches('a,summary')) active.click();
      else catalog.querySelector('summary').focus();
    } else if (mask&0xf000) navigate(padDirection(mask),$('main'));
  });
  let poll;
  function update(now) {
    poll=undefined;
    if (document.hasFocus() && reader.poll(false,true,now)) poll=requestAnimationFrame(update);
  }
  function scan() {
    reader.connect();
    if (!poll) poll=requestAnimationFrame(update);
  }
  window.addEventListener('gamepadconnected',scan);
  window.addEventListener('gamepaddisconnected',event=>reader.disconnect(event.gamepad.index));
  window.addEventListener('focus',scan);
  window.addEventListener('blur',reader.clear);
  window.addEventListener('keydown',event=>{
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    reader.clear();
    if (document.body.dataset.pad) glyphs(null);
    const index=arrows.indexOf(event.code);
    if (index>=0) {
      event.preventDefault();
      navigate(index,$('main'));
    } else if (event.code==='Escape') leave();
    else if (event.code==='Space' && event.target.closest('a')) {
      event.preventDefault();
      if (!event.repeat) event.target.closest('a').click();
    }
  });
  scan();
}

function bind() {
  document.body.dataset.input=device;
  showKeys();
  const ui='header, #hud, #city, dialog button, dialog summary, dialog a, #title';
  function blockControlGesture(event) {
    // A selection can start on a text node inside a button or a project description.
    const element=event.target instanceof Element ? event.target : event.target.parentElement;
    if (element?.closest(ui)) event.preventDefault();
  }
  for (const name of ['selectstart','dragstart','contextmenu']) listen(document,name,blockControlGesture);
  listen(document,'pointerdown',event=>{
    if (event.isTrusted && event.pointerType==='mouse') audio.unlock();
    endDrag();
    setDevice(event.pointerType==='touch' ? 'touch' : 'keyboard');
  },true);
  listen(document,'pointerup',event=>{ if (event.isTrusted) audio.unlock(); },true);
  listen(document,'click',event=>{
    if (event.detail && event.target.closest(ui) && document.activeElement?.matches('button,summary,a')) {
      document.activeElement.blur();
    }
  });
  if (touch) {
    document.body.classList.add('tactile');
    for (const hint of shortcuts.querySelectorAll('[data-icons]')) {
      hint.setAttribute('role','img');
      hint.setAttribute('aria-label',hint.textContent);
      hint.replaceChildren(...hint.dataset.icons.split(' ').map(key=>
        $(`:is(#${key},[data-key="${key}"]) svg`).cloneNode(true)));
    }
    bindStick();
    if (screen.orientation) listen(screen.orientation,'change',clearInput);
  }
  for (const stop of stops) marker(stop);
  for (const link of catalog.querySelectorAll('details a')) {
    link.target='_blank';
    link.rel='noopener';
    link.title=link.getAttribute('aria-label') || link.textContent;
    link.setAttribute('aria-label',link.title);
  }
  listen(dialog,'focusin',event=>{
    const el=event.target;
    context.textContent=el.closest('#options,#courses') ? el.title : '';
    if (video.hasAttribute('src')) $('#confirm').textContent=el===video ? 'Play / pause' : 'Select';
  });
  listen(play,'click',playVideo);
  listen(video,'playing',()=>{
    if (document.activeElement===play) video.focus();
    play.hidden=true;
    mediaStatus.textContent='';
  });
  listen(video,'error',()=>{
    if (video.error && video.hasAttribute('src')) unavailable();
  });
  function pick(event) {
    const {clientX:x,clientY:y}=event;
    const stop=sim.interaction();
    if (!city.view.free && stop && city.onCircle(stop,x,y)) return stop;
    if (event.pointerType==='mouse') return city.view.projectAt(x,y);
  }
  listen(canvas,'wheel',event=>{
    if (inspect || dialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    city.view.zoom(event.deltaY*(event.deltaMode===1 ? 16 : event.deltaMode===2 ? canvas.clientHeight : 1));
    dirty=true;
    wake();
  });
  listen(canvas,'pointerdown',event=>{
    if (inspect || dialog.open || event.button!==0 || !event.isPrimary || event.ctrlKey || event.metaKey) return;
    tap={stop:pick(event),id:event.pointerId,x:event.clientX,y:event.clientY,drag:false};
    canvas.setPointerCapture(tap.id);
  });
  listen(canvas,'pointermove',event=>{
    if (tap?.id!==event.pointerId) return;
    const dx=event.clientX-tap.x, dy=event.clientY-tap.y;
    if (!tap.drag && Math.hypot(dx,dy)<8) return;
    if (event.pointerType!=='mouse') return endDrag();
    tap.drag=true;
    tap.x=event.clientX;
    tap.y=event.clientY;
    canvas.classList.add('dragging');
    city.pan(dx,dy);
    dirty=true;
    wake();
  });
  for (const name of ['lostpointercapture','pointercancel']) listen(canvas,name,event=>{
    if (tap?.id===event.pointerId) endDrag();
  });
  listen(canvas,'pointerup',event=>{
    const start=tap;
    if (start?.id!==event.pointerId) return;
    endDrag();
    if (!start.stop || start.drag || Math.hypot(event.clientX-start.x,event.clientY-start.y)>=8 ||
        start.stop!==pick(event)) return;
    if (stops.includes(start.stop)) panel('presentation','',start.stop);
    else interact();
  });
  listen($('#bindings'),'click',event=>panel('shortcuts','Controls',null,event.currentTarget));
  listen($('#trials'),'click',event=>panel('courses','Map',null,event.currentTarget));
  listen($('#circuit'),'click',()=>park(track));
  for (const place of [ascent,lookout,airport]) listen($(`#${place.id}`),'click',()=>park(place));
  listen($('#sky-run'),'click',()=>park(launchGrid));
  listen($('#plaza'),'click',()=>park(plaza));
  listen($('#rebuild'),'click',()=>{sim.sign.reset();park(plaza);});
  listen($('#monument'),'click',()=>{park(monument);viewArt(true);});
  listen($('#art-back'),'click',()=>viewArt(false));
  listen($('#restore'),'click',restoreNight);
  listen($('#escape'),'click',()=>{
    if (!sim.world.active || sim.escape.active) return;
    follow();
    sim.startEscape();
    syncMode();
    snap=dirty=true;
    resume();
    audio.cue(170,670,.32);
  });
  listen($('#hover'),'pointerup',event=>{
    if (event.pointerType==='touch' && !event.isPrimary) toggle();
  });
  marker(monument).setAttribute('fill','#54ffcc');
  listen($('#city-return'),'click',()=>park(cityExit));
  for (const gate of gatePoints) {
    const dot=marker(gate);
    dot.setAttribute('fill','#fff');
    $('#gates').append(dot);
  }
  for (const option of document.querySelectorAll('#garage button')) {
    listen(option,'click',async () => {
      if (option.getAttribute('aria-pressed')==='true') return;
      if (option.getAttribute('aria-busy')==='true') return;
      const classic = option.id==='classic';
      const state = $('#vehicle-state');
      state.textContent = classic ? 'Loading Classic…' : '';
      option.setAttribute('aria-busy','true');
      try {
        await city.selectClassic(classic);
        $('#classic').setAttribute('aria-pressed',String(classic));
        $('#gt').setAttribute('aria-pressed',String(!classic));
        state.textContent = '';
        dirty = true;
        wake();
      } catch (error) {
        console.error('Vehicle:',error);
        state.textContent = 'Could not load Classic. Cóndor GT is still selected.';
      } finally {
        option.removeAttribute('aria-busy');
      }
    });
  }
  for (const trial of trials) {
    trial.marker = marker(trial);
    marker({x:trial.x,z:trial.z+padOffset}).setAttribute('r',1.7);
    trial.button = $(`#${trial.id}`);
    listen(trial.button,'click',() => park(trial));
  }
  marker(courtyard).setAttribute('fill','#ff5367');
  listen($('#courtyard'),'click',() => park(courtyard));
  listen($('#sound'),'click',() => {
    audio.toggle();
    dirty = true;
    wake();
  });
  for (const [selector,code] of Object.entries({
    '#guide':'KeyP','#route':'KeyM',
    '#hover':'KeyH','#reset':'KeyR','#rain':'KeyV'
  })) listen($(selector),'click',() => {
    actions[code]();
    if (!dialog.open && device!=='touch') canvas.focus({preventScroll:true});
  });
  listen(closeButton,'click',back);
  listen(dialog,'cancel',event => { event.preventDefault(); back(); });
  listen(window,'keydown',event => {
    const key = event.code;
    const shortcut=event.ctrlKey || event.altKey || event.metaKey;
    if (shortcut || (!driveKeys.includes(key) && key!=='Enter' && key!=='KeyE')) {
      keys.delete('ShiftLeft');
      keys.delete('ShiftRight');
    }
    if (shortcut) return;
    if (event.isTrusted && !event.repeat) audio.unlock();
    if (event.repeat && key==='Enter' && heldVisit) {
      event.preventDefault();
      return;
    }
    setDevice('keyboard');
    if (inspect && (key==='Escape' || key==='KeyE')) {
      event.preventDefault();
      if (!event.repeat) viewArt(false);
      return;
    }
    if (inspect && !['KeyP','KeyM'].includes(key)) return;
    if (dialog.open) {
      if (event.defaultPrevented || event.target===video) return;
      if (key==='Tab') {
        const items=[...dialog.querySelectorAll('button:enabled,a,video')].filter(item=>item.getClientRects().length);
        if (event.shiftKey ? event.target===items[0] : event.target===items.at(-1)) {
          event.preventDefault();
          items[event.shiftKey ? items.length-1 : 0].focus();
        }
        return;
      }
      const direction=arrows.indexOf(key);
      if (direction>=0) {
        event.preventDefault();
        navigate(direction);
      } else if (key==='KeyM' && !video.hidden && video.hasAttribute('src') && !event.repeat) {
        video.muted=!video.muted;
      } else if (key==='KeyP' && !event.repeat) resume();
      else if (key==='Space' && event.target.closest('a')) {
        event.preventDefault();
        if (!event.repeat) event.target.closest('a').click();
      } else if (event.repeat && (key==='Enter' || key==='Escape')) event.preventDefault();
      return;
    }
    if (key==='Tab') clearInput();
    if (event.target.closest('a,button') && arrows.includes(key)) return;
    if (key==='ShiftLeft' || key==='ShiftRight') {
      if (event.repeat || (event.target!==canvas && event.target!==document.body)) return;
      if (!down('ShiftLeft','ShiftRight')) shiftReady=performance.now()+150;
      keys.add(key);
      wake();
      return;
    }
    if (event.target.matches('input[type="range"]') && key.startsWith('Arrow')) return;
    if ((key==='Enter' || key==='Space') && event.target.closest('a,button,summary')) return;
    if (!driveKeys.includes(key) && !Object.hasOwn(actions,key)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (driveKeys.includes(key)) {
      follow();
      keys.add(key);
      canvas.focus({preventScroll:true,focusVisible:false});
    }
    if (key==='Enter') heldVisit=true;
    actions[key]?.();
    wake();
  });
  let heldVisit=false;
  listen(window,'keyup',event => {
    if (event.code==='Enter') heldVisit=false;
    keys.delete(event.code);
  });
  for (const b of document.querySelectorAll('[data-key]')) {
    listen(b,'pointerdown',e => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,b.dataset.key);
      b.classList.add('held');
      follow();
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
      follow();
      if (b.dataset.key === 'Space') sim.jump();
      else {
        const key=b.dataset.key;
        keys.add(key);
        setTimeout(() => keys.delete(key),280);
      }
      wake();
    });
  }
  function pause() {
    heldVisit=false;
    if (video.hasAttribute('src')) video.pause();
    clearInput();
    if (!dialog.open) actions.KeyP();
    cancelAnimationFrame(frame);
    frame = undefined;
  }
  listen(window,'blur',pause);
  listen(window,'focus',wake);
  listen(document,'visibilitychange',() => document.hidden ? pause() : wake());
  listen(window,'gamepadconnected',()=>{ padReader.connect(); wake(); });
  listen(window,'gamepaddisconnected',event=>{
    padReader.disconnect(event.gamepad.index);
    wake();
  });
  let landscape = innerWidth>innerHeight;
  function resize() {
    endDrag();
    const next = innerWidth>innerHeight;
    if (touch && next!==landscape) clearInput();
    landscape = next;
    city.resize();
    dirty = true;
    wake();
  }
  listen(window,'resize',resize);
  if (window.visualViewport) listen(window.visualViewport,'resize',resize);
  listen(motion,'change',() => { dirty = true; wake(); });
  listen(window,'pagehide',e => {
    if (e.persisted) pause();
    else {
      releaseVideo();
      clearTimeout(guideTimer);
      cancelAnimationFrame(frame);
      controls.abort();
      audio.dispose();
      city.dispose();
    }
  });
  listen(window,'pageshow',wake);
}

async function start() {
  catalog.hidden=true;
  const context = canvas.getContext('webgl2',{ alpha:false, antialias:true });
  if (!context) return fallback('WebGL 2 is unavailable. Explore the five apps below.');
  const [{createCity},{storm}] = await Promise.all([
    import('./city.js'),
    import('./effects.js'),
    document.fonts.load('700 16px "Space Grotesk"')
  ]);
  if (context.isContextLost()) return fallback('Graphics interrupted. Reload to drive again.');
  canvas.hidden = false;
  city = createCity(canvas,context,sim,stops);
  listen(canvas,'webglcontextlost',() => fallback('Graphics interrupted. Reload to drive again.'));
  bind();
  catalog.classList.add('single');
  $('#presentation').append(catalog);
  catalog.hidden=false;
  $('#fallback').hidden = true;
  $('nav').hidden = $('#hud').hidden = false;
  document.body.classList.add('playing');
  weather=storm();
  weather.update(0,raining,false,motion.matches,audio);
  city.render(0,motion.matches,true,weather);
  hud();
  performance.mark('drive-ready');
  wake();
}
start().catch(error => {
  console.error('Cordillera Drive:',error);
  fallback('The 3D city could not load. Explore the five apps below.');
});

// Read-only diagnostics for the browser checks. No shortcuts into the simulation.
export function telemetry() {
  const zone=sim.nearby(), active=sim.interaction();
  return {
    ...sim.car, time: sim.time, localTime:sim.localTime, life:city?.life, escape:{...sim.escape},zone: zone?.id, won: [...sim.won],
    device, absolute:input.absolute, heading:input.heading, throttle:input.gas,
    motion:city?.project(sim.car.vx*.02,sim.car.vz*.02),
    circle:!snap && !inspect && active ? city?.circlePoint(active) : undefined, retries:sim.retries,
    roof:!snap && !inspect && zone ? city?.circlePoint() : undefined,
    east:city?.project(.01,0), south:city?.project(0,.01),
    nose:city?.project(Math.sin(sim.car.angle),-Math.cos(sim.car.angle)),
    goals: sim.goals, goalAge:sim.goalAge, raining:raining && !sim.world.active, flames:city?.flames,marks:city?.marks,
    inspect, infernal:sim.world.active, blend:sim.world.blend, dwell:sim.world.dwell,
    letters:sim.sign.pieces.filter(b=>b.hit).length,
    lap:{running:sim.lap.running,next:sim.lap.next,laps:sim.lap.laps,best:sim.lap.best,wrong:sim.lap.wrong},
    hits: sim.bodies.filter(body => body.hit).length,
    camera:city?.view.info,opacity:city?.visibility,flight:{rings:sim.flight.rings,falls:sim.flight.falls,completed:sim.flight.completed},
    storm:weather && {rain:weather.rain,bolt:weather.bolt,strikes:weather.strikes,thunder:weather.thunder},
    calls: city?.info.render.calls, triangles: city?.info.render.triangles
  };
}
