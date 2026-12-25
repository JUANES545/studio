import * as T from '../vendor/three.module.min.js';
import { model, texture } from './model.js';
import { ground } from './physics.js';
import { monument } from './plaza.js';
import { pointAt, length } from './circuit.js';

// Entirely decorative. The street plan and physics continue to use the same world.
export function inferno(scene,stops) {
  const root=new T.Group();
  scene.add(root);
  const rock=new T.DodecahedronGeometry();
  const skull=model(),flame=model();
  const ivory=0xffbe82, ash=0x200d21;
  skull.shape(rock,ivory,0,1.29,0,.96,.92,.77);
  skull.box(ivory,0,.69,.12,1.19,.7,1.08);
  for (const s of [-1,1]) {
    skull.shape(rock,ash,s*.371,1.32,.658,.308,.263,.205,0,0,s*.34);
    skull.shape(rock,0xff2800,s*.368,1.29,.858,.149,.056,.055,0,0,s*.34);
    skull.tube(0x962445,s*.92,2.13,0,.19,.33,1.28,7,0,0,-s*.68);
    skull.tube(0xff7557,s*1.28,2.93,0,.012,.2,.96,7,0,0,s*.118);
    for (let i=0;i<3;i++) skull.box(ash,s*(.07+i*.178),.487,.693,.051,.27,.06);
  }
  skull.shape(rock,ash,0,.881,.722,.138,.188,.084);
  for (let j=0;j<7;j++) {
    const x=Math.sin(j*2.73)*1.16, h=2.1+Math.sin(j*2.22)*1.33;
    flame.tube(0xfc3414,x,h/2,0,.009,.57,h,6,0,0,.23*Math.sin(j));
    flame.tube(0xff9e15,x,h*.365,.24,.02,.42,h*.76,6,0,0,-.25*Math.cos(j));
    flame.tube(0xffed75,x,.49,.51,.01,.26,.93,5);
  }
  const sites=[];
  function site(x,z,scale=1) {
    if (Math.hypot(x-monument.x,z-monument.z)<18) return;
    sites.push({x,z,y:ground(x,z),scale});
  }
  for (const s of stops) {
    site(s.x-14.5,s.z-6.6);
    site(s.x-3.35,s.z-7.86,.83);
  }
  for (const x of [-60,-38,12,34,50]) {
    for (const z of [-44,-19,11,37,60]) site(x,z,.84);
  }
  site(16.7,21,1.26);
  site(-21,30);
  site(43,13,1.04);
  for (let i=0;i<26;i++) {
    const p=pointAt(i*length/26), shift=i%2 ? 11.7 : -11.7;
    if (p.x<92 && Math.abs(p.z)<9) continue;
    site(p.x+shift*Math.cos(p.angle),p.z+shift*Math.sin(p.angle),1.2);
  }
  function batch(part) {
    const proto=part.mesh(root,true);
    const mesh=new T.InstancedMesh(proto.geometry,proto.material.clone(),sites.length);
    mesh.material.fog=false;
    root.remove(proto);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  }
  const fire=batch(flame), horns=batch(skull);
  const firelight=texture(64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ff9900cc');
    g.addColorStop(.45,'#ff4c0058');
    g.addColorStop(1,'#ff160000');
    ctx.fillStyle=g;
    ctx.fillRect(0,0,64,64);
  });
  const glow=new T.InstancedMesh(new T.PlaneGeometry(6,6),new T.MeshBasicMaterial({
    map:firelight,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false
  }),sites.length);
  glow.frustumCulled=false;
  glow.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(glow);
  const sparkCount=175;
  const sparks=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(sparkCount*3),3).setUsage(T.DynamicDrawUsage);
  sparks.setAttribute('position',pos);
  const embers=new T.Points(sparks,new T.PointsMaterial({
    map:firelight,color:0xffc576,size:7,sizeAttenuation:false,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending
  }));
  embers.frustumCulled=false;
  root.add(embers);
  const scratch=new T.Object3D();
  const sky=scene.background;
  const hellSky=texture(512,256,ctx=>{
    const g=ctx.createLinearGradient(0,0,0,256);
    g.addColorStop(0,'#2c021c');g.addColorStop(.16,'#af1622');g.addColorStop(.29,'#ff6c12');g.addColorStop(1,'#2c0914');
    ctx.fillStyle=g;ctx.fillRect(0,0,512,256);
    for (let i=0;i<100;i++) {
      ctx.fillStyle=i%2 ? '#ffcc8fbb' : '#fa5613';
      ctx.fillRect(i*181%512,i*i*3.7%76,1.3,.67);
    }
  });
  const original=scene.fog.color.clone();
  const red=new T.Color(0x97201a);
  const skyCanvas=texture(512,256,()=>{});
  const ctx=skyCanvas.image.getContext('2d');
  let last=-1;
  function update(car,blend,t,inspect,aspect) {
    const level=inspect ? 0 : blend;
    const step=Math.round(level*36);
    if (step!==last) {
      scene.fog.color.copy(original).lerp(red,level);
      if (step===0) scene.background=sky;
      else {
        ctx.globalAlpha=1;
        ctx.drawImage(sky.image,0,0);
        ctx.globalAlpha=level;
        ctx.drawImage(hellSky.image,0,0);
        skyCanvas.needsUpdate=true;
        scene.background=skyCanvas;
      }
      last=step;
    }
    scene.fog.density=.0072+level*(aspect<.85 && Math.abs(car.x)<16.5 && car.z>=16 && car.z<39 ? .0005 : .008);
    root.visible=level>0;
    if (!root.visible) return;
    let count=0;
    for (let i=0;i<sites.length;i++) {
      const {x,y,z,scale}=sites[i];
      const dx=x-car.x,dz=z-car.z;
      if (dx*dx+dz*dz>41*41 || (dx+dz>0 && Math.abs(dx-dz)<5) ||
        (Math.abs(car.x)<16.5 && car.z>16 && car.z<39 && z>car.z)) continue;
      scratch.position.set(x,y,z);
      scratch.rotation.y=.74;
      scratch.scale.set(scale*level,scale*level*(1+.15*Math.sin(t*3+i)),scale*level);
      scratch.updateMatrix();fire.setMatrixAt(count,scratch.matrix);
      scratch.position.y=y+1.15*level;
      scratch.updateMatrix();glow.setMatrixAt(count,scratch.matrix);
      scratch.position.y=y+level*(2.3+.17*Math.cos(t*1.4+i));
      scratch.scale.setScalar(scale*level*.84);
      scratch.updateMatrix();horns.setMatrixAt(count++,scratch.matrix);
    }
    glow.count=horns.count=fire.count=count;
    glow.instanceMatrix.needsUpdate=horns.instanceMatrix.needsUpdate=fire.instanceMatrix.needsUpdate=true;
    embers.material.opacity=level;
    for (let i=0;i<sparkCount;i++) {
      const x=car.x+(i*13.763)%32-16+Math.sin(t+i);
      const z=car.z+(i*7.377)%32-16;
      const y=Math.hypot(x-monument.x,z-monument.z)<10 ? -10 : ground(x,z)+(i*.523+t*1.67)%10;
      pos.setXYZ(i,x,y,z);
    }
    pos.needsUpdate=true;
  }
  return {update,dispose(){sky.dispose();skyCanvas.dispose();hellSky.dispose();}};
}
