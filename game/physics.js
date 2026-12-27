import { track, cityExit, elevation, grade, limitCircuit, lapTimer, gap, hoops, pit, incline, slope, launchGrid } from './circuit.js';
import { plaza, monument, cityBounds, signPhysics, ritual } from './plaza.js';
import {altitude,gradient,confine,ascent,lookout,airport,airfield,escapeGates} from './west.js';

export const trials = [
  { id: 'bowling', name: 'Bowling', goal: 'Knock down three pins', x: -26, z: -29 },
  { id: 'football', name: 'Football', goal: 'Put the ball in the net', x: 22, z: -29 },
  { id: 'ramp', name: 'High Jump', goal: 'Launch off the ramp and clear the stripe', x: -26, z: 29 },
  { id: 'crates', name: 'Market', goal: 'Scatter three coffee crates', x: 26, z: 22 }
];
export const courtyard = { id:'courtyard', x:0, z:52, radius:6.4 };
export const padOffset=15.5;
export function onPad(t,x,z) {
  return Math.abs(x-t.x)<=4.3 && Math.abs(z-t.z-padOffset)<=2.3;
}
export const blocks = [
  ['arcade',55,0,'Arcade','#ff3cd1'],
  ['clock',-26,-54,'Clock tower','#ab9bff'],
  ['clinic',-49,54,'Clinic','#53ddd8'],
  ['exchange',-11,77,'Exchange','#a7eb69'],
  ['records',36,77,'Records','#ff757e']
].map(([id,x,z,sign,color])=>({id,x,z,dataset:{sign,color}}));
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const decay = (value, target, rate, dt) => target + (value - target) * Math.exp(-rate * dt);
const ramp = trials[2];
const gravity = 9.81;
const spring = 12500/1000;
const reach = 2;
export const rideHeight = reach*(1-gravity/(4*spring));
const supports = [[-.847,1.21],[.847,1.21],[-.847,-1.61],[.847,-1.61]];
const tick = 1/90;
const poseFields=['x','y','z','angle','pitch','roll','wheels','fold','steer'];

export function ground(x, z) {
  if (x<cityBounds.west) return altitude(x,z);
  if (pit(x,z)) return -8;
  if (incline(x,z)) return elevation(x)+(z-gap.ramp)*slope;
  if (x>track.x) return elevation(x);
  const run = ramp.z + 4 - z;
  return Math.abs(x - ramp.x) <= 4 && run >= 0 && run <= 7 ? run * .36 : 0;
}

function suspend(car,fx,fz,dt,ax,az) {
  const floor = ground(car.x,car.z);
  car.lift=clamp(car.lift+(car.hover ? 1 : -1)*dt*1.55,0,1);
  const lift=car.lift*car.lift*(3-2*car.lift);
  const surge=clamp((ax*fx+az*fz)/55,-1,1);
  const sway=clamp((az*fx-ax*fz)/45,-1,1);
  const trim=lift*(.16*Math.min(1,car.speed/25)+.09*surge-.1*Math.abs(sway));
  const extension=reach-rideHeight*(1-lift)+trim;
  let up = car.jumping ? -18.5 : -gravity, pitch = 0, roll = 0;
  let contact = 0;
  // The probe origin is 20 cm ahead of the midpoint between the two axles.
  for (const [side,forward] of supports) {
    if (car.crossing && car.z<gap.end) break;
    const arm = forward+.2;
    const x = car.x+forward*fx-side*fz, z = car.z+forward*fz+side*fx;
    const height = ground(x,z);
    const distance = car.y + arm*Math.sin(car.pitch) + side*Math.sin(car.roll) - height;
    if (distance >= extension || !lift) continue;
    const speed = car.vy + arm*car.pitchRate + side*car.rollRate +
      (x<cityBounds.west ? -car.vx*gradient(x,z) : x>track.x ? -car.vx*grade(x)-(incline(x,z)?car.vz*slope:0) : height ? car.vz*.36 : 0);
    const force = clamp(spring*(extension-distance)/reach - 1.3*speed,0,2*spring);
    if (!force) continue;
    up += force;
    pitch += arm*force;
    roll += side*force;
    contact++;
  }
  const rampAngle = floor && car.x>=cityBounds.west && car.x<track.x ? Math.atan(.36) : incline(car.x,car.z) ? -Math.atan(slope) : 0;
  const rise=car.x<cityBounds.west ? gradient(car.x,car.z) : grade(car.x);
  const hill = Math.atan(rise);
  if (contact) {
    pitch+=4*surge*lift;
    roll+=3*sway*lift;
  } else if (!car.hover && car.y <= floor+.08) {
    pitch += 52*(-fz*rampAngle+fx*hill-car.pitch);
    roll += 52*(-fx*rampAngle-fz*hill-car.roll);
  } else {
    pitch -= 6*car.pitch;
    roll -= 6*car.roll;
  }
  car.pitchRate += (pitch/1.6 - 5*car.pitchRate)*dt;
  car.rollRate += (roll/.85 - 5*car.rollRate)*dt;
  car.pitch = clamp(car.pitch+dt*car.pitchRate,-.48,.48);
  car.roll = clamp(car.roll+dt*car.rollRate,-.4,.4);
  car.vy += (up - (contact ? 1.5 : .2)*car.vy)*dt;
  car.y += car.vy*dt;
  if (car.y <= floor) {
    car.y = floor;
    car.vy = car.x<cityBounds.west || car.x>track.x ? car.vx*rise+(incline(car.x,car.z)?car.vz*slope:0) : Math.max(0,floor ? -car.vz*.36 : 0);
  }
  if (car.jumping && car.vy<=0 && (contact || car.y<=floor)) car.jumping=false;
  car.contact = contact;
  car.grounded = car.y-floor <= 5;
  car.wheelContact = !car.hover && !lift && car.y-floor<.025 && car.vy-car.vx*rise<.25;
  // The centre can be on a lip while one or both rear tires are still in the air.
  if (car.wheelContact) {
    const rearX=car.x-fx*1.78, rearZ=car.z-fz*1.78;
    const axle=car.y-1.78*Math.sin(car.pitch);
    for (let side=-1;side<=1;side+=2) {
      const surface=ground(rearX-fz*side*1.39,rearZ+fx*side*1.39);
      if (Math.abs(axle+side*1.39*Math.sin(car.roll)-surface)>.17) car.wheelContact=false;
    }
  }
  // Extend the wheels before touchdown, even when switching modes mid-jump.
  car.fold = Math.min(lift,clamp((car.y-floor)/.65,0,1));
}

export function simulation(stops) {
  const car = {};
  const previous={}, presented={};
  const lap = lapTimer();
  const sign=signPhysics(), world=ritual(courtyard);
  let goals = 0, lastGoal = -Infinity;
  const won = new Set();
  const bodies = [];
  const walls = [...stops,...blocks].map(s => ({ x: s.x - 9, z: s.z - 12, w: 5.6, d: 3.6 }));
  for (const side of [-1,1]) walls.push({x:-49+8*side,z:29*side,w:1.4,d:7});
  let launch = false;
  let checkpoint;
  let time = 0;
  let localTime=0;
  const escape={active:false,next:0,start:0,best:0,won:0,failed:false,finished:-Infinity,
    get showingResult(){return time-this.finished<2.1;}
  };
  let accumulator = 0, reload = 0, refill=0, retries=0;
  const flight={rings:0,falls:0,completed:0,landedAt:-Infinity,passed:new Float64Array(hoops.length)};
  function clearFlight() {
    car.crossing=false;
    flight.rings=0;
    flight.passed.fill(-Infinity);
    flight.landedAt=-Infinity;
  }
  car.nitro=1;
  function add(zone, x, z, radius) {
    const home = { x: zone.x + x, z: zone.z + z };
    bodies.push({ zone, home, radius, ...home, vx: 0, vz: 0, tilt: 0, spin: 0, hit: false });
  }
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) add(trials[0], (i - row / 2) * 1.65, -row * 1.75, .63);
  }
  add(trials[1], 0, 1, 1);
  for (let row = 0; row < 3; row++) {
    for (let col = -1; col <= 1; col++) add(trials[3], col * 2.5, 3 - row * 3, .94);
  }
  function cancelEscape() {
    escape.active=escape.failed=false;
    escape.finished=-Infinity;
    escape.next=0;
  }
  function park(zone) {
    cancelEscape();
    previous.spawn=-1;
    accumulator=0;
    checkpoint = zone;
    clearFlight();
    world.leave();
    lap.reset();
    launch = false;
    lastGoal = -Infinity;
    Object.assign(car, {
      x: zone===monument ? monument.x+7.8 : zone?.x ?? 0,
      z: zone?.angle!==undefined || zone===track || zone===cityExit || zone===plaza || zone===launchGrid ? zone.z
        : zone ? zone.z + (zone.goal ? padOffset : zone===courtyard ? 12 : zone===monument ? 4.8 : 1) : 10,
      y: rideHeight+(zone===launchGrid ? elevation(zone.x) : zone===lookout ? altitude(zone.x,zone.z) : 0), vy: 0, vx: 0, vz: 0,
      angle: zone?.angle ?? (zone===cityExit ? -Math.PI/2 : zone===launchGrid ? Math.PI : 0), steer: 0, roll: 0, pitch: 0,
      yawRate: 0, rollRate: 0, pitchRate: 0, grounded: true, contact: 4, fold: 1, lift: 1,
      hover: true, brake: false, turbo: false, speed: 0, wheels: 0, wheelContact:false,
      spawn:(car.spawn??0)+1,drift:0,skid:0,jumping:false
    });
    if (zone?.goal) resetProps(zone);
  }
  function startEscape() {
    if (!world.active || escape.active) return;
    const hover=car.hover;
    park(ascent);
    if (!hover) Object.assign(car,{hover:false,y:0,contact:0,wheelContact:true,fold:0,lift:0});
    escape.active=true;
    escape.start=time;
  }
  function advanceEscape(oldX) {
    if (!escape.active) {
      if (escape.failed && !escape.showingResult) cancelEscape();
      return;
    }
    if (!world.active) return cancelEscape();
    if (time-escape.start>12 || car.x>-54 || Math.abs(car.z)>7) {
      escape.active=false;
      escape.failed=true;
      escape.finished=time;
      return;
    }
    const gate=escapeGates[escape.next];
    if (oldX>gate && car.x<=gate && oldX-car.x<1 && Math.abs(car.z)<=5.75) {
      if (++escape.next===escapeGates.length) {
        const elapsed=time-escape.start;
        escape.best=escape.best ? Math.min(escape.best,elapsed) : elapsed;
        escape.finished=time;
        escape.won++;
        escape.active=false;
        world.restore();
      }
    }
  }
  function resetProps(zone) {
    if (zone===ramp) launch=false;
    if (zone===trials[1]) lastGoal=-Infinity;
    for (const b of bodies) if (b.zone===zone) {
      Object.assign(b,b.home,{vx:0,vz:0,tilt:0,spin:0,hit:false});
    }
  }
  function retry(zone) {
    if (!zone?.goal || interaction()!==zone) return;
    resetProps(zone);
    retries++;
  }
  park();
  function nearby() {
    if (Math.hypot(car.x-courtyard.x,car.z-courtyard.z)<13) return courtyard;
    for (const t of trials) if (onPad(t,car.x,car.z)) return t;
    if (Math.hypot(car.x-monument.x,car.z-monument.z)<10.6) return monument;
    if (Math.abs(car.x)<16.5 && car.z>=16 && car.z<35) return plaza;
    for (const s of stops) if (Math.hypot(car.x-s.x,car.z-s.z)<5.2) return s;
    for (const t of trials) if (Math.abs(car.x-t.x)<8 && Math.abs(car.z-t.z)<13.5) return t;
  }
  function jump() {
    if (time<reload || car.jumping || car.crossing || !car.grounded) return;
    car.vy+=12.2;
    car.jumping=true;
    reload=time+1.45;
  }
  function fall() {
    const hover=car.hover;
    clearFlight();
    lap.reset();
    flight.falls++;
    Object.assign(car,{x:gap.x,z:gap.approach,y:elevation(gap.x)+(hover?rideHeight:0),
      vx:0,vy:0,vz:0,angle:Math.PI,steer:0,pitch:0,roll:0,yawRate:0,pitchRate:0,rollRate:0,
      turbo:false,brake:false,drift:0,skid:0,jumping:false,speed:0,spawn:car.spawn+1,
      grounded:true,wheelContact:!hover,contact:hover?4:0,fold:+hover,lift:+hover});
    reload=time;
  }
  function crossing(oldX,oldZ) {
    if (!car.crossing && Math.abs(car.x-gap.x)>10) return;
    const deck=elevation(car.x);
    if (oldZ<gap.edge && car.z>=gap.edge) {
      clearFlight();
      car.crossing=true;
      if (!car.jumping && car.vz>0) {
        car.vy=clamp(car.vz*.52,2,7.8);
        car.y=Math.max(car.y,deck+gap.height);
      }
    }
    if (pit(car.x,car.z) && !car.crossing) {
      clearFlight();
      lap.reset();
      car.crossing=true;
    }
    if (!car.crossing) return;
    if (car.y<deck-.1 || car.z<gap.edge || (oldZ<gap.end && car.z>=gap.end && car.y<deck)) {
      fall();
      return;
    }
    if (car.z<oldZ && car.z<gap.end) {
      flight.rings=0;
      lap.reset();
    }
    const z=hoops[flight.rings];
    if (oldZ<z && car.z>=z) {
      const u=(z-oldZ)/(car.z-oldZ);
      const x=oldX+(car.x-oldX)*u;
      if (Math.hypot(x-gap.x,car.y+car.vy*tick*u+1-14)<4.55) flight.passed[flight.rings++]=time;
    }
    if (oldZ<gap.end && car.z>=gap.end && flight.rings!==hoops.length) lap.reset();
    if (car.z>=gap.end && car.vy<=0 && car.y-deck<=(car.hover?2.1:.15)) {
      car.crossing=false;
      if (flight.rings===hoops.length) {
        lap.landed=true;
        flight.completed++;
        flight.landedAt=time;
      }
    }
  }
  function interaction() {
    const zone=nearby();
    if (zone?.goal && (!onPad(zone,car.x,car.z) || car.y>2.4)) return;
    if (zone!==courtyard && (zone!==plaza || sign.moved)) return zone;
  }

  function collide(previousX,previousZ) {
    if (car.x<cityBounds.west) {
      confine(car,previousX,previousZ);
      return;
    }
    const dx=car.x-monument.x, dz=car.z-monument.z;
    const distance=Math.hypot(dx,dz);
    if (distance<monument.radius+2.85) {
      const nx=distance ? dx/distance : 0, nz=distance ? dz/distance : 1;
      const speed=Math.min(0,car.vx*nx+car.vz*nz);
      car.x=monument.x+nx*(monument.radius+2.85);
      car.z=monument.z+nz*(monument.radius+2.85);
      car.vx-=1.15*speed*nx;
      car.vz-=1.15*speed*nz;
    }
    for (const wall of walls) {
      const dx = car.x - wall.x, dz = car.z - wall.z;
      const px = wall.w + 1.75 - Math.abs(dx), pz = wall.d + 1.75 - Math.abs(dz);
      if (px <= 0 || pz <= 0) continue;
      if (px < pz) {
        car.x += Math.sign(dx) * px;
        car.vx *= -.32;
      } else {
        car.z += Math.sign(dz) * pz;
        car.vz *= -.32;
      }
    }
    if (car.x>52 && (previousX>52 || Math.abs(previousZ)<=6)) {
      limitCircuit(car,previousX);
      return;
    }
    if (car.x<cityBounds.west || car.x>cityBounds.east) {
      car.x = clamp(car.x,cityBounds.west,cityBounds.east);
      car.vx *= -.5;
    }
    if (car.z<cityBounds.north || car.z>cityBounds.south) {
      car.z = clamp(car.z,cityBounds.north,cityBounds.south);
      car.vz *= -.5;
    }
  }

  function bump(a, b, radius) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= radius) return;
    const nx = distance ? dx / distance : 0, nz = distance ? dz / distance : -1;
    const share = a === car ? .1 : .5;
    const impulse = Math.max(0, (a.vx - b.vx) * nx + (a.vz - b.vz) * nz) * 1.65;
    a.x -= nx * (radius - distance) * share;
    a.z -= nz * (radius - distance) * share;
    b.x += nx * (radius - distance) * (1 - share);
    b.z += nz * (radius - distance) * (1 - share);
    a.vx -= nx * impulse * share;
    a.vz -= nz * impulse * share;
    b.vx += nx * impulse * (1 - share);
    b.vz += nz * impulse * (1 - share);
    if (impulse > 2) b.hit = true;
  }

  function objects(dt) {
    for (let i=0;i<bodies.length;i++) {
      const b=bodies[i];
      const prevX = b.x, prevZ = b.z;
      const ball = b.zone === trials[1];
      const top = b.zone === trials[0] ? 2.3 : ball ? 2.55 : 1.8;
      if (car.y <= top) bump(car, b, ball ? 3.65 : 1.85+b.radius);
      for (let j = 0; j < i; j++) {
        if (bodies[j].zone === b.zone) bump(bodies[j], b, b.radius + bodies[j].radius);
      }
      const drag = Math.exp(-(ball ? .75 : 2.3) * dt);
      b.vx *= drag;
      b.vz *= drag;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (b.hit) {
        b.tilt = Math.min(Math.PI / 2, b.tilt + dt * 6);
        b.spin += dt * Math.hypot(b.vx, b.vz) * (ball ? 1 : .16);
      }
      if (ball && b.hit) {
        const line = b.zone.z-9;
        if (prevZ >= line && b.z < line) {
          const crossing = prevX+(b.x-prevX)*(prevZ-line)/(prevZ-b.z);
          if (Math.abs(crossing-b.zone.x)<=5-b.radius) {
            won.add(b.zone.id);
            goals++;
            lastGoal = time;
          }
        }
      }
      for (const axis of axes) {
        const limit = (axis === 'x' ? 7.7 : 12) - b.radius;
        const d = b[axis] - b.zone[axis];
        if (Math.abs(d) > limit) {
          b[axis] = b.zone[axis] + Math.sign(d) * limit;
          b['v' + axis] *= -.55;
        }
      }
    }
    for (let i=0;i<=3;i+=3) {
      const t=trials[i];
      if (won.has(t.id)) continue;
      let hits=0;
      for (const b of bodies) if (b.zone===t && b.hit) hits++;
      if (hits>=3) won.add(t.id);
    }
  }

  const axes=['x','z'];
  function drive(dt,input) {
    const { gas, turn, turbo } = input;
    if (!turbo && car.nitro>=.22) car.empty=false;
    car.turbo = Boolean(turbo && gas>0 && car.grounded && !car.empty && car.nitro>0);
    car.drift=decay(car.drift,input.drift && car.grounded ? 1 : 0,input.drift ? 9 : 5,dt);
    if (car.hover && input.absolute) {
      const difference=input.heading-car.angle;
      const error=Math.atan2(Math.sin(difference),Math.cos(difference));
      const rotation=gas ? clamp(error*10,-7,7) : 0;
      car.yawRate=rotation;
      car.steer=decay(car.steer,rotation/7,12,dt);
      car.angle+=rotation*dt;
      const speed=gas*(car.turbo ? 36 : 23);
      car.brake=!gas && car.speed>2;
      if (car.grounded) {
        const response=(gas ? 4.6 : 4.9)*(1-.78*car.drift);
        car.vx=decay(car.vx,speed*Math.sin(input.heading),response,dt);
        car.vz=decay(car.vz,-speed*Math.cos(input.heading),response,dt);
      } else {
        car.vx*=Math.exp(-.2*dt);
        car.vz*=Math.exp(-.2*dt);
      }
      return;
    }
    const road=!car.hover && input.analog;
    const steering=road ? turn*(.55+.45*Math.abs(turn))/(1+car.speed*.021) : turn;
    car.steer = decay(car.steer, steering, road ? 13 : 10, dt);
    const longitudinal=car.vx*Math.sin(car.angle)-car.vz*Math.cos(car.angle);
    const reversing=road ? longitudinal<-.4 || (Math.abs(longitudinal)<=.4 && gas<0) : gas<0;
    // Torque still turns the chassis in free flight, but cannot redirect its momentum.
    const torque = 28000*car.steer*(1+.26*car.drift)*(reversing ? -1 : 1);
    car.yawRate += (torque/2400 - 5*car.yawRate)*dt;
    car.angle += car.yawRate*dt;
    const fx = Math.sin(car.angle), fz = -Math.cos(car.angle);
    let forward = car.vx * fx + car.vz * fz;
    const drag = car.grounded ? 1.5 : .2;
    const grip = car.grounded ? (9-7*car.lift)*(1-.96*car.drift) : 0;
    const slide = (car.vx * -fz + car.vz * fx) * Math.exp(-dt * (drag+grip));
    car.brake = car.grounded && (gas < 0 || (gas === 0 && forward > 2));
    const braking=road && forward*gas<0;
    if (braking) car.turbo=false;
    const thrust = car.grounded ? 35000/1000*gas*(braking ? 1.6 : car.turbo ? 2.5 : 1) : 0;
    forward = braking && Math.abs(forward)<Math.abs(thrust*dt) ? 0 : (forward+thrust*dt)*Math.exp(-dt*drag);
    if (car.grounded) forward = clamp(forward,-12,36);
    car.vx = forward * fx - slide * fz;
    car.vz = forward * fz + slide * fx;
  }
  function step(dt, input) {
    time += dt;
    if (!world.active && !world.blend) localTime+=dt;
    const vx=car.vx,vz=car.vz;
    drive(dt,input);
    if (car.turbo) {
      car.nitro=Math.max(0,car.nitro-dt/4.5);
      refill=time+1.1;
      if (car.nitro<1e-8) { car.nitro=0; car.empty=true; car.turbo=false; }
    } else if (time>refill) car.nitro=Math.min(1,car.nitro+dt/6);
    const fx=Math.sin(car.angle), fz=-Math.cos(car.angle);
    const previousX=car.x, previousZ=car.z;
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    collide(previousX,previousZ);
    crossing(previousX,previousZ);
    suspend(car,fx,fz,dt,(car.vx-vx)/dt,(car.vz-vz)/dt);
    const slip=Math.abs(car.vz*fx-car.vx*fz-1.75*car.yawRate);
    car.skid=car.wheelContact ? clamp((slip-1.3)/4,0,1) : 0;
    const floor = ground(car.x,car.z);
    if (Math.abs(car.x-ramp.x)<=4 && floor > 2 && car.vz < -5 && car.y-floor <= reach) launch = true;
    // Rear probes can still push on the lip after the centre clears it.
    if (launch && (car.vz >= 0 || Math.abs(car.x-ramp.x)>=5 || (!floor && car.y <= reach))) launch = false;
    if (launch && car.z < ramp.z-8) {
      if (car.y > 2.52 && !car.contact) won.add(ramp.id);
      launch = false;
    }
    if (car.x<=52 || bodies.some(moving)) objects(dt);
    sign.advance(car,dt,bump);
    world.advance(car,dt);
    advanceEscape(previousX);
    car.speed = Math.hypot(car.vx, car.vz);
    lap.update(car,time);
    car.wheels -= (car.vx*fx+car.vz*fz) * dt * (1-car.fold) / .46;
  }
  function moving(b) { return Math.abs(b.vx)+Math.abs(b.vz)>.02; }
  function advance(elapsed,input) {
    accumulator += Math.min(.1,elapsed);
    while (accumulator+1e-10 >= tick) {
      previous.spawn=car.spawn;
      for (const key of poseFields) previous[key]=car[key];
      step(tick,input);
      accumulator -= tick;
      if (car.spawn!==previous.spawn) {
        accumulator=0;
        break;
      }
    }
  }
  function pose() {
    if (previous.spawn!==car.spawn) return car;
    Object.assign(presented,car);
    const u=clamp(accumulator/tick,0,1);
    for (const key of poseFields) presented[key]=previous[key]+(car[key]-previous[key])*u;
    return presented;
  }
  return { car, bodies, walls, won, lap, flight, park, nearby, interaction, retry, jump, advance, pose, sign, world,escape,startEscape,cancelEscape,
    get retries(){return retries;},
    recover() {
      if (car.x<cityBounds.west) {
        const high=car.x<-136;
        park(car.z>27 ? high?airfield:airport : high?lookout:ascent);
      } else park(car.x>52 ? track : checkpoint===track ? cityExit : checkpoint);
    },
    get localTime(){return localTime;},
    get goals() { return goals; }, get goalAge() { return time-lastGoal; },
    get charging() { return time<reload || car.nitro<1; },
    get time() { return time; } };
}
