export const trials = [
  { id: 'bowling', name: 'Bolera', goal: 'Knock down three pins', x: -20, z: -18 },
  { id: 'football', name: 'Cancha', goal: 'Put the ball in the net', x: 20, z: -18 },
  { id: 'ramp', name: 'El Salto', goal: 'Launch off the ramp and clear the stripe', x: -20, z: 18 },
  { id: 'crates', name: 'Mercado', goal: 'Scatter three coffee crates', x: 20, z: 18 }
];
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const decay = (value, target, rate, dt) => target + (value - target) * Math.exp(-rate * dt);
const ramp = trials[2];

export function ground(x, z) {
  const run = ramp.z + 4 - z;
  return Math.abs(x - ramp.x) <= 4 && run >= 0 && run <= 7 ? run * .36 : 0;
}

export function simulation(stops) {
  const car = {};
  const won = new Set();
  const bodies = [];
  const walls = stops.map(s => ({ x: s.x - 7, z: s.z - 10, w: 5.6, d: 3.6 }));
  let launch = false;
  let checkpoint;
  let time = 0;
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
  function park(zone) {
    checkpoint = zone;
    launch = false;
    Object.assign(car, {
      x: zone?.x ?? 0, z: zone ? zone.z + (zone.goal ? 10 : 1) : 10,
      y: 0, vy: 0, vx: 0, vz: 0, angle: 0, steer: 0, roll: 0, pitch: 0, doors: .98,
      hover: false, lift: 0, brake: false, turbo: false, speed: 0, parked: 1, wheels: 0
    });
    for (const b of bodies) {
      if (b.zone === zone) Object.assign(b, b.home, { vx: 0, vz: 0, tilt: 0, spin: 0, hit: false });
    }
  }
  park();
  function nearby() {
    return stops.find(s => Math.hypot(car.x - s.x, car.z - s.z) < 5.2)
      ?? trials.find(t => Math.abs(car.x - t.x) < 8 && Math.abs(car.z - t.z) < 13.5);
  }
  function jump() {
    if (car.y <= ground(car.x, car.z) + car.lift + .12 && Math.abs(car.vy) < 2) car.vy = 9;
  }

  function collide() {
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
    if (Math.abs(car.x) > 52) {
      car.x = Math.sign(car.x) * 52;
      car.vx *= -.5;
    }
    if (Math.abs(car.z) > 49) {
      car.z = Math.sign(car.z) * 49;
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
    for (const [i, b] of bodies.entries()) {
      if (car.y < (b.zone === trials[0] ? 2 : 1.6)) bump(car, b, 1.85 + b.radius);
      for (let j = 0; j < i; j++) {
        if (bodies[j].zone === b.zone) bump(bodies[j], b, b.radius + bodies[j].radius);
      }
      const ball = b.zone === trials[1];
      const drag = Math.exp(-(ball ? .75 : 2.3) * dt);
      b.vx *= drag;
      b.vz *= drag;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (b.hit) {
        b.tilt = Math.min(Math.PI / 2, b.tilt + dt * 6);
        b.spin += dt * Math.hypot(b.vx, b.vz) * (ball ? 1 : .16);
      }
      if (ball && Math.abs(b.x - b.zone.x) <= 4 && b.z < b.zone.z - 9 && b.hit) won.add(b.zone.id);
      for (const axis of ['x', 'z']) {
        const limit = (axis === 'x' ? 7.7 : 12) - b.radius;
        const d = b[axis] - b.zone[axis];
        if (Math.abs(d) > limit) {
          b[axis] = b.zone[axis] + Math.sign(d) * limit;
          b['v' + axis] *= -.55;
        }
      }
    }
    for (const t of [trials[0], trials[3]]) {
      if (!won.has(t.id) && bodies.filter(b => b.zone === t && b.hit).length >= 3) won.add(t.id);
    }
  }

  function step(dt, input, reduced) {
    time += dt;
    const { gas, turn, turbo } = input;
    car.turbo = turbo && gas > 0;
    car.steer = decay(car.steer, turn, 10, dt);
    car.angle += car.steer * dt * (car.hover ? 2.35 : 1.94) * (gas < 0 ? -1 : 1);
    const fx = Math.sin(car.angle), fz = -Math.cos(car.angle);
    let forward = car.vx * fx + car.vz * fz;
    const slide = (car.vx * -fz + car.vz * fx) * Math.exp(-dt * (car.hover ? 3 : 10));
    car.brake = gas < 0 || (gas === 0 && forward > 2);
    forward = decay(forward, gas * (car.turbo ? 34 : gas < 0 ? 10 : 19),
      car.brake ? 3.7 : gas ? 1.55 : 2.6, dt);
    car.vx = forward * fx - slide * fz;
    car.vz = forward * fz + slide * fx;
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    collide();
    const floor = ground(car.x, car.z);
    car.lift = decay(car.lift, car.hover ? 1.85 : 0, 6, dt);
    const clearance = floor + car.lift;
    if (car.hover && car.y < clearance + .4 && car.vy < 4) {
      car.vy += ((clearance - car.y) * 70 - car.vy * 10) * dt;
    } else {
      car.vy -= 22 * dt;
    }
    car.y += car.vy * dt;
    if (car.y <= floor) {
      car.y = floor;
      car.vy = Math.max(0, floor ? -car.vz * .36 : 0);
    }
    if (floor > 2 && car.vz < -5 && !car.hover) launch = true;
    if (launch && car.y > 1 && car.z < ramp.z - 8 && Math.abs(car.x - ramp.x) < 5) won.add(ramp.id);
    if (!floor && car.y < .1 || car.hover) launch = false;
    objects(dt);
    car.speed = Math.hypot(car.vx, car.vz);
    car.wheels -= forward * dt / .48;
    car.parked = gas || turn || car.hover || car.speed > .45 || car.y > .1 ? 0 : car.parked + dt;
    const open = car.parked > .7 ? 1 : 0;
    car.doors = reduced ? open : decay(car.doors, open, open ? 4 : 13, dt);
    car.roll = reduced ? 0 : clamp(-slide * .035, -.15, .15);
    const slope = floor ? .34 * Math.cos(car.angle) : clamp(car.vy * .025, -.18, .18);
    car.pitch = decay(car.pitch, slope, 12, dt);
  }
  return { car, bodies, walls, won, park, nearby, jump, step, recover: () => park(checkpoint),
    get time() { return time; } };
}
