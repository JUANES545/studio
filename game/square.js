import * as T from '../vendor/three.module.min.js';
import { model } from './model.js';
import { sculpture } from './sculpture.js';
import { monument, signZ } from './plaza.js';

// Five-bit rows form independent solid glyphs. Merge each run into a single bar.
const alphabet={
  J:[31,2,2,2,2,18,12], U:[17,17,17,17,17,17,14], A:[14,17,17,31,17,17,17],
  N:[17,25,25,21,19,19,17], E:[31,16,16,30,16,16,31], S:[15,16,16,14,1,1,30],
  D:[30,17,17,17,17,17,30], V:[17,17,17,17,17,10,4], L:[16,16,16,16,16,16,31],
  O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16], R:[30,17,17,30,20,18,17]
};

function letter(group,b) {
  const m=model();
  const color=b.home< -2 ? 0xffdc63 : 0x64fff0;
  const rows=alphabet[b.letter];
  for (let j=0;j<7;j++) {
    for (let i=0;i<5;) {
      if (!(rows[j] & (16>>i))) { i++;continue; }
      const start=i;
      while (i<5 && (rows[j] & (16>>i))) i++;
      const x=(start+i-5)*.133, y=(3-j)*.364, w=(i-start)*.266;
      m.box(0x36617b,x,y,0,w,.365,.63);
      m.face(color,[x-w/2,y-.183,.32],[x+w/2,y-.183,.32],[x+w/2,y+.183,.32],[x-w/2,y+.183,.32]);
    }
  }
  return m.mesh(group,true);
}

export function square(scene,sim) {
  const group=new T.Group();
  scene.add(group);
  const art=sculpture(scene);
  const prototype=new Map();
  const letters=sim.sign.pieces.map(b=>{
    const key=`${b.letter}${b.home< -2}`;
    let mesh=prototype.get(key);
    if (mesh) {
      mesh=mesh.clone();
      group.add(mesh);
    } else {
      mesh=letter(group,b);
      prototype.set(key,mesh);
    }
    return {b,mesh};
  });
  const facing=new T.Vector3();
  function update(camera,car,inspect) {
    const distance=Math.hypot(car.x-monument.x,car.z-monument.z);
    const dx=monument.x-car.x, dz=monument.z-car.z;
    art.visible=inspect || (distance<38 && !(dx+dz>0 && Math.abs(dx-dz)<11 && distance<24));
    group.visible=!inspect && Math.abs(car.x)<36 && Math.abs(car.z-signZ)<38;
    if (group.visible) for (const {mesh,b} of letters) {
      const upright=Math.cos(b.tilt);
      mesh.position.set(b.x,.05+1.28*upright+.32*Math.sin(b.tilt),b.z);
      mesh.rotation.set(-b.tilt,b.spin,0,'YXZ');
      mesh.visible=b.hit || b.z<=car.z || Math.abs(b.x-car.x-(b.z-car.z))>3;
    }
    if (inspect) {
      const angle=art.rotation.y;
      const dist=Math.max(12.8,11.8/(2*Math.tan(camera.fov*Math.PI/360)*camera.aspect));
      facing.set(monument.x,2.96,monument.z);
      camera.position.set(facing.x+Math.sin(angle)*dist,6.54,facing.z+Math.cos(angle)*dist);
      camera.lookAt(facing);
    } else if (Math.abs(car.x)<16.5 && car.z>=signZ-6 && car.z<39) {
      const span=Math.max(23.2,29/(2*Math.tan(camera.fov*Math.PI/360)*camera.aspect));
      const weight=Math.max(0,Math.min(1,(39-car.z)/6,(car.z-signZ+6)/5,(16.5-Math.abs(car.x))/5));
      const target=camera.getWorldDirection(facing).multiplyScalar(15).add(camera.position);
      const tx=target.x*(1-weight),ty=target.y*(1-weight)+1.54*weight,tz=target.z*(1-weight)+(signZ+4)*weight;
      facing.set(car.x*.37,6.3+span*(camera.aspect<.85 ? .42 : .16),signZ+span);
      camera.position.lerp(facing,weight);
      camera.lookAt(tx,ty,tz);
    }
  }
  return update;
}
