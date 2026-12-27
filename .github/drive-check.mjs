import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const url = 'http://127.0.0.1:8080/studio/game/';
const suite = process.argv[2];
const out = 'drive-screens';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const errors = [];
const metrics = { sha: process.env.GITHUB_SHA, chrome: browser.version() };
const slugs = ['stolas','superior','amon','deck','agent'];
let media;
let page;
const state = () => page.evaluate(() => window.readDrive());
const wait = fn => page.waitForFunction(fn);
const shot = name => page.screenshot({ path: `${out}/${name}.png`, scale: 'css' });
const press = key => page.keyboard.press(key);
const click = selector => page.locator(selector).click();

async function open(width, height, options = {}, mode = 'drive') {
  page = await browser.newPage({ viewport: { width, height }, colorScheme: 'dark', ...options });
  media=[];
  page.on('request',request=>{
    if (request.resourceType()==='media' || request.url().includes('/media/')) media.push(request.url());
  });
  page.setDefaultTimeout(25000);
  page.on('pageerror', error => { console.error(error.stack); errors.push(error.message); });
  page.on('console', message => {
    if (message.type() === 'error') {
      console.error(message.text());
      errors.push(message.text());
    }
  });
  page.on('response', response => {
    const comparison=suite==='storm' && /^http:\/\/127\.0\.0\.1:8080\/baseline\/game\/(physics|plaza|circuit)\.js$/.test(response.url());
    if (response.status() >= 400 || (!comparison && !response.url().startsWith('http://127.0.0.1:8080/studio/'))) errors.push(response.url());
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:1}});
  if (mode==='drive') await page.addInitScript(() => {
    window.voices = [];
    window.noise = [];
    const buffer = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function() {
      const node=buffer.call(this);
      window.noise.push(node);
      return node;
    };
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function() {
      const voice = create.call(this);
      window.voices.push(voice);
      return voice;
    };
  });
  if (mode === 'fallback') await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      return type.startsWith('webgl') ? null : get.call(this,type,...args);
    };
  });
  await page.goto(url);
  assert.equal(await page.title(),'┄┄ 🚗 Juan Mejía');
  assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),'road.svg');
  await page.evaluate(() => document.fonts.ready);
  assert.deepEqual(await page.locator('details').evaluateAll(nodes => nodes.map(n => n.id)), slugs);
  assert.doesNotMatch(await page.content(), /WebJuan|PortfolioGame|\bUnity\b|Portfolio Game/i);
  assert.equal(await page.locator('#projects,#browse,#all').count(),0);
  if (mode === 'drive') {
    await page.locator('#route').waitFor();
    await page.evaluate(async () => { window.readDrive = (await import('./drive.js')).telemetry; });
    await wait(() => window.readDrive().calls > 0);
    assert(await page.locator('#catalog').isHidden());
    assert.equal(await page.locator('#route').evaluate(el=>el.textContent.trim()),'');
    assert.equal(await page.locator('#score,#expand,#screen-state,#records').count(),0);
  }
  assert.deepEqual(media,[]);
  return cdp;
}

async function access(name) {
  await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const findings = await page.evaluate(async () => (await axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] }
  })).violations);
  writeFileSync(`${out}/${name}-axe.json`,JSON.stringify(findings,null,2));
  for (const f of findings) errors.push(`${name} ${f.id}: ${f.nodes.map(n=>n.target).join('; ')}`);
}

async function reflow() {
  assert(await page.evaluate(() => [document.documentElement,...document.querySelectorAll('dialog[open], #catalog')]
    .every(el => el.scrollWidth <= el.clientWidth+1)), 'Horizontal overflow');
}

async function captureScene(name) {
  const image = PNG.sync.read(await shot(name));
  const sample = await state();
  const sizes = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      css: [innerWidth,innerHeight], dpr: devicePixelRatio,
      buffer: [gl.drawingBufferWidth,gl.drawingBufferHeight],
      gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      readyMs: Math.round(performance.getEntriesByName('drive-ready')[0].startTime),
      carBytes: performance.getEntriesByType('resource')
        .filter(r => /\/(delorean\.bin|delorean\.webp|emission\.webp)$/.test(r.name))
        .reduce((sum,r) => sum+r.encodedBodySize,0),
      bytes: [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
        .reduce((sum,r) => sum+r.encodedBodySize,0)
    };
  });
  metrics[name] = { ...sizes, calls: sample.calls, triangles: sample.triangles };
  console.log(name,metrics[name]);
  assert.match(sizes.gpu,/SwiftShader/i);
  assert.equal(sizes.carBytes,0,'Classic assets must wait for selection');
  assert(sizes.bytes > 643000 && sizes.bytes < 1050000 && sample.calls < 180);
  assert(sizes.buffer[0]*sizes.buffer[1] <= 2200000);
  checkCoupe(image,name);
  if (name==='arrival' || name==='phone') {
    const isolate = await page.addStyleTag({content:'header,#hud,.playing main::after{visibility:hidden}'});
    const {data,width,height} = PNG.sync.read(await shot(`${name}-webgl`));
    await isolate.evaluate(style=>style.remove());
    let cyan=0, pink=0, night=0;
    // Exclude the HUD and leave both the warm city lights and steel free to vary.
    for (let y=Math.floor(.26*height);y<.78*height;y++) {
      for (let x=Math.floor(.1*width);x<.9*width;x++) {
        const i = (y*width+x)*4;
        const r=data[i],g=data[i+1],b=data[i+2];
        if (b>175 && g>155 && r<105) cyan++;
        if (r>155 && b>85 && g<95) pink++;
        if (r<40 && g<55 && b<94) night++;
      }
    }
    metrics[name].neon = {cyan,pink,night};
    console.log(name,'neon',metrics[name].neon);
    const area = width*height;
    assert(cyan>area*.001 && pink>area*.0008 && night>area*.09, `Missing night lighting: ${name}`);
  }
}

async function closeUp(name) {
  const style = await page.addStyleTag({content:'#hud{visibility:hidden}'});
  await page.screenshot({path:`${out}/${name}.png`,clip:{x:286,y:404,width:830,height:490}});
  await style.evaluate(el=>el.remove());
}

async function touchLayout() {
  const problems = await page.evaluate(() => {
    const controls = [...document.querySelectorAll('header a,nav button,#hud button,#stick,#timing')]
      .filter(el => el.getClientRects().length);
    const issues=[];
    for (const [i,element] of controls.entries()) {
      const r=element.getBoundingClientRect();
      if (r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight ||
          (element.id!=='timing' && (r.width<44 || r.height<44))) issues.push(element.outerHTML.slice(0,90));
      for (const b of controls.slice(i+1)) {
        const s=b.getBoundingClientRect();
        if (s.left<r.right && s.right>r.left && s.top<r.bottom && s.bottom>r.top) {
          issues.push(`${element.id||element.textContent} overlaps ${b.id||b.textContent}`);
        }
      }
    }
    return issues;
  });
  assert.deepEqual(problems,[]);
}

async function stickDrive(cdp,name) {
  await touchLayout();
  const r=await page.locator('#stick').boundingBox();
  const turbo=await page.locator('#nitro').boundingBox();
  const jump=await page.locator('[data-key="Space"]').boundingBox();
  const thumb=(x,y) => ({id:1,x:r.x+r.width*(.5+x*.3),y:r.y+r.height*(.5-y*.3)});
  const button=(box,id) => ({id,x:box.x+box.width/2,y:box.y+box.height/2});
  const send=(type,...touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const neutral=() => wait(() => !document.querySelector('.held') &&
    ['steer','pedal'].every(key=>document.getElementById(key).valueAsNumber===0) && !window.readDrive().turbo);
  await send('touchStart',thumb(.04,.04));
  await wait(() => document.querySelector('#stick.held') && document.querySelector('#pedal').valueAsNumber===0);
  await send('touchMove',thumb(-.35,.52));
  await wait(() => {
    const y=document.querySelector('#pedal').valueAsNumber;
    return y>30 && y<60 && document.querySelector('#steer').valueAsNumber<0;
  });
  await send('touchMove',thumb(-1.3,1.75));
  await send('touchStart',thumb(-1.3,1.75),button(turbo,2));
  await wait(() => window.readDrive().turbo && window.readDrive().angle<-.18 && window.readDrive().speed>2);
  const magnitude=await page.evaluate(() => Math.hypot(...['steer','pedal'].map(key=>document.getElementById(key).valueAsNumber)));
  assert(Math.abs(magnitude-100)<1);
  await shot(name);
  await send('touchStart',thumb(-1.3,1.75),button(turbo,2),button(jump,3));
  await wait(() => window.readDrive().y>2.5 && window.readDrive().turbo);
  await send('touchCancel');
  await neutral();
  await page.locator('#reset').tap();
  await send('touchStart',thumb(.75,0));
  await wait(() => window.readDrive().angle>.06);
  await send('touchEnd');
  await neutral();
  await page.locator('#reset').tap();
  await page.locator('#hover').tap();
  await wait(()=>window.readDrive().wheelContact);
  await touchLayout();
  const rail=await page.locator('#stick').boundingBox();
  const right={id:1,x:rail.x+.8*rail.width,y:rail.y+.35*rail.height};
  const gas=button(await page.locator('[data-key="Gas"]').boundingBox(),2);
  const brake=button(await page.locator('[data-key="Brake"]').boundingBox(),3);
  const boost=button(await page.locator('#nitro').boundingBox(),4);
  await send('touchStart',right);
  await wait(()=>document.querySelector('#steer').valueAsNumber>60);
  assert.equal((await state()).speed,0);
  await send('touchStart',right,gas);
  await wait(()=>window.readDrive().angle>.07 && window.readDrive().vz<0);
  const drift=button(await page.locator('[data-key="KeyC"]').boundingBox(),5);
  await send('touchStart',right,gas,drift);
  await wait(()=>window.readDrive().drift>.4 && !window.readDrive().jumping);
  await shot(`${name}-steer`);
  await send('touchEnd');
  await page.locator('#reset').tap();
  await page.locator('#hover').tap();
  await wait(()=>window.readDrive().wheelContact);
  await send('touchStart',boost);
  await wait(()=>window.readDrive().turbo && window.readDrive().speed>10);
  await send('touchStart',boost,brake);
  await wait(()=>!window.readDrive().turbo && window.readDrive().brake && window.readDrive().throttle<0);
  await wait(()=>{
    const car=window.readDrive();
    return car.brake && car.vx*Math.sin(car.angle)-car.vz*Math.cos(car.angle)<-1;
  });
  await send('touchStart',boost,brake,button(await page.locator('#hover').boundingBox(),5));
  await send('touchEnd');
  await wait(()=>window.readDrive().hover && !window.readDrive().turbo && window.readDrive().throttle===0);
  await neutral();
  await page.locator('#reset').tap();
}

function checkCoupe(image,name) {
  let silver = 0;
  for (let y = Math.floor(image.height*.35); y < image.height*.78; y++) {
    for (let x = Math.floor(image.width*.24); x < image.width*.76; x++) {
      const i = 4*(y*image.width+x);
      const [r,g,b] = image.data.subarray(i,i+3);
      if (Math.min(r,g,b)>135 && Math.max(r,g,b)-Math.min(r,g,b)<55) silver++;
    }
  }
  assert(silver>image.width*image.height*.002,`Missing silver bodywork at ${name}`);
}

async function suspension() {
  const runs = await page.evaluate(async () => {
    const {simulation,trials,rideHeight,padOffset} = await import('./physics.js');
    const idle = {gas:0,turn:0,turbo:false};
    const forward = {gas:1,turn:0,turbo:true};
    return [30,60,90,144].map(hz => {
      const sim = simulation([]);
      const {car} = sim;
      function run(seconds,input=idle) {
        for (let i=0;i<Math.round(hz*seconds);i++) sim.advance(1/hz,input);
      }
      run(2);
      const rest = car.y;
      sim.jump();
      run(.5);
      const vy = car.vy;
      sim.jump();
      const blockedJump = car.vy === vy;
      let highest = car.y, blockedThrust = false;
      for (let i=0;i<hz;i++) {
        const air = !car.grounded;
        sim.advance(1/hz,air ? forward : idle);
        highest = Math.max(highest,car.y);
        if (air && car.speed===0 && !car.turbo) blockedThrust = true;
      }
      run(3.5);
      const settled = car.y;
      sim.jump();
      const recharged = car.vy>8;
      sim.park(trials[2]);
      car.x += 3.8;
      car.z = trials[2].z+1;
      run(2);
      const bank = car.roll, incline = car.pitch, supports = car.contact;
      sim.park(trials[2]);
      run(.6,forward);
      const ascent = {y:car.y,z:car.z,pitch:car.pitch};
      sim.park(trials[2]);
      const reset = car.z===trials[2].z+padOffset && car.speed===0 && !sim.won.has('ramp');
      run(1.5,forward);
      const ramp = {x:car.x,y:car.y,z:car.z,v:car.speed,complete:sim.won.has('ramp')};
      run(5);
      const landed = car.y;
      sim.park();
      run(1,{gas:1,turn:.6,turbo:false});
      const turn = {x:car.x,z:car.z,angle:car.angle};
      return {hz,rideHeight,rest,highest,settled,blockedJump,blockedThrust,recharged,bank,incline,supports,ascent,reset,ramp,landed,turn};
    });
  });
  metrics.suspension = runs;
  console.log('Fixed step',runs);
  for (const r of runs) {
    assert(Math.abs(r.rest-1.6076)<.002 && Math.abs(r.settled-r.rest)<.04);
    assert(r.blockedJump && r.recharged && r.highest>5 && r.blockedThrust);
    assert(Math.abs(r.bank)>.05 && r.incline>.04 && r.supports>0);
    assert(r.reset && r.ascent.pitch>0 && r.ramp.complete && Math.abs(r.landed-r.rest)<.05);
    assert(r.turn.angle>0 && r.turn.x>0);
    for (const key of ['ramp','turn']) assert.deepEqual(r[key],runs[0][key]);
  }
}

async function transitionChecks() {
  const stats=await page.evaluate(async()=>{
    const {simulation,ground,rideHeight,trials}=await import('./physics.js');
    const sim=simulation([]);
    const {car}=sim;
    const idle={gas:0,turn:0,turbo:false};
    function ticks(count,input=idle) {
      for (let i=0;i<count;i++) sim.advance(1/90,input);
    }
    ticks(55,{gas:1,turn:.66,turbo:false});
    const cruise={speed:car.speed,bank:car.roll,trim:car.y-rideHeight};
    car.hover=false;
    ticks(1);
    const coasting=car.speed;
    ticks(25);
    const descending=car.fold;
    car.hover=true;
    ticks(10);
    const rising=car.fold;
    ticks(120);
    sim.jump();
    ticks(20);
    car.hover=false;
    ticks(32);
    const flight={fold:car.fold,height:car.y,wheels:car.wheelContact};
    ticks(240);
    const landed=car.wheelContact && car.y===0 && car.fold===0;
    sim.park(trials[2]);
    car.z=30;
    ticks(160);
    car.hover=false;
    ticks(160);
    const slope={pitch:car.pitch,clearance:car.y-ground(car.x,car.z)};
    car.hover=true;
    ticks(180);
    slope.hover=car.y-ground(car.x,car.z);
    return {cruise,coasting,descending,rising,flight,landed,slope};
  });
  metrics.transition=stats;
  console.log('Changing drive mode',stats);
  assert(stats.cruise.speed>8 && Math.abs(stats.cruise.bank)>.005 && stats.cruise.trim>.02);
  assert(stats.coasting>.94*stats.cruise.speed && stats.descending>.3 && stats.descending<.7);
  assert(stats.rising>stats.descending && stats.rising<1);
  assert(!stats.flight.wheels && stats.flight.height>4 && stats.flight.fold>0 && stats.flight.fold<1 && stats.landed);
  assert(stats.slope.pitch>.2 && stats.slope.clearance===0 && stats.slope.hover>1);
}

async function goalLine() {
  const counts = await page.evaluate(async () => {
    const {simulation,trials} = await import('./physics.js');
    const sim = simulation([]);
    const ball = sim.bodies.find(b => b.zone===trials[1]);
    const line = ball.zone.z-9;
    function kick(offset,z,vz) {
      Object.assign(ball,{x:ball.zone.x+offset,z:line+z,vx:0,vz,hit:true});
      sim.advance(1/90,{gas:0,turn:0,turbo:false});
      return sim.goals;
    }
    return [kick(4.3,.1,-20),kick(0,-.2,-15),kick(0,-.1,20),kick(3.9,.1,-20),kick(0,-.4,-15)];
  });
  assert.deepEqual(counts,[0,0,0,1,1],'Only an inbound crossing between the posts scores');
}

async function circuitChecks() {
  const result = await page.evaluate(async () => {
    const {simulation} = await import('./physics.js');
    const {pointAt,distanceAt,track,lapTimer,length,offsetAt} = await import('./circuit.js');
    const runs = [];
    for (const hover of [false,true]) {
      const sim=simulation([]);
      sim.park(track);
      const {car,lap}=sim;
      car.hover=hover;
      sim.advance(.1,{gas:0,turn:0});
      let high=0, drift=0;
      // Aim ten metres ahead. Only steer and accelerate; never set the pose.
      for (let i=0;i<60*90 && lap.laps<2;i++) {
        const target=pointAt(distanceAt(car.x,car.z)+10);
        const error=Math.atan2(target.x-car.x,car.z-target.z)-car.angle;
        const correction=Math.atan2(Math.sin(error),Math.cos(error))-.22*car.yawRate;
        sim.advance(1/60,{gas:.62,turn:Math.max(-1,Math.min(1,correction*2)),turbo:false});
        high=Math.max(high,car.y);
        drift=Math.max(drift,Math.abs(offsetAt(car.x,car.z)));
      }
      const run={hover,laps:lap.laps,best:lap.best,last:lap.last,trap:lap.record,high,drift,falls:sim.flight.falls,completed:sim.flight.completed};
      sim.recover();
      run.reset=!lap.running && lap.best===run.best && car.x===track.x && car.z===track.z;
      runs.push(run);
    }
    const invalid=lapTimer();
    let time=0;
    const sample=d=>invalid.update({...pointAt(d),speed:18},time+=.02);
    for (let d=12;d>-length-12;d-=.4) sample(d);
    const reverse=invalid.wrong && !invalid.running && invalid.laps===0;
    invalid.reset();
    for (let d=-3;d<12;d+=.4) sample(d);
    const begun=invalid.running;
    for (let d=length*.45;d<length+3;d+=.4) sample(d);
    const skipped=invalid.laps===0;
    invalid.update({x:123,z:0},time);
    const shortcut=!invalid.running && invalid.next===0;
    const sim=simulation([]);
    sim.park(track);
    sim.car.angle=-Math.PI/2;
    for (let i=0;i<160;i++) sim.advance(1/60,{gas:1,turn:0});
    const city=sim.car.x<52;
    sim.car.angle=Math.PI/2;
    for (let i=0;i<230;i++) sim.advance(1/60,{gas:1,turn:0});
    return {runs,reverse,begun,skipped,shortcut,city,returnX:sim.car.x};
  });
  console.log('Circuit',result);
  metrics.circuit=result;
  for (const lap of result.runs) {
    assert.equal(lap.laps,2);
    assert(lap.completed>=2 && !lap.falls);
    assert(lap.best>10 && lap.best<=lap.last && lap.trap>30 && lap.high>=8 && lap.drift<=8.01 && lap.reset);
  }
  assert(result.reverse && result.begun && result.skipped && result.shortcut);
  assert(result.city && result.returnX>80 && result.returnX<=96.01);
}

async function drivePass() {
  await press('m');
  await shot('map');
  await click('#circuit');
  await page.locator('#timing').waitFor();
  assert.equal(await page.locator('#route').evaluate(el=>el.textContent.trim()),'');
  await shot('start-line');
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().lap.running);
  assert.equal((await state()).flames,0);
  await shot('hover-boost');
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await press('r');
  await press('h');
  await wait(()=>window.readDrive().wheelContact);
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().flames>30 && window.readDrive().lap.running);
  await shot('tire-fire');
  await page.keyboard.down('d');
  await wait(()=>window.readDrive().angle>.33);
  await page.keyboard.up('d');
  await shot('curve-fire');
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await press('r');
  await press('h');
  await wait(()=>window.readDrive().wheelContact && window.readDrive().nitro>.35);
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().wheelContact && window.readDrive().flames>30);
  const beforeJump=await state();
  assert(beforeJump.wheelContact && beforeJump.flames>10);
  await press('Space');
  await wait(()=>!window.readDrive().wheelContact && window.readDrive().y>1);
  const air=await state();
  await page.waitForFunction(time=>window.readDrive().time>time+.24,air.time);
  assert((await state()).flames<=air.flames);
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await press('r');
  await wait(()=>!window.readDrive().lap.running && window.readDrive().flames===0);
  await press('h');
  await wait(()=>window.readDrive().wheelContact);
  await page.waitForFunction(t=>window.readDrive().time>=t+2,air.time);
  await press('Space');
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().y>1 && window.readDrive().turbo);
  assert.equal((await state()).flames,0);
  await page.keyboard.up('w');
  await page.keyboard.up('Shift');
  await press('r');
  await press('m');
  await click('#city-return');
  await wait(()=>window.readDrive().x<52);
  await shot('city-exit');
}

async function mountainLap() {
  await press('m');
  await click('#circuit');
  await press('h');
  await wait(()=>window.readDrive().wheelContact);
  // Exercise the public gamepad input path, not a pose or timer override.
  await page.evaluate(async () => {
    const {distanceAt,pointAt} = await import('./circuit.js');
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
    const pad={mapping:'standard',id:'Xbox Wireless Controller',buttons,axes:[0,0]};
    const pads=[pad];
    const origin=window.readDrive().time;
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{
      const car=window.readDrive();
      if (car.time-origin>.25 && !car.lap.laps) {
        const target=pointAt(distanceAt(car.x,car.z)+12);
        const error=Math.atan2(target.x-car.x,car.z-target.z)-car.angle;
        const steer=(Math.atan2(Math.sin(error),Math.cos(error))-.23*car.yawRate)*2.6;
        pad.axes[0]=Math.sign(steer)*Math.min(1,.17+.83*Math.abs(steer));
        buttons[7].value=.75;
      } else {
        pad.axes[0]=buttons[7].value=0;
      }
      return pads;
    }});
    dispatchEvent(new Event('gamepadconnected'));
  });
  await page.waitForFunction(()=>window.readDrive().lap.next>=2,null,{timeout:90000});
  await shot('summit');
  await page.waitForFunction(()=>document.querySelector('#best').textContent.includes('Trap '),null,{timeout:90000});
  assert.match(await page.locator('#best').innerText(),/^Trap [1-9]\d+ km\/h$/);
  await shot('speed-trap');
  await page.waitForFunction(()=>window.readDrive().lap.laps>0,null,{timeout:120000});
  await touchLayout();
  await shot('lap-finish');
  await page.evaluate(()=>{delete navigator.getGamepads;});
  assert((await state()).lap.best>10);
}

async function displayChecks() {
  assert.equal(await page.locator('#status,#action,#hint').count(),0);
  assert(await page.locator('#rain').isHidden());
  assert(await page.locator('#sound').isHidden());
  await press('f');
  assert(await page.evaluate(()=>!document.fullscreenElement && !document.body.classList.contains('expanded')));
  await press('m');
  assert.equal((await page.locator('#courses').innerText()).trim(),'');
  assert(await page.getByRole('button',{name:'Close map'}).isVisible());
  assert.equal((await page.locator('#close').innerText()).trim(),'Esc');
  assert(await page.locator('#courses button').evaluateAll(nodes=>nodes.every(node=>
    node.title && node.getAttribute('aria-label').startsWith(node.title) && node.querySelector('svg'))));
  assert.equal(await page.locator('#courses button:visible').count(),14);
  await access('map');
  await press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'city-return');
  await press('Escape');
  assert(await page.locator('dialog').isHidden());
  await press('p');
  assert(await page.locator('#shortcuts').isHidden());
  await page.locator('#bindings').focus();
  await press('Enter');
  await page.locator('#shortcuts').waitFor();
  await press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'bindings');
  await press('Escape');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'city');
}

async function inputChecks(cdp) {
  const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual(await page.evaluate(async()=>{
    const {family}=await import('./controller.js');
    return ['Sony DualSense','DualShock 4','054c-09cc','Wireless Controller','XInput','Xbox','Vendor: 045e'].map(family);
  }),['playstation','playstation','playstation','generic','xbox','xbox','xbox']);
  await page.evaluate(()=>{
    window.pads=[];
    window.connectPad=(id,mapping='standard')=>{
      const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
      window.pads[0]={index:0,id,mapping,buttons,axes:[.08,.03],connected:true};
      dispatchEvent(new Event('gamepadconnected'));
    };
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.pads});
    window.connectPad('Unsupported device','');
  });
  await frame();
  assert.equal((await state()).device,'touch');
  const release=async()=>{
    await page.evaluate(()=>{
      const pad=window.pads[0];
      pad.axes.fill(0);
      for (const b of pad.buttons) { b.pressed=false; b.value=0; }
    });
    await frame();
  };
  const button=async i=>{
    await page.evaluate(i=>{window.pads[0].buttons[i].pressed=true;},i);
    await frame();
    await release();
  };
  for (const [id,type,select,back,jump,mode] of [
    ['Wireless Controller (Vendor: 054c Product: 0ce6)','playstation','×','○','□','△'],
    ['045e-02fd Controller','xbox','A','B','X','Y'],
    ['Wireless Controller','generic','1','2','3','4']
  ]) {
    await page.evaluate(name=>window.connectPad(name),id);
    await frame();
    assert.equal((await state()).device,type);
    assert.equal((await state()).speed,0);
    assert(await page.locator('#stick').isHidden());
    assert.equal(await page.locator('#hover [data-pad]').textContent(),mode);
    assert.equal(await page.locator('[data-key="Space"] [data-pad]').textContent(),jump);
    assert.equal(await page.locator('#nitro [data-pad]').textContent(),type==='generic'?'6':type==='xbox'?'RB':'R1');
    assert.equal(await page.locator('[data-key="KeyC"] [data-pad]').textContent(),type==='generic'?'5':type==='xbox'?'LB':'L1');
    await page.evaluate(()=>{window.pads[0].buttons[4].pressed=true;});
    await wait(()=>window.readDrive().drift>.4);
    await release();
    await wait(()=>window.readDrive().drift<.01);
    await touchLayout();
    await shot(`pad-${type}`);
    await button(9);
    await page.locator('dialog').waitFor();
    assert.deepEqual(await page.locator('#pad-menu kbd:visible').allTextContents(),[select,back]);
    await button(13);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'rain');
    await button(0);
    await shot(`pause-${type}`);
    await button(1);
    await page.locator('dialog').waitFor({state:'hidden'});
  }
  await page.evaluate(()=>{window.pads[0].axes[1]=-.92;});
  await wait(()=>window.readDrive().speed>2);
  await page.evaluate(()=>{window.pads[0].buttons[9].pressed=true;});
  await page.locator('dialog').waitFor();
  await press('Escape');
  await frame();
  assert.equal((await state()).throttle,0,'Held stick leaked through resume');
  await release();
  await press('r');
  await page.evaluate(()=>{window.pads[0].axes[1]=.08;});
  await frame();
  assert.equal((await state()).device,'keyboard','Drift seized the controls');
  const directions=[];
  for (let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    const x=Math.sin(angle), up=Math.cos(angle);
    await press('r');
    await frame();
    await page.evaluate(([x,up])=>{window.pads[0].axes=[x*.56,-up*.56];},[x,up]);
    await wait(()=>window.readDrive().speed>1 && window.readDrive().absolute);
    const start=await state();
    await page.waitForFunction(t=>window.readDrive().time>t+.67,start.time);
    const car=await state();
    const dot=v=>(v.x*x+v.up*up)/Math.hypot(v.x,v.up);
    directions.push({x,up,alignment:dot(car.motion),nose:dot(car.nose),speed:car.speed});
    assert(dot(car.motion)>.96 && dot(car.nose)>.96,JSON.stringify(directions));
    assert(car.speed>8 && car.speed<12 && !car.brake && Math.abs(car.angle)<=Math.PI+.09);
    await release();
    await wait(()=>window.readDrive().speed<.6);
  }
  metrics.directions=directions;
  await button(3);
  await wait(()=>window.readDrive().wheelContact);
  await page.evaluate(()=>{window.pads[0].buttons[7].value=.9;});
  await wait(()=>window.readDrive().speed>4 && !window.readDrive().absolute);
  await page.evaluate(()=>{window.pads[0].buttons[7].value=0;window.pads[0].buttons[6].value=.85;});
  await wait(()=>{
    const c=window.readDrive();
    return c.brake && c.vx*Math.sin(c.angle)-c.vz*Math.cos(c.angle)<-1;
  });
  await page.evaluate(()=>{
    const gamepad=window.pads.pop();
    dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad}));
    delete navigator.getGamepads;
  });
  await page.locator('#stick').waitFor();
  assert.equal((await state()).device,'touch');
  await page.locator('#reset').tap();
  assert(await page.evaluate(()=>!document.activeElement.matches('button,summary,a') && !getSelection().toString()));
  const r=await page.locator('#stick').boundingBox();
  assert.equal(r.width,r.height,'Recovery must immediately restore the circular hover control');
  const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  for (const d of directions) {
    await page.locator('#reset').tap();
    await send('touchStart',[{x:r.x+r.width*(.5+.17*d.x),y:r.y+r.height*(.5-.17*d.up),id:1}]);
    await wait(()=>window.readDrive().speed>4 && window.readDrive().absolute);
    const v=(await state()).motion;
    assert((v.x*d.x+v.up*d.up)/Math.hypot(v.x,v.up)>.96,JSON.stringify({d,v,r}));
    await send('touchEnd',[]);
  }
  await page.locator('#reset').tap();
}

async function plazaChecks() {
  const result=await page.evaluate(async()=>{
    const {simulation,trials,courtyard}=await import('./physics.js');
    const {plaza,monument}=await import('./plaza.js');
    const sim=simulation([]);
    const {car,world,sign}=sim;
    function drive(seconds,gas=0,turbo=false) {
      for(let i=0;i<Math.round(seconds*90);i++) sim.advance(1/90,{gas,turn:0,turbo});
    }
    const modes=[];
    for (const hover of [true,false]) {
      sim.park(plaza);
      car.hover=hover;
      drive(1);
      drive(.65,1,true);
      drive(.5);
      const hits=sign.pieces.filter(b=>b.hit && b.tilt>1 && Math.hypot(b.x-b.home,b.z-22)>1).length;
      sign.reset();
      const reset=sign.pieces.every(b=>b.x===b.home && b.z===22 && !b.hit && !b.spin && !b.tilt);
      sim.park(trials[1]);
      car.x+=3.12;
      car.hover=hover;
      drive(1);
      drive(1.5,1);
      const ball=sim.bodies.find(b=>b.zone===trials[1]);
      modes.push({hover,hits,reset,ball:ball.hit,goals:sim.goals});
    }
    sim.park(monument);
    car.angle=-Math.PI/4;
    let closest=100;
    for(let i=0;i<130;i++) {
      drive(1/90,1,true);
      closest=Math.min(closest,Math.hypot(car.x-monument.x,car.z-monument.z));
    }
    sim.park(courtyard);
    drive(7);
    const outside=!world.active && !world.dwell;
    drive(1.1,1,true);
    const transient=!world.active && world.dwell===0;
    sim.park(courtyard);
    car.z=courtyard.z;
    drive(5.9);
    const waiting=!world.active && world.dwell>5.8;
    car.z+=8;
    drive(.2);
    car.z-=8;
    drive(5.99);
    const cancelled=!world.active;
    drive(.03);
    const active=world.active && world.blend>0 && world.blend<.1;
    drive(2.3);
    const transformed=world.blend===1;
    world.restore();
    drive(8);
    const latched=!world.active && !world.blend;
    car.z+=8;
    drive(.2);
    car.z-=8;
    drive(6.1);
    const rearmed=world.active;
    return {modes,closest,outside,transient,waiting,cancelled,active,transformed,latched,rearmed};
  });
  console.log('Plaza',result);
  metrics.plaza=result;
  for(const m of result.modes) assert(m.hits>=2 && m.reset && m.ball && !m.goals,JSON.stringify(m));
  assert(result.closest>=8.49);
  for(const [k,value] of Object.entries(result)) if(typeof value==='boolean') assert(value,k);
}

// The map parks 12 m from the centre. The nearby zone starts at 13 m,
// but only the inner circle counts. Brake inside it instead of coasting through.
async function enterCourtyard({
  accelerate=()=>page.keyboard.down('w'),
  brake=async()=>{await page.keyboard.up('w'); await page.keyboard.down('s');},
  release=()=>page.keyboard.up('s')
}={}) {
  const circle=await page.evaluate(async()=>(await import('./physics.js')).courtyard);
  const before=await state();
  assert(before.zone==='courtyard' && !before.dwell && !before.infernal);
  assert(Math.hypot(before.x-circle.x,before.z-circle.z)>circle.radius);
  await accelerate();
  await page.waitForFunction(z=>window.readDrive().z<z+5,circle.z);
  await brake();
  await wait(()=>{
    const car=window.readDrive();
    return car.throttle<0 && car.brake && car.vz>=-4;
  });
  await release();
  await wait(()=>window.readDrive().throttle===0);
  await wait(()=>window.readDrive().speed<.25);
  const c=await state();
  const distance=Math.hypot(c.x-circle.x,c.z-circle.z);
  const sample={device:c.device,hover:c.hover,z:c.z,distance,speed:c.speed,dwell:c.dwell};
  (metrics.approaches??=[]).push(sample);
  console.log('Courtyard stop',sample);
  assert(c.spawn===before.spawn && distance<circle.radius && c.y<2.5 && c.dwell>0 && !c.infernal);
  return c;
}

async function plazaScreens(mobile=false) {
  const prefix=mobile ? 'mobile-' : '';
  const visit=async selector=>{
    await click('#route');
    await click(selector);
  };
  await visit('#monument');
  await wait(()=>window.readDrive().inspect && !document.querySelector('#art-back').hidden);
  assert.equal((await state()).infernal,false);
  await shot(`${prefix}sculpture`);
  if (!mobile) {
    await page.screenshot({path:`${out}/sculpture-detail.png`,clip:{x:250,y:59,width:949,height:728}});
  }
  await click('#art-back');
  await wait(()=>!window.readDrive().inspect);
  await shot(`${prefix}plinth`);
  await visit('#plaza');
  await wait(()=>window.readDrive().zone==='plaza');
  await shot(`${prefix}letters`);
  if (mobile) {
    await press('h');
    await wait(()=>window.readDrive().wheelContact);
  }
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().letters>=2);
  await page.keyboard.up('w');
  await shot(`${prefix}impact`);
  await visit('#plaza');
  await wait(()=>window.readDrive().zone==='plaza' && window.readDrive().letters>=2);
  await page.waitForFunction(t=>window.readDrive().time>t+.8,(await state()).time);
  await shot(`${prefix}scattered`);
  assert((await state()).letters>=2);
  const {roof}=await state();
  if (mobile) await page.touchscreen.tap(roof.x,roof.y);
  else await page.mouse.click(roof.x,roof.y);
  await wait(()=>window.readDrive().letters===0);
  await visit('#rebuild');
  await visit('#football');
  await shot(`${prefix}football`);
  if (!mobile) {
    await press('v');
    await wait(()=>!window.readDrive().raining);
  }
  await visit('#courtyard');
  await enterCourtyard();
  await wait(()=>window.readDrive().dwell>.6);
  await press('e');
  await press('Enter');
  assert(!(await state()).infernal);
  await wait(()=>window.readDrive().dwell>2);
  await shot(`${prefix}ritual-progress`);
  await press('p');
  const held=(await state()).dwell;
  await page.waitForTimeout(400);
  assert.equal((await state()).dwell,held);
  await press('Escape');
  await page.waitForFunction(()=>window.readDrive().blend>.98,null,{timeout:90000});
  assert(!(await state()).raining);
  await shot(`${prefix}circle-awake`);
  await visit('#plaza');
  await shot(`${prefix}infernal-plaza`);
  await visit('#monument');
  await wait(()=>window.readDrive().inspect);
  assert((await state()).infernal);
  await shot(`${prefix}protected-sculpture`);
  await click('#art-back');
  await visit('#circuit');
  await shot(`${prefix}infernal-pass`);
  await visit('#city-return');
  await shot(`${prefix}infernal-city`);
  if (mobile) {
    await visit('#courtyard');
    await wait(()=>{
      const car=window.readDrive();
      return car.zone==='courtyard' && car.infernal && car.roof;
    });
    const {roof}=await state();
    await page.touchscreen.tap(roof.x,roof.y);
    await press('e');
    assert((await state()).infernal);
  }
  await press('p');
  await click('#restore');
  await press('Escape');
  await wait(()=>window.readDrive().blend===0 && !window.readDrive().infernal);
  assert.equal((await state()).raining,mobile);
  if (!mobile) await press('v');
  await wait(()=>window.readDrive().raining);
  await shot(`${prefix}restored`);
  const s=await state();
  assert.equal(s.infernal,false);
  assert.equal(s.raining,true);
  assert.equal(await page.locator('#rain').getAttribute('aria-pressed'),'true');
}

async function playing(id) {
  await page.locator(`#${id}[open]`).waitFor();
  await wait(()=>{
    const v=document.querySelector('video');
    return !v.paused && v.currentTime>.2 && v.videoWidth>0 && v.getVideoPlaybackQuality().totalVideoFrames>0;
  });
  const file=id==='agent'?'deck':id;
  const info=await page.locator('video').evaluate(v=>({
    src:v.currentSrc,muted:v.muted,inline:v.playsInline,controls:v.controls,
    duration:v.duration,width:v.videoWidth,height:v.videoHeight,frames:v.getVideoPlaybackQuality().totalVideoFrames
  }));
  assert.equal(info.src,`${url}media/${file}.mp4`);
  assert(info.controls && info.inline && info.muted && info.duration>15);
  assert.equal(await page.locator('details:visible').count(),1);
  assert(await page.locator(`#${id} a[href^="https://github.com/"]`).first().isVisible());
  assert.equal(await page.locator('#title img').count(),1);
  assert.equal(await page.locator('#title').textContent(),await page.locator(`#${id} summary`).textContent());
  assert((await page.locator(`#${id} p`).innerText()).length<90);
  console.log(id,info);
  metrics[id]=info;
}

async function released() {
  const before=media.length;
  await page.waitForFunction(t=>window.readDrive().time>t+.22,(await state()).time);
  const player=await page.locator('video').evaluate(v=>({
    paused:v.paused,src:v.getAttribute('src'),ready:v.readyState,network:v.networkState,time:v.currentTime,current:v.currentSrc
  }));
  console.log('Player after close',player);
  assert(player.paused && player.src===null && player.ready===0 && player.network===0 && player.time===0);
  assert.equal(media.length,before);
}

async function touchVisit(cdp) {
  const r=await page.locator('#stick').boundingBox();
  const {south}=await state();
  const size=r.width*.18/Math.hypot(south.x,south.up);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
    {x:r.x+r.width/2-size*south.x,y:r.y+r.height/2+size*south.up,id:1}
  ]});
  await wait(()=>window.readDrive().zone==='stolas');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(()=>window.readDrive().speed<.05);
  assert.deepEqual(media,[]);
  assert.equal((await state()).zone,'stolas');
  assert.equal(await page.locator('#hint,#status,#action').count(),0);
  await shot('touch-circle');
  await page.touchscreen.tap(12,Math.round(page.viewportSize().height*.4));
  assert(await page.locator('dialog').isHidden());
  const {x,y}=(await state()).circle;
  await page.touchscreen.tap(x,y);
  await playing('stolas');
  await page.locator('#close').tap();
  await released();
  const {roof}=await state();
  await page.touchscreen.tap(roof.x,roof.y);
  await playing('stolas');
}

async function roadTurbo() {
  const idle=async()=>{
    await page.waitForFunction(t=>window.readDrive().time>t+.32,(await state()).time);
    const car=await state();
    assert(!car.speed && !car.turbo && !car.throttle,'Unexpected throttle from a modifier or held boost');
  };
  const launch=()=>wait(()=>window.readDrive().turbo && window.readDrive().vz < -6);
  const reverse=()=>wait(()=>{
    const c=window.readDrive();
    return c.throttle<0 && c.brake && !c.turbo && c.vz>1;
  });
  await page.keyboard.down('Shift');
  await idle();
  await page.keyboard.up('Shift');
  await press('h');
  await wait(()=>window.readDrive().wheelContact);
  await page.locator('#city').focus();
  await page.keyboard.down('Shift');
  await press('Tab');
  // Back-tabbing from the first focus target moves into Chrome and pauses the clock.
  await page.getByText('Paused',{exact:true}).waitFor();
  assert.equal((await state()).speed,0);
  await page.keyboard.up('Shift');
  await click('#close');
  await idle();
  await page.locator('#guide').focus();
  await press('Shift+Tab');
  assert(await page.locator('.home').evaluate(el=>el===document.activeElement));
  await idle();
  await page.locator('#city').focus();
  for (const modifier of ['Control','Alt','Meta']) {
    await page.keyboard.down(modifier);
    await page.keyboard.down('Shift');
    await idle();
    await page.keyboard.up('Shift');
    await page.keyboard.up(modifier);
  }
  await press('p');
  await page.keyboard.down('Shift');
  await click('#close');
  await idle();
  await page.keyboard.up('Shift');
  await page.keyboard.down('ShiftRight');
  await launch();
  await page.keyboard.down('ArrowDown');
  await reverse();
  await page.keyboard.up('ArrowDown');
  await launch();
  await page.evaluate(()=>dispatchEvent(new Event('blur')));
  await page.locator('dialog').waitFor();
  await click('#close');
  await wait(()=>!window.readDrive().turbo && window.readDrive().throttle===0);
  await page.keyboard.up('ShiftRight');
  await press('r');
  for (const id of ['Xbox Wireless Controller','DualSense']) {
    await page.evaluate(id=>{window.remote.id=id;},id);
    await idle();
    await page.evaluate(()=>{window.remote.buttons[5].pressed=true;});
    await idle();
    await page.evaluate(()=>{window.remote.buttons[5].pressed=false;});
    await press('h');
    await wait(()=>window.readDrive().wheelContact);
    await page.evaluate(()=>{window.remote.buttons[5].pressed=true;});
    await launch();
    assert.equal(await page.locator('#nitro [data-pad]').textContent(),id==='DualSense'?'R1':'RB');
    await page.evaluate(()=>{window.remote.buttons[6].value=1;});
    await reverse();
    await page.evaluate(()=>{window.remote.buttons[7].value=1;});
    await wait(()=>window.readDrive().vz>3);
    assert.equal((await state()).throttle,-1);
    await page.evaluate(()=>{
      window.remote.buttons[5].pressed=false;
      window.remote.buttons[6].value=window.remote.buttons[7].value=0;
    });
    await wait(()=>window.readDrive().throttle===0);
    await press('r');
  }
  await page.evaluate(()=>{window.remote.id='Xbox Wireless Controller';});
  await wait(()=>window.readDrive().device==='xbox');
}

async function visitSuite() {
  await open(1080,720);
  await transitionChecks();
  await press('i');
  assert(await page.locator('dialog').isHidden());
  await page.evaluate(()=>{
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
    const pad={mapping:'standard',id:'Xbox Wireless Controller',buttons,axes:[0,0],index:0};
    window.remote=pad;
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{
      const c=window.readDrive();
      const target=window.destination;
      if (target) {
        const dx=target.x-c.x, dz=target.z-c.z;
        const x=dx*c.east.x+dz*c.south.x, up=dx*c.east.up+dz*c.south.up;
        const distance=Math.hypot(dx,dz);
        const power=distance<.6 ? 0 : Math.min(.95,.17+distance*.087);
        const scale=power/Math.max(.0000001,Math.hypot(x,up));
        pad.axes=[x*scale,-up*scale];
      }
      return [pad];
    }});
    dispatchEvent(new Event('gamepadconnected'));
  });
  await wait(()=>window.readDrive().device==='xbox');
  await roadTurbo();
  const button=async index=>{
    await page.evaluate(async i=>{
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      window.remote.buttons[i].pressed=true;
      await frame(); await frame();
      window.remote.buttons[i].pressed=false;
      await frame(); await frame();
    },index);
  };
  await button(4);
  assert(await page.locator('dialog').isHidden());
  for (const id of slugs) {
    console.log('Approaching',id);
    const count=media.length;
    await page.evaluate(id=>{
      const stop=document.getElementById(id).dataset;
      window.destination={x:Number(stop.x),z:Number(stop.z)-(id==='stolas'||id==='superior'?2.7:0)};
    },id);
    await page.waitForFunction(id=>{
      const car=window.readDrive();
      if (car.zone!==id || car.speed>=.15) return false;
      // Release steering before the screenshot. Otherwise the driver can countersteer
      // through the entire paused video and never give the pad a neutral sample.
      window.destination=null;
      window.remote.axes.fill(0);
      return true;
    },id,{timeout:60000});
    await wait(()=>window.readDrive().throttle===0);
    assert.equal(media.length,count);
    checkCoupe(PNG.sync.read(await shot(id)),id);
    await button(0);
    await playing(id);
    const paused=await state();
    await shot(`${id}-card`);
    if (id==='amon') {
      await button(0);
      assert(await page.locator('video').evaluate(v=>v.paused));
      await button(2);
      assert(await page.locator('video').evaluate(v=>!v.muted));
      await button(0);
      await wait(()=>!document.querySelector('video').paused);
      await button(13);
      assert.equal(await page.evaluate(()=>document.activeElement.textContent),'GitHub');
      await button(15);
      assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Website');
      await button(12);
      assert(await page.locator('video').evaluate(v=>v===document.activeElement));
      await page.evaluate(()=>{
        document.addEventListener('keydown',event=>{
          if (event.target===document.querySelector('video')) {
            queueMicrotask(()=>{window.playerPrevented=event.defaultPrevented;});
          }
        });
      });
      await press('ArrowLeft');
      assert.equal(await page.evaluate(()=>window.playerPrevented),false);
      assert(await page.locator('video').evaluate(v=>v===document.activeElement));
      await page.locator('#amon a').first().focus();
      await press('m');
      assert(await page.locator('video').evaluate(v=>v.muted));
      await press('ArrowRight');
      assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Website');
      await press('ArrowLeft');
      assert.equal(await page.evaluate(()=>document.activeElement.textContent),'GitHub');
    }
    assert.equal((await state()).time,paused.time);
    await button(1);
    assert(await page.locator('dialog').isHidden(),`Back did not close ${id}`);
    await released();
    assert.equal((await state()).zone,id);
  }
  await page.evaluate(()=>{
    delete navigator.getGamepads;
    dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:window.remote}));
    window.play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException('Blocked','NotAllowedError'));
  });
  await press('Enter');
  await page.getByRole('button',{name:'Play video'}).waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'play');
  await page.evaluate(()=>{ HTMLMediaElement.prototype.play=window.play; });
  await press('Space');
  await playing('agent');
  await press('Escape');
  await released();
  await page.route('**/media/deck.mp4',route=>route.fulfill({contentType:'video/mp4',body:'bad video'}));
  await press('e');
  await page.getByText(/Video unavailable/).waitFor();
  assert(await page.locator('video').isHidden());
  assert(await page.locator('#agent a').first().isVisible());
  await shot('video-unavailable');
  await press('Escape');
  await released();
  await page.close();
}

async function measureIdle(path) {
  page=await browser.newPage({viewport:{width:960,height:600},colorScheme:'dark'});
  await page.addInitScript(()=>{
    const read=navigator.getGamepads.bind(navigator);
    window.polls=0;
    Object.defineProperty(navigator,'getGamepads',{value:()=>{ window.polls++; return read(); }});
  });
  await page.goto(url.replace('/studio/',`/${path}/`));
  await page.locator('#route').waitFor();
  if (path==='studio') await page.locator('#directions').waitFor({state:'hidden'});
  const measure=()=>page.evaluate(async()=>{
    const mutations={};
    const observer=new MutationObserver(list=>{
      for (const change of list) {
        const key=change.target.id || change.target.parentElement.id;
        mutations[key]=(mutations[key]||0)+1;
      }
    });
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    await frame(); await frame();
    observer.observe(document.querySelector('#hud'),{attributes:true,childList:true,characterData:true,subtree:true});
    const start=performance.now(), polls=window.polls;
    for (let i=0;i<20;i++) await frame();
    observer.disconnect();
    return {frames:20,elapsed:Math.round(performance.now()-start),polls:window.polls-polls,mutations};
  });
  const plaza=await measure();
  await press('m');
  await click('#circuit');
  await page.locator('#timing').waitFor();
  const grid=await measure();
  await page.close();
  return {plaza,grid};
}

async function zoneChecks() {
  const options={isMobile:true,hasTouch:true};
  for (const baseline of [true,false]) {
    if (baseline) {
      if (!existsSync('baseline/game/index.html')) continue;
      page=await browser.newPage({...options,viewport:{width:390,height:844},colorScheme:'dark'});
      await page.goto(url.replace('/studio/','/baseline/'));
      await page.locator('#route').waitFor();
      await page.evaluate(async()=>{window.readDrive=(await import('./drive.js')).telemetry;});
    } else {
      await open(390,844,options);
      assert.equal(await page.locator('#status,#hint,#action').count(),0);
      assert.doesNotMatch(await page.locator('#shortcuts').textContent(),/Ignite|Extinguish/);
    }
    for (const [width,height] of [[390,844],[844,390]]) {
      await page.setViewportSize({width,height});
      for (const id of ['bowling','football','ramp','crates']) {
        const name=`${id}-${width}`;
        console.log('Zone',name,baseline?'before':'after');
        await page.locator('#route').tap();
        await page.locator(`#${id}`).tap();
        await page.waitForFunction(id=>window.readDrive().zone===id,id);
        if (!baseline) await shot(`hover-${name}`);
        await page.locator('#hover').tap();
        await wait(()=>window.readDrive().wheelContact);
        if (baseline) {
          assert((await state()).circle);
          await shot(`before-${name}`);
          continue;
        }
        await touchLayout();
        await shot(`after-${name}`);
        const {circle,roof,spawn,retries}=await state();
        assert(circle && roof);
        assert.equal(await page.locator('#nearby').evaluate(el=>getComputedStyle(el).clipPath),'inset(50%)');
        await page.mouse.move(roof.x,roof.y);
        await page.mouse.down();
        await page.mouse.move(roof.x+35,roof.y);
        await page.mouse.move(roof.x,roof.y);
        await page.mouse.up();
        assert.equal((await state()).spawn,spawn);
        assert.equal((await state()).retries,retries);
        await page.keyboard.down('s');
        await wait(()=>!window.readDrive().camera.free);
        await page.keyboard.up('s');
        await page.locator('#route').tap();
        await page.locator(`#${id}`).tap();
        await page.locator('#hover').tap();
        await wait(()=>window.readDrive().wheelContact && window.readDrive().circle);
        const point=(await state()).circle;
        assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id,point),'city');
        await page.touchscreen.tap(point.x,point.y);
        await page.waitForFunction(n=>window.readDrive().retries===n+1,retries);
        assert.equal((await state()).spawn,spawn+1);
        assert((await state()).wheelContact);
        assert.equal((await state()).zone,id);
        assert.equal((await state()).speed,0);
      }
    }
    await page.close();
  }
  await open(1120,700);
  const visit=async id=>{await press('m'); await click(`#${id}`);};
  await visit('monument');
  await press('Escape');
  await wait(()=>!window.readDrive().inspect && window.readDrive().circle);
  let point=(await state()).roof;
  assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id,point),'city');
  await page.mouse.click(point.x,point.y);
  await wait(()=>window.readDrive().inspect);
  await press('e');
  await wait(()=>!window.readDrive().inspect);
  for (const id of ['bowling','football','ramp','crates']) {
    await visit(id);
    await page.waitForFunction(id=>window.readDrive().zone===id && window.readDrive().circle,id);
    await page.waitForFunction(t=>window.readDrive().time>t+.4,(await state()).time);
    const {circle,spawn,retries}=await state();
    await shot(`desktop-${id}`);
    await page.mouse.click(circle.x,circle.y);
    await page.waitForFunction(n=>window.readDrive().retries===n+1,retries);
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await press('e');
    assert.equal((await state()).retries,retries+3);
    assert.equal((await state()).spawn,spawn);
  }
  await visit('courtyard');
  await page.evaluate(()=>{
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
    window.ritualPad={buttons,axes:[0,0],mapping:'standard',id:'DualSense'};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.ritualPad]});
    dispatchEvent(new Event('gamepadconnected'));
  });
  await wait(()=>window.readDrive().device==='playstation');
  await page.evaluate(()=>{window.ritualPad.buttons[0].pressed=true;});
  await page.waitForFunction(t=>window.readDrive().time>t+.25,(await state()).time);
  await page.evaluate(()=>{window.ritualPad.buttons[0].pressed=false;});
  assert.equal((await state()).dwell,0);
  assert(!(await state()).infernal);
  await enterCourtyard();
  await wait(()=>window.readDrive().dwell>.25);
  point=(await state()).roof;
  await page.mouse.click(point.x,point.y);
  await press('e');
  await press('Enter');
  await page.evaluate(()=>{window.ritualPad.buttons[0].pressed=true;});
  await wait(()=>window.readDrive().device==='playstation');
  assert(!(await state()).infernal);
  await page.evaluate(()=>{window.ritualPad.buttons[0].pressed=false;});
  await page.evaluate(()=>dispatchEvent(new Event('blur')));
  await page.locator('dialog').waitFor();
  const held=(await state()).dwell;
  await page.waitForTimeout(350);
  assert.equal((await state()).dwell,held);
  await press('Escape');
  await wait(()=>window.readDrive().dwell>2);
  await shot('ritual-half');
  await page.waitForFunction(()=>window.readDrive().infernal,null,{timeout:90000});
  assert((await state()).dwell>=5.999);
  await press('e');
  await press('Enter');
  await page.evaluate(()=>{window.ritualPad.buttons[0].pressed=true;});
  await wait(()=>window.readDrive().device==='playstation');
  assert((await state()).infernal);
  await page.evaluate(()=>{window.ritualPad.buttons[0].pressed=false;});
  await press('p');
  await click('#restore');
  await press('Escape');
  await wait(()=>!window.readDrive().infernal && window.readDrive().raining);
  await page.close();
}

async function menus() {
  if (existsSync('baseline/game/index.html')) metrics.baseline=await measureIdle('baseline');
  metrics.idle=await measureIdle('studio');
  console.log('Idle comparison',JSON.stringify(metrics));
  for (const sample of Object.values(metrics.idle)) {
    assert.deepEqual(sample.mutations,{});
    assert(sample.polls<sample.frames);
  }
  await open(1280,800);
  const focused=async id=>assert.equal(await page.evaluate(()=>document.activeElement.id),id);
  const move=async (key,id)=>{await press(key);await focused(id);};
  await press('p');
  const paused=(await state()).time;
  await shot('desktop-pause');
  await access('pause');
  await move('Shift+Tab','classic');
  await move('Tab','close');
  await move('ArrowDown','rain');
  await move('ArrowLeft','sound');
  await move('ArrowDown','classic');
  await press('Space');
  await page.locator('#classic[aria-pressed="true"]').waitFor();
  await move('ArrowLeft','gt');
  await press('Enter');
  await page.locator('#gt[aria-pressed="true"]').waitFor();
  await move('ArrowUp','bindings');
  await press('Space');
  await page.locator('#shortcuts').waitFor();
  assert.equal(await page.locator('#shortcuts kbd:visible').count(),13);
  assert.equal(await page.locator('#shortcuts span:visible,#shortcuts b:visible').count(),0);
  await shot('keyboard-guide');
  await access('keyboard-guide');
  await move('Escape','bindings');
  await move('Shift+Tab','trials');
  await press('Enter');
  await move('Tab','city-return');
  await move('ArrowRight','circuit');
  await move('ArrowRight','plaza');
  await move('ArrowRight','sky-run');
  await move('ArrowRight','monument');
  await move('ArrowDown','rebuild');
  await move('ArrowLeft','courtyard');
  await move('ArrowRight','rebuild');
  await move('ArrowUp','monument');
  await shot('desktop-destinations');
  assert.equal((await state()).time,paused);
  await move('Escape','trials');
  await move('Escape','city');

  await page.evaluate(()=>{
    window.menuPads=[];
    window.menuPolls=0;
    Object.defineProperty(navigator,'getGamepads',{value:()=>{window.menuPolls++;return window.menuPads;}});
    window.attach=id=>{
      const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
      window.menuPads[0]={id,buttons,axes:[0,0],index:0,connected:true,mapping:'standard'};
      dispatchEvent(new Event('gamepadconnected'));
    };
  });
  const setPad=async (button=-1,x=0,y=0)=>{
    const before=await page.evaluate(([button,x,y])=>{
      const pad=window.menuPads[0];
      pad.buttons.forEach((b,i)=>{b.pressed=i===button;});
      pad.axes=[x,y];
      return window.menuPolls;
    },[button,x,y]);
    await page.waitForFunction(before=>window.menuPolls>before,before);
  };
  const tap=async (index,id)=>{
    await setPad(index);
    await setPad();
    if (id) await focused(id);
  };
  for (const [name,type,gas,back] of [['Xbox','xbox','RT','B'],['DualSense','playstation','R2','○'],['Controller','generic','8','2']]) {
    console.log('Menu controls',type);
    await press('p');
    await page.evaluate(id=>window.attach(id),name);
    await page.waitForFunction(t=>window.readDrive().device===t,type);
    await setPad();
    await focused('close');
    const start=await state();
    await setPad(-1,0,.34);
    await focused('close');
    await setPad(-1,0,.93);
    await focused('rain');
    await setPad();
    await tap(14,'sound');
    await tap(13,'classic');
    await tap(0,'classic');
    await page.locator('#classic[aria-pressed="true"]').waitFor();
    await tap(14,'gt');
    await tap(0,'gt');
    await tap(12,'bindings');
    await tap(0,'close');
    assert.equal(await page.locator('#shortcuts [data-pad="7"]').innerText(),gas);
    assert.equal(await page.locator('#shortcuts [data-pad="1"]').innerText(),back);
    assert.equal(await page.locator('#shortcuts kbd:not([data-pad]):visible,#shortcuts span:visible').count(),0);
    await shot(`guide-${type}`);
    await tap(1,'bindings');
    await tap(14,'trials');
    await tap(0,'close');
    await tap(13,'monument');
    await setPad(-1,-.95,0);
    await focused('sky-run');
    await wait(()=>document.activeElement.id==='city-return');
    await setPad();
    await tap(15,'circuit');
    await tap(15,'plaza');
    assert.equal((await state()).time,start.time);
    await move('ArrowLeft','circuit');
    assert.equal((await state()).device,'keyboard');
    await tap(15,'plaza');
    assert.equal((await state()).device,type);
    await tap(0,'city');
    await wait(()=>window.readDrive().zone==='plaza');
    await tap(11,'close');
    await tap(13,'monument');
    await tap(0);
    await wait(()=>window.readDrive().inspect);
    await tap(1);
    await wait(()=>!window.readDrive().inspect);
    await tap(11,'close');
    await tap(13,'monument');
    await tap(13,'rebuild');
    await tap(14,'courtyard');
    await tap(14,'crates');
    await tap(14,'ramp');
    await tap(14,'football');
    await tap(0);
    await wait(()=>window.readDrive().zone==='football');
    await tap(0);
    assert.equal((await state()).speed,0);
    await tap(9,'close');
    await tap(13,'rain');
    await page.evaluate(()=>{
      const gamepad=window.menuPads.pop();
      dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad}));
    });
    await focused('rain');
    assert.equal((await state()).device,'keyboard');
    await move('Escape','city');
  }
  await page.close();

  await open(320,568,{hasTouch:true,isMobile:true});
  await page.locator('#guide').tap();
  await reflow();
  await shot('small-pause');
  await page.locator('#bindings').tap();
  assert.equal(await page.locator('#shortcuts span:visible').count(),13);
  assert.equal(await page.locator('#shortcuts svg:visible').count(),12);
  assert.equal(await page.locator('#shortcuts kbd:visible,#shortcuts b:visible').count(),0);
  await reflow();
  await shot('small-controls');
  await page.locator('#close').tap();
  await page.locator('#trials').tap();
  await reflow();
  await shot('small-map');
  await page.locator('#close').tap();
  await page.locator('#close').tap();
  await wait(()=>!document.querySelector('dialog').open);
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().zone==='stolas');
  await page.keyboard.up('w');
  await press('e');
  await playing('stolas');
  await reflow();
  await shot('small-presentation');
  await press('Escape');
  await page.close();

  await open(320,568,{},'fallback');
  await page.locator('#stolas summary').focus();
  await press('ArrowDown');
  assert(await page.locator('#superior summary').evaluate(el=>el===document.activeElement));
  await page.evaluate(()=>{
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
    window.fallbackPad={buttons,axes:[0,0],id:'Xbox',mapping:'standard'};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.fallbackPad]});
    dispatchEvent(new Event('gamepadconnected'));
  });
  await wait(()=>document.body.dataset.pad==='xbox');
  await page.evaluate(()=>{window.fallbackPad.buttons[0].pressed=true;});
  await page.locator('#superior[open]').waitFor();
  await page.evaluate(()=>{
    window.fallbackPad.buttons[0].pressed=false;
    window.fallbackPad.buttons[13].pressed=true;
  });
  await wait(()=>document.activeElement.tagName==='A');
  await page.evaluate(()=>{
    window.fallbackPad.buttons[13].pressed=false;
    window.fallbackPad.buttons[1].pressed=true;
  });
  await wait(()=>!document.querySelector('#superior').open);
  assert(await page.locator('#superior summary').evaluate(el=>el===document.activeElement));
  assert.deepEqual(media,[]);
  await page.close();
}

async function driveSuite() {
  await open(1440,900);
  await captureScene('arrival');
  await plazaScreens();
  await plazaChecks();
  await page.close();
  await open(390,844,{isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await plazaScreens(true);
  await page.close();
  const hybrid = await open(1280,800,{isMobile:false,hasTouch:true});
  await inputChecks(hybrid);
  await stickDrive(hybrid,'hybrid-stick');
  await page.keyboard.down('w');
  await wait(() => window.readDrive().speed>1);
  await page.keyboard.up('w');
  await page.close();

  await open(1440,900);
  assert(await page.locator('#stick').isHidden());
  assert.equal(await page.evaluate(() => window.voices.length),0);
  assert.equal(await page.evaluate(() => window.noise.length),0);
  await captureScene('arrival');
  await displayChecks();
  await circuitChecks();
  assert.equal(await page.locator('#goal').textContent(),'GOAL!');
  assert.doesNotMatch(await page.content(),/Bolera|Cancha|El Salto|Mercado|Ánimas|¡GOL!/);
  assert((await state()).raining);
  await press('v');
  await wait(()=>!window.readDrive().raining);
  await shot('dry');
  await press('p');
  await click('#rain');
  await press('Escape');
  await wait(()=>window.readDrive().raining);
  await closeUp('rear-close');
  assert((await state()).hover && (await state()).contact===4);
  await press('p');
  assert.equal(await page.locator('#gt').getAttribute('aria-pressed'),'true');
  await click('#classic');
  await page.locator('#classic[aria-pressed="true"]').waitFor();
  await press('Escape');
  const classicBytes = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(r => /\/(delorean\.bin|delorean\.webp|emission\.webp)$/.test(r.name))
    .reduce((sum,r) => sum+r.encodedBodySize,0));
  metrics.classicBytes = classicBytes;
  assert(classicBytes>0 && classicBytes<150000 && metrics.arrival.bytes+classicBytes<1050000);
  checkCoupe(PNG.sync.read(await shot('classic')),'Classic');
  await press('h');
  await wait(()=>window.readDrive().fold<.85 && window.readDrive().fold>.1);
  await shot('classic-transition');
  await wait(() => !window.readDrive().hover && window.readDrive().y===0);
  await shot('classic-landed');
  await press('p');
  await click('#gt');
  await page.locator('#gt[aria-pressed="true"]').waitFor();
  await press('Escape');
  assert.equal((await state()).hover,false);
  await press('r');
  assert.equal(await page.evaluate(() => window.voices.length),4);
  assert.equal(await page.evaluate(() => window.noise.length),1);
  await press('p');
  await click('#sound');
  await press('Escape');
  await wait(()=>window.voices[0].context.state==='suspended');
  await press('p');
  await click('#sound');
  await press('Escape');
  await wait(() => window.voices.length===4 && window.voices[0].context.state==='running');
  assert(await page.evaluate(()=>window.noise.length===1 && window.noise[0].loop && window.noise[0].buffer.duration===3));
  await page.evaluate(()=>{
    const source=window.noise[0];
    const analyser=source.context.createAnalyser();
    source.connect(analyser);
    window.samples=new Float32Array(analyser.fftSize);
    window.rainMeter=analyser;
  });
  await wait(()=>{
    window.rainMeter.getFloatTimeDomainData(window.samples);
    return window.samples.some(v=>Math.abs(v)>.05);
  });
  await press('h');
  await wait(() => !window.readDrive().hover && window.readDrive().y===0);
  await shot('landed');
  await page.keyboard.down('d');
  await wait(() => window.readDrive().angle>1.53);
  await page.keyboard.up('d');
  await wait(() => Math.abs(window.readDrive().yawRate)<.02);
  await shot('front');
  await closeUp('front-close');
  await press('r');
  await wait(() => window.readDrive().hover && window.readDrive().angle===0);
  await access('drive');
  await page.keyboard.down('w');
  await wait(() => window.readDrive().zone === 'stolas');
  await page.keyboard.up('w');
  await press('e');
  await page.locator('#stolas[open]').waitFor();
  assert.equal(await page.locator('details:visible').count(),1);
  assert(await page.locator('video').evaluate(el => el === document.activeElement));
  await playing('stolas');
  await shot('stolas-card');
  await access('presentation');
  await press('Escape');
  await wait(() => document.activeElement.id === 'city');
  await press('r');
  await press('h');
  await wait(() => window.readDrive().y===0);
  await press('h');
  await wait(()=>window.readDrive().fold>.1 && window.readDrive().fold<.9);
  await shot('gt-transition');
  await wait(() => window.readDrive().y>1.5 && window.readDrive().fold>.95);
  await shot('hover');
  await press('r');
  await press('Space');
  await wait(() => window.readDrive().y > 3);
  await press('p');
  await wait(() => window.voices[0].context.state==='suspended');
  const time = (await state()).time;
  await page.waitForTimeout(330);
  assert.equal((await state()).time,time);
  await press('p');
  await wait(() => window.voices[0].context.state==='running');
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await page.getByText('Paused',{ exact:true }).waitFor();
  await wait(() => window.voices[0].context.state==='suspended');
  await click('#close');
  await drivePass();
  await page.setViewportSize({width:960,height:650});
  await mountainLap();
  await press('m');
  await click('#courtyard');
  await wait(() => window.readDrive().zone==='courtyard' && !window.readDrive().infernal);
  await shot('chalk');
  await press('Enter');
  await press('e');
  assert(!(await state()).infernal);
  assert.equal((await state()).won.length,0);
  await goalLine();
  await suspension();
  for (const id of ['bowling','football','ramp','crates']) {
    console.log('Trial', id);
    await press('m');
    await click(`#${id}`);
    await page.waitForFunction(zone => window.readDrive().zone === zone,id);
    assert((await state()).hover);
    await shot(id);
    await page.keyboard.down('Shift');
    await page.keyboard.down('ArrowUp');
    await wait(() => window.readDrive().turbo);
    await wait(() => window.voices[0].frequency.value>180);
    if (id === 'ramp') {
      await wait(() => window.readDrive().y > 2.6 && window.readDrive().z < 15);
      await shot('airborne');
    }
    await page.waitForFunction(zone => window.readDrive().won.includes(zone),id);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.up('Shift');
    if (id==='football') {
      await page.locator('#goal').waitFor();
      assert.equal((await state()).goals,1);
      await wait(() => window.readDrive().goalAge>.18);
      await shot('gol');
      await press('r');
      await page.locator('#goal').waitFor({state:'hidden'});
      assert.equal((await state()).hits,0);
      assert.equal((await state()).speed,0);
      await page.keyboard.down('w');
      await wait(() => window.readDrive().goals===2);
      await page.keyboard.up('w');
      await page.locator('#goal').waitFor();
      await shot('gol-retry');
      await press('r');
      await page.locator('#goal').waitFor({state:'hidden'});
      continue;
    }
    if (id !== 'ramp') {
      assert((await state()).hits > 0);
      await press('r');
      await wait(() => window.readDrive().hits === 0 && window.readDrive().speed < .1);
    }
  }
  assert.equal((await state()).won.length,4);
  assert.equal(await page.evaluate(() => window.voices.length),4);
  await press('p');
  await click('#sound');
  await press('Escape');
  await wait(() => window.voices[0].context.state==='suspended');
  await shot('hummingbird');
  await page.keyboard.down('ArrowDown');
  await wait(() => window.readDrive().brake && window.readDrive().vz > 1);
  await shot('brakes');
  await page.keyboard.up('ArrowDown');
  await press('r');
  await page.evaluate(() => {
    const buttons = Array.from({length:17},()=>({pressed:false,value:0}));
    window.pad = {mapping:'standard',buttons,axes:[0,0]};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});
    dispatchEvent(new Event('gamepadconnected'));
  });
  const connected = (await state()).time;
  await page.waitForFunction(t => window.readDrive().time > t,connected);
  await page.evaluate(() => { window.pad.axes[0]=.62; window.pad.buttons[7].value=.9; });
  await wait(() => window.readDrive().angle>.1 && window.readDrive().speed>2);
  await page.evaluate(() => { window.pad.buttons[3].pressed=true; });
  await wait(() => !window.readDrive().hover);
  // Changing modes clears the output before the pad samples neutral. Wait for an actual poll.
  await page.evaluate(async () => {
    window.pad.buttons[3].pressed=false;
    window.pad.axes[0]=0;
    window.pad.buttons[7].value=0;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  assert.equal((await state()).throttle,0);
  await press('m');
  await page.locator('#football').focus();
  await page.evaluate(() => { window.pad.buttons[0].pressed=true; });
  await wait(()=>window.readDrive().zone==='football');
  assert.equal((await state()).device,'generic');
  assert(await page.locator('dialog').isHidden());
  await page.evaluate(() => { window.pad.buttons[0].pressed=false; });
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await press('p');
  await page.locator('dialog').waitFor();
  await page.evaluate(() => { window.pad.buttons[1].pressed=true; });
  await page.locator('dialog').waitFor({state:'hidden'});
  await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.getByText(/Graphics interrupted/).waitFor();
  assert.equal(await page.locator('details:visible').count(),5);
  await page.close();
}

async function mobileSuite() {
  const cdp = await open(390,844,{isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await captureScene('phone');
  await touchLayout();
  await page.locator('#route').tap();
  await shot('phone-map');
  await page.locator('#close').tap();
  assert.equal(await page.evaluate(()=>document.activeElement.matches('button,summary,a')),false);
  await page.locator('#guide').tap();
  await page.locator('#rain').tap();
  assert.equal(await page.locator('#rain').getAttribute('aria-pressed'),'false');
  await page.locator('#rain').tap();
  await page.locator('#close').tap();
  await stickDrive(cdp,'phone-stick');
  await access('touch');
  await page.locator('#hover').tap();
  await wait(() => !window.readDrive().hover && window.readDrive().y===0);
  await page.locator('#hover').tap();
  await wait(() => window.readDrive().hover && window.readDrive().y>1);
  await touchVisit(cdp);
  assert.equal(await page.locator('#catalog details:visible').count(),1);
  await page.locator('#title').tap();
  assert(await page.locator('#stolas[open] p').isVisible());
  assert(await page.evaluate(()=>{
    const allowed=(selector,event)=>document.querySelector(selector).firstChild
      .dispatchEvent(new Event(event,{bubbles:true,cancelable:true}));
    return ['selectstart','dragstart','contextmenu'].every(name=>
      !allowed('#close',name) && !allowed('#stolas a',name) && allowed('#stolas p',name));
  }));
  const text = await page.locator('#stolas p').boundingBox();
  await page.mouse.move(text.x+2,text.y+10);
  await page.mouse.down();
  await page.mouse.move(text.x+125,text.y+10,{steps:6});
  await page.mouse.up();
  assert.match(await page.evaluate(()=>getSelection().toString()),/English/);
  await page.evaluate(()=>getSelection().removeAllRanges());
  assert(await page.locator('#hud button, header button, #stolas > a').evaluateAll(buttons =>
    buttons.every(el=>getComputedStyle(el).userSelect==='none')));
  await shot('phone-video');
  await reflow();
  await page.locator('#close').tap();
  await released();
  assert(await page.evaluate(()=>!document.activeElement.matches('button,a,summary') && !getSelection().toString()));
  await page.locator('#route').tap();
  await page.locator('#circuit').tap();
  await page.locator('#timing').waitFor();
  await touchLayout();
  await shot('phone-circuit');
  await page.locator('#route').tap();
  await page.locator('#courtyard').tap();
  await wait(()=>window.readDrive().zone==='courtyard');
  assert.equal((await state()).circle,undefined);
  await touchLayout();
  await shot('phone-courtyard');
  assert(!(await state()).infernal);
  await page.locator('#route').tap();
  await page.locator('#city-return').tap();
  const hold = async () => {
    const r=await page.locator('#stick').boundingBox();
    const t=await page.locator('#nitro').boundingBox();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
      {x:r.x+r.width*.5,y:r.y+r.height*.16,id:1},{x:t.x+t.width/2,y:t.y+t.height/2,id:2}
    ]});
    await wait(() => document.querySelector('#pedal').valueAsNumber>90 && window.readDrive().turbo);
  };
  const release = async () => {
    await wait(() => !document.querySelector('.held') && document.querySelector('#pedal').valueAsNumber===0);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await hold();
  await page.setViewportSize({width:390,height:805});
  await wait(() => document.querySelector('#stick.held') && window.readDrive().turbo &&
    document.querySelector('#city').clientHeight===805);
  await page.setViewportSize({width:844,height:390});
  await release();
  await shot('landscape');
  await stickDrive(cdp,'landscape-stick');
  await hold();
  await press('p');
  await release();
  await press('Escape');
  await hold();
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await release();
  await click('#close');
  await page.setViewportSize({width:320,height:568});
  await page.reload();
  await page.locator('#route').waitFor();
  await page.evaluate(async () => { window.readDrive = (await import('./drive.js')).telemetry; });
  await shot('small-phone');
  await stickDrive(cdp,'small-stick');
  await page.locator('#route').tap();
  await page.locator('#ramp').tap();
  await wait(()=>window.readDrive().zone==='ramp');
  await touchLayout();
  await shot('small-trial');
  await page.setViewportSize({width:568,height:320});
  await touchLayout();
  await page.locator('#hover').tap();
  await wait(()=>window.readDrive().wheelContact);
  await touchLayout();
  await shot('small-landscape');
  await page.close();

  await open(768,1024,{reducedMotion:'reduce'});
  assert(await page.locator('#stick').isHidden());
  await captureScene('tablet-reduced');
  const still = await page.screenshot();
  await page.waitForTimeout(340);
  assert(still.equals(await page.screenshot()),'Reduced motion must rest');
  await press('h');
  await wait(()=>window.readDrive().wheelContact);
  await press('h');
  await wait(()=>window.readDrive().fold===1 && Math.abs(window.readDrive().vy)<.02);
  await shot('reduced-hover');
  await press('m');
  await click('#football');
  await page.keyboard.down('w');
  await wait(() => window.readDrive().goals===1);
  await page.keyboard.up('w');
  await page.locator('#goal').waitFor();
  assert.equal(await page.locator('#goal').evaluate(el=>el.getAnimations().length),0);
  await shot('reduced-goal');
  await page.locator('#goal').waitFor({state:'hidden'});
  await press('r');
  await page.keyboard.down('w');
  await wait(() => window.readDrive().speed>1);
  await page.keyboard.up('w');
  await page.setViewportSize({width:320,height:800});
  assert(await page.locator('#stick').isHidden());
  assert(await page.locator('[data-key="ShiftLeft"] .key').isVisible());
  await page.setViewportSize({width:768,height:1024});
  await press('p');
  for (const width of [320,383,384,385,927,928,929]) {
    await page.setViewportSize({width,height:800});
    assert(await page.locator('#stick').isHidden());
    await reflow();
    if (width===320) await shot('small-pause');
  }
  await page.addStyleTag({content:'html{font-size:200%}'});
  await reflow();
  await page.close();

  for (const mode of ['fallback','no-script']) {
    await open(320,800,{javaScriptEnabled:mode!=='no-script'},mode);
    if (mode==='fallback') await page.getByText(/WebGL 2 is unavailable/).waitFor();
    assert.equal(await page.locator('details:visible').count(),5);
    await page.locator('#amon summary').focus();
    await press('Enter');
    await page.locator('#amon[open] a[href="https://juanes545.github.io/amon-view/"]').waitFor();
    assert.equal(await page.locator('#amon .clip').getAttribute('href'),'media/amon.mp4');
    assert.deepEqual(media,[]);
    assert.equal(await page.locator('.home').getAttribute('href'),'../');
    await reflow();
    await shot(mode);
    if (mode==='fallback') await access(mode);
    await page.close();
  }
}

async function cameraChecks() {
  if (existsSync('baseline/game/index.html')) {
    page=await browser.newPage({viewport:{width:960,height:600},colorScheme:'dark'});
    await page.goto(url.replace('/studio/','/baseline/'));
    await page.locator('#route').waitFor();
    await shot('before-arrival');
    await press('m');
    await click('#bowling');
    await shot('before-bowling');
    await page.close();
  }
  await open(960,600);
  await shot('after-arrival');
  await press('m');
  await click('#bowling');
  await shot('after-bowling');
  await page.close();
  await open(960,600);
  const rates=await page.evaluate(async()=>{
    const {simulation,trials}=await import('./physics.js');
    const results=[];
    for (const hz of [60,90,120,144,165,240,0]) {
      const sim=simulation([]);
      let frames=0,stalled=0,physicsStalls=0,turnStalls=0,last=0,angle=0,raw=0;
      for (const rate of hz ? [hz,hz] : [60,240]) for (let i=0;i<rate;i++) {
        sim.advance(1/rate,{gas:.55,turn:.16,turbo:false});
        const pose=sim.pose();
        if (frames>5) {
          if (pose.z===last) stalled++;
          if (pose.angle===angle) turnStalls++;
          if (sim.car.z===raw) physicsStalls++;
        }
        frames++; last=pose.z; angle=pose.angle; raw=sim.car.z;
      }
      const end=[sim.time,sim.car.z,sim.car.angle];
      sim.park(trials[1]);
      const snap=sim.pose().z===sim.car.z && sim.pose().angle===0;
      results.push({hz,frames,stalled,turnStalls,physicsStalls,end,snap});
    }
    return results;
  });
  metrics.rates=rates;
  console.log('Presentation rates',JSON.stringify(rates));
  for (const r of rates) {
    assert.deepEqual(r.end,rates[0].end);
    assert(r.snap && !r.stalled && !r.turnStalls);
    if (r.hz>90) assert(r.physicsStalls>0);
  }
  const drag=async (dx,dy,steps=5)=>{
    await page.mouse.move(480,300);
    await page.mouse.down();
    await page.mouse.move(480+dx,300+dy,{steps});
    await page.mouse.up();
  };
  const start=await state();
  await page.mouse.move(480,300);
  assert(await page.locator('canvas').evaluate(el=>el.dispatchEvent(new WheelEvent('wheel',{ctrlKey:true,deltaY:300,cancelable:true}))));
  await page.mouse.wheel(0,850);
  await wait(()=>window.readDrive().camera.scale>2.7);
  await drag(45,-31);
  await wait(()=>window.readDrive().camera.free && window.readDrive().camera.markers.length);
  await shot('overview');
  const free=await state();
  assert.equal(free.x,start.x);
  assert.equal(free.z,start.z);
  const pin=free.camera.markers.find(p=>p.id==='stolas');
  assert(pin);
  await page.mouse.click(pin.x,pin.y);
  await playing('stolas');
  await press('Escape');
  assert((await state()).camera.free);
  await drag(-355,217);
  await drag(-355,217);
  await drag(-290,183);
  await wait(()=>window.readDrive().camera.x>90);
  await shot('remote-circuit');
  assert(!(await state()).lap.running);
  await page.mouse.down();
  await page.mouse.move(420,220);
  await page.keyboard.down('w');
  await wait(()=>!window.readDrive().camera.free && window.readDrive().speed>1);
  await page.mouse.move(200,250);
  await page.mouse.up();
  await page.keyboard.up('w');
  assert((await state()).camera.scale>2.7 && !(await state()).camera.free);
  await press('r');
  await page.mouse.wheel(0,-850);
  await wait(()=>Math.abs(window.readDrive().camera.scale-1)<.01);
  await shot('follow');
  await page.evaluate(()=>{
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
    window.explorer={buttons,axes:[0,0],mapping:'standard',id:'DualSense',index:0};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.explorer]});
    dispatchEvent(new Event('gamepadconnected'));
  });
  await wait(()=>window.readDrive().device==='playstation');
  await drag(180,-52);
  await page.evaluate(()=>{window.explorer.axes[0]=.09;});
  await page.waitForFunction(t=>window.readDrive().time>t+.2,(await state()).time);
  assert((await state()).camera.free);
  await page.evaluate(()=>{window.explorer.axes[0]=.78;});
  await wait(()=>!window.readDrive().camera.free && window.readDrive().speed>1);
  await page.evaluate(()=>{window.explorer.axes[0]=0;});
  await press('r');
  await page.emulateMedia({reducedMotion:'reduce'});
  await drag(165,-54);
  await wait(()=>window.readDrive().camera.free);
  await page.keyboard.down('c');
  await wait(()=>!window.readDrive().camera.free);
  await page.keyboard.up('c');
  await page.close();
  await open(900,620,{hasTouch:true});
  await drag(110,-40);
  await wait(()=>window.readDrive().camera.free);
  await page.locator('[data-key="Space"]').tap();
  await wait(()=>!window.readDrive().camera.free && window.readDrive().jumping);
  await page.close();
}

async function visibilityChecks() {
  await open(960,600);
  const result=await page.evaluate(async()=>{
    const T=await import('../vendor/three.module.min.js');
    const {sightlines}=await import('./view.js');
    const solid=new T.MeshBasicMaterial();
    const shape=new T.BoxGeometry();
    const first=new T.Mesh(shape,solid),second=new T.Mesh(shape,solid);
    first.position.z=6;
    second.position.set(30,0,6);
    const fade=sightlines([[first,4,8],[second,4,8]]);
    const camera=new T.PerspectiveCamera(),target=new T.Vector3();
    const samples=[];
    for (const speed of [.25,1.5]) {
      const path=[];
      for (const end of [0,10]) {
        for(let i=0;i<=Math.ceil(10/speed)+20;i++) {
          const x=Math.max(0,10-i*speed);
          target.set(end ? 10-x : x,1,0);
          camera.position.set(target.x,5,12);
          fade.update(camera,target,1/60,false);
          path.push(first.material.opacity);
          if (second.material!==solid || solid.opacity!==1) throw new Error('Shared material faded');
        }
      }
      samples.push({speed,min:Math.min(...path),last:path.at(-1),maxChange:Math.max(...path.slice(1).map((a,i)=>Math.abs(a-path[i])))});
    }
    target.x=camera.position.x=4;
    for(let i=0;i<60;i++) fade.update(camera,target,1/60,false);
    const halfway=first.material.opacity,settled=!fade.changing;
    fade.dispose();
    return {samples,halfway,settled};
  });
  metrics.occlusion=result;
  assert(result.halfway>0 && result.halfway<1 && result.settled);
  for (const s of result.samples) assert(s.min<.11 && s.last===1 && s.maxChange<.08);
  await page.mouse.move(480,300);
  await page.mouse.down();
  for (const [i,y] of [216,160,109,74,109,160,216,300].entries()) {
    await page.mouse.move(480,y,{steps:3});
    await shot(`sightline-${i}`);
  }
  await page.mouse.up();
  await page.close();
}

async function climateChecks() {
  await open(1120,700);
  assert.equal(await page.evaluate(()=>window.voices.length),0);
  await page.mouse.click(500,348);
  await wait(()=>window.voices.length===4 && window.voices[0].context.state==='running');
  async function strike(name,red) {
    const before=PNG.sync.read(await shot(`${name}-sky`));
    await page.waitForFunction(()=>window.readDrive().storm.bolt>.91,null,{timeout:90000});
    const peak=PNG.sync.read(await shot(name));
    let changed=0;
    for(let y=0;y<115;y++) for(let x=220;x<495;x++){
      const i=(y*peak.width+x)*4;
      const r=peak.data[i],g=peak.data[i+1],b=peak.data[i+2];
      if (r-before.data[i]>55 && (red ? r>g*2 && r>b*2 : b>140 && g>135)) changed++;
    }
    console.log('Bolt pixels',name,changed);
    metrics[name]=changed;
    assert(changed>65,'No visible lightning in the sky');
  }
  await strike('lightning',false);
  await wait(()=>window.readDrive().storm.thunder>=1);
  metrics.rain=await page.evaluate(()=>({weather:window.readDrive().storm,frequency:window.voices[3].frequency.value}));
  await page.keyboard.down('s');
  await wait(()=>window.readDrive().z>44);
  await page.keyboard.up('s');
  await shot('fountain');
  await wait(()=>window.readDrive().dwell>1);
  await shot('water');
  await page.waitForFunction(()=>window.readDrive().blend===1,null,{timeout:90000});
  assert.equal((await state()).storm.rain,0);
  await shot('lava');
  const strikes=(await state()).storm.thunder;
  await press('r');
  await wait(()=>window.readDrive().z===10 && window.readDrive().infernal);
  await strike('red-lightning',true);
  await page.waitForFunction(n=>window.readDrive().storm.thunder>n,strikes);
  metrics.infernal=await page.evaluate(()=>({weather:window.readDrive().storm,frequency:window.voices[3].frequency.value}));
  await press('m');
  await click('#sky-run');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().crossing && window.readDrive().flight.rings>=2);
  await shot('underworld');
  await wait(()=>window.readDrive().flight.completed===1);
  await page.keyboard.up('w');
  await press('r');
  await press('m');
  await click('#sky-run');
  await wait(()=>window.readDrive().x===154 && window.readDrive().z===-51);
  const jumpView=await state();
  await page.mouse.move(550,350);
  await page.mouse.down();
  await page.mouse.move(572,366,{steps:2});
  await page.mouse.up();
  await wait(()=>window.readDrive().camera.free);
  for(let i=0;i<6;i++) {
    const {camera}=await state();
    const dz=-3-camera.z, dx=154-camera.x;
    if (Math.hypot(dx,dz)<1.4) break;
    const factor=700/(2*Math.hypot(12,20,12)*Math.tan(43*Math.PI/360)*.707);
    const horizontal=(dz-dx)*factor/2, vertical=(dz+dx)*factor/2.8;
    const scale=Math.min(1,420/Math.abs(horizontal),255/Math.abs(vertical));
    await page.mouse.move(550,350);
    await page.mouse.down();
    await page.mouse.move(550+horizontal*scale,350+vertical*scale);
    await page.mouse.up();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  }
  const pitView=await state();
  assert(pitView.camera.free && Math.hypot(pitView.camera.x-154,pitView.camera.z+3)<3);
  assert.equal(pitView.z,jumpView.z);
  await shot('ferryman');
  await press('p');
  await click('#restore');
  await press('Escape');
  await wait(()=>window.readDrive().blend===0 && window.readDrive().storm.rain>0);
  await shot('restored-pass');
  await press('w');
  await wait(()=>!window.readDrive().camera.free);
  await page.close();
}

async function jumpSector() {
  await open(1080,675);
  await circuitChecks();
  const cases=await page.evaluate(async()=>{
    const {simulation,courtyard}=await import('./physics.js');
    const {launchGrid,gap}=await import('./circuit.js');
    const reports=[];
    for (const hell of [false,true]) for (const hover of [false,true]) for (const speed of [.3,.8,1]) {
      const sim=simulation([]), c=sim.car;
      const drive=(n,gas=0)=>{for(let i=0;i<n;i++) sim.advance(1/90,{gas,turn:0,turbo:gas===1});};
      if (hell) {
        sim.park(courtyard);c.z=courtyard.z;
        drive(800);
      }
      sim.park(launchGrid);c.hover=hover;
      drive(130);
      for (let i=0;i<1100 && !sim.flight.falls && !sim.flight.completed;i++) drive(1,speed);
      const {falls,completed,rings}=sim.flight;
      const report={hover,hell,speed,falls,completed,rings,x:c.x,z:c.z,vy:c.vy,mode:c.hover,active:sim.world.active};
      if (falls) drive(400);
      report.safe=sim.flight.falls===falls && !sim.lap.laps && !sim.lap.best && !sim.lap.record &&
        (!falls || (c.x===gap.x && c.z===gap.approach && c.angle===Math.PI));
      reports.push(report);
    }
    for (const reverse of [true,false]) {
      const sim=simulation([]);
      sim.park(launchGrid);
      const c=sim.car;
      if (reverse) Object.assign(c,{z:gap.end+.1,angle:0,vz:-14});
      else c.x+=6.5;
      for(let i=0;i<350 && !sim.flight.falls;i++) sim.advance(1/90,{gas:1,turn:0,turbo:false});
      if (sim.flight.completed || sim.flight.rings || sim.lap.laps || sim.lap.best || sim.lap.record) {
        throw new Error(`Invalid ${reverse?'reverse':'side'} crossing`);
      }
    }
    return reports;
  });
  console.log('Jump sector',JSON.stringify(cases));
  metrics.sector=cases;
  for (const c of cases) {
    assert(c.safe && c.active===c.hell && c.mode===c.hover);
    assert(c.speed===.3 ? c.falls===1 && !c.completed : c.completed===1 && c.rings===3 && !c.falls,JSON.stringify(c));
  }
  for (const model of ['gt','classic']) {
    if (model==='classic') {
      await press('p');
      await click('#classic');
      await page.locator('#classic[aria-pressed="true"]').waitFor();
      await press('Escape');
    }
    for (const mode of ['hover','road']) {
      await press('m');
      await click('#sky-run');
      if (mode==='road') {
        await press('h');
        await wait(()=>window.readDrive().wheelContact);
      }
      const {flight}=await state();
      await shot(`${model}-${mode}-grid`);
      await page.keyboard.down('w');
      await wait(()=>window.readDrive().crossing && window.readDrive().flight.rings>=1);
      await shot(`${model}-${mode}-rings`);
      await page.waitForFunction(n=>window.readDrive().flight.completed>n,flight.completed);
      await page.keyboard.up('w');
      await shot(`${model}-${mode}-landed`);
      assert.equal((await state()).flight.falls,flight.falls);
    }
  }
  await page.close();
}

async function stormChecks() {
  await open(1120,700);
  const result=await page.evaluate(async baseline=>{
    const data={};
    for (const path of baseline ? ['baseline','studio'] : ['studio']) {
      const {simulation,trials,ground}=await import(`/${path}/game/physics.js`);
      const idle={gas:0,turn:0,turbo:false};
      const samples=data[path]=[];
      for (const hz of [30,60,90,144]) for (const slope of [false,true]) for (const hover of [false,true]) {
        const sim=simulation([]),c=sim.car;
        if (slope) {sim.park(trials[2]);c.z=30;}
        c.hover=hover;
        for (let i=0;i<3*hz;i++) sim.advance(1/hz,idle);
        const rest=c.y;
        sim.jump();
        const impulse=c.vy;
        let peak=0,air=0;
        for(let i=1;i<=hz*3;i++) {
          sim.advance(1/hz,idle);
          peak=Math.max(peak,c.y-rest);
          if (c.y<=rest+.05 && c.vy<=0) {air=i/hz;break;}
        }
        samples.push({hz,slope,hover,impulse,air,peak});
      }
    }
    const {simulation,trials,onPad}=await import('./physics.js');
    const idle={gas:0,turn:0,turbo:false};
    const cycles=[];
    for (const hz of [30,60,90,144]) {
      const sim=simulation([]), c=sim.car;
      const boost={gas:1,turn:0,turbo:true};
      for(let i=0;i<7*hz;i++) sim.advance(1/hz,boost);
      const empty=c.empty && !c.turbo;
      for(let i=0;i<7*hz;i++) sim.advance(1/hz,idle);
      const full=c.nitro;
      sim.advance(.1,boost);
      cycles.push({hz,empty,full,restart:c.turbo});
    }
    const resets=[];
    for (const t of trials) {
      const sim=simulation([]);
      sim.park(t);
      const c=sim.car;
      const free=sim.walls.every(w=>Math.abs(w.x-t.x)>w.w+9 || w.z+w.d<t.z-12 || w.z-w.d>t.z+18);
      Object.assign(c,{vx:3,vz:-6,angle:.86,hover:false,y:0});
      for (const b of sim.bodies) {b.hit=true;b.x+=1;}
      sim.won.add('football');
      const pose=JSON.stringify(c);
      sim.retry(t);
      const scoped=sim.bodies.every(b=>b.zone===t ? !b.hit && b.x===b.home.x : b.hit);
      const same=JSON.stringify(c)===pose && sim.won.has('football');
      c.z=t.z;
      sim.retry(t);
      resets.push({id:t.id,free,scoped,same,outside:!sim.interaction() && sim.retries===1 && !onPad(t,c.x,c.z)});
    }
    return {data,cycles,resets};
  },existsSync('baseline/game/index.html'));
  metrics.mechanics=result;
  console.log('Mechanics',JSON.stringify(result));
  result.data.studio.forEach((r,i)=>{
    assert(r.air>0 && r.peak>2);
    if (result.data.baseline) assert(r.air<result.data.baseline[i].air);
  });
  for (const r of result.cycles) assert(r.empty && r.full===1 && r.restart);
  for (const r of result.resets) assert(r.scoped && r.same && r.outside && r.free,JSON.stringify(r));
  await press('h');
  await wait(()=>window.readDrive().wheelContact);
  await press('f');
  assert(!(await state()).jumping);
  await page.keyboard.down('n');
  await page.waitForFunction(t=>window.readDrive().time>t+.22,(await state()).time);
  await page.keyboard.up('n');
  assert(!(await state()).turbo && !(await state()).speed);
  await page.keyboard.down('d');
  await wait(()=>window.readDrive().marks>12);
  await shot('stationary-skid');
  await page.keyboard.down('w');
  await page.keyboard.down('c');
  await page.keyboard.down('Shift');
  await wait(()=>window.readDrive().drift>.7 && window.readDrive().turbo);
  await shot('drift-nitro');
  await page.keyboard.up('c');
  await wait(()=>window.readDrive().drift<.4 && window.readDrive().turbo && !window.readDrive().jumping);
  await page.keyboard.down('Space');
  await wait(()=>window.readDrive().y>1 && !window.readDrive().skid);
  const vy=(await state()).vy;
  await page.keyboard.down('Space');
  assert((await state()).vy<=vy);
  await page.keyboard.up('Space');
  await press('Escape');
  const charge=(await state()).nitro;
  await page.waitForTimeout(300);
  assert.equal((await state()).nitro,charge);
  await press('Escape');
  for (const key of ['d','w','Shift']) await page.keyboard.up(key);
  await wait(()=>!window.readDrive().turbo && window.readDrive().drift<.05);
  await press('r');
  await wait(()=>!window.readDrive().marks);
  await page.keyboard.down('c');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().drift>.75);
  assert.equal((await state()).marks,0);
  await shot('hover-slide');
  await page.keyboard.up('c');
  await page.keyboard.up('w');
  await page.close();
}

async function bogotaChecks() {
  await open(1120,700);
  await captureScene('arrival');
  const routes=await page.evaluate(async()=>{
    const {simulation,ground}=await import('./physics.js');
    const {ascent,lookout,airport,airfield}=await import('./west.js');
    const {taxiAt}=await import('./bogota.js');
    const {Object3D}=await import('../vendor/three.module.min.js');
    const {monument}=await import('./plaza.js');
    const taxi=new Object3D();
    for(const second of [true,false]) for(let frame=0;frame<1200;frame++) {
      const time=frame/60;
      taxiAt(taxi,time,second);
      const {x,z}=taxi.position;
      if (Math.hypot(x-monument.x,z-monument.z)<monument.radius+2) throw new Error('Taxi inside plinth');
      if (time>=7 && time<17 && Math.abs(x+49)<9) throw new Error('Taxi in bus crossing outside its signal');
    }
    const routes=[];
    for(const hover of [true,false]) for(const start of [ascent,lookout,airport,airfield]) {
      const sim=simulation([]),car=sim.car;
      sim.park(start);
      car.hover=hover;
      const run=(gas)=>sim.advance(1/90,{gas,turn:0,turbo:false});
      for(let i=0;i<160;i++) run(0);
      let peak=0,error=0,contact=0;
      for(let i=0;i<950;i++){
        run(.88);
        peak=Math.max(peak,car.y);
        error=Math.max(error,Math.abs(car.y-ground(car.x,car.z)-(hover ? 1.6076:0)));
        if (car.wheelContact || car.contact) contact++;
        if (start.angle<0 ? car.x<=-193 : car.x>=-62) break;
      }
      routes.push({id:start.id,hover,x:car.x,peak,error,contact});
    }
    return routes;
  });
  metrics.routes=routes;
  console.log('West roads',JSON.stringify(routes));
  for(const r of routes){
    assert(['ascent','airport'].includes(r.id) ? r.x<=-193 : r.x>=-62);
    assert(r.contact>400 && r.error<.92,JSON.stringify(r));
  }
  const visit=async id=>{
    await press('m');
    await click(`#${id}`);
    await page.waitForFunction(t=>window.readDrive().time>t+.15,(await state()).time);
  };
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().life.waves>0);
  await shot('wet-ripples');
  await page.keyboard.up('w');
  await visit('ascent');
  await shot('west-junction');
  await page.keyboard.down('w');
  for(const [x,label] of [[-92,'tunnel'],[-133,'bridge'],[-188,'summit']]){
    await page.waitForFunction(x=>window.readDrive().x<x,x);
    await shot(label);
  }
  await page.keyboard.up('w');
  await press('r');
  await wait(()=>window.readDrive().x===-194 && window.readDrive().angle>1.5);
  await wait(()=>window.readDrive().life.panorama>.99);
  await shot('lookout');
  await press('h');
  await wait(()=>window.readDrive().wheelContact);
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().x>-145);
  await shot('downhill');
  await wait(()=>window.readDrive().x>-67);
  await page.keyboard.up('w');
  await visit('airport');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().x<-150);
  await page.keyboard.up('w');
  await shot('airport');
  await page.close();

  // Render the production scene at fixed simulation times, independent of runner speed.
  page=await browser.newPage({viewport:{width:1120,height:700},colorScheme:'dark'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(`${url}scene.html`,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0"><canvas style="width:100vw;height:100vh;display:block"></canvas>'}));
  await page.goto(`${url}scene.html`);
  await page.evaluate(async()=>{
    const [{simulation},{createCity},{storm}]=await Promise.all([
      import('./physics.js'),import('./city.js'),import('./effects.js')]);
    const parsed=new DOMParser().parseFromString(await (await fetch('./')).text(),'text/html');
    const stops=[...parsed.querySelectorAll('details')].map(el=>Object.assign(el,{x:+el.dataset.x,z:+el.dataset.z}));
    const canvas=document.querySelector('canvas');
    const sim=simulation(stops),city=createCity(canvas,canvas.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true}),sim,stops);
    const weather=storm();
    window.at=async (t,x,z,classic)=>{
      while (sim.time<t-.005) sim.advance(Math.min(.1,t-sim.time),{gas:0,turn:0});
      sim.park({x,z,angle:0});
      if (classic) await city.selectClassic(true);
      weather.update(t,true,false,false,{strike(){}});
      city.render(.1,false,true,weather);
      return {...city.life,calls:city.info.render.calls,triangles:city.info.render.triangles};
    };
  });
  const samples={};
  for (const [name,t,x,z,classic=false] of [
    ['transit',5,-42,-27],['bus-stop',5.8,-42,-27],['red',8.2,-40,16],['green',11,-40,16],
    ['takeoff',14,-190,54],['amon-crossing',20.8,-49,-54],['dawn',23,0,10],['day',45,0,10],['dusk',70,0,10],['night',90,0,10],
    ['classic',91,0,10,true],['cableway',92,-20,-34,true]
  ]) {
    samples[name]=await page.evaluate(args=>window.at(...args),[t,x,z,classic]);
    const image=await shot(name);
    if (name==='amon-crossing') checkCoupe(PNG.sync.read(image),name);
  }
  metrics.samples=samples;
  assert(samples.transit.traffic.stop && samples['bus-stop'].traffic.bus===samples.transit.traffic.bus);
  assert(samples.night.reflection>samples.day.reflection && samples.classic.reflection===samples.night.reflection);
  assert(!samples.red.traffic.green && samples.green.traffic.green && samples.green.traffic.bus!==samples.red.traffic.bus);
  assert(samples.takeoff.plane>8);
  assert(samples.day.sun===1 && samples.dawn.sun>0 && samples.dusk.sun>0 && samples.night.sun===0);
  assert(samples.day.traffic.drone!==samples.dawn.traffic.drone && samples.day.traffic.shuttle!==samples.dawn.traffic.shuttle);
  assert(Object.values(samples).every(s=>s.calls<180));
  await page.close();
}

async function escapeChecks() {
  await open(1120,700);
  const runs=await page.evaluate(async()=>{
    const {simulation,courtyard}=await import('./physics.js');
    const result=[];
    for(const hover of [false,true]) {
      const sim=simulation([]),c=sim.car;
      const run=(n,gas=0)=>{for(let i=0;i<n;i++)sim.advance(1/90,{gas,turn:0,turbo:false});};
      sim.startEscape();
      if (sim.escape.active) throw new Error('Escape available in the city');
      sim.park(courtyard);c.z=courtyard.z;
      run(760);
      const frozen=sim.localTime;
      sim.won.add('bowling');
      sim.lap.best=31;
      sim.startEscape();run(1120);
      const timeout=sim.escape.failed && sim.world.active && sim.escape.won===0;
      sim.startEscape();sim.park();run(620,1);
      const shortcut=sim.world.active && !sim.escape.active && !sim.escape.won;
      c.hover=hover;
      sim.startEscape();
      for(let i=0;i<1080 && sim.escape.active;i++) run(1,1);
      const restored=!sim.world.active && sim.localTime===frozen && sim.won.has('bowling') && sim.lap.best===31;
      for(let i=0;i<300;i++) sim.advance(1/90,{gas:1,turn:0,turbo:true});
      result.push({hover,timeout,shortcut,restored,mode:c.hover,clearance:c.x+207,...sim.escape});
    }
    return result;
  });
  metrics.escapes=runs;
  console.log('Escape runs',JSON.stringify(runs));
  for(const run of runs) assert(run.timeout && run.shortcut && run.restored && run.won===1 && run.next===4 && run.hover===run.mode && run.clearance>=7);
  await press('p');
  assert(await page.locator('#escape').isHidden());
  await press('Escape');
  await press('v');
  await page.keyboard.down('s');
  await wait(()=>window.readDrive().z>44);
  await page.keyboard.up('s');
  await wait(()=>window.readDrive().dwell>1);
  await page.waitForFunction(()=>window.readDrive().blend>.42,null,{timeout:90000});
  await shot('cracks-opening');
  await wait(()=>window.readDrive().blend===1 && window.readDrive().life.heat===1);
  const frozen=await state();
  await press('r');
  await wait(()=>window.readDrive().z===10 && window.readDrive().life.beast);
  await shot('eclipse-gt');
  await page.waitForFunction(x=>Math.abs(window.readDrive().life.beast-x)>.25,frozen.life.beast);
  await press('h');await wait(()=>window.readDrive().wheelContact);
  await shot('burning-gt');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().zone==='stolas');
  await page.keyboard.up('w');
  await press('Enter');
  await playing('stolas');
  await press('Escape');
  await press('r');
  await press('p');
  await click('#classic');
  await page.locator('#classic[aria-pressed="true"]').waitFor();
  await press('Escape');
  await wait(()=>window.readDrive().life.classic && window.readDrive().life.heat===1);
  await shot('eclipse-classic');
  await press('h');
  await wait(()=>window.readDrive().wheelContact);
  await shot('burning-classic');
  assert.equal((await state()).localTime,frozen.localTime);
  await press('p');
  await shot('start-escape');
  await click('#escape');
  await wait(()=>window.readDrive().escape.active);
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().escape.next===1);
  await page.keyboard.up('w');
  await press('p');
  const paused=await state();
  await page.waitForTimeout(300);
  assert.equal((await state()).time,paused.time);
  await press('Escape');
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().x<-145 && window.readDrive().escape.next===2);
  await shot('escape-bridge');
  await page.keyboard.down('Shift');
  await wait(()=>window.readDrive().escape.won===1);
  await wait(()=>window.readDrive().x<=-200);
  await page.keyboard.up('Shift');
  await page.keyboard.up('w');
  await wait(()=>window.readDrive().blend===0 && window.readDrive().life.heat===0);
  const done=await state();
  assert(!done.infernal && !done.raining && done.life.classic && !done.hover && done.escape.best<=12 && done.x>=-200);
  assert(await page.locator('#timing').isHidden());
  assert(!done.camera.free && done.life.panorama>.98);
  await shot('escaped');
  await page.close();
}

async function escapeHudChecks() {
  await open(960,600,{reducedMotion:'reduce'});
  const mapTo=async id=>{await press('m'); await click(`#${id}`);};
  const start=async()=>{
    if (!await page.locator('dialog').isVisible()) await press('p');
    await click('#escape');
    await wait(()=>window.readDrive().escape.active && !window.readDrive().escape.failed &&
      document.querySelector('#sector').textContent==='Escape 1/4');
    await page.locator('#next').waitFor({state:'visible'});
    assert.equal(await page.locator('#next').getAttribute('cx'),'-82');
    assert.equal((await state()).throttle,0);
  };
  await mapTo('courtyard');
  await enterCourtyard();
  await page.waitForFunction(()=>window.readDrive().blend===1,null,{timeout:90000});
  await start();
  await page.waitForFunction(()=>window.readDrive().escape.failed,null,{timeout:150000});
  assert.equal(await page.locator('#clock').textContent(),'Time up');
  assert.equal(await page.locator('#sector').textContent(),'Retry in Pause');
  assert(await page.locator('#next').isHidden());
  await press('p');
  const frozen=(await state()).time;
  await page.waitForTimeout(300);
  assert.equal((await state()).time,frozen);
  await start();
  await page.keyboard.down('s');
  await wait(()=>window.readDrive().escape.failed);
  await page.keyboard.up('s');
  assert.equal(await page.locator('#clock').textContent(),'Off course');
  await shot('off-course');
  await page.locator('#timing').waitFor({state:'hidden'});
  assert(!(await state()).escape.failed);
  assert((await state()).infernal);
  await start();
  await press('p');
  await click('#restore');
  await press('Escape');
  await wait(()=>window.readDrive().blend===0 && window.readDrive().raining);
  assert(await page.locator('#timing').isHidden());
  assert(!(await state()).escape.active);
  await mapTo('courtyard');
  await enterCourtyard();
  await page.waitForFunction(()=>window.readDrive().blend===1,null,{timeout:90000});
  await start();
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().escape.won===1);
  await page.keyboard.up('w');
  await press('m');
  const won=await state();
  assert(won.time-won.escape.finished<2.1);
  await click('#circuit');
  await wait(()=>document.querySelector('#clock').textContent==='Start line');
  assert.equal(await page.locator('#sector').textContent(),'');
  assert.equal(await page.locator('#next').getAttribute('cx'),'88');
  assert(await page.locator('#next').isVisible());
  await wait(()=>window.readDrive().blend===0 && window.readDrive().life.heat===0);
  const restored=await state();
  assert(!restored.camera.free && !restored.life.panorama && restored.raining && !restored.escape.failed);
  assert.equal(restored.throttle,0);
  await page.keyboard.down('w');
  await wait(()=>window.readDrive().lap.running);
  await page.keyboard.up('w');
  assert.equal(await page.locator('#sector').textContent(),'Gate 1/4');
  await shot('circuit-after-escape');
  await page.close();
}

async function escapeInputs() {
  const cdp=await open(390,844,{isMobile:true,hasTouch:true});
  const point=async (selector,id)=>{
    const r=await page.locator(selector).boundingBox();
    return {id,x:r.x+r.width/2,y:r.y+r.height/2};
  };
  const hold=(...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints});
  const release=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.locator('#route').tap();
  await page.locator('#courtyard').tap();
  await page.locator('#hover').tap();
  await wait(()=>window.readDrive().wheelContact);
  const gas=await point('[data-key="Gas"]',1),brake=await point('[data-key="Brake"]',2);
  const touchStop=await enterCourtyard({accelerate:()=>hold(gas),brake:()=>hold(gas,brake),release});
  assert(touchStop.device==='touch' && touchStop.wheelContact);
  await page.waitForFunction(()=>window.readDrive().blend===1,null,{timeout:90000});
  assert((await state()).dwell>=5.999);
  await page.locator('#guide').tap();
  await shot('mobile-escape-menu');
  await page.locator('#escape').tap();
  await wait(()=>window.readDrive().escape.active);
  await touchLayout();
  await hold(await point('#nitro',1));
  await wait(()=>window.readDrive().escape.next===1);
  await shot('mobile-escape');
  await wait(()=>window.readDrive().escape.won===1 && window.readDrive().x<=-200);
  await release();
  await wait(()=>window.readDrive().blend===0 && window.readDrive().life.panorama>.99);
  const restored=await state();
  assert(restored.raining && !restored.hover && !restored.life.classic && restored.x>=-200);
  await shot('mobile-restored');
  await page.close();

  await open(1024,640);
  await page.evaluate(()=>{
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}));
    window.escapePad={buttons,axes:[0,0],mapping:'standard',id:'DualSense',index:0};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.escapePad]});
    dispatchEvent(new Event('gamepadconnected'));
  });
  await wait(()=>window.readDrive().device==='playstation');
  const pressPad=async index=>page.evaluate(async i=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    window.escapePad.buttons[i].pressed=true;
    await frame();await frame();
    window.escapePad.buttons[i].pressed=false;
    await frame();await frame();
  },index);
  await pressPad(11);
  await pressPad(13);
  await pressPad(13);
  await pressPad(14);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'courtyard');
  await pressPad(0);
  const triggers=(gas,brake)=>page.evaluate(([gas,brake])=>{
    window.escapePad.buttons[7].value=gas;
    window.escapePad.buttons[6].value=brake;
  },[gas,brake]);
  const padStop=await enterCourtyard({accelerate:()=>triggers(1,0),brake:()=>triggers(0,1),release:()=>triggers(0,0)});
  assert(padStop.device==='playstation' && padStop.hover);
  await page.waitForFunction(()=>window.readDrive().blend===1,null,{timeout:90000});
  assert((await state()).dwell>=5.999);
  await pressPad(9);
  await pressPad(13);
  await pressPad(13);
  await pressPad(13);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'escape');
  await pressPad(0);
  await wait(()=>window.readDrive().escape.active);
  await triggers(1,0);
  await wait(()=>window.readDrive().x<-78);
  await shot('gamepad-escape');
  await wait(()=>window.readDrive().escape.won===1);
  await triggers(0,0);
  await wait(()=>window.readDrive().blend===0 && window.readDrive().raining);
  assert((await state()).hover);
  await shot('gamepad-restored');
  await page.close();
}

try {
  if (!suite || suite==='escape-inputs') await escapeInputs();
  if (!suite || suite==='escape') { await escapeChecks(); await escapeHudChecks(); }
  if (!suite || suite==='bogota') await bogotaChecks();
  if (!suite || suite==='sector') await jumpSector();
  if (!suite || suite==='climate') await climateChecks();
  if (!suite || suite==='camera') { await cameraChecks(); await visibilityChecks(); }
  if (!suite || suite==='storm') await stormChecks();
  if (!suite || suite==='zones') await zoneChecks();
  if (!suite || suite==='menus') await menus();
  if (!suite || suite==='discovery') await visitSuite();
  if (!suite || suite==='touch') await mobileSuite();
  if (!suite || suite==='drive') await driveSuite();
  assert.deepEqual(errors,[]);
} catch (error) {
  if (!page.isClosed()) {
    console.log(await page.evaluate(() => window.readDrive?.()));
    await shot('failure');
  }
  throw error;
} finally {
  writeFileSync(`${out}/metrics.json`,JSON.stringify({ ...metrics,errors },null,2));
  await browser.close();
}
