import * as T from '../vendor/three.module.min.js';
import { model, decal, texture, halos } from './model.js';
import { streets, plots } from './streets.js';
import { trials, clamp, courtyard, blocks } from './physics.js';
import { makeCourtyard } from './courtyard.js';
import { coupe } from './coupe.js';
import { mountainPass, skyRun } from './pass.js';
import { exhaust, weather, tireMarks, lightning } from './effects.js';
import { square } from './square.js';
import { hologram } from './zone.js';
import { overview, sightlines } from './view.js';
import { bogota } from './bogota.js';
import { altitude } from './west.js';
import { cityBounds } from './plaza.js';

const navy = 0x142444, ink = 0x0b1028, aqua = 0x25faff, sun = 0xffc345, cream = 0xffedc5;
const pi = Math.PI;
const rock = new T.DodecahedronGeometry();
const fruit = new T.IcosahedronGeometry();
const front = pi / 2;
const cableZ = cityBounds.north-2;

function landmark(stop, wall, parent) {
  const group = new T.Group();
  group.position.set(wall.x, 0, wall.z);
  parent.add(group);
  const trim = stop.dataset.color;
  const m = model(), l = model(), glow = halos();
  const tiled = ['clock','records','deck'].includes(stop.id);
  const brick = ['stolas','clock','records'].includes(stop.id);
  const disk = (color,x,y,z,r,d=.2) => m.tube(color,x,y,z,r,r,d,24,front);
  m.box(brick ? 0x9d4934 : trim,0,2,0,10.4,4,6.2);
  m.box(navy,0,.32,0,11,.64,6.7);
  m.box(navy,0,3.57,0,11,.87,6.7);
  m.box(steelBlue,0,4.1,0,11.2,.23,6.95);
  m.box(tiled ? 0x9e4241 : ink,0,4.39,0,10.7,.42,6.25);
  if (tiled) for (let i = -16; i <= 16; i++) {
    m.tube(i%3 ? 0xbd5346 : 0xd86a45, i*.33,4.58,0,.18,.18,6.5,6,front);
  }
  if (brick) {
    for (let row=0;row<9;row++) {
      for (let k=0;k<7;k++) {
        const y = .78+row*.26, z = k*.81-2.6+row%2*.4;
        m.face([0xb54e39,0xd77a48,0x894037][(row+2*k)%3],
          [5.23,y,z],[5.23,y+.235,z],[5.23,y+.235,z+.78],[5.23,y,z+.78]);
      }
    }
  }
  for (const s of [-1,1]) {
    for (let j = -1; j <= 1; j++) {
      m.box(navy,s*5.21,1.9,j*1.84,.08,2,1.42);
      l.box(j ? 0xf48347 : 0xffd076,s*5.27,1.9,j*1.84,.03,1.61,1.15);
      m.box(navy,s*5.31,1.9,j*1.84,.06,1.78,.09);
      m.box(navy,s*5.31,2.15,j*1.84,.06,.1,1.32);
    }
    if (tiled) for (let i = 0; i < 3; i++) {
      const x = s*(1.7+i*1.22);
      m.box(navy,x,1.88,3.13,1.21,2.16,.13);
      l.box(i===1 ? 0xffb564 : 0xffe7ab,x,1.88,3.21,1.08,1.93,.05);
      m.box(navy,x,2.17,3.27,1.17,.11,.1);
      m.box(trim,x,.78,3.48,1.18,.27,.46);
      for (let k = 0; k < 4; k++) m.shape(fruit,k%2?0xdb3d68:0x40936a,x-.4+k*.26,1,3.54,.22,.23,.24);
    }
    else {
      m.box(ink,s*3.04,1.86,3.13,3.88,2.54,.15);
      m.box(0x243658,s*3.04,1.86,3.23,3.51,2.22,.08);
      l.box(trim,s*3.04,.76,3.33,3.4,.08,.09);
    }
    m.box(ink,s*.45,1.6,3.14,.87,2.62,.13);
    m.box(0x385782,s*.45,1.76,3.23,.67,1.96,.05);
    m.box(sun,s*.16,1.55,3.28,.07,.48,.12);
    m.box(cream,s*5,.95,3.44,.27,1.8,.27);
    m.box(cream,s*5,2.26,3.44,.18,1.6,.18);
    l.box(trim,s*5,3.6,3.45,.46,.51,.23);
    l.box(aqua,s*5.61,4.12,0,.04,.11,6.93);
    l.box(trim,s*5.54,.46,0,.05,.12,6.76);
    l.box(trim,s*5.18,1.81,3.51,.093,2.63,.14);
    l.box(aqua,s*1,1.71,3.36,.06,2.68,.12);
    glow.add(trim,s*5.18,1.83,3.62,1.25,4.7);
    glow.add(aqua,s*5.67,4.11,0,10,2,front,.36);
    glow.add(0xff822a,s*5.39,1.88,0,8,4.5,front,.27);
  }
  if (tiled) for (let j = -7; j <= 7; j++) m.box(j%2?trim:cream,j*.72,2.96,3.62,.71,.16,1.07,.22);
  l.box(trim,0,4.08,3.54,11.23,.14,.09);
  l.box(aqua,0,.29,3.46,10.9,.065,.09);
  glow.add(trim,0,4.1,3.69,17,2.3,0,.44);
  glow.add(trim,0,5.44,3.42,14,4.4,0,.18);
  m.box(ink,0,5.44,3.19,9.24,1.93,.32);
  const sign = texture(768,168,ctx => {
    ctx.scale(1.5,1.5);
    ctx.fillStyle = '#050820';
    ctx.fillRect(0,0,512,112);
    ctx.font = `${stop.id==='superior' ? 'italic ' : ''}bold 76px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = trim;
    ctx.fillStyle = trim;
    ctx.shadowBlur = 22;
    ctx.fillText(stop.dataset.sign,256,82,458);
    ctx.shadowBlur = 7;
    ctx.fillStyle = '#f6ffff';
    ctx.fillText(stop.dataset.sign,256,82,458);
    for (const x of [6,499]) {
      ctx.fillStyle = trim;
      ctx.fillRect(x,12,6,88);
    }
  });
  const name = decal(group,0,5.44,3.37,9,1.91,new T.MeshBasicMaterial({ map: sign }));
  name.rotation.x = 0;
  if (tiled) for (let i=-8;i<=8;i++) {
    const x=i*.54, y=3.68+.28*(x/4.32)**2;
    l.face([sun,0x4492ff,0xff5160][(i+9)%3],[x-.24,y,3.53],[x+.24,y,3.53],[x,y-.42,3.56]);
  }
  m.box(navy,0,5.22,0,5.9,1.25,2.7);
  l.box(trim,0,5.72,0,6.05,.15,2.8);
  switch (stop.id) {
    case 'stolas':
      // A stepped movie palace with a ticket booth and a scalloped brass marquee.
      m.box(0x892e3f,0,3.37,3.85,11.2,.62,1.7);
      m.box(sun,0,3.77,3.85,11.5,.15,1.9);
      l.box(trim,0,3.03,4.65,11.2,.13,.12);
      l.box(aqua,0,3.84,4.8,11.52,.07,.12);
      glow.add(trim,0,3.08,4.86,18,1.62);
      glow.add(aqua,0,3.84,4.88,16,1,0,.26);
      for (let i=-13;i<=13;i++) l.shape(fruit,cream,i*.41,3.41,4.74,.118,.118,.118);
      for (const s of [-1,1]) {
        for (let i=0;i<3;i++) {
          m.box(0x9c3e39,s*(5.13-i*.43),4.88+i*.4,1,.42,1.72+i*.8,3.8);
          l.box(trim,s*(5.13-i*.43),4.88+i*.4,2.93,.092,1.68+i*.8,.09);
        }
        for (let i=-6;i<=6;i++) {
          const h=.38+Math.abs(Math.cos(i*.79))*.85;
          l.box(i%2 ? sun : trim,3*s+i*.217,1.84,3.32,.115,h,.11);
        }
        for (const x of [1.42,4.62]) m.tube(0xb93241,s*x,1.85,3.46,.31,.19,2.28,8);
      }
      m.tube(0x8f2838,0,.57,3.68,.87,.87,1.05,10);
      m.tube(sun,0,1.1,3.68,.9,.9,.1,10);
      disk(ink,0,8,0,2.63,.7);
      l.tube(trim,0,8,.38,2.4,2.4,.2,36,front);
      disk(navy,0,8,.5,2.19);
      glow.add(trim,0,8,.63,7.4,7.4,0,.38);
      for (let i = -5; i <= 5; i++) l.box(i%2 ? aqua : trim,i*.33,8,.73,.19,2.85*Math.exp(-Math.abs(i)*.3)+.44*Math.cos(i*3),.25);
      for (const s of [-1,1]) {
        m.tube(sun,s*3.52,6.7,0,.055,.12,4.4,8);
        l.shape(fruit,trim,s*3.52,8.95,0,.19,.19,.19);
      }
      break;
    case 'superior':
      for (const s of [-1,1]) {
        m.box(navy,4.59*s,4.5,0,1.9,2.86,6.9);
        glow.add(trim,4.59*s,4.92,3.62,3.7,2.8);
        for (let i=0;i<4;i++) {
          l.box(i%2 ? trim : cream,s*4.59,4.43+i*.33,3.5,1.56,.09,.12);
          m.box(ink,3.1*s,1.14+i*.44,3.4,3.4,.34,.17);
          l.box(trim,s*(3.68-i*.38),1.14+i*.44,3.53,.48,.12,.14);
        }
        for (let i=0;i<8;i++) m.box(i%2?ink:cream,s*(.4+i*.65),3.53,3.52,.65,.57,.35);
      }
      m.box(navy,0,7.51,0,5.8,2.4,1.4);
      for (const s of [-1,1]) {
        m.box(trim,s*2.75,7.11,0,1.47,3.55,1.48,0,0,s*.31);
        l.box(trim,s*3.31,7.28,.78,.15,3.48,.14,0,0,s*.31);
      }
      m.box(cream,-1.75,7.63,.82,1.5,.44,.2);
      m.box(cream,-1.75,7.63,.82,.44,1.5,.2);
      [sun,aqua,0xff6688,0xc58aff].forEach((c,i) => disk(c,1.72+.58*Math.sin(i*front),7.6+.58*Math.cos(i*front),.83,.25));
      break;
    case 'amon':
    case 'exchange':
      if (stop.id==='amon') {
        for (let i=-2;i<=2;i++) {
          m.box(0x412b59,i*2,4.18,0,1.97,3.8-i*.56,5.8);
          l.box(trim,i*2,6.12-i*.28,0,1.97,.11,5.9);
        }
        for (const s of [-1,1]) for (let i=-1;i<=1;i++) {
          m.box(ink,3*s+i*.62,1.8+i*.22,3.44+i*.053,1.65,1.17,.08);
          l.box(i===0?trim:aqua,3*s+i*.62,1.8+i*.22,3.48+i*.053,1.44,.94,.04);
        }
      } else {
        m.box(navy,0,3.25,3.72,11.2,.42,1.25);
        for (const s of [-1,1]) {
          m.tube(cream,s*5.05,2.34,3.51,.34,.44,4.68,10);
          m.tube(0x305e52,s*5.05,5.12,3.51,.05,.54,.94,10);
          for (let i=-1;i<=1;i++) {
            const h=1.08+i*.53;
            l.box(i ? trim : aqua,3*s+i*.85,1.03+h/2,3.4,.61,h,.2);
          }
        }
      }
      for (let i = 0; i < (stop.id === 'amon' ? 3 : 1); i++) {
        const x = i*1.15, y = 7.5+i*.64;
        m.box(ink,x,y,-i,5.9,3.7,.48);
        m.box(i ? 0x6581c5 : trim,x,y,-i+.25,5.46,3.21,.09);
        m.box(navy,x,y+1.13,-i+.35,5.47,.55,.1);
        for (let k = 0; k < 3; k++) disk(cream,x-2.2+k*.42,y+1.14,-i+.43,.13);
        m.box(navy,x-1.52,y-.41,-i+.32,1.61,2,.1);
        for (let k = 0; k < 3; k++) m.box(ink,x+.84,y+.16-k*.5,-i+.32,2.43,.22,.08);
      }
      break;
    case 'deck':
      m.box(ink,0,7.72,0,6.4,4.3,1.2);
      for (let i = -1; i <= 1; i++) for (let j = -2; j <= 2; j++) {
        l.box([trim,0x425cff,0xff338e][(7+i+j)%3],j*1.18,7.67+i*1.27,.72,1,1,.34);
      }
      for (const s of [-1,1]) {
        m.tube(navy,4.26*s,5.1,0,1.17,1.17,1.37,16);
        m.tube(trim,4.26*s,5.89,0,.98,.98,.4,16);
        m.box(ink,3*s,1.17,3.72,3.87,1.5,1.04);
        for (let i=-1;i<=1;i++) for (let j=0;j<2;j++) {
          m.box([trim,aqua,0xf55772][i+1],3*s+i*1.15,1.96+j*.36,4.21-j*.58,1,.35,.55,.37);
        }
      }
      break;
    case 'agent':
      m.box(ink,0,7.6,0,6.9,3.84,.83);
      m.box(0x28496b,0,7.6,.46,6.42,3.44,.1);
      for (let j=0;j<4;j++) l.box(j%2 ? trim : aqua,-1.55+j*.25,8.67-j*.53,.57,2+j*.5,.19,.1);
      for (const s of [-1,1]) {
        m.tube(steelBlue,s*4.24,6.31,0,.055,.4,4.1,8);
        l.shape(fruit,0xff5242,s*4.24,8.43,0,.22,.22,.22);
        glow.add(0xff235a,s*4.24,8.43,.17,2.8,2.8);
        for (let i=0;i<5;i++) {
          m.box(navy,3*s,1.07+i*.39,3.42,3.42,.34,.4);
          l.box(i%2?trim:aqua,3*s-1.3,1.07+i*.39,3.65,.25,.15,.07);
          m.box(steelBlue,3*s+.42,1.07+i*.39,3.65,1.93,.15,.07);
        }
      }
      break;
    case 'arcade':
      for (const s of [-1,1]) {
        m.box(ink,4.68*s,4.8,0,1.48,3.16,6.83);
        l.box(trim,4.68*s,6.43,0,1.62,.16,6.99);
        for (const x of [2.32,3.85]) {
          m.box(ink,s*x,1.57,3.7,1.28,2.87,1);
          l.box(x>3?trim:aqua,s*x,1.99,4.24,1.02,.91,.1);
          m.box(steelBlue,s*x,1.29,4.32,1.2,.21,.49);
          m.shape(fruit,0xff363c,s*x-.33,1.52,4.42,.13,.13,.13);
        }
      }
      for (const [row,bits] of ['1000001','1100011','1111111','1011101','1111111','0111110'].entries()) {
        [...bits].forEach((v,j) => (v==='1'?l:m).box(v==='1'?trim:navy,(j-3)*.72,9.96-row*.72,0,.73,.73,1.53));
      }
      break;
    case 'clock':
      m.box(0x9e4932,0,6.62,0,5.4,5,4.73);
      m.tube(navy,0,10.06,0,.04,4.16,3.38,4,0,pi/4);
      m.box(sun,0,11.78,0,.17,1.6,.17);
      // Mount the dial proud of the brick tower.
      m.tube(navy,0,8,1.76,2.56,2.56,2.78,24,front);
      disk(cream,0,8,3.19,2.25);
      for (let i=0;i<12;i++) disk(ink,1.9*Math.cos(i*pi/6),8+1.9*Math.sin(i*pi/6),3.34,.12);
      m.box(ink,0,8.72,3.48,.18,1.5,.2);
      l.box(trim,.64,8,3.5,1.36,.25,.23);
      break;
    case 'clinic':
      for (const s of [-1,1]) {
        m.tube(navy,s*4.15,3.17,1.73,1.34,1.34,6.34,12);
        m.tube(trim,s*4.15,6.46,1.73,.61,1.51,.74,12);
        for (let j=0;j<3;j++) l.tube(aqua,s*4.15,4.79+j*.55,1.73,1.36,1.36,.14,12);
        m.box(cream,3*s,1.98,3.52,1.56,.52,.36);
        m.box(cream,3*s,1.98,3.52,.52,1.56,.36);
      }
      m.box(ink,0,8,0,3.31,5.54,.86);
      m.box(trim,0,8,.45,2.9,4.66,.15);
      for (const s of [-1,1]) m.box(navy,s*.53,8.08,.6,1.71,.46,.31,0,0,s*.8);
      break;
    case 'records':
      for (const s of [-1,1]) {
        m.box(ink,4.5*s,3.2,3.45,1.43,6.4,1.24);
        for (let i=0;i<4;i++) {
          disk(steelBlue,4.5*s,1.05+i*1.47,4.09,.62);
          disk(ink,4.5*s,1.05+i*1.47,4.2,.46);
          disk(trim,4.5*s,1.05+i*1.47,4.31,.15);
        }
        for (let j=0;j<3;j++) {
          disk(ink,s*2.56,1.37+j*.53,3.51,.55);
          disk(j===1?trim:sun,s*2.56,1.37+j*.53,3.63,.16);
        }
      }
      disk(ink,0,8,0,2.81,.8);
      for (let i=0;i<4;i++) disk(i%2?ink:steelBlue,0,8,.52+i*.055,2.47-i*.09,.05);
      l.tube(trim,0,8,.82,1.03,1.03,.2,24,front);
      disk(cream,0,8,.95,.25);
      m.box(cream,2.3,8.1,1.1,.17,3.7,.19,0,0,-.43);
      break;
  }
  m.mesh(group);
  l.mesh(group,true);
  glow.mesh(group);
  return group;
}
const steelBlue = 0x395780;

function monserrate(scene,x,y,z,name) {
  const ridge = new T.Group();
  ridge.position.set(x,y,z);
  ridge.rotation.y = .8;
  scene.add(ridge);
  const hill = model(), lights = model();
  hill.tube(0x205266,0,3,0,6,18,14,9);
  hill.tube(0x377261,0,9,0,4.6,9,4,9);
  lights.box(0xf2bd82,0,12.1,0,4.6,2.6,6);
  hill.box(0x893633,0,13.46,-.24,4.9,.42,6.13);
  lights.face(cream,[-2.3,13.3,3.02],[2.3,13.3,3.02],[0,15.27,3.02]);
  for (const s of [-1,1]) {
    lights.box(0xffdfaf,s*1.93,13.3,2.71,1.19,4.61,1.4);
    hill.tube(0x673538,s*1.93,16.16,2.71,0,1.04,1.28,4,0,pi/4);
    hill.box(navy,s*1.93,14.8,3.46,.61,1.07,.12);
    lights.box(sun,s*1.93,15.65,2.71,1.42,.12,1.66);
  }
  hill.box(navy,0,11.92,3.11,1.26,1.92,.16);
  lights.box(sun,0,15.68,3.05,.16,1.62,.21);
  lights.box(sun,0,16.01,3.05,1,.15,.21);
  hill.box(navy,0,7.6,8.67,15.7,.38,5.5);
  for (let i=0;i<20;i++) {
    const a = i*.245;
    lights.shape(fruit,sun,Math.sin(a)*4,7.31-i*.31,11.55+i*.29,.16,.16,.16);
  }
  hill.mesh(ridge);
  const bulbs = lights.mesh(ridge,true);
  bulbs.material = bulbs.material.clone();
  bulbs.material.fog = false;
  const map = texture(512,96,ctx => {
    ctx.fillStyle = '#0c192b';
    ctx.fillRect(0,0,512,96);
    ctx.font = 'bold 78px "Space Grotesk", sans-serif';
    ctx.fillStyle = '#ffdc63';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#ffab1c';
    ctx.fillText(name,256,79,458);
    ctx.shadowBlur = 0;
    for (const [i,c] of ['#ffdb5c','#3877ff','#ff5367'].entries()) {
      ctx.fillStyle = c;
      ctx.fillRect(0,i*32,20,32);
      ctx.fillRect(492,i*32,20,32);
    }
  });
  const sign = decal(ridge,0,9.26,11.32,15.5,2.91,new T.MeshBasicMaterial({map,fog:false}));
  sign.rotation.x = 0;
}

function valley(scene, random) {
  monserrate(scene,-88,3,-78,'BOGOTÁ');
  monserrate(scene,-217,15.6,-18,'MONSERRATE');
  // The camera always looks northwest. Keep the skyline beyond the two far edges;
  // a circular skyline cuts through the corners of the rectangular driving area.
  for (const west of [false,true]) {
    const hills = model(), lights = model();
    const colors = [0x173275,0x163d63,0x354886,0x263975,0x174e73];
    for (let i=0;i<20;i++) {
      const offset = i*13-135, distance = -110-random()*12-(!west && offset>45 ? 20 : 0), size = 14+random()*17;
      const x = west ? distance-120 : offset, z = west ? offset : distance;
      hills.tube(colors[i%5],x,size/2-2,z,2,29,size,7,0,i);
      if (size > 25) hills.tube(0xbbcdea,x,size-4,z,.6,7,5,7,0,i);
      hills.shape(rock,colors[(i+2)%5],x,-6,z,27,size*.73,26,.2,i,.2);
    }
    for (let j=0;j<125;j++) {
      const offset = j*1.72-113, distance = -80-random()*8-(!west && offset>55 ? 10 : 0);
      const x = west ? distance-150 : offset, z = west ? offset : distance;
      const h = 1.4+random()*5;
      hills.box([0x733645,0x663d51,0x6c403b,steelBlue,0x254360][j%5],x,h/2,z,2.8,h,2.65);
      hills.box(navy,x,h,z,3,.22,2.81);
      for (let k=1;k<h;k+=1.3) {
        for (const side of [-.74,.74]) {
          const y=h-k;
          if (random()>.3) lights.face(j%5 ? sun : aqua,[x+side-.26,y,z+1.34],[x+side+.26,y,z+1.34],
            [x+side+.26,y+.58,z+1.34],[x+side-.26,y+.58,z+1.34]);
          if (random()>.3) lights.face(j%3 ? 0xff9863 : 0x6e99ff,[x+1.42,y,z+side-.26],[x+1.42,y,z+side+.26],
            [x+1.42,y+.58,z+side+.26],[x+1.42,y+.58,z+side-.26]);
        }
      }
    }
    hills.mesh(scene);
    lights.mesh(scene,true);
  }
  const cable = model();
  for (const s of [-1,1]) {
    cable.box(ink,0,11,cableZ+s*.5,62,.09,.09);
    for (const side of [-1,1]) {
      const end=side<0?-203:80, rise=side<0?22:10;
      const span=end-31*side;
      cable.box(ink,31*side+span/2,11+rise/2,cableZ+s*.5,Math.hypot(span,rise),.105,.105,0,0,Math.atan(rise/span));
      cable.box(steelBlue,end,(11+rise)/2,cableZ,.65,11+rise,.65);
      cable.box(sun,end,11+rise,cableZ,3,.5,3);
    }
    cable.box(steelBlue,s*31,5.4,cableZ,.45,11,.45);
    cable.box(sun,s*31,10.9,cableZ,.73,.4,2.9);
  }
  cable.mesh(scene);
  return [sun,0x4687ff,0xff2856,0x46edff,0x3c77bb,0xff8d23,0xffffff,0xeb3952].map(color => {
    const cab = model();
    cab.box(ink,0,10.5,0,.17,1,.18);
    cab.box(color,0,9.2,0,2.3,1.85,1.65);
    cab.box(navy,0,9.36,0,2.35,.89,1.69);
    cab.box(cream,0,9.33,.88,.1,1,.09);
    cab.box(cream,0,8.24,0,2.35,.12,1.74);
    return cab.mesh(scene,true);
  });
}

function gardens(scene, random, walls) {
  const gardens = [];
  const halo = new T.SpriteMaterial({
    map:texture(64,64,ctx => {
      const g = ctx.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'#ffe48aaf');
      g.addColorStop(.26,'#ffb84450');
      g.addColorStop(1,'#ff6c1500');
      ctx.fillStyle=g;
      ctx.fillRect(0,0,64,64);
    }), blending:T.AdditiveBlending, transparent:true, depthWrite:false
  });
  for (const {x,z} of plots) {
      const shrub = model(), glow = model();
      const height = 4.4+random()*3;
      shrub.tube(0x835341,0,height/2,0,.13,.26,height,8);
      for (let i=0;i<10;i++) {
        const a = i*2.4, c = Math.cos(a), s = Math.sin(a), y = height+random()*.65;
        const v = [c*1.1,y,s*1.1], tip = [c*2.54,y-.85,s*2.54];
        for (const side of [-1,1]) {
          const p = [c*1.21+side*s*.46,y-.28,s*1.21-side*c*.46];
          shrub.face(side===1 ? 0x4fbc84 : 0x198678,[0,height-.3,0],p,v);
          shrub.face(i%2 ? 0x167966 : 0x38ab79,tip,p,v);
        }
      }
      for (let j=0;j<12;j++) {
        const z = random()*4-2;
        shrub.shape(fruit,[0x257974,0x0c555c,0x4aab71,0x22736a][j%4],random()-.5,.42,z,.87,.43+random()*.55,.74);
        shrub.shape(fruit,j%2?0xff608e:0xffb65e,random()-.5,.96,z,.24,.28,.24);
      }
      shrub.box(navy,.7,1.8,2.1,.12,3.6,.12);
      shrub.box(navy,.7,4.25,2.1,.62,.13,.62);
      glow.box(0xffcf69,.7,3.85,2.1,.46,.73,.46);
      const group = new T.Group();
      group.position.set(x,0,z);
      scene.add(group);
      const lantern = new T.Sprite(halo);
      lantern.position.set(.7,3.85,2.1);
      lantern.scale.setScalar(3.8);
      group.add(lantern);
      walls.push({x,z,w:.42,d:.42});
      shrub.mesh(group);
      glow.mesh(group,true);
      gardens.push(group);
  }
  return gardens;
}

function sports(scene, bodies) {
  const prototypes = new Map();
  const shade=decal(scene,0,.05,0,3.3,3.3);
  scene.remove(shade);
  const shadows=new T.InstancedMesh(shade.geometry,shade.material,bodies.length);
  scene.add(shadows);
  const pieces=bodies.map(b => {
    const id = b.zone.id;
    let batch=prototypes.get(id);
    if (!batch) {
      const m = model();
      if (id === 'bowling') {
        m.tube(cream,0,.43,0,.53,.36,.86);
        m.tube(cream,0,1.14,0,.23,.53,.56);
        m.tube(0xff3748,0,1.54,0,.24,.24,.24);
        m.shape(rock,cream,0,1.93,0,.36,.4,.36);
      } else if (id === 'football') {
        m.shape(new T.IcosahedronGeometry(1,1),cream,0,0,0,1,1,1);
        for (const s of [-1,1]) {
          m.shape(fruit,ink,0,s*.82,0,.34,.28,.34);
          m.shape(fruit,ink,s*.82,0,0,.28,.34,.34);
          m.shape(fruit,ink,0,0,s*.82,.34,.34,.28);
        }
      } else {
        m.box(0xba6137,0,0,0,1.72,1.72,1.72);
        for (const s of [-1,1]) {
          m.box(sun,0,s*.69,0,1.82,.17,1.82);
          m.box(cream,0,0,s*.88,1.97,.14,.04,0,0,s*.69);
          m.box(cream,s*.88,0,0,.04,.14,1.97,s*.69);
        }
      }
      const source=m.mesh(scene);
      scene.remove(source);
      batch=new T.InstancedMesh(source.geometry,source.material,bodies.filter(item=>item.zone===b.zone).length);
      prototypes.set(id,batch);
      scene.add(batch);
    }
    return {batch,b,mesh:new T.Mesh(batch.geometry,batch.material),shadow:shade.clone()};
  });
  const batches=[shadows,...prototypes.values()];
  const frustum=new T.Frustum(), view=new T.Matrix4(), previous=new T.Matrix4();
  for (const batch of batches) {
    batch.frustumCulled=false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  // Three r128 cannot cull individual instances. Keep the original per-piece bounds
  // and only rebuild the visible batches when the camera or a prop moves.
  return (camera,visible)=>{
    let changed=false;
    for (const {mesh,b,shadow} of pieces) {
      const pin=b.zone===trials[0], tilt=pin ? -b.tilt : b.zone===trials[1] ? -b.spin : 0;
      if (mesh.position.x===b.x && mesh.position.z===b.z && mesh.rotation.x===tilt && mesh.rotation.y===b.spin*.7) continue;
      mesh.position.set(b.x,pin ? .04+.42*Math.sin(b.tilt) : b.radius,b.z);
      mesh.rotation.set(tilt,b.spin*.7,0,'YXZ');
      shadow.position.set(b.x,.055,b.z);
      mesh.updateMatrixWorld();
      shadow.updateMatrixWorld();
      changed=true;
    }
    camera.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if (!changed && view.equals(previous)) return;
    previous.copy(view);
    frustum.setFromProjectionMatrix(view);
    for (const batch of batches) batch.count=0;
    if (visible) for (const {mesh,batch,shadow} of pieces) {
      if (frustum.intersectsObject(mesh)) batch.setMatrixAt(batch.count++,mesh.matrixWorld);
      if (frustum.intersectsObject(shadow)) shadows.setMatrixAt(shadows.count++,shadow.matrixWorld);
    }
    for (const batch of batches) {
      batch.visible=batch.count>0;
      if (batch.visible) batch.instanceMatrix.needsUpdate=true;
    }
  };
}

function hummingbird(scene) {
  const bird = model();
  bird.shape(rock,sun,0,0,0,.37,.42,.79);
  bird.shape(rock,aqua,0,.38,-.51,.34,.32,.32);
  bird.box(navy,0,.38,-1.1,.08,.06,1);
  for (const s of [-1,1]) {
    bird.face(cream,[0,0,-.29],[s*1.37,.68,.52],[s*.24,0,.55]);
    bird.face(aqua,[0,0,.2],[s*.4,-.3,1.54],[0,-.21,1.13]);
  }
  return bird.mesh(scene,true);
}

function goalBurst(scene) {
  const count = 48;
  const chips = new T.InstancedMesh(new T.PlaneGeometry(.32,.52),
    new T.MeshBasicMaterial({side:T.DoubleSide}),count);
  const scratch = new T.Object3D();
  for (let i=0;i<count;i++) chips.setColorAt(i,new T.Color([sun,0x358aff,0xff2246][i%3]).convertSRGBToLinear());
  const gate = new T.Group();
  gate.position.set(trials[1].x,3,trials[1].z-9);
  const ring = new T.Mesh(new T.RingGeometry(1,1.06,36),new T.MeshBasicMaterial({
    color:0xffdf54,side:T.DoubleSide,transparent:true,depthWrite:false
  }));
  gate.add(chips,ring);
  scene.add(gate);
  return (age,reduced) => {
    gate.visible = !reduced && age<1.55;
    if (!gate.visible) return;
    ring.scale.setScalar(.3+age*6);
    ring.material.opacity = Math.max(0,1-age*1.26);
    for (let i=0;i<count;i++) {
      const a=i*2.4;
      scratch.position.set(Math.cos(a)*(1+age*7),age*(6+i%7)-7.8*age*age,Math.sin(a)*age*5);
      scratch.rotation.set(a+age*6,a+age*3,a);
      scratch.scale.setScalar(Math.min(1,(1.55-age)*3));
      scratch.updateMatrix();
      chips.setMatrixAt(i,scratch.matrix);
    }
    chips.instanceMatrix.needsUpdate = true;
  };
}

export function createCity(canvas, context, sim, stops) {
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
  renderer.outputEncoding = T.sRGBEncoding;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(43,1,.2,325);
  scene.background = texture(512,256,ctx => {
    const sky = ctx.createLinearGradient(0,0,0,256);
    sky.addColorStop(0,'#020722');
    sky.addColorStop(.17,'#142975');
    sky.addColorStop(.32,'#654186');
    sky.addColorStop(1,'#071834');
    ctx.fillStyle = sky;
    ctx.fillRect(0,0,512,256);
    ctx.fillStyle = '#bccfffaa';
    for (let i=1;i<=87;i++) ctx.fillRect(i*137%512,i*i*13%58,.71,.55);
  });
  scene.fog = new T.FogExp2(0x192d65,.0072);
  const ambient=new T.HemisphereLight(0x91b9ff,0x9256bd,.36);
  scene.add(ambient);
  const key = new T.DirectionalLight(0xffdecc,.56);
  key.position.set(-5,9,6);
  scene.add(key);
  const rim = new T.DirectionalLight(0x47cfff,.68);
  rim.position.set(4,3,-8);
  scene.add(rim);
  let seed = 545;
  const random = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);
  streets(scene,stops,random);
  const gondolas = valley(scene,random);
  const buildings = [...stops,...blocks].map((s,i) => landmark(s,sim.walls[i],scene));
  const palms = gardens(scene,random,sim.walls);
  const obstacles=[];
  const life=bogota(scene,obstacles);
  const view=overview(canvas,camera,stops,[...buildings,...palms,...obstacles.map(([part])=>part)]);
  const toys = sports(scene,sim.bodies);
  const vehicle = coupe(scene);
  const pass = mountainPass(scene);
  // The oval's bounding sphere reaches the city. Test each static mesh's tighter
  // bounds against the actual view, including the camera's eastmost corner.
  const passParts=pass.children.map(part=>({part,box:new T.Box3().setFromObject(part)}));
  const clip=new T.Matrix4(), frustum=new T.Frustum(), corner=new T.Vector3();
  function cullPass() {
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip);
    let east=camera.position.x;
    for (let u=-1;u<=1;u+=2) for (let v=-1;v<=1;v+=2) {
      east=Math.max(east,corner.set(u,v,1).unproject(camera).x);
    }
    for (const {part,box} of passParts) part.visible=east>=box.min.x && frustum.intersectsBox(box);
  }
  const rings=skyRun(scene);
  const plazaView=square(scene,sim);
  const fade=sightlines([...buildings.map(group=>[group,6.6,10]),...palms.map(group=>[group,2,7]),...obstacles,
    [plazaView.art,6.2,6],...plazaView.group.children.map(letter=>[letter,1.2,1.6]),
    ...pass.children.filter(item=>item.material?.map && item.position.y>0).map(item=>[item,4,1])]);
  const anchor=new T.Vector3();
  const rain=weather(scene), trails=exhaust(scene), flash=lightning(scene);
  const rubber=tireMarks(scene);
  let flames=0,marks=0;
  const celebrate = goalBurst(scene);
  const bird = hummingbird(scene);
  const fire = makeCourtyard(scene,random);
  const cue=hologram(scene);
  let hell, blend=0, loading=false, disposed=false;
  function loadInferno() {
    loading=true;
    import('./inferno.js').then(({inferno})=>{
      if (!disposed) hell=inferno(scene,stops,buildings);
    }).catch(error=>{
      console.error('Courtyard effects:',error);
      sim.world.restore();
      loading=false;
    });
  }
  const nightKey=key.color.clone(), nightRim=rim.color.clone();
  const hotKey=new T.Color(0xff8449),hotRim=new T.Color(0xff1f29);
  let zoom=0, panorama=0, framing=false;
  const focus = new T.Vector3(), lead = new T.Vector3();
  const ray = new T.Vector3(), tangent = new T.Vector3(), projected = new T.Vector3();
  function onCircle(stop,x,y) {
    return cue.hit(stop,sim.car,camera,canvas,x,y);
  }
  function circlePoint(stop) {
    if (stop && stop!==cue.zone) return;
    if (stop) projected.copy(cue.point);
    else projected.set(sim.car.x,sim.car.y+1.4,sim.car.z);
    projected.project(camera);
    return {x:(1+projected.x)*canvas.clientWidth/2,y:(1-projected.y)*canvas.clientHeight/2};
  }
  function heading(x,up) {
    const {car}=sim;
    // Remove the screen vector's height along the actual perspective ray at the car.
    // Camera right and up are already in equal pixel units, even in portrait.
    ray.set(car.x,car.y+.8,car.z).sub(camera.position);
    tangent.set(x,up,0).applyQuaternion(camera.quaternion);
    tangent.addScaledVector(ray,-tangent.y/Math.min(-.01,ray.y));
    return Math.atan2(tangent.x,-tangent.z);
  }
  function project(dx,dz) {
    const {car}=sim;
    const origin=ray.set(car.x,car.y+.8,car.z).project(camera);
    projected.set(car.x+dx,car.y+.8,car.z+dz).project(camera).sub(origin);
    return {x:projected.x*camera.aspect,up:projected.y};
  }
  function resize() {
    const w = Math.max(1,canvas.clientWidth), h = Math.max(1,canvas.clientHeight);
    camera.aspect = w/h;
    camera.fov = camera.aspect < 1 ? 54 : 43;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2200000/(w*h))));
    renderer.setSize(w,h,false);
  }
  resize();
  function render(dt, reduced, snap, weather, inspect=false) {
    const car = snap || reduced ? sim.car : sim.pose();
    const subject=view.free ? view.center : car;
    const t = reduced ? 0 : sim.time;
    const local=reduced ? 0 : sim.localTime;
    const daylight=life.update(car,local,weather.rain>0,reduced);
    blend=sim.world.blend;
    const intensity=inspect ? 0 : blend;
    if (!loading && (sim.world.dwell>0 || intensity>0)) loadInferno();
    hell?.update(subject,intensity,t,inspect,camera.aspect,sim.escape);
    ambient.intensity=inspect ? .89 : .36+daylight*(1-intensity)*.72;
    key.color.copy(nightKey).lerp(hotKey,intensity);
    key.intensity=inspect ? .96 : .56+intensity*.44+daylight*(1-intensity)*.81;
    rim.color.copy(nightRim).lerp(hotRim,intensity);
    vehicle.move(car,t,reduced,inspect,weather.rain>0,daylight,intensity);
    life.info.reflection=vehicle.reflection;
    life.info.heat=vehicle.heat;
    life.info.classic=vehicle.classic;
    life.info.beast=hell?.beast;
    rain(subject,t,reduced || inspect ? 0 : weather.rain,camera.aspect<1,Math.max(1,view.scale)*(view.free ? 1.5 : 1));
    flames=trails(sim.car,sim.time,reduced || inspect,vehicle.classic);
    marks=rubber(sim.car,sim.time,reduced || inspect,vehicle.classic);
    celebrate(sim.goalAge,reduced);
    rings(sim,reduced,intensity);
    fire(sim.world,t);
    gondolas.forEach((g,i) => {
      const phase=(local*4+i*70.75+11)%566, x=80-Math.abs(phase-283);
      g.position.set(x,x<-31 ? (-31-x)*22/172 : x>31 ? (x-31)*10/49 : 0,cableZ+(phase<283 ? -.5 : .5));
    });
    bird.visible = !inspect && sim.won.size === trials.length;
    if (bird.visible) {
      bird.position.set(car.x+2.4*Math.cos(t*2),3.6+car.y+.26*Math.sin(t*5),car.z+2.4*Math.sin(t*2));
      bird.rotation.y = -t*2+pi;
    }
    const instant = snap || reduced;
    const smooth = instant ? 1 : 1-Math.exp(-dt*6);
    const zone = sim.nearby();
    const visiting=stops.includes(zone);
    const target = car.x<-67 && car.z>27 ? 1.28 : car.x>52 ? (reduced ? .84 : clamp(.64+car.speed/68,.64,1.15))
      : reduced ? .32 : clamp(car.speed/19,visiting ? .58 : zone===courtyard ? .86 : zone?.goal ? .32 : 0,1);
    zoom += (target-zoom)*(instant ? 1 : 1-Math.exp(-dt*3.8));
    const dist = Math.max(1,.71/camera.aspect) * (1.04+zoom*.52);
    lead.set(car.vx,0,car.vz).multiplyScalar(reduced ? 0 : .18).clampLength(0,5.6);
    if (visiting && !reduced) {
      lead.x+=(zone.x-car.x)*.37;
      lead.z+=(zone.z-car.z)*.37;
    }
    if (zone===courtyard && !reduced) {
      lead.x += (courtyard.x-car.x)*.36;
      lead.z += (courtyard.z-car.z)*.36;
    }
    focus.x += (car.x+lead.x-focus.x)*smooth;
    focus.z += (car.z+lead.z-focus.z)*smooth;
    const road=altitude(car.x,car.z);
    focus.y += (.95+road+(car.y-road)*(car.x>52 ? .92 : .58)-focus.y)*(instant ? 1 : 1-Math.exp(-dt*5));
    const terminal=T.MathUtils.smoothstep(-car.x,68,94)*T.MathUtils.smoothstep(car.z,26,43);
    const peak=T.MathUtils.smoothstep(-car.x,180,193)*(1-T.MathUtils.smoothstep(car.speed,.25,5))*(car.z<20?1:0);
    panorama+= (peak-panorama)*(instant ? 1 : 1-Math.exp(-dt*5));
    framing=Math.abs(peak-panorama)>.001;
    if (!framing) panorama=peak;
    const parked = 1-zoom;
    camera.position.set(focus.x+8.4*dist,focus.y+(4.6+zoom*6.3)*dist,focus.z+8.8*dist);
    const portrait = camera.aspect<.73;
    const aim = portrait ? 1.5 : 1.74;
    const arrival=portrait ? 0 : Math.max(0,1-Math.hypot(car.x,car.z-10)/9)*parked;
    camera.lookAt(focus.x-1.77*arrival,focus.y+aim*parked*dist,focus.z-1.5+1.38*arrival);
    if (terminal>0) {
      camera.position.lerp(ray.set(focus.x+7,21,focus.z+24),terminal);
      camera.lookAt(focus.x-3*terminal,focus.y+aim*parked*dist+4*terminal,focus.z-1.5-9*terminal);
    }
    if (panorama>0) {
      const a=.76-panorama*2.2;
      const range=dist*12.1+panorama*5;
      const height=(4.6+zoom*6.3)*dist;
      camera.position.set(focus.x+Math.sin(a)*range,focus.y+height+(10-height)*panorama,focus.z+Math.cos(a)*range);
      camera.lookAt(focus.x+panorama*14,focus.y+aim*parked*dist-4*panorama,focus.z-1.5);
    }
    life.info.panorama=panorama;
    scene.fog.density*=1-.57*panorama;
    plazaView.update(camera,subject,inspect,view.free);
    if (!inspect) view.apply(focus,dt,reduced);
    cullPass();
    flash(weather,sim.world.active,camera,inspect);
    anchor.set(subject.x,inspect ? 20 : subject.y+.9,subject.z);
    fade.update(camera,anchor,dt,reduced || snap);
    cue.show(inspect || view.free ? null : sim.interaction(),subject,camera,t,reduced);
    toys(camera,true);
    renderer.render(scene,camera);
  }
  function dispose() {
    disposed=true;
    fade.dispose();
    life.dispose();
    hell?.dispose();
    const resources = new Set([scene.background]);
    scene.traverse(o => {
      if (o.isMesh || o.isSprite || o.isLine || o.isPoints) {
        resources.add(o.geometry);
        resources.add(o.material);
        if (o.material.map) resources.add(o.material.map);
        if (o.material.emissiveMap) resources.add(o.material.emissiveMap);
      }
    });
    for (const item of resources) item.dispose();
    renderer.dispose();
  }
  return { render, resize, dispose, heading, project, onCircle, circlePoint, selectClassic:vehicle.selectClassic, info:renderer.info,
    view,pan:(dx,dy)=>view.pan(dx,dy,focus),get changing(){return framing || view.changing || fade.changing;},
    life:life.info,get visibility(){return fade.alpha;},get blend(){return blend;},
    get marks(){return marks;},get flames(){return flames;} };
}
