import * as T from '../vendor/three.module.min.js';
import { texture } from './model.js';
import { ground } from './physics.js';
import { exposure } from './west.js';

export function tireMarks(scene) {
  const capacity=384, life=3;
  const marks=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    transparent:true,blending:T.MultiplyBlending,depthWrite:false,side:T.DoubleSide
  }),capacity);
  marks.frustumCulled=false;
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(marks);
  const stamp=new T.Object3D(), color=new T.Color();
  const born=new Float64Array(capacity);
  const tip=[new T.Vector3(),new T.Vector3()], start=new T.Vector3();
  let head=0,count=0,connected=false,spawn,model;
  return (car,time,reduced,classic)=>{
    if (car.spawn!==spawn || classic!==model || reduced) {
      head=count=0;
      connected=false;
      spawn=car.spawn;
      model=classic;
    }
    const painting=car.wheelContact && car.skid>.05 && !reduced;
    if (painting) {
      const s=Math.sin(car.angle), c=Math.cos(car.angle), arm=classic?1.65:1.78;
      for (let i=0;i<2;i++) {
        const side=(2*i-1)*(classic?1.15:1.39);
        const x=car.x-arm*s+side*c, z=car.z+arm*c+side*s, y=ground(x,z)+.091;
        const p=tip[i], dx=x-p.x,dz=z-p.z,dy=y-p.y,span=Math.hypot(dx,dz);
        if (connected && span<.055) continue;
        if (connected && span<4 && Math.abs(dy)<.5) {
          stamp.position.copy(p).lerp(start.set(x,y,z),.5);
          stamp.rotation.set(-Math.PI/2+Math.atan2(dy,span),Math.atan2(-dx,-dz),0,'YXZ');
          stamp.scale.set(.23+.18*car.skid,Math.hypot(span,dy)+.04,1);
          stamp.updateMatrix();
          marks.setMatrixAt(head,stamp.matrix);
          born[head]=time;
          head=(head+1)%capacity;
          count=Math.min(count+1,capacity);
          marks.instanceMatrix.needsUpdate=true;
        }
        p.set(x,y,z);
      }
    }
    connected=painting;
    if (count && time-born[(head+capacity-1)%capacity]>life) head=count=0;
    marks.visible=count>0;
    marks.count=count;
    let visible=0;
    for (let i=0;i<count;i++) {
      const fade=Math.max(0,1-(time-born[i])/life);
      if (fade) visible++;
      color.setScalar(1-fade*.995);
      marks.setColorAt(i,color);
    }
    if (count) marks.instanceColor.needsUpdate=true;
    return visible;
  };
}

export function storm() {
  let next=4.5, start=-Infinity, soundAt=Infinity, strikes=0, thunder=0, previous;
  return {
    update(time,wet,hell,reduced,audio) {
      const kind=hell ? 2 : wet ? 1 : 0;
      if (previous!==undefined && kind!==previous) {
        next=time+4.5;
        start=-Infinity;
        soundAt=Infinity;
      }
      previous=kind;
      if (kind && time>=next) {
        strikes++;
        start=time;
        soundAt=time+.82+Math.random()*.95;
        next=time+12+Math.random()*11;
      }
      if (time>=soundAt) {
        soundAt=Infinity;
        thunder++;
        audio.strike(hell);
      }
      const age=time-start;
      this.bolt=reduced || age>1.2 ? 0 : Math.sin(Math.PI*age/1.2)**2;
      this.rain=wet ? .72+.18*Math.sin(time*.63)+.1*Math.sin(time*.221+1.4) : 0;
    },
    rain:0,bolt:0,get strikes(){return strikes;},get thunder(){return thunder;}
  };
}

export function lightning(scene) {
  const forks=texture(512,512,ctx=>{
    ctx.lineJoin='round';
    for (const [width,blur] of [[16,45],[8,18],[4,4]]) {
      ctx.lineWidth=width;
      ctx.shadowBlur=blur;
      ctx.shadowColor=ctx.strokeStyle='#fff';
      ctx.beginPath();
      ctx.moveTo(328,0);
      for (const [x,y] of [[290,61],[298,69],[196,153],[231,149],[137,256],[187,240],[98,367],[123,361],[51,505]]) ctx.lineTo(x,y);
      ctx.stroke();
      ctx.lineWidth=width*.43;
      ctx.beginPath();
      ctx.moveTo(252,108);ctx.lineTo(336,129);ctx.lineTo(324,153);ctx.lineTo(409,216);ctx.lineTo(431,283);
      ctx.moveTo(207,144);ctx.lineTo(159,113);ctx.lineTo(84,142);ctx.lineTo(63,188);
      ctx.moveTo(167,272);ctx.lineTo(251,299);ctx.lineTo(266,345);ctx.lineTo(332,384);
      ctx.stroke();
    }
  });
  const bolt=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:forks,transparent:true,depthWrite:false,fog:false,side:T.DoubleSide
  }));
  scene.add(bolt);
  return (weather,hell,camera,inspect)=>{
    bolt.visible=!inspect && weather.bolt>0 && camera.matrixWorld.elements[9]<.55;
    if (!bolt.visible) return;
    const height=2*76*Math.tan(camera.fov*Math.PI/360);
    const x=camera.aspect<1 ? -.25 : -.33;
    bolt.position.set(x*height*camera.aspect/2,.41*height,-76).applyQuaternion(camera.quaternion).add(camera.position);
    bolt.scale.setScalar(height*.245);
    bolt.quaternion.copy(camera.quaternion);
    bolt.material.opacity=weather.bolt;
    bolt.material.color.setHex(hell ? 0xff1805 : 0xe0fbff);
  };
}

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
  return (car,t,strength,small,scale) => {
    rain.visible=splash.visible=strength>0;
    if (!strength) return;
    rain.material.opacity=.12+.25*strength;
    const wind=Math.sin(t*.43)*.087;
    const n=small ? 560 : count;
    streaks.setDrawRange(0,2*n);
    for (let i=0,k=0;i<n;i++,k+=6) {
      const x=wrap(i*17.617+t*2.8+wind*14,car.x-3,39*scale);
      const z=wrap(i*8.831,car.z-4,41*scale);
      const y=ground(x,z)+15-((i*7.155+t*(17+i%6))%15);
      const wet=exposure(x,z);
      drops[k]=x; drops[k+1]=y; drops[k+2]=z;
      drops[k+3]=x+(.055+wind)*wet; drops[k+4]=y-(.28+(i%4)*.066)*wet; drops[k+5]=z+.04*wet;
    }
    position.needsUpdate=true;
    splash.count=small ? 30 : 54;
    for (let i=0;i<splash.count;i++) {
      const age=(t*1.73+i*.767)%1;
      const x=wrap(i*7.43,car.x,22), z=wrap(i*3.914,car.z,22);
      scratch.position.set(x,ground(x,z)+.105,z);
      scratch.scale.setScalar(age*.24*exposure(x,z));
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
    paint.addColorStop(.14,'#fffaf1');
    paint.addColorStop(.27,'#ff9210');
    paint.addColorStop(.61,'#ff4400');
    paint.addColorStop(1,'#e9180000');
    ctx.fillStyle=paint;
    ctx.shadowColor='#ff4a05';
    ctx.shadowBlur=9;
    ctx.beginPath();
    ctx.moveTo(4,125);
    ctx.quadraticCurveTo(0,90,15,60);
    ctx.lineTo(17,84);
    ctx.bezierCurveTo(39,55,14,47,36,0);
    ctx.quadraticCurveTo(33,38,46,67);
    ctx.lineTo(54,41);
    ctx.quadraticCurveTo(67,106,54,125);
    ctx.fill();
    ctx.shadowBlur=14;
    ctx.fillStyle='#ff3200b8';
    ctx.fillRect(12,87,40,28);
  });
  const size=84, life=.84;
  const trail=new T.InstancedMesh(new T.PlaneGeometry(1,1).translate(0,.42,0),
    new T.MeshBasicMaterial({map,side:T.DoubleSide,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),size*2);
  trail.frustumCulled=false;
  trail.renderOrder=2;
  trail.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(trail);
  const embers=texture(64,16,ctx=>{
    const g=ctx.createLinearGradient(0,0,64,0);
    for (const [u,color] of [[0,'#fd250000'],[.22,'#ff36004a'],[.42,'#ff7200da'],
      [.5,'#ffec79'],[.58,'#ff7200da'],[.78,'#ff36004a'],[1,'#fd250000']]) g.addColorStop(u,color);
    ctx.fillStyle=g;
    ctx.fillRect(0,0,64,16);
  });
  const ribbon=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:embers,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide
  }),size*2);
  ribbon.frustumCulled=false;
  ribbon.renderOrder=1;
  ribbon.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(ribbon);
  const scratch=new T.Object3D();
  const path=new Float64Array(size*5);
  let head=0, used=0, spawn=-1, prevX,prevZ,prevAngle,sequence=0;
  function update(car,time,reduced,classic) {
    if (car.spawn!==spawn || reduced) {
      spawn=car.spawn;
      head=used=0;
      prevX=undefined;
    }
    const forward=car.vx*Math.sin(car.angle)-car.vz*Math.cos(car.angle);
    const lit=!reduced && car.turbo && car.wheelContact && !car.hover && forward>2;
    const delta=prevX===undefined ? 0 : Math.hypot(car.x-prevX,car.z-prevZ);
    if (lit && (prevX===undefined || delta>=.22)) {
      if (prevX===undefined || delta>4.5) sequence++;
      const samples=delta>4.5 ? 1 : Math.max(1,Math.ceil(delta/.36));
      for (let j=1;j<=samples;j++) {
        const k=head*5, u=j/samples;
        path[k]=j===samples ? car.x : prevX+(car.x-prevX)*u;
        path[k+1]=j===samples ? car.z : prevZ+(car.z-prevZ)*u;
        path[k+2]=j===samples ? car.angle : prevAngle+(car.angle-prevAngle)*u;
        path[k+3]=time;
        path[k+4]=sequence;
        head=(head+1)%size;
        used=Math.min(size,used+1);
      }
      prevX=car.x; prevZ=car.z; prevAngle=car.angle;
    } else if (!lit) prevX=undefined;
    let total=0, strips=0;
    for (let i=0;i<used;i++) {
      const k=((head+size-i-1)%size)*5;
      const fade=1-(time-path[k+3])/life;
      if (fade<=0) {used=i;break;}
      const a=path[k+2], sin=Math.sin(a), cos=Math.cos(a);
      for (let s=-1;s<=1;s+=2) {
        const x=path[k]-sin*(classic?1.65:1.78)+s*cos*(classic?1.15:1.39);
        const z=path[k+1]+cos*(classic?1.65:1.78)+s*sin*(classic?1.15:1.39);
        const h=ground(x,z), twist=Math.sin(k*3.71+s*17);
        scratch.position.set(x,h+.07,z);
        scratch.rotation.set(.15+twist*.19,.73+twist*.74,.36*twist);
        scratch.scale.set((1.18+.29*twist)*fade,(1.69+.66*Math.sin(k*2.36+s))*fade,1);
        scratch.updateMatrix();
        trail.setMatrixAt(total++,scratch.matrix);
        const n=(k+5)%path.length;
        if (!i || path[n+4]!==path[k+4]) continue;
        const angle=path[n+2];
        const dx=path[n]-Math.sin(angle)*(classic?1.65:1.78)+s*Math.cos(angle)*(classic?1.15:1.39)-x;
        const dz=path[n+1]+Math.cos(angle)*(classic?1.65:1.78)+s*Math.sin(angle)*(classic?1.15:1.39)-z;
        const dh=ground(x+dx,z+dz)-h;
        const span=Math.hypot(dx,dz);
        scratch.position.set(x+dx/2,h+dh/2+.069,z+dz/2);
        scratch.rotation.set(-Math.PI/2+Math.atan2(dh,span),Math.atan2(-dx,-dz),0,'YXZ');
        scratch.scale.set(2.28*fade,Math.hypot(span,dh)+.025,1);
        scratch.updateMatrix();
        ribbon.setMatrixAt(strips++,scratch.matrix);
      }
    }
    trail.count=total;
    trail.visible=total>0;
    if (total) trail.instanceMatrix.needsUpdate=true;
    ribbon.count=strips;
    ribbon.visible=strips>0;
    if (strips) ribbon.instanceMatrix.needsUpdate=true;
    return total;
  }
  return update;
}
