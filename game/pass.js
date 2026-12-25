import * as T from '../vendor/three.module.min.js';
import { model, texture, decal } from './model.js';
import { pointAt, length, elevation, gates, trap } from './circuit.js';

const gold=0xffce48, aqua=0x49faff, red=0xff3160, blue=0x228aff;

function at(p,side,along=0,y=0) {
  const x=p.x+side*Math.cos(p.angle)+along*Math.sin(p.angle);
  return [x,elevation(x)+y,p.z+side*Math.sin(p.angle)-along*Math.cos(p.angle)];
}

function board(parent,text,x,y,z,angle,color) {
  const map=texture(512,112,ctx=>{
    ctx.fillStyle='#060e26';
    ctx.fillRect(0,0,512,112);
    ctx.fillStyle=color;
    ctx.fillRect(0,104,512,8);
    ctx.shadowBlur=10;
    ctx.shadowColor=color;
    ctx.font='bold 68px "Space Grotesk",sans-serif';
    ctx.textAlign='center';
    ctx.fillText(text,256,78,484);
  });
  const sign=decal(parent,x,y,z,8,1.75,new T.MeshBasicMaterial({map,side:T.DoubleSide}));
  sign.rotation.set(0,-angle,0);
}

export function mountainPass(scene) {
  const pass=new T.Group();
  scene.add(pass);
  const asphalt=model(), markers=model(), hills=model();
  const rock=new T.DodecahedronGeometry();
  const slices=144;
  let a=pointAt(0);
  for (let i=1;i<=slices;i++) {
    const d=i*length/slices, b=pointAt(d);
    const lane=(paint,color,l,r,h=0) => paint.face(color,at(a,l,0,h),at(b,l,0,h),at(b,r,0,h),at(a,r,0,h));
    lane(asphalt,0x0c1835,-9.85,9.85);
    lane(asphalt,0x112244,-5.9,5.9,.012);
    if (i%3===0) lane(markers,0x7c95b8,-.095,.095,.035);
    for (const s of [-1,1]) {
      if (s<0 && b.x<90 && Math.abs(b.z-1.2)<8) continue;
      lane(markers,s<0 ? aqua : gold,s*7.8,s*7.94,.05);
      lane(markers,[gold,blue,red][i%3],s*8.6,s*9.5,.05);
      const l=9.54*s;
      asphalt.face(0x264478,at(a,l),at(b,l),at(b,l,0,.66),at(a,l,0,.66));
      markers.face(i%4 ? 0x4187d9 : 0xc4ffff,at(a,l,0,.63),at(b,l,0,.63),
        at(b,l,0,.75),at(a,l,0,.75));
    }
    if (i%5===0) {
      for (const s of [-1,1]) {
        markers.face(aqua,at(b,0,1.35,.06),at(b,s*1.82,-.53,.06),
          at(b,s*1.82,-1.16,.06),at(b,0,.73,.06));
      }
    }
    a=b;
  }
  asphalt.box(0x15294c,69,.005,0,33,.04,15);
  for (const s of [-1,1]) {
    markers.box(s>0 ? gold : aqua,68,.06,s*6.42,32,.045,.22);
    asphalt.box(0x203358,67,.34,s*7.45,28,.68,.2);
    for (let i=0;i<7;i++) {
      const x=54+i*4;
      markers.box(s>0 ? gold : aqua,x,.072,s*2.5,2.15,.035,.29,0,Math.PI/4);
      markers.box(s>0 ? gold : aqua,x,.072,s*4,2.15,.035,.29,0,-Math.PI/4);
    }
  }
  for (let i=0;i<gates.length;i++) {
    const p=pointAt(gates[i]);
    for (const s of [-1,1]) {
      const [x,y,z]=at(p,s*9.18);
      asphalt.box(0x142042,x,y+2.3,z,.56,4.6,.56);
      markers.box(i ? aqua : gold,x,y+2.4,z,.58,3.1,.58);
      markers.box(red,x,y+4.5,z,.6,.34,.6);
    }
    if (i) {
      markers.face(aqua,at(p,-8,0,.07),at(p,8,0,.07),at(p,8,.28,.07),at(p,-8,.28,.07));
    } else {
      for (let j=-8;j<8;j++) for (let k=0;k<2;k++) {
        markers.face((j+k)%2 ? 0xf2ffff : 0x090f21,at(p,j,k,.07),at(p,j+1,k,.07),
          at(p,j+1,k+1,.07),at(p,j,k+1,.07));
      }
    }
    const [x,y,z]=at(p,-10.25);
    board(pass,i ? `GATE ${i}` : 'START',x,y+4.8,z,p.angle,'#59ffff');
  }
  const speed=pointAt(trap);
  board(pass,'SPEED TRAP',speed.x-9,12.3,speed.z,0,'#ffcd45');
  for (const dz of [-2,0,2]) markers.box(gold,speed.x,8.08,speed.z+dz,16,.03,.28);
  board(pass,'CIRCUIT  →',52,4.2,-7.35,.25,'#ffcf39');
  board(pass,'←  CITY',74,4.2,-7.35,.25,'#54ffef');
  for (const x of [52,74]) asphalt.box(0x234067,x,1.9,-7.4,.22,3.8,.22);
  // Keep the south and east edges low: the camera looks back over those banks.
  for (let i=0;i<26;i++) {
    const x=55+i*5.2, h=16+12*Math.sin(i*3.7);
    hills.shape(rock,i%2 ? 0x193b6a : 0x174c5c,x,-1,-105,16,h+10,19,.38,i,.2);
    if (h>22) hills.shape(rock,0x7993c4,x,h+3,-105,7,6,8,.23,i,.1);
  }
  for (let i=0;i<80;i++) {
    const p=pointAt(i*length/80);
    for (const side of [-1,1]) {
      const [x,y,z]=at(p,side*(13+2*Math.sin(i*4.7)));
      if (x<86 && Math.abs(z)<11) continue;
      hills.shape(rock,i%2 ? 0x123457 : 0x15436a,x,y-1.4,z,3,1.8,3,.1,i,.12);
    }
  }
  hills.box(0x0a1c30,124,-2.3,0,140,4,195);
  asphalt.mesh(pass,true);
  markers.mesh(pass,true);
  hills.mesh(pass);
  return pass;
}
