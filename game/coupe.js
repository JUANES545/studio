import * as T from '../vendor/three.module.min.js';
import { decal, texture, halos, model } from './model.js';
import { ground } from './physics.js';
import { condor } from './condor.js';
import { grade } from './circuit.js';
import { gradient } from './west.js';

// Each block contains counts, positions in 0.1 mm, UVs, indices and padded normals.
function unpack(buffer) {
  const view = new DataView(buffer);
  let offset = 0;
  const parts = [];
  while (offset < buffer.byteLength) {
    const n = view.getUint16(offset,true), count = view.getUint16(offset+2,true);
    offset += 4;
    const geometry = new T.BufferGeometry();
    const xyz = new Int16Array(buffer,offset,n*3);
    geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from(xyz,x => x/10000),3));
    offset += xyz.byteLength;
    geometry.setAttribute('uv',new T.BufferAttribute(new Uint16Array(buffer,offset,n*2),2,true));
    offset += n*4;
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(buffer,offset,count),1));
    offset += count*2;
    geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,offset,n*3),3,true));
    offset += n*3 + n%2;
    geometry.computeBoundingBox();
    parts.push(geometry);
  }
  if (parts.length !== 5 || offset !== buffer.byteLength) throw new Error('Incomplete vehicle data');
  return parts;
}

// These lines follow the side moulding, window seams and sill in the supplied UV atlas.
function circuit(original) {
  const map = texture(1024,1024,ctx => {
    ctx.drawImage(original.image,0,0,1024,1024);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    function trace(points, color, width) {
      ctx.beginPath();
      for (const [x,y] of points) ctx.lineTo(x,y);
      ctx.strokeStyle = ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.strokeStyle = '#c6ffff';
      ctx.lineWidth = width*.3;
      ctx.shadowBlur = 2;
      ctx.stroke();
    }
    trace([[305,92],[455,92],[466,104],[721,104]],'#00eaff',5);
    trace([[352,22],[695,22]],'#00eaff',5);
    trace([[369,169],[720,170],[705,320]],'#00ceff',4);
    trace([[262,870],[416,870]],'#00cfff',4);
    trace([[77,205],[318,205]],'#00ccff',4);
    trace([[71,103],[130,97]],'#ff2580',5);
    ctx.shadowColor = '#ff0049';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ff005a';
    for (const x of [955,975,995]) ctx.fillRect(x,485,15,49);
  });
  original.dispose();
  return map;
}

function propulsion({pivot,wheels,material}) {
  const light = model(), glow = halos();
  const radius = material ? .464 : .5;
  const rim = new T.CylinderGeometry(radius,radius,.038,24,1,true);
  for (const {wheel} of wheels) {
    const {x,z} = wheel.position;
    for (const y of [.057,.29]) light.shape(rim,y>.1 ? 0x28faff : 0x1297ff,x,y,z,1,1,1);
    glow.add(0x00edff,x,-.13,z,1.95,1.58,.75,.94);
    glow.add(0x096fff,x,-.47,z,1.46,2.4,.75,.67);
  }
  const thrust = new T.Group();
  pivot.add(thrust);
  for (const part of [light.mesh(thrust,true),glow.mesh(thrust)]) {
    part.material=part.material.clone();
    part.material.transparent=true;
    part.material.depthWrite=false;
  }
  if (!material) return thrust;
  const accents = halos();
  for (const side of [-1,1]) {
    accents.add(0x19bfff,side*1.34,.63,0,3.48,.56,Math.PI/2,.33);
    accents.add(0x76eaff,side*.86,.74,-2.86,1.69,.91,0,.94);
    accents.add(0xff004d,side*.81,1.066,2.767,1.58,1.21,0,.9);
    accents.add(0x04dfff,side*1.22,.84,2.81,.59,1.91,0,.8);
    accents.add(0x06dfff,side*1.28,.82,2.46,1,1.8,Math.PI/2,.5);
  }
  accents.mesh(pivot);
  return thrust;
}

async function classic() {
  const loader = new T.TextureLoader();
  const [buffer,map,emissiveMap] = await Promise.all([
    fetch('./delorean.bin').then(response => {
      if (!response.ok) throw new Error(`Vehicle mesh: HTTP ${response.status}`);
      return response.arrayBuffer();
    }),
    loader.loadAsync('./delorean.webp'),
    loader.loadAsync('./emission.webp')
  ]);
  map.encoding = T.sRGBEncoding;
  map.anisotropy = 4;
  const material = new T.MeshPhongMaterial({
    map, emissiveMap:circuit(emissiveMap), emissive: 0xffffff, alphaTest: .5,
    specular: 0x30405b, shininess: 39
  });
  const [body,...tires] = unpack(buffer);
  const pivot = new T.Group();
  pivot.add(new T.Mesh(body,material));
  const wheels = tires.map(geometry => {
    const wheel = new T.Mesh(geometry,material);
    geometry.boundingBox.getCenter(wheel.position);
    geometry.center();
    pivot.add(wheel);
    return { wheel, side: Math.sign(wheel.position.x), y: wheel.position.y };
  });
  return {pivot,wheels,material};
}

export function coupe(scene) {
  const gt = condor();
  gt.thrust = propulsion(gt);
  let current = gt, original;
  async function selectClassic(enabled) {
    if (enabled && !original) {
      original = await classic();
      original.thrust = propulsion(original);
      scene.add(original.pivot);
    }
    current.pivot.visible = false;
    current = enabled ? original : gt;
    current.pivot.visible = true;
  }
  function pool(color,w,d,spread) {
    const glow = texture(128,256,ctx => {
      ctx.scale(1,2);
      for (const s of [-1,1]) {
        const x = 64+s*spread;
        const g = ctx.createRadialGradient(x,64,0,x,64,44);
        g.addColorStop(0,'#fff'); g.addColorStop(.33,'#ffffff82'); g.addColorStop(1,'#ffffff00');
        ctx.fillStyle = g;
        ctx.fillRect(0,0,128,128);
      }
      ctx.globalCompositeOperation = 'destination-out';
      for (let i=0;i<160;i++) {
        ctx.fillStyle = `rgba(0,0,0,${.09+(i%5)*.06})`;
        ctx.fillRect(i*31%124,i*37%128,5+i%29,.7);
      }
    });
    return decal(scene,0,0,0,w,d,new T.MeshBasicMaterial({
      map: glow, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false
    }));
  }
  const shade = decal(scene,0,0,0,6.2,9.6);
  shade.material = shade.material.clone();
  const beam = pool(0x75dfff,5.5,12,21), tail = pool(0xff0047,5,6,24), lift = pool(0x00cfff,5.8,9,24);
  const pools = [shade,beam,tail,lift];
  const offsets = [0,5.7,-3.42,0];
  scene.add(gt.pivot);
  const neon=new T.Color();
  function move(car,t,reduced,hidden=false,wet=false,day=0) {
      const {pivot,wheels,material,thrust} = current;
      pivot.visible=!hidden;
      for (const pool of pools) pool.visible=!hidden;
      if (hidden) return;
      const { x, y, z, pitch, roll, angle, fold, brake, turbo } = car;
      const tint=.5+.5*Math.sin(x*.29+z*.16);
      const reflection=(wet ? .22 : .1)*(1-day*.7);
      neon.setRGB(1-reflection*(1-tint),1-reflection*tint,1);
      for (const part of pivot.children) {
        if (part.material?.isMeshPhongMaterial) part.material.color.copy(neon);
      }
      const floor = ground(x,z);
      const drift = reduced ? 0 : fold/(1+car.speed*.1);
      const bob = drift*(.104*Math.sin(t*2.7)+.047*Math.sin(t*1.37));
      pivot.position.set(x,y+.04+bob,z);
      pivot.rotation.set(pitch+drift*.018*Math.sin(t*1.6),-angle,reduced ? 0 : roll+drift*.023*Math.sin(t*2),'YXZ');
      for (const {wheel,side,y} of wheels) {
        const road = 1-fold;
        wheel.position.y = y + road*((current===gt ? .5 : .46)-y);
        wheel.rotation.set(car.wheels, wheel.position.z < 0 ? -car.steer*.32*road : 0,
          -side*road*Math.PI/2,'YXZ');
      }
      thrust.visible = fold>.01;
      thrust.scale.y = fold*(turbo ? 1.22 : 1)*(1+car.drift*.36);
      for (const part of thrust.children) part.material.opacity=fold;
      material?.emissive.setRGB(brake ? 3 : 1.25, turbo ? 2.2 : 1.2, turbo ? 3 : 1.45);
      shade.material.opacity = 1/(1+.09*(y-floor));
      beam.material.opacity = .49;
      tail.material.opacity = brake ? .97 : .48;
      lift.material.opacity = fold*(turbo ? 1 : .77+.21*(1-fold)-bob)/(1+Math.max(0,y-floor-1.61));
      lift.material.color.setHex(car.drift>.25 ? 0x8f45ff : 0x00cfff);
      lift.scale.y = (turbo ? 16 : 9)+car.drift*3;
      offsets[3] = turbo ? -2.75 : 0;
      const fx = Math.sin(angle), fz = -Math.cos(angle);
      for (let i=0;i<pools.length;i++) {
        const pool = pools[i], px = x+fx*offsets[i], pz = z+fz*offsets[i];
        const h = ground(px,pz);
        pool.position.set(px,h+.048+i*.005,pz);
        pool.rotation.set(-Math.PI/2+(h && px<0 && px>=-67 ? Math.atan(.36) : 0),0,-angle);
        if (px>0 || px<-67) pool.rotateOnWorldAxis(uphill,Math.atan(px<0 ? gradient(px,pz) : grade(px)));
      }
  }
  const uphill = new T.Vector3(0,0,1);
  return {move,selectClassic,get classic(){return current!==gt;}};
}
