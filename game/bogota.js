import * as T from '../vendor/three.module.min.js';
import {model,texture,decal} from './model.js';
import {board,district} from './district.js';

const ink=0x0a1832,glass=0x20527a,red=0xf42036,gold=0xffc52d,cyan=0x5cffff;
const ease=T.MathUtils.smoothstep;
const period=96;
export function daylight(time) {
  const t=time%period;
  return ease(t,13,39)*(1-ease(t,56,82));
}

// Taxis loop around the avenue, waiting on the east approach during the bus phase.
export function taxiAt(vehicle,time,second) {
  const r=2.15,span=105,half=span+Math.PI*r;
  const p=(time+3)%20, wait=half+(second?68:78);
  const distance=wait+2*half*ease(p,second?1.4:0,second?17.4:16);
  const d=distance%(half*2),s=d<half?1:-1,along=d%half;
  const a=Math.max(0,along-span)/r;
  vehicle.position.set(-10.5+s*(Math.min(span,along)-span/2+r*Math.sin(a)),0,s*r*Math.cos(a)-2.1);
  vehicle.rotation.y=-Math.PI/2+a+(s<0?Math.PI:0);
}

function skyCycle(scene) {
  const night=scene.background;
  const sky=texture(512,256,()=>{});
  const ctx=sky.image.getContext('2d');
  const fog=scene.fog.color.clone(),sun=new T.Color(0x78a9ce),dusk=new T.Color(0xb74f5b);
  const horizon=(top,edge)=>{
    const g=ctx.createLinearGradient(0,0,0,164);
    g.addColorStop(0,top);g.addColorStop(.48,edge);g.addColorStop(1,'#303452');
    return g;
  };
  const dawn=horizon('#745398','#ffb478'),day=horizon('#2589df','#abedff'),sunset=horizon('#922863','#ff7440');
  let previous=-1;
  const current=fog.clone();
  return {update(t){
    const light=daylight(t),step=Math.round(light*100);
    if (step!==previous) {
      previous=step;
      const warm=4*light*(1-light);
      ctx.globalAlpha=1;
      ctx.drawImage(night.image,0,0);
      ctx.globalAlpha=light;
      ctx.fillStyle=day;ctx.fillRect(0,0,512,256);
      ctx.globalAlpha=warm*.87;
      ctx.fillStyle=t%period<48?dawn:sunset;ctx.fillRect(0,0,512,256);
      sky.needsUpdate=true;
      current.copy(fog).lerp(sun,light).lerp(dusk,warm*.66);
    }
    scene.fog.color.copy(current);
    scene.fog.density=.0072;
    scene.background=step ? sky : night;
    return light;
  },dispose(){night.dispose();sky.dispose();}};
}

function fleet(scene,obstacles) {
  const paint=model();
  for(const s of [-1,1]) {
    const station=model();
    const x=-49+4.7*s;
    paint.box(0x561a33,x,.022,0,3.7,.027,124);
    for (const k of [-1,1]) paint.box(0xff6b61,x+k*1.8,.043,0,.085,.018,124);
    for (let j=-56;j<=56;j+=14) paint.box(0xffc47a,x,.046,j,.17,.02,3.2);
    const z=29*s,platform=-49+8*s;
    station.box(0x983e2d,0,.5,0,2.8,1,14);
    for(let i=-5;i<=5;i+=2) {
      station.box(0xb1523b,0,2.3,i,.36,4.6,.58);
      station.box(0xf49659,0,2.7,i,.38,.34,.61);
    }
    station.box(ink,0,4.6,0,4,.38,15);
    station.box(cyan,0,4.79,0,4.04,.1,15);
    const shelter=station.mesh(scene,true);
    shelter.position.set(platform,0,z);
    obstacles.push([shelter,5.2,5]);
    const sign=board(scene,s===1?'LAS AGUAS':'SABANA',platform,5.8,z,'#ffdb7a');
    obstacles.push([sign,4,1]);
  }
  const signal=[];
  for (const s of [-1,1]) for(const cross of [false,true]) {
    const x=-49+(cross?9:7.2)*s,z=(cross?-7:9)*s;
    paint.box(ink,x,2.3,z,.18,4.6,.18);
    paint.box(ink,x,4.95,z,.84,2.25,.84);
    const lamp=new T.Mesh(new T.SphereGeometry(.39,8,6),new T.MeshBasicMaterial());
    lamp.position.set(x+.35,5,z+.36);
    scene.add(lamp);
    signal.push({lamp,cross});
  }
  paint.mesh(scene,true);
  const bus=model();
  bus.box(red,0,1.57,0,2.74,2.54,6.8);
  bus.box(ink,0,2.14,0,2.79,1.15,6.88);
  bus.box(0xff5262,0,2.93,0,2.8,.18,6.79);
  bus.box(0x263043,0,1.52,3.61,2.51,2.51,.63);
  for (let i=0;i<5;i++) bus.box(0x657181,0,1.54,3.4+i*.09,2.68,2.58,.035);
  bus.box(0xffce45,0,2.55,-3.455,1.73,.18,.05);
  bus.box(0x9e0d21,0,.52,-3.46,2.65,.21,.08);
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) bus.box(glass,s*1.402,2.1,i*1.25-2.5,.035,.93,1.11);
    bus.box(cyan,s*1.41,1,0,.03,.11,6.8);
    bus.box(0xffffaa,s*.94,1.1,-3.42,.54,.24,.09);
    for(const z of [-2.1,2.1]) bus.tube(ink,s*1.27,.55,z,.54,.54,.4,10,0,0,Math.PI/2);
  }
  const lead=bus.mesh(scene,true);
  const buses=[lead,lead.clone(),lead.clone(),lead.clone()];
  for (const part of buses) {scene.add(part);part.userData.moving=true;obstacles.push([part,3.6,3]);}
  const taxi=model();
  taxi.box(gold,0,.74,0,2,.87,4.3);
  taxi.box(glass,0,1.35,.22,1.87,.69,2.45);
  taxi.box(gold,0,1.74,.22,1.92,.17,2.5);
  taxi.box(0xfffbcc,0,1.94,.25,.91,.28,.42);
  for(const s of [-1,1]) {
    taxi.box(0xffffff,s*.7,.8,-2.16,.4,.23,.1);
    taxi.box(red,s*.7,.79,2.16,.44,.24,.13);
    for (const z of [-1.28,1.28]) taxi.tube(ink,s,.46,z,.45,.45,.2,8,0,0,Math.PI/2);
  }
  const cab=taxi.mesh(scene,true),other=cab.clone();
  scene.add(other);
  for (const car of [cab,other]) {car.userData.moving=true;obstacles.push([car,2.3,2]);}
  const freight=model();
  freight.box(0xff813d,0,-.41,0,1.2,.94,.93);
  freight.box(ink,0,.15,0,3,.24,.72);
  for(const s of [-1,1]) for(const k of [-1,1]) {
    freight.tube(cyan,s*1.33,.31,k*.6,.57,.57,.09,10);
    freight.box(ink,s*1.33,.17,k*.36,.18,.23,.74);
  }
  const drone=freight.mesh(scene,true),parcel=drone.clone();
  scene.add(parcel);
  const flyer=model();
  flyer.box(0xd3faff,0,0,0,3,.56,5);
  flyer.box(glass,0,.54,0,2.6,.61,3.4);
  for(const s of [-1,1]){
    flyer.box(0x8d29f2,s*1.7,0,0,.56,.62,4.5);
    flyer.box(cyan,s*1.7,0,2.6,.47,.41,1.7);
  }
  const shuttle=flyer.mesh(scene,true),second=shuttle.clone();
  scene.add(second);
  // Opposite buses share one timetable. Each segment samples the same route
  // at its own distance so the bellows turn at the two terminal loops.
  const bend=Math.PI*4.7,run=120+bend;
  function place(part,d) {
    d=(d+run*2)%(run*2);
    const s=d<run?1:-1;
    d%=run;
    const a=Math.max(0,d-120)/4.7;
    part.position.set(-49+4.7*s*Math.cos(a),0,s*(60-Math.min(120,d)-4.7*Math.sin(a)));
    part.rotation.y=a+(s<0?Math.PI:0);
  }
  const state={};
  return t=>{
    const p=t%20;
    const green=p>=9 && p<15;
    const yellow=p>=15 && p<16;
    for (const {lamp,cross} of signal) {
        const go=cross ? p<7 || p>=17 : green, wait=cross ? p>=7 && p<8 : yellow;
      lamp.material.color.setHex(go?0x20ff81:wait?gold:red);
      lamp.position.y=go?4.25:wait?4.96:5.65;
    }
    const d=p<4 ? 31*ease(p,0,4) : p<6 ? 31 : p<9 ? 31+13*ease(p,6,8) : 44+(run-44)*(p-9)/11;
    const leg=Math.floor(t/20)%2;
    for (let i=0;i<4;i++) place(buses[i],d+(leg+Math.floor(i/2))*run-(i%2)*7.1);
    taxiAt(cab,t,false);
    taxiAt(other,t,true);
    drone.position.set(35*Math.sin(t*.27),9.6+Math.sin(t),-30+19*Math.cos(t*.27));
    parcel.position.set(-19+37*Math.cos(t*.18),12+Math.cos(t*.75),20*Math.sin(t*.18));
    shuttle.position.set(67*Math.sin(t*.17),17+2*Math.sin(t*.37),-8+58*Math.cos(t*.17));
    shuttle.rotation.y=t*.17-Math.PI/2;
    second.position.set(-99+58*Math.sin(t*.21),24,33*Math.cos(t*.21));
    second.rotation.y=t*.21-Math.PI/2;
    state.bus=buses[0].position.z;state.green=green;state.stop=p>=4 && p<6;
    state.taxi=cab.position.x;state.other=other.position.x;
    state.drone=drone.position.x;state.shuttle=shuttle.position.z;
    return state;
  };
}

function puddles(scene) {
  const pools=[[0,6],[-14,0],[-30,2],[-48,18],[23,0],[0,-23],[40,39],[-51,-36],[11,-54]];
  const map=texture(128,64,ctx=>{
    const g=ctx.createRadialGradient(64,32,4,64,32,61);
    g.addColorStop(0,'#e6ffffa8');g.addColorStop(.7,'#43faffe0');g.addColorStop(1,'#257aff00');
    ctx.fillStyle=g;
    for(let i=0;i<61;i++) ctx.fillRect(10*Math.sin(i),i,120,.24+.7*Math.sin(i*78)**2);
  });
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.42});
  const base=new T.InstancedMesh(new T.PlaneGeometry(6,3.6),material,pools.length);
  const waves=new T.InstancedMesh(new T.RingGeometry(.94,1,22),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }),12);
  const scratch=new T.Object3D();
  scratch.rotation.x=-Math.PI/2;
  for(const [i,[x,z]] of pools.entries()){
    scratch.position.set(x,.059,z);scratch.updateMatrix();base.setMatrixAt(i,scratch.matrix);
  }
  base.frustumCulled=waves.frustumCulled=false;
  scene.add(base,waves);
  const history=Array.from({length:12},()=>({time:-Infinity,x:0,z:0}));
  let index=0,last=-1,spawn;
  const tint=new T.Color();
  return (car,t,wet,reduced)=>{
    base.visible=wet;
    if (spawn!==car.spawn || ((!wet || reduced) && waves.count)) {
      for (const point of history) point.time=-Infinity;
      spawn=car.spawn;
    }
    if (wet && !reduced && car.speed>1 && car.y<2.3 && t-last>.075) {
      for (const [x,z] of pools) if (((x-car.x)/3)**2+((z-car.z)/1.8)**2<1) {
        const p=history[index++%history.length];
        p.x=car.x;p.z=car.z;p.time=last=t;
        break;
      }
    }
    waves.count=0;
    for(const p of history) {
      const age=t-p.time;
      if (age>.87) continue;
      scratch.position.set(p.x,.086,p.z);
      scratch.scale.setScalar(.43+age*3);
      scratch.updateMatrix();
      waves.setMatrixAt(waves.count,scratch.matrix);
      waves.setColorAt(waves.count++,tint.setRGB(.12,.95,1).multiplyScalar(1-age/.87));
    }
    waves.visible=waves.count>0;
    if (waves.visible) waves.instanceMatrix.needsUpdate=waves.instanceColor.needsUpdate=true;
    return waves.count;
  };
}

export function bogota(scene,obstacles) {
  const sky=skyCycle(scene),traffic=fleet(scene,obstacles),fly=district(scene,obstacles),wet=puddles(scene);
  const info={};
  return {info,dispose:sky.dispose,update(car,t,raining,reduced) {
    info.sun=sky.update(t);
    info.traffic=traffic(t);
    info.plane=fly(t);
    info.waves=wet(car,t,raining,reduced);
    return info.sun;
  }};
}
