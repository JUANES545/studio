import * as T from '../vendor/three.module.min.js';
import { texture } from './model.js';
import { clamp, ground, padOffset, onPad, trials } from './physics.js';
import { plaza, monument, signZ } from './plaza.js';

// Share one band and two camera-facing glyphs across the whole city.
export function hologram(scene) {
  const band=texture(256,128,ctx=>{
    const fade=ctx.createLinearGradient(0,0,0,128);
    fade.addColorStop(0,'#fff0');
    fade.addColorStop(.85,'#fff3');
    fade.addColorStop(1,'#fffc');
    ctx.fillStyle=fade;
    ctx.fillRect(0,0,256,128);
    ctx.fillStyle='#fff';
    ctx.fillRect(0,119,256,6);
    ctx.fillRect(0,99,205,3);
    ctx.fillRect(0,72,5,22);
    ctx.fillStyle='#fff3';
    for (let y=8;y<100;y+=8) ctx.fillRect(0,y,256,1);
  });
  band.wrapS=T.RepeatWrapping;
  band.repeat.x=24;
  const wall=new T.Mesh(new T.CylinderGeometry(1,1,1,64,1,true),
    new T.MeshBasicMaterial({map:band,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
  const icons=texture(256,128,ctx=>{
    ctx.lineWidth=7;
    ctx.strokeStyle='#fff';
    ctx.lineCap='round';
    ctx.lineJoin='round';
    ctx.beginPath();
    ctx.arc(64,64,35,-Math.PI*.76,Math.PI*.92);
    ctx.moveTo(37,19); ctx.lineTo(38,43); ctx.lineTo(62,42); ctx.stroke();
    ctx.beginPath();
    ctx.arc(184,56,26,0,Math.PI*2);
    ctx.moveTo(203,75); ctx.lineTo(230,102);
    ctx.moveTo(173,56); ctx.lineTo(195,56);
    ctx.moveTo(184,45); ctx.lineTo(184,67); ctx.stroke();
  });
  icons.repeat.x=.5;
  const left=new T.Mesh(new T.PlaneGeometry(1.55,1.55),
    new T.MeshBasicMaterial({map:icons,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  const right=left.clone();
  scene.add(wall,left,right);
  const slab=texture(512,256,ctx=>{
    ctx.fillStyle='#091226';
    ctx.fillRect(0,0,512,256);
    ctx.strokeStyle='#ffc23b';
    ctx.shadowColor='#ff8c00';
    ctx.shadowBlur=14;
    ctx.lineWidth=7;
    ctx.strokeRect(6,6,500,244);
    ctx.lineWidth=2;
    ctx.strokeRect(17,17,478,222);
    for (const x of [32,336]) {
      ctx.drawImage(icons.image,0,0,128,128,x,56,144,144);
    }
    ctx.beginPath();
    ctx.moveTo(222,70);ctx.lineTo(256,42);ctx.lineTo(290,70);
    ctx.moveTo(222,214);ctx.lineTo(256,186);ctx.lineTo(290,214);
    ctx.lineWidth=9;
    ctx.stroke();
  });
  const pads=new T.InstancedMesh(new T.PlaneGeometry(8.6,4.6),new T.MeshBasicMaterial({map:slab}),trials.length);
  const stamp=new T.Matrix4().makeRotationX(-Math.PI/2);
  trials.forEach((trial,i)=>pads.setMatrixAt(i,stamp.setPosition(trial.x,.067,trial.z+padOffset)));
  pads.frustumCulled=false;
  scene.add(pads);
  const frame=new T.BoxGeometry(8.6,1,4.6);
  frame.setDrawRange(0,12);
  const border=new T.Mesh(frame,wall.material);
  const edges=new T.Mesh(new T.BoxGeometry(8.6,1,4.6),wall.material);
  edges.geometry.setDrawRange(24,12);
  border.add(edges);
  scene.add(border);
  const cursor=new T.Ray(), axis=new T.Vector3(), position=new T.Vector3();
  const carBox=new T.Box3(new T.Vector3(-1.65,-.1,-3),new T.Vector3(1.65,1.8,3));
  const statueBox=new T.Box3(new T.Vector3(monument.x-5,0,monument.z-5),new T.Vector3(monument.x+5,6,monument.z+5));
  let current, start=0;
  function show(zone,car,camera,t,reduced) {
    if (current!==zone) start=t;
    current=zone;
    pads.visible=true;
    border.visible=Boolean(zone?.goal);
    wall.visible=Boolean(zone && !zone.goal);
    left.visible=right.visible=Boolean(zone?.goal || zone===plaza || zone===monument);
    if (!zone) return;
    const retry=zone.goal || zone===plaza;
    const color=retry ? 0xffb52c : 0x21efff;
    wall.material.color.setHex(color);
    left.material.color.setHex(retry ? 0xffdb68 : 0x87ffff);
    icons.offset.x=zone===monument ? .5 : 0;
    const radius=zone===monument ? 7.2 : retry ? 4.1 : 4.75;
    const x=zone.x;
    const z=zone.goal ? zone.z+padOffset : zone===plaza ? signZ+5 : zone.z;
    const y=ground(x,z)+.055;
    const h=1.25+.15*Math.sin(t*2.7);
    wall.position.set(x,y+h/2,z);
    wall.scale.set(radius,h,radius);
    if (zone.goal) {
      const rise=reduced ? 1 : clamp((t-start)*3.8,0,1);
      border.scale.y=.18+rise*1.52;
      border.position.set(x,y+border.scale.y/2,z);
      for (const badge of [left,right]) {
        badge.position.set(x+(badge===left ? -3.55 : 3.55),y+.15+rise*1.8,z);
        badge.quaternion.copy(camera.quaternion);
      }
      return;
    }
    band.offset.x=t*.42;
    if (!right.visible) {
      // The project rings already have two play glyphs in the street atlas.
      right.position.set(x+2.18,0,z-2.18);
      return;
    }
    axis.set(1,0,0).applyQuaternion(camera.quaternion);
    for (const badge of [left,right]) {
      badge.position.set(x,y+.9,z).addScaledVector(axis,(badge===left ? -1 : 1)*radius*.83);
      badge.quaternion.copy(camera.quaternion);
    }
  }
  function hit(zone,car,camera,canvas,x,y) {
    if (!zone || zone!==current) return false;
    const box=canvas.getBoundingClientRect();
    cursor.origin.copy(camera.position);
    cursor.direction.set(2*(x-box.left)/box.width-1,1-2*(y-box.top)/box.height,.5)
      .unproject(camera).sub(cursor.origin).normalize();
    if (left.visible && (cursor.distanceSqToPoint(left.position)<1.3 || cursor.distanceSqToPoint(right.position)<1.3)) return true;
    if (zone.goal) {
      if (cursor.direction.y>=0) return false;
      cursor.at((.067-cursor.origin.y)/cursor.direction.y,position);
      return onPad(zone,position.x,position.z);
    }
    if (zone===monument && cursor.intersectsBox(statueBox)) return true;
    if (cursor.direction.y<0) {
      // Clip the pick ray to the band's height before testing its horizontal radius.
      const d=cursor.direction, center=wall.position;
      const height=cursor.origin.y-center.y;
      const closest=((center.x-cursor.origin.x)*d.x+(center.z-cursor.origin.z)*d.z)/(d.x*d.x+d.z*d.z);
      cursor.at(clamp(closest,(height-wall.scale.y/2)/-d.y,(height+wall.scale.y/2)/-d.y),position);
      if (Math.hypot(position.x-center.x,position.z-center.z)<=wall.scale.x+.12) return true;
      cursor.at(-cursor.origin.y/cursor.direction.y,position);
      if (zone===plaza && Math.abs(position.x)<16.5 && position.z>=16 && position.z<35) return true;
    }
    // At this camera angle the road behind a hovering car can be outside its zone.
    axis.set(0,1,0);
    cursor.origin.sub(position.set(car.x,car.y,car.z)).applyAxisAngle(axis,car.angle);
    cursor.direction.applyAxisAngle(axis,car.angle);
    return cursor.intersectsBox(carBox);
  }
  return {show,hit,get zone(){return current;},point:right.position};
}
