import * as T from '../vendor/three.module.min.js';
import { model, texture, decal } from './model.js';
import { pointAt, length, elevation, gates, trap, track, gap, hoops, straight, radius, incline, slope } from './circuit.js';

const gold=0xffce48, aqua=0x49faff, red=0xff3160, blue=0x228aff, cream=0xfff5db;

function at(p,side,along=0,y=0) {
  const x=p.x+side*Math.cos(p.angle)+along*Math.sin(p.angle);
  const z=p.z+side*Math.sin(p.angle)-along*Math.cos(p.angle);
  return [x,elevation(x)+y+(incline(x,z) ? slope*(z-gap.ramp) : 0),z];
}

function board(parent,text,x,y,z,angle,color) {
  const map=texture(768,168,ctx=>{
    ctx.scale(1.5,1.5);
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
  const sign=decal(parent,x,y,z,7.3,1.58,new T.MeshBasicMaterial({map}));
  sign.rotation.set(0,angle,0);
}

function pavement(pass,points) {
  const map=texture(512,1024,ctx=>{
    const g=ctx.createLinearGradient(0,0,512,0);
    for (const [at,color] of [[0,'#0b5988'],[.11,'#112448'],[.3,'#091633'],[.67,'#0d1b35'],[.91,'#1e2440'],[1,'#864031']]) g.addColorStop(at,color);
    ctx.fillStyle=g;
    ctx.fillRect(0,0,512,1024);
    for (let i=0;i<19000;i++) {
      ctx.fillStyle=i%2 ? '#6685df1b' : '#02051436';
      ctx.fillRect((i*321.796)%512,(i*i*1.089)%1024,2+i%8,1.4);
    }
    ctx.fillStyle='#59779b';
    for (let i=0;i<6;i++) ctx.fillRect(253,i*1024/6,6,75);
    for (let i=0;i<2;i++) {
      ctx.save();
      ctx.translate(i ? 433 : 79,0);
      ctx.strokeStyle=i ? '#ffb834' : '#24dafa';
      ctx.shadowColor=ctx.strokeStyle;
      ctx.shadowBlur=18;
      ctx.lineWidth=4;
      for (let y=0;y<1024;y+=128) {
        ctx.beginPath();
        ctx.moveTo(-13,y+36);
        ctx.lineTo(0,y+20);
        ctx.lineTo(13,y+36);
        ctx.stroke();
      }
      ctx.restore();
    }
  });
  map.wrapT=T.RepeatWrapping;
  const vertices=[],uv=[],indices=[];
  // Subdivide across the grade too: a single chord hides the start line and wheels.
  const lanes=12;
  for (let i=0;i<points.length;i++) {
    const p=points[i];
    for (let j=0;j<=lanes;j++) {
      vertices.push(...at(p,(j/lanes-.5)*19.7));
      uv.push(j/lanes,p.d*14/length);
      const k=i*(lanes+1)+j;
      if (j<lanes && i+1<points.length && !p.gap) indices.push(k,k+1,k+lanes+1,k+1,k+lanes+2,k+lanes+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  pass.add(new T.Mesh(geo,new T.MeshBasicMaterial({map})));
}

export function mountainPass(scene) {
  const pass=new T.Group();
  scene.add(pass);
  const asphalt=model(), markers=model(), hills=model();
  const rock=new T.DodecahedronGeometry();
  const slices=184;
  const cuts=[gap.ramp,gap.edge-.001,gap.end].map(z=>length/2-10+z);
  const points=[...Array.from({length:slices+1},(_,i)=>i*length/slices),...cuts]
    .sort((a,b)=>a-b).map(d=>({...pointAt(d),d,gap:d>=cuts[1] && d<cuts[2]}));
  pavement(pass,points);
  for (let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],d=b.d;
    if (a.gap) continue;
    const lane=(paint,color,l,r,h=0) => paint.face(color,at(a,l,0,h),at(b,l,0,h),at(b,r,0,h),at(a,r,0,h));
    for (const s of [-1,1]) {
      if (s<0 && b.x<90 && Math.abs(b.z-1.2)<8) continue;
      lane(markers,s<0 ? aqua : gold,s*7.8,s*7.94,.05);
      lane(markers,[gold,blue,red][i%3],s*8.6,s*9.5,.05);
      const l=9.54*s;
      asphalt.face(0x264478,at(a,l),at(b,l),at(b,l,0,.66),at(a,l,0,.66));
      markers.face(i%4 ? 0x4187d9 : 0xc4ffff,at(a,l,0,.63),at(b,l,0,.63),
        at(b,l,0,.75),at(a,l,0,.75));
    }
    if (i%5===0 && d<length-2) {
      for (const s of [-1,1]) {
        markers.face(aqua,at(b,0,1.35,.06),at(b,s*1.82,-.53,.06),
          at(b,s*1.82,-1.16,.06),at(b,0,.73,.06));
      }
    }
  }
  asphalt.box(0x12213e,66,.005,0,27,.04,15);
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
      for (let j=-8;j<8;j++) markers.face(aqua,at(p,j,0,.07),at(p,j+1,0,.07),at(p,j+1,.28,.07),at(p,j,.28,.07));
    } else {
      for (let j=-8;j<8;j++) for (let k=0;k<2;k++) {
        markers.face((j+k)%2 ? 0xf2ffff : 0x090f21,at(p,j,k,.07),at(p,j+1,k,.07),
          at(p,j+1,k+1,.07),at(p,j,k+1,.07));
      }
    }
    const [x,y,z]=at(p,-10.25,2);
    board(pass,i ? `GATE ${i}` : 'START',x,y+5.3,z,.69,'#59ffff');
  }
  const speed=pointAt(trap);
  board(pass,'SPEED TRAP',speed.x-10.2,12.3,speed.z,.74,'#ffcd45');
  asphalt.box(0x204478,speed.x-10.2,9.5,speed.z,.26,5.25,.26);
  for (const dz of [-2,0,2]) for (let j=-8;j<8;j++) {
    markers.face(gold,at(speed,j,dz,.08),at(speed,j+1,dz,.08),at(speed,j+1,dz+.23,.08),at(speed,j,dz+.23,.08));
  }
  board(pass,'CIRCUIT  →',52,4.2,-7.35,.25,'#ffcf39');
  board(pass,'←  CITY',68,4.2,-7.35,.55,'#54ffef');
  for (const x of [52,68]) asphalt.box(0x234067,x,1.9,-7.4,.22,3.8,.22);
  // Keep the south and east edges low: the camera looks back over those banks.
  for (let i=0;i<26;i++) {
    const x=52+i*5.2, h=16+12*Math.sin(i*3.7);
    hills.shape(rock,i%2 ? 0x193b6a : 0x174c5c,x,-1,-128,16,h+10,19,.38,i,.2);
    if (h>22) hills.shape(rock,0x7993c4,x,h+3,-128,7,6,8,.23,i,.1);
    const z=i*5.2-62;
    const peak=6+i%6;
    if (Math.abs(z)>17) hills.tube(i%2 ? 0x103668 : 0x0a3251,track.x-22,1,z,1.2,9,peak+4,7,0,i);
    if (Math.abs(z)>15 && i%2) {
      for (let j=0;j<6;j++) {
        const x=track.x-17-j*.29, y=1+j*.61, base=z+Math.sin(j)*2;
        hills.box(0x624144,x,y-.3,base,1.6,1.53,1.45);
        hills.box(0x24274b,x,y+.52,base,1.77,.14,1.67);
        markers.box(j%3 ? 0xffaa46 : aqua,x+.82,y,base,.04,.31,.54);
      }
    }
  }
  for (const d of [straight/2-26,straight/2-26+length/2]) {
    const p=pointAt(d);
    const [x,y,z]=at(p,d<100 ? -10.3 : 10.3);
    board(pass,'RIGHT BEND',x,y+2.64,z,.71,'#ffb62a');
    asphalt.box(0x536780,x,y+1.3,z,.18,2.56,.18);
  }
  for (let i=0;i<80;i++) {
    const p=pointAt(i*length/80);
    for (const side of [-1,1]) {
      const [x,y,z]=at(p,side*(13+2*Math.sin(i*4.7)));
      if (x<86 && Math.abs(z)<11) continue;
      hills.shape(rock,i%2 ? 0x123457 : 0x15436a,x,y-1.4,z,3,1.8,3,.1,i,.12);
    }
  }
  hills.box(0x0a1c30,124,-2.3,0,140,4,2*(straight/2+radius+18));
  for (const side of [-1,1]) {
    const x=gap.x+side*9.6;
    asphalt.box(0x344267,x,4,-3,.6,8,18);
    for (let i=0;i<9;i++) {
      markers.box(i%2?red:cream,x,8.1,-11+i*2,.65,.32,1.96);
      asphalt.box(0x152248,x,10,-48+2*i,.28,4,.28);
      markers.box(i%2?gold:aqua,x,12,-48+2*i,.4,1.25,1);
    }
  }
  for (const z of [gap.edge,gap.end]) {
    const height=z===gap.edge ? 11 : 8;
    asphalt.box(0x23365a,gap.x,height/2,z,19.5,height,.3);
    markers.box(gold,gap.x,height,z,19.6,.16,.28);
  }
  board(pass,'SKY RUN',gap.x-10,12,-32,.69,'#ffcc47');
  asphalt.mesh(pass,true);
  markers.mesh(pass,true);
  hills.mesh(pass);
  return pass;
}

export function skyRun(scene) {
  const rings=hoops.map(z=>{
    const ring=new T.Mesh(new T.TorusGeometry(4.9,.15,6,48),new T.MeshBasicMaterial({color:aqua}));
    ring.position.set(gap.x,14,z);
    scene.add(ring);
    return ring;
  });
  const landing=new T.Mesh(new T.RingGeometry(1,1.1,40),
    new T.MeshBasicMaterial({color:gold,transparent:true,depthWrite:false}));
  landing.rotation.x=-Math.PI/2;
  scene.add(landing);
  const ripples=texture(256,256,ctx=>{
    ctx.fillStyle='#807b8a';
    ctx.fillRect(0,0,256,256);
    ctx.lineWidth=1.8;
    for (let i=0;i<92;i++) {
      const x=i*73%256,y=i*43%256;
      ctx.strokeStyle=i%4 ? '#463e52' : '#ffe5be';
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+8,y-3);
      ctx.lineTo(x+18,y+2);
      ctx.stroke();
    }
  });
  ripples.wrapS=ripples.wrapT=T.RepeatWrapping;
  ripples.repeat.set(2,2);
  const water=new T.Mesh(new T.PlaneGeometry(19,17),new T.MeshBasicMaterial({map:ripples}));
  water.rotation.x=-Math.PI/2;
  water.position.set(gap.x,1,(gap.edge+gap.end)/2);
  scene.add(water);
  const blueWater=new T.Color(0x117999),lava=new T.Color(0xf03609);
  return (sim,reduced,blend)=>{
    const {flight,time,car}=sim;
    for (let i=0;i<rings.length;i++) {
      const ring=rings[i],age=time-flight.passed[i];
      ring.material.color.setHex(age<1.45 ? gold : aqua);
      ring.scale.setScalar(reduced || age>.8 ? 1 : 1+.26*Math.sin(age*Math.PI/.8));
    }
    const age=time-flight.landedAt;
    landing.visible=age<.65 && !reduced;
    if (landing.visible) {
      landing.position.set(car.x,elevation(car.x)+.11,car.z);
      landing.scale.setScalar(1+age*8);
      landing.material.opacity=1-age/.65;
    }
    water.material.color.copy(blueWater).lerp(lava,blend);
    ripples.offset.y=reduced ? 0 : time*.047;
  };
}
