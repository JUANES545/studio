import * as T from '../vendor/three.module.min.js';
import { texture } from './model.js';
import { ground } from './physics.js';

export function weather(scene) {
  const count=920;
  const streaks=new T.BufferGeometry();
  const drops=new Float32Array(count*6);
  const position=new T.BufferAttribute(drops,3).setUsage(T.DynamicDrawUsage);
  streaks.setAttribute('position',position);
  const rain=new T.LineSegments(streaks,new T.LineBasicMaterial({
    color:0x81cfff,transparent:true,opacity:.32,depthWrite:false,blending:T.AdditiveBlending
  }));
  rain.frustumCulled=false;
  const splash=new T.InstancedMesh(new T.RingGeometry(.82,1,9),
    new T.MeshBasicMaterial({color:0x7de9ff,transparent:true,opacity:.41,depthWrite:false}),54);
  splash.frustumCulled=false;
  scene.add(rain,splash);
  const scratch=new T.Object3D();
  scratch.rotation.x=-Math.PI/2;
  const wrap=(v,center,width)=>v+Math.round((center-v)/width)*width;
  return (car,t,enabled,small) => {
    rain.visible=splash.visible=enabled;
    if (!enabled) return;
    const n=small ? 560 : count;
    streaks.setDrawRange(0,2*n);
    for (let i=0,k=0;i<n;i++,k+=6) {
      const x=wrap(i*17.617+t*2.8,car.x-3,39);
      const z=wrap(i*8.831,car.z-4,41);
      const y=ground(x,z)+15-((i*7.155+t*(17+i%6))%15);
      drops[k]=x; drops[k+1]=y; drops[k+2]=z;
      drops[k+3]=x+.055; drops[k+4]=y-.28-(i%4)*.066; drops[k+5]=z+.04;
    }
    position.needsUpdate=true;
    splash.count=small ? 30 : 54;
    for (let i=0;i<splash.count;i++) {
      const age=(t*1.73+i*.767)%1;
      const x=wrap(i*7.43,car.x,22), z=wrap(i*3.914,car.z,22);
      scratch.position.set(x,ground(x,z)+.105,z);
      scratch.scale.setScalar(age*.24);
      scratch.updateMatrix();
      splash.setMatrixAt(i,scratch.matrix);
    }
    splash.instanceMatrix.needsUpdate=true;
  };
}

export function exhaust(scene) {
  const map=texture(64,128,ctx=>{
    const paint=ctx.createLinearGradient(0,128,0,0);
    paint.addColorStop(0,'#ff3e0000');
    paint.addColorStop(.14,'#fffedd');
    paint.addColorStop(.27,'#ffcf30');
    paint.addColorStop(.61,'#ff4400');
    paint.addColorStop(1,'#e9180000');
    ctx.fillStyle=paint;
    ctx.beginPath();
    ctx.moveTo(4,125);
    ctx.quadraticCurveTo(0,90,15,60);
    ctx.lineTo(17,84);
    ctx.bezierCurveTo(39,55,14,47,36,0);
    ctx.quadraticCurveTo(33,38,46,67);
    ctx.lineTo(54,41);
    ctx.quadraticCurveTo(67,106,54,125);
    ctx.fill();
  });
  const size=64, life=.87;
  const trail=new T.InstancedMesh(new T.PlaneGeometry(1,1).translate(0,.42,0),
    new T.MeshBasicMaterial({map,side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),size*2);
  trail.frustumCulled=false;
  trail.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(trail);
  const scratch=new T.Object3D();
  const path=new Float64Array(size*4);
  let head=0, used=0, spawn=-1, prevX,prevZ,prevAngle;
  function update(car,time,reduced,classic) {
    if (car.spawn!==spawn || reduced) {
      spawn=car.spawn;
      head=used=0;
      prevX=undefined;
    }
    const forward=car.vx*Math.sin(car.angle)-car.vz*Math.cos(car.angle);
    const lit=!reduced && car.turbo && car.wheelContact && !car.hover && forward>2;
    const delta=prevX===undefined ? 0 : Math.hypot(car.x-prevX,car.z-prevZ);
    if (lit && (prevX===undefined || delta>=.32)) {
      const samples=delta>4.5 ? 1 : Math.max(1,Math.ceil(delta/.42));
      for (let j=1;j<=samples;j++) {
        const k=head*4, u=j/samples;
        path[k]=j===samples ? car.x : prevX+(car.x-prevX)*u;
        path[k+1]=j===samples ? car.z : prevZ+(car.z-prevZ)*u;
        path[k+2]=j===samples ? car.angle : prevAngle+(car.angle-prevAngle)*u;
        path[k+3]=time;
        head=(head+1)%size;
        used=Math.min(size,used+1);
      }
      prevX=car.x; prevZ=car.z; prevAngle=car.angle;
    } else if (!lit) prevX=undefined;
    let total=0;
    for (let i=0;i<used;i++) {
      const k=((head+size-i-1)%size)*4;
      const fade=1-(time-path[k+3])/life;
      if (fade<=0) {used=i;break;}
      const a=path[k+2], sin=Math.sin(a), cos=Math.cos(a);
      for (let s=-1;s<=1;s+=2) {
        const x=path[k]-sin*(classic?1.65:1.78)+s*cos*(classic?1.15:1.39);
        const z=path[k+1]+cos*(classic?1.65:1.78)+s*sin*(classic?1.15:1.39);
        scratch.position.set(x,ground(x,z)+.08,z);
        scratch.rotation.set(.12,.76,.16*Math.sin(k+s));
        scratch.scale.set(.74*fade,(1.3+.42*Math.sin(k*2.36+s))*fade,1);
        scratch.updateMatrix();
        trail.setMatrixAt(total++,scratch.matrix);
      }
    }
    trail.count=total;
    trail.visible=total>0;
    if (total) trail.instanceMatrix.needsUpdate=true;
    return total;
  }
  return update;
}
