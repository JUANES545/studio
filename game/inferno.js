import * as T from '../vendor/three.module.min.js';
import { model, texture, halos } from './model.js';
import { ground } from './physics.js';
import { monument } from './plaza.js';
import { pointAt, length, gap } from './circuit.js';

function underworld(parent,rock) {
  const basalt=model(),magma=model(),bones=model(),boat=model();
  const ivory=0xffdaa3,coal=0x251126;
  const x=-69,z=-103;
  basalt.tube(0x411327,x,11,z,5,29,30,12);
  magma.tube(0xff7805,x,26,z,5.1,5.5,1,12);
  for (let i=0;i<11;i++) {
    const a=i*.57;
    for (let j=0;j<9;j++) {
      const r=5.45+2.42*j,theta=a+.048*Math.sin(i+j);
      magma.shape(rock,j%3 ? 0xff3b08 : 0xffb509,x+r*Math.sin(theta),25.8-j*3.1,z+r*Math.cos(theta),.84,2.85,1.2,-.6,theta);
    }
  }
  for (let i=0;i<20;i++) magma.shape(rock,i%2?0xff6210:0xffb516,x+Math.sin(i*7)*5,27+i%7,z+Math.cos(i*9)*4,.39,.69,.39);
  const cone=basalt.mesh(parent,true);
  cone.material=cone.material.clone();
  cone.material.fog=false;
  const lava=magma.mesh(parent,true);
  lava.material=lava.material.clone();
  lava.material.fog=false;
  const pit=new T.Group();
  pit.position.set(gap.x,1.15,(gap.edge+gap.end)/2);
  parent.add(pit);
  for (let i=0;i<8;i++) {
    const sx=(i%2 ? 1 : -1)*(5+i%3),sz=Math.floor(i/2)*4-6;
    bones.shape(rock,ivory,sx,1.93,sz,.47,.5,.44);
    for (const side of [-1,1]) {
      bones.shape(rock,coal,sx+side*.15,1.95,sz+.36,.1,.1,.09);
      bones.box(ivory,sx+side*.64,1.2,sz,.12,1.28,.14,0,0,-side*.37);
    }
    bones.box(ivory,sx,.74,sz,.17,1.66,.16);
    for(let j=0;j<4;j++) bones.box(ivory,sx,.55+.22*j,sz,.7+j*.09,.105,.4);
    for(let j=0;j<7;j++) bones.box(0xffb115,sx*.71,.01,sz+j*.43,.37+j*.24,.025,.09,0,.1*j);
  }
  bones.mesh(pit,true);
  boat.tube(0x321323,0,.42,0,1.28,.85,.86,8);
  boat.box(0x351427,0,.26,0,1.75,.34,4.7);
  for(const s of [-1,1]) {
    boat.box(0x621f1d,s*.88,.45,0,.36,.78,4.9);
    boat.box(0xffb22a,s*.88,.91,0,.17,.12,5.1);
    boat.box(coal,0,.79,s*2.35,1.94,1.13,.36,s*.5);
  }
  boat.tube(coal,0,1.93,0,.46,1,2.48,8);
  boat.tube(0x7f2130,0,2.44,0,.59,.78,.6,8);
  boat.box(0x3d152a,.67,2.5,.54,1.5,.47,.48,0,-.37,.21);
  boat.box(ivory,1.15,2.65,.45,.28,.26,.39);
  boat.shape(rock,0x46112a,0,3.41,0,.72,.84,.68);
  boat.shape(rock,coal,0,3.37,.44,.52,.61,.33);
  for(const s of [-1,1]) boat.box(0xffcb34,s*.16,3.44,.76,.15,.09,.05);
  boat.box(0xe4a967,1.03,2.17,0,.105,5.85,.105,0,0,-.26);
  boat.box(0xffa526,1.8,4.98,0,.48,.69,.48);
  const ferryman=boat.mesh(pit,true);
  const lamp=halos();
  lamp.add(0xff730b,1.8,4.98,.27,3,3,.1,.86);
  lamp.mesh(ferryman);
  return t=>{
    ferryman.position.set(Math.sin(t*.36)*2.4,.12*Math.sin(t*2),Math.sin(t*.56)*4.7);
    ferryman.rotation.set(0,.52+.22*Math.sin(t*.44),.06*Math.cos(t*2));
  };
}

// Entirely decorative. The street plan and physics continue to use the same world.
export function inferno(scene,stops) {
  const root=new T.Group();
  scene.add(root);
  const rock=new T.DodecahedronGeometry();
  const ferry=underworld(root,rock);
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
    g.addColorStop(0,'#600314');g.addColorStop(.16,'#e31d14');g.addColorStop(.29,'#ff5312');g.addColorStop(1,'#740717');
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
    root.scale.y=level;
    ferry(t);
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
