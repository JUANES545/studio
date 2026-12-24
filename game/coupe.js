import * as T from '../vendor/three.module.min.js';
import { model, decal, texture } from './model.js';
import { ground } from './physics.js';

const silver = 0xb8c7d9, edge = 0xe2ecff, steel = 0x63798e, black = 0x111425;
const glass = 0x183957, reflection = 0x5786a6, gold = 0xffad34, cyan = 0x58faff;
const axle = Math.PI / 2;

export function coupe(scene) {
  const pivot = new T.Group();
  scene.add(pivot);
  const m = model(), lamps = model(), jets = model();
  const doors = [], wheels = [];
  const shade = decal(scene, 0, .075, 0, 4.8, 7.8);

  // Cross sections of the folded-metal nose, belt line, haunches and tail.
  const sections = [
    [-2.82, 1.09, .77], [-2.48, 1.27, .87], [-1.55, 1.32, 1.04],
    [-1.03, 1.27, 1.07], [1.04, 1.29, 1.1], [1.83, 1.35, 1.18], [2.59, 1.23, 1.12]
  ];
  for (let i = 1; i < sections.length; i++) {
    const [z, w, h] = sections[i - 1], [end, width, height] = sections[i];
    m.face(i===4 ? black : silver, [-w + .14,h,z], [w - .14,h,z], [width - .14,height,end], [-width + .14,height,end]);
    for (const s of [-1, 1]) {
      m.face(edge, [s * (w - .14),h,z], [s * w,h - .12,z],
        [s * width,height - .12,end], [s * (width - .14),height,end]);
      m.face(i === 4 ? black : silver, [s * w,h - .12,z], [s * w,.45,z],
        [s * width,.45,end], [s * width,height - .12,end]);
      m.face(black, [s * w,.45,z], [s * (w - .11),.26,z],
        [s * (width - .11),.26,end], [s * width,.45,end]);
    }
  }
  m.box(black, 0,.55,-2.8, 2.22,.41,.1);
  m.box(steel, 0,.32,-2.8, 2.23,.12,.2);
  m.box(black, 0,.67,2.57, 2.46,.79,.13);
  m.box(steel, 0,.49,2.64, 2.45,.16,.15);
  m.box(black, 0,.3,2.57, 2.35,.17,.25);
  m.box(silver, 0,1.87,.24, 1.15,.09,1.17);
  m.face(glass, [-1.15,1.07,-1.24], [1.15,1.07,-1.24], [.96,1.87,-.34], [-.96,1.87,-.34]);
  m.face(glass, [-.96,1.88,.82], [.96,1.88,.82], [1.12,1.14,1.94], [-1.12,1.14,1.94]);
  for (let i = 0; i < 7; i++) {
    m.box(black, 0,1.87 - i * .102,.91 + i * .155, 1.9 + i * .05,.065,.13,.52);
  }
  m.box(black, 0,1.21,2.37, 2.46,.1,.29);
  m.box(edge, 0,1.29,2.4, 2.54,.055,.25);
  for (let i = -3; i <= 3; i++) m.box(steel, i * .18,1.165,2.11, .08,.025,.22);
  m.box(black, 0,1.935,.21, .13,.02,1.14);
  const plate = texture(160,64,ctx => {
    ctx.fillStyle = '#ffbf3c';
    ctx.fillRect(0,0,160,64);
    ctx.fillStyle = '#081525';
    ctx.font = 'bold 43px "Space Grotesk", sans-serif';
    ctx.fillText('JM·545',4,48,152);
  });
  decal(pivot,0,.81,2.665,.66,.26,new T.MeshBasicMaterial({map:plate})).rotation.x = 0;

  for (const s of [-1, 1]) {
    m.box(0x59312e, s*.57,1.27,.43, .78,.81,.26,-.16);
    m.box(0x9f4a30, s*.57,1.6,.51, .54,.27,.32,-.16);
    m.box(0x763828, s*.57,1.12,-.11, .8,.16,.88);
    m.tube(black,s*.55,1.915,.23,.055,.055,1.16,10,axle);
    for (const z of [-.14,.6]) m.tube(steel,s*.55,1.915,z,.078,.078,.17,10,axle);
    m.box(black, s * 1.31,.62,0, .04,.12,4.3);
    m.box(gold, s * 1.334,.68,0, .026,.04,4.2);
    m.box(edge, s * 1.27,.33,0, .18,.12,2.13);
    m.box(edge, s * 1.07,1.47,-.81, .1,.1,1.29,-.73,-s * .21);
    m.face(steel, [s * .96,1.87,.77], [s * 1.13,1.17,2.03], [s * 1.28,1.06,.85]);
    for (let j=0;j<3;j++) {
      m.box(black,s*(1.21-j*.044),1.24+j*.12,1.26-j*.066,.04,.055,.54-j*.13,0,s*.13,s*.37);
    }
    m.box(black, s * .79,.65,-2.85, .65,.22,.08);
    lamps.box(0xfffada, s * .79,.66,-2.90, .57,.145,.024);
    lamps.box(gold, s * 1.105,.66,-2.88, .072,.14,.05);
    for (let i = 0; i < 4; i++) lamps.box(i === 3 ? gold : 0xff3447, s * (.46 + i * .2),.85,2.65, .175,.21,.045);
    m.tube(steel, s * .86,.3,2.72, .115,.115,.25,12,axle);
    m.tube(black, s * .86,.3,2.86, .085,.085,.02,12,axle);
    jets.tube(cyan, s * .86,.3,3.33, .1,.015,1.18,8,-axle);
    for (let j = 0; j < 3; j++) m.box(black, s * .69,.94 + .025 * j,-2.14 + j * .14, .44,.025,.065);
    const door = model();
    door.face(glass, [s * .71,-.82,-1.14], [s * .4,0,-.32], [s * .4,0,.77], [s * .71,-.82,.93]);
    door.face(reflection, [s * .426,-.04,-.28], [s * .426,-.04,.06], [s * .69,-.73,-.49], [s * .69,-.73,-.78]);
    door.box(edge, s * .2,.01,.23, .46,.07,1.15);
    door.box(silver, s * .745,-1.12,-.1, .115,.7,2.04);
    door.box(steel, s * .69,-1.45,-.1, .14,.09,2.04);
    door.box(black, s*.67,-1.14,-.1,.065,.48,1.89);
    door.box(0xa75b39,s*.61,-1.15,-.08,.08,.12,.9);
    door.box(gold,s*.812,-1.19,-.1,.026,.038,2.05);
    door.box(steel, s * .55,-.4,.855, .085,.86,.11,.2,0,s*.36);
    door.box(steel, s * .55,-.4,-.72, .08,1.17,.08,.79,0,s*.36);
    door.box(black, s * .81,-1.16,.62, .035,.09,.36);
    door.box(black, s * .75,-.8,-.1, .08,.08,2.08);
    door.box(silver, s * .96,-.67,-.83, .37,.18,.26);
    door.box(glass, s * .96,-.67,-.69, .3,.12,.03);
    const wing = door.mesh(pivot);
    wing.position.set(s * .55,1.88,0);
    doors.push({ wing, s });
    for (const z of [-1.68, 1.68]) {
      const tire = model();
      tire.tube(black, 0,0,0, .515,.515,.39,20,0,0,axle);
      tire.tube(steel, s * .2,0,0, .37,.37,.035,20,0,0,axle);
      tire.tube(black, s * .225,0,0, .31,.31,.02,16,0,0,axle);
      for (let n = 0; n < 5; n++) tire.box(silver, s * .24,0,0, .025,.65,.049,n * Math.PI / 5);
      tire.tube(gold, s * .265,0,0, .115,.115,.03,10,0,0,axle);
      const mount = new T.Group();
      mount.position.set(s * 1.24,.515,z);
      pivot.add(mount);
      wheels.push({ mount, tire: tire.mesh(mount), s, z });
    }
  }
  m.mesh(pivot);
  lamps.mesh(pivot, true);
  const exhaust = jets.mesh(pivot, true);
  const strip = model();
  strip.box(0xff1414, 0,1.212,2.525, 2.28,.085,.04);
  const brake = strip.mesh(pivot, true);
  const glow = texture(128, 128, ctx => {
    const g = ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#ffffff'); g.addColorStop(1,'#ffffff00');
    ctx.fillStyle = g; ctx.fillRect(0,0,128,128);
  });
  function pool(color, w, d) {
    return decal(scene, 0,.09,0,w,d, new T.MeshBasicMaterial({
      map: glow, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false
    }));
  }
  const beam = pool(0xffe5a8, 4.6,7), tail = pool(0xff2432, 3.8,2.9), lift = pool(cyan, 6,7);
  return (car, t) => {
    const floor = ground(car.x, car.z);
    pivot.position.set(car.x, .055 + car.y + car.lift * .045 * Math.sin(t * 3), car.z);
    pivot.rotation.set(car.pitch, -car.angle, car.roll, 'YXZ');
    for (const { wing, s } of doors) wing.rotation.z = s * car.doors * 2.05;
    for (const { mount, tire, s, z } of wheels) {
      mount.rotation.z = s * car.lift * .84;
      mount.rotation.y = z < 0 ? -car.steer * .37 : 0;
      tire.rotation.x = car.wheels;
    }
    exhaust.visible = car.turbo;
    brake.visible = car.brake;
    shade.position.set(car.x, floor + .075, car.z);
    shade.rotation.z = -car.angle;
    for (const [pool, offset, opacity] of [[beam, 4.2, .23], [tail, -2.8, car.brake ? .8 : .13], [lift, 0, car.lift * .38]]) {
      pool.position.set(car.x + Math.sin(car.angle) * offset, floor + .09, car.z - Math.cos(car.angle) * offset);
      pool.rotation.z = -car.angle;
      pool.material.opacity = opacity;
    }
  };
}
