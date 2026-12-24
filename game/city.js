import * as T from '../vendor/three.module.min.js';
import { model, decal, texture } from './model.js';
import { streets } from './streets.js';
import { trials, clamp } from './physics.js';

const navy = 0x16223c, ink = 0x111633, aqua = 0x71f8ff, sun = 0xffce49, cream = 0xffedc5;
const pi = Math.PI;
const rock = new T.DodecahedronGeometry();
const fruit = new T.IcosahedronGeometry();
const front = pi / 2;

function landmark(stop, wall, parent) {
  const group = new T.Group();
  group.position.set(wall.x, 0, wall.z);
  parent.add(group);
  const trim = stop.dataset.color;
  const m = model(), l = model();
  const roof = 4.9;
  // Painted shopfronts, clay tiles, shaded colonnades and backlit windows.
  m.box(trim,0,2,0,10.4,4,6.2);
  m.box(navy,0,.32,0,11,.64,6.7);
  m.box(navy,0,3.57,0,11,.87,6.7);
  m.box(cream,0,4.1,0,11.2,.23,6.95);
  m.box(0x9e4241,0,4.39,0,10.7,.42,6.25);
  for (let i = -16; i <= 16; i++) {
    m.tube(i%3 ? 0xbd5346 : 0xd86a45, i*.33,4.58,0,.18,.18,6.5,6,front);
  }
  for (const s of [-1,1]) {
    for (let j = -1; j <= 1; j++) {
      m.box(navy,s*5.21,1.9,j*1.84,.08,2,1.42);
      l.box(j ? 0xfda456 : 0xfce49e,s*5.27,1.9,j*1.84,.03,1.61,1.15);
      m.box(navy,s*5.31,1.9,j*1.84,.06,1.78,.09);
      m.box(navy,s*5.31,2.15,j*1.84,.06,.1,1.32);
    }
    for (let i = 0; i < 3; i++) {
      const x = s*(1.7+i*1.22);
      m.box(navy,x,1.88,3.13,1.21,2.16,.13);
      l.box(i===1 ? 0xffb564 : 0xffe7ab,x,1.88,3.21,1.08,1.93,.05);
      m.box(navy,x,2.17,3.27,1.17,.11,.1);
      m.box(trim,x,.78,3.48,1.18,.27,.46);
      for (let k = 0; k < 4; k++) m.shape(fruit,k%2?0xdb3d68:0x40936a,x-.4+k*.26,1,3.54,.22,.23,.24);
    }
    m.box(ink,s*.45,1.6,3.14,.87,2.62,.13);
    m.box(0x385782,s*.45,1.76,3.23,.67,1.96,.05);
    m.box(sun,s*.16,1.55,3.28,.07,.48,.12);
    m.box(cream,s*5,.95,3.44,.27,1.8,.27);
    m.box(cream,s*5,2.26,3.44,.18,1.6,.18);
    l.box(trim,s*5,3.6,3.45,.46,.51,.23);
  }
  for (let j = -7; j <= 7; j++) m.box(j%2?trim:cream,j*.72,2.96,3.62,.71,.16,1.07,.22);
  l.box(trim,0,4.08,3.54,10.9,.085,.09);
  m.box(ink,0,5.44,3.19,9.24,1.93,.32);
  const sign = texture(512, 112, ctx => {
    ctx.fillStyle = '#10172d';
    ctx.fillRect(0,0,512,112);
    ctx.fillStyle = trim;
    ctx.font = 'bold 76px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(stop.dataset.sign,256,82,480);
  });
  const name = decal(group,0,5.44,3.37,9,1.91,new T.MeshBasicMaterial({ map: sign }));
  name.rotation.x = 0;
  for (let i=-8;i<=8;i++) {
    const x=i*.54, y=3.68+.28*(x/4.32)**2;
    l.face([sun,0x4492ff,0xff5160][(i+9)%3],[x-.24,y,3.53],[x+.24,y,3.53],[x,y-.42,3.56]);
  }
  m.box(navy,0,5.22,0,5.9,1.25,2.7);
  l.box(trim,0,5.72,0,6.05,.15,2.8);
  const disk = (color,x,y,z,r,d=.2) => m.tube(color,x,y,z,r,r,d,32,front);
  switch (stop.id) {
    case 'stolas':
      disk(ink,0,8,0,2.63,.7);
      disk(trim,0,8,.38,2.4);
      disk(navy,0,8,.5,2.19);
      for (let i = -5; i <= 5; i++) l.box(i%2 ? cream : trim,i*.33,8,.73,.19,2.85*Math.exp(-Math.abs(i)*.3)+.44*Math.cos(i*3),.25);
      for (const s of [-1,1]) {
        m.tube(sun,s*3.52,6.7,0,.055,.12,4.4,8);
        l.shape(fruit,trim,s*3.52,8.95,0,.19,.19,.19);
      }
      break;
    case 'superior':
      m.box(navy,0,7.51,0,5.8,2.4,1.4);
      for (const s of [-1,1]) m.box(trim,s*2.75,7.11,0,1.47,3.55,1.48,0,0,s*.31);
      m.box(cream,-1.75,7.63,.82,1.5,.44,.2);
      m.box(cream,-1.75,7.63,.82,.44,1.5,.2);
      [sun,aqua,0xff6688,0xc58aff].forEach((c,i) => disk(c,1.72+.58*Math.sin(i*front),7.6+.58*Math.cos(i*front),.83,.25));
      break;
    case 'amon':
    case 'solventa-web':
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
    case 'agent':
      m.box(ink,0,7.72,0,6.4,4.3,1.2);
      for (let i = -1; i <= 1; i++) for (let j = -2; j <= 2; j++) {
        if (stop.id === 'agent') {
          m.box(steelBlue,j*1.18,7.67+i*1.27,.68,1.13,.93,.22);
          l.box(i===j ? sun : aqua,j*1.18,7.65+i*1.27,.82,.62,.11,.06);
        } else m.box([trim,0x498dcc,0xfa7985][(7+i+j)%3],j*1.18,7.67+i*1.27,.72,1,1,.34);
      }
      break;
    case 'game':
      for (const [row,bits] of ['1000001','1100011','1111111','1011101','1111111','0111110'].entries()) {
        [...bits].forEach((v,j) => m.box(v==='1'?trim:navy,(j-3)*.72,9.96-row*.72,0,.73,.73,1.53));
      }
      break;
    case 'focus':
      disk(navy,0,8,0,2.56,.9);
      disk(cream,0,8,.52,2.25);
      for (let i=0;i<12;i++) disk(ink,1.9*Math.cos(i*pi/6),8+1.9*Math.sin(i*pi/6),.65,.12);
      m.box(ink,0,8.72,.74,.18,1.5,.2);
      m.box(trim,.64,8,.76,1.36,.25,.23);
      break;
    case 'solventa':
      m.box(ink,0,8,0,3.31,5.54,.86);
      m.box(trim,0,8,.45,2.9,4.66,.15);
      for (const s of [-1,1]) m.box(navy,s*.53,8.08,.6,1.71,.46,.31,0,0,s*.8);
      break;
    case 'vinilos':
      disk(ink,0,8,0,2.81,.8);
      for (let i=0;i<4;i++) disk(i%2?ink:steelBlue,0,8,.52+i*.055,2.47-i*.09,.05);
      disk(trim,0,8,.82,1.03);
      disk(cream,0,8,.95,.25);
      m.box(cream,2.3,8.1,1.1,.17,3.7,.19,0,0,-.43);
      break;
  }
  m.mesh(group);
  l.mesh(group,true);
  decal(group,0,.039,0,18,12);
  return group;
}
const steelBlue = 0x395780;

function valley(scene, random) {
  // The camera always looks northwest. Keep the skyline beyond the two far edges;
  // a circular skyline cuts through the corners of the rectangular driving area.
  for (const west of [false,true]) {
    const hills = model(), lights = model();
    const colors = [0x204367,0x20526a,0x254575,0x294674,0x206069];
    for (let i=0;i<20;i++) {
      const offset = i*13-135, distance = -90-random()*12, size = 14+random()*17;
      const x = west ? distance : offset, z = west ? offset : distance;
      hills.tube(colors[i%5],x,size/2-2,z,2,29,size,7,0,i);
      if (size > 25) hills.tube(0xbbcdea,x,size-4,z,.6,7,5,7,0,i);
      hills.shape(rock,colors[(i+2)%5],x,-6,z,27,size*.73,26,.2,i,.2);
    }
    for (let j=0;j<125;j++) {
      const offset = j*1.72-113, distance = -59-random()*8;
      const x = west ? distance : offset, z = west ? offset : distance;
      const h = 1.4+random()*5;
      hills.box([0x923e49,0xa36655,0x9c604e,steelBlue,0x366778][j%5],x,h/2,z,2.8,h,2.65);
      hills.box(navy,x,h,z,3,.22,2.81);
      for (let k=1;k<h;k+=1.3) {
        for (const side of [-.74,.74]) {
          if (random()>.3) lights.box(j%2 ? sun : cream,x+side,h-k,z+1.34,.52,.58,.07);
          if (random()>.3) lights.box(j%2 ? cream : sun,x+1.42,h-k,z+side,.07,.58,.52);
        }
      }
    }
    hills.mesh(scene);
    lights.mesh(scene,true);
  }
  const cable = model();
  for (const s of [-1,1]) {
    cable.box(ink,0,11,-43+s*.5,126,.09,.09);
    cable.box(steelBlue,s*31,5.4,-43,.45,11,.45);
    cable.box(sun,s*31,10.9,-43,.73,.4,2.9);
  }
  cable.mesh(scene);
  return [0xff7042,sun,aqua].map(color => {
    const cab = model();
    cab.box(ink,0,10.5,0,.17,1,.18);
    cab.box(color,0,9.2,0,2.3,1.85,1.65);
    cab.box(navy,0,9.36,0,2.35,.89,1.69);
    cab.box(cream,0,9.33,.88,.1,1,.09);
    return cab.mesh(scene);
  });
}

function gardens(scene, random, walls) {
  const plots = [];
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
  for (const x of [-48,-30,-10,10,30,48]) {
    for (const z of [-28,-10,8,26,45]) {
      if (z===-10 && [-48,-10,30].includes(x) || z===26 && [-48,-10,30].includes(x)) continue;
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
      decal(group,0,.042,0,5,7);
      plots.push(group);
    }
  }
  return plots;
}

function sports(scene, bodies) {
  const prototypes = new Map();
  return bodies.map(b => {
    const id = b.zone.id;
    let mesh = prototypes.get(id);
    if (!mesh) {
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
      mesh = m.mesh(scene);
      prototypes.set(id,mesh);
    } else {
      mesh = mesh.clone();
      scene.add(mesh);
    }
    return { mesh, shade: decal(scene,b.x,.05,b.z,3.3,3.3), b };
  });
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

export function createCity(canvas, context, sim, stops, coupe) {
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true });
  renderer.outputEncoding = T.sRGBEncoding;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(43,1,.2,215);
  scene.background = texture(4,256,ctx => {
    const sky = ctx.createLinearGradient(0,0,0,256);
    sky.addColorStop(0,'#293d71');
    sky.addColorStop(.28,'#e68e92');
    sky.addColorStop(1,'#604977');
    ctx.fillStyle = sky;
    ctx.fillRect(0,0,4,256);
  });
  scene.fog = new T.FogExp2(0x526494,.0095);
  scene.add(new T.HemisphereLight(0xe5f3ff,0x9183c5,.65));
  const key = new T.DirectionalLight(0xffe5cd, .79);
  key.position.set(-5,9,6);
  scene.add(key);
  const rim = new T.DirectionalLight(0x8ceaff,.46);
  rim.position.set(4,3,-8);
  scene.add(rim);
  let seed = 545;
  const random = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);
  streets(scene,stops,random);
  const gondolas = valley(scene,random);
  const buildings = stops.map((s,i) => landmark(s,sim.walls[i],scene));
  const palms = gardens(scene,random,sim.walls);
  const scenery = [...buildings,...palms];
  const toys = sports(scene,sim.bodies);
  const move = coupe(scene);
  const bird = hummingbird(scene);
  let zoom = 0;
  const focus = new T.Vector3(), lead = new T.Vector3();
  function resize() {
    const w = canvas.clientWidth, h = Math.max(1,canvas.clientHeight);
    camera.aspect = w/h;
    camera.fov = camera.aspect < 1 ? 54 : 43;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2200000/(w*h))));
    renderer.setSize(w,h,false);
  }
  resize();
  function render(dt, reduced, snap) {
    const car = sim.car;
    const t = reduced ? 0 : sim.time;
    move(car,t,reduced);
    for (const {mesh,b,shade} of toys) {
      const pin = b.zone === trials[0];
      mesh.position.set(b.x,pin ? .04+.42*Math.sin(b.tilt) : b.radius,b.z);
      mesh.rotation.set(pin ? -b.tilt : b.zone===trials[1] ? -b.spin : 0,b.spin*.7,0,'YXZ');
      shade.position.set(b.x,.055,b.z);
    }
    gondolas.forEach((g,i) => g.position.set((t*3.2+i*42)%126-63,0,-43));
    bird.visible = sim.won.size === trials.length;
    if (bird.visible) {
      bird.position.set(car.x+2.4*Math.cos(t*2),3.6+car.y+.26*Math.sin(t*5),car.z+2.4*Math.sin(t*2));
      bird.rotation.y = -t*2+pi;
    }
    const instant = snap || reduced;
    const smooth = instant ? 1 : 1-Math.exp(-dt*6);
    const target = reduced ? .48 : clamp(car.speed/19,sim.nearby()?.goal ? .32 : 0,1);
    zoom += (target-zoom)*(instant ? 1 : 1-Math.exp(-dt*3.8));
    const dist = Math.max(1,.71/camera.aspect) * (1.04+zoom*.52);
    lead.set(car.vx,0,car.vz).multiplyScalar(reduced ? 0 : .18).clampLength(0,5.6);
    focus.x += (car.x+lead.x-focus.x)*smooth;
    focus.z += (car.z+lead.z-focus.z)*smooth;
    focus.y += (.95+car.y*.58-focus.y)*(instant ? 1 : 1-Math.exp(-dt*5));
    const parked = 1-zoom;
    camera.position.set(focus.x+8.4*dist,focus.y+(4.6+zoom*6.3)*dist,focus.z+8.8*dist);
    camera.lookAt(focus.x,focus.y+1.74*parked*dist,focus.z-1.5);
    // Cut away only foreground roofs and palms crossing the sightline to the coupe.
    for (const group of scenery) {
      const x = group.position.x-car.x, z = group.position.z-car.z;
      group.visible = x+z < 0 || Math.abs(x-.92*z) > (buildings.includes(group)?11:4) || x+z > 23*dist;
    }
    renderer.render(scene,camera);
  }
  function dispose() {
    const resources = new Set([scene.background]);
    scene.traverse(o => {
      if (o.isMesh || o.isSprite) {
        resources.add(o.geometry);
        resources.add(o.material);
        if (o.material.map) resources.add(o.material.map);
        if (o.material.emissiveMap) resources.add(o.material.emissiveMap);
      }
    });
    for (const item of resources) item.dispose();
    renderer.dispose();
  }
  return { render, resize, dispose, info: renderer.info };
}
