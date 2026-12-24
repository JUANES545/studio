import * as T from '../vendor/three.module.min.js';
import { decal, texture } from './model.js';
import { ground } from './physics.js';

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

export async function loadCoupe() {
  const loader = new T.TextureLoader();
  const [buffer,map,emissiveMap] = await Promise.all([
    fetch('./delorean.bin').then(response => {
      if (!response.ok) throw new Error(`Vehicle mesh: HTTP ${response.status}`);
      return response.arrayBuffer();
    }),
    loader.loadAsync('./delorean.webp'),
    loader.loadAsync('./emission.webp')
  ]);
  map.encoding = emissiveMap.encoding = T.sRGBEncoding;
  map.anisotropy = 4;
  const material = new T.MeshPhongMaterial({
    map, emissiveMap, emissive: 0xffffff, alphaTest: .5, specular: 0x343d48, shininess: 36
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
  const glow = texture(128,128,ctx => {
    const g = ctx.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fff');
    g.addColorStop(1,'#ffffff00');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,128,128);
  });
  function pool(color,w,d) {
    return decal(pivot,0,0,0,w,d,new T.MeshBasicMaterial({
      map: glow, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false
    }));
  }
  const shade = decal(pivot,0,0,0,6.2,9.6);
  shade.material = shade.material.clone();
  const beam = pool(0xffeac8,5,8), tail = pool(0xff2432,4,3), lift = pool(0x47eaff,4.5,6.5);
  const pools = [shade,beam,tail,lift];
  const offsets = [0,4.6,-3,0];
  return scene => {
    scene.add(pivot,...pools);
    return (car,t,reduced) => {
      const { x, y, z, pitch, roll, angle, fold, brake, turbo } = car;
      const floor = ground(x,z);
      const bob = reduced ? 0 : fold*.045*Math.sin(t*2.7);
      pivot.position.set(x,y+.04+bob,z);
      pivot.rotation.set(pitch,-angle,reduced ? 0 : roll,'YXZ');
      for (const {wheel,side,y} of wheels) {
        const road = 1-fold;
        wheel.position.y = y + road*(.46-y);
        wheel.rotation.set(road*car.wheels, wheel.position.z < 0 ? -car.steer*.32*road : 0,
          -side*road*Math.PI/2,'YXZ');
      }
      material.emissive.setRGB(brake ? 2.4 : .83, turbo ? 1.8 : .75, turbo ? 2.2 : .86);
      shade.material.opacity = 1/(1+.09*(y-floor));
      beam.material.opacity = .27;
      tail.material.opacity = brake ? .85 : .18;
      lift.material.opacity = fold*(turbo ? .95 : .71)/(1+Math.max(0,y-floor-1.61));
      const fx = Math.sin(angle), fz = -Math.cos(angle);
      for (let i=0;i<pools.length;i++) {
        const pool = pools[i], px = x+fx*offsets[i], pz = z+fz*offsets[i];
        const h = ground(px,pz);
        pool.position.set(px,h+.048+i*.005,pz);
        pool.rotation.set(-Math.PI/2+(h ? Math.atan(.36) : 0),0,-angle);
      }
    };
  };
}
