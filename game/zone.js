import * as T from '../vendor/three.module.min.js';
import { texture } from './model.js';
import { clamp, ground } from './physics.js';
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
  const cursor=new T.Ray(), axis=new T.Vector3(), position=new T.Vector3();
  const carBox=new T.Box3(new T.Vector3(-1.65,-.1,-3),new T.Vector3(1.65,1.8,3));
  const statueBox=new T.Box3(new T.Vector3(monument.x-5,0,monument.z-5),new T.Vector3(monument.x+5,6,monument.z+5));
  let current;
  function show(zone,car,camera,t) {
    current=zone;
    wall.visible=Boolean(zone);
    left.visible=right.visible=Boolean(zone?.goal || zone===plaza || zone===monument);
    if (!zone) return;
    const retry=zone.goal || zone===plaza;
    const color=retry ? 0xffb52c : 0x21efff;
    wall.material.color.setHex(color);
    left.material.color.setHex(retry ? 0xffdb68 : 0x87ffff);
    icons.offset.x=zone===monument ? .5 : 0;
    const radius=zone===monument ? 7.2 : retry ? 4.1 : 4.75;
    const x=zone.goal ? clamp(car.x,zone.x-3.5,zone.x+3.5) : zone.x;
    const z=zone.goal ? clamp(car.z,zone.z-8,zone.z+8) : zone===plaza ? signZ+5 : zone.z;
    const y=ground(x,z)+.055;
    const h=1.25+.15*Math.sin(t*2.7);
    wall.position.set(x,y+h/2,z);
    wall.scale.set(radius,h,radius);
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
    if (zone===monument && cursor.intersectsBox(statueBox)) return true;
    if (cursor.direction.y<0) {
      // Clip the pick ray to the band's height before testing its horizontal radius.
      const d=cursor.direction, center=wall.position;
      const height=cursor.origin.y-center.y;
      const closest=((center.x-cursor.origin.x)*d.x+(center.z-cursor.origin.z)*d.z)/(d.x*d.x+d.z*d.z);
      cursor.at(clamp(closest,(height-wall.scale.y/2)/-d.y,(height+wall.scale.y/2)/-d.y),position);
      if (Math.hypot(position.x-center.x,position.z-center.z)<=wall.scale.x+.12) return true;
      cursor.at(-cursor.origin.y/cursor.direction.y,position);
      if (zone.goal && Math.abs(position.x-zone.x)<=8 && Math.abs(position.z-zone.z)<=13.5) return true;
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
