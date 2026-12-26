import * as T from '../vendor/three.module.min.js';
import { decal, model, texture } from './model.js';
import { courtyard } from './physics.js';

export function makeCourtyard(scene,random) {
  const corner = new T.Group();
  corner.position.set(courtyard.x,0,courtyard.z);
  scene.add(corner);
  const chalk = texture(512,512,ctx => {
    ctx.translate(256,256);
    ctx.rotate(-Math.PI/4);
    ctx.beginPath();
    ctx.arc(0,0,250,0,2*Math.PI);
    ctx.fillStyle = '#261b2c';
    ctx.fill();
    // Short broken grains along two rings and a continuous inverted star.
    function grain(x,y) {
      ctx.fillStyle = random()>.75 ? '#ff8464' : '#f43739';
      ctx.fillRect(x+random()*15-7.5,y+random()*15-7.5,1+random()*3,1+random()*2);
    }
    for (let i=0;i<5;i++) {
      const a = i*Math.PI*.8, b = a+Math.PI*.8;
      for (let k=0;k<1600;k++) {
        const u = k/1600, angle = (i+u)*Math.PI*.4;
        for (const r of [218,235]) grain(r*Math.sin(angle),r*Math.cos(angle));
        grain(215*(Math.sin(a)*(1-u)+Math.sin(b)*u),215*(Math.cos(a)*(1-u)+Math.cos(b)*u));
      }
    }
  });
  decal(corner,0,.034,0,15,15,new T.MeshBasicMaterial({map:chalk,alphaTest:.45}));
  const pool=new T.Mesh(new T.RingGeometry(7.6,10.3,80),new T.MeshBasicMaterial({color:0x087acc}));
  pool.rotation.x=-Math.PI/2;
  pool.position.y=.045;
  corner.add(pool);
  const cold=new T.Color(0x087acc),hot=new T.Color(0xff3505);
  const rim=model(),stream=model(),drop=new T.IcosahedronGeometry();
  for (let i=0;i<64;i++) {
    const a=i*Math.PI/32;
    for (const r of [7.57,10.37]) rim.box(0x576080,Math.sin(a)*r,.035,Math.cos(a)*r,r*.1,.07,.17,0,a);
    if (i%2 || Math.min(Math.abs(Math.sin(a)),Math.abs(Math.cos(a)))<.33) continue;
    for (let j=0;j<9;j++) {
      const u=j/8, r=10-2*u;
      stream.shape(drop,0xffffff,Math.sin(a)*r,.1+Math.sin(u*Math.PI)*1.22,Math.cos(a)*r,
        .085,.23,.14,Math.cos(u*Math.PI)*.9,a);
    }
  }
  rim.mesh(corner);
  const jets=stream.mesh(corner,true);
  jets.material=jets.material.clone();
  const mist=new T.Color(0x72faff),sparks=new T.Color(0xffaa16);
  const bone = model(), fire = model();
  const skull = new T.DodecahedronGeometry();
  for (let i=0;i<5;i++) {
    const a = Math.PI/4+i*Math.PI*.4, x = Math.sin(a)*7.15, z = Math.cos(a)*7.15;
    bone.shape(skull,0xf8e3be,x,.71,z,.59,.61,.54);
    bone.box(0xe2c39e,x,.29,z,.72,.42,.6,0,.74);
    for (const s of [-1,1]) {
      bone.shape(skull,0x241424,x+.31+s*.16,.76,z+.32-s*.16,.175,.18,.165);
      bone.box(0x241424,x+.24+s*.09,.2,z+.24-s*.09,.035,.2,.125,0,.74);
    }
    bone.shape(skull,0x45152a,x+.37,.52,z+.37,.1,.13,.1);
    for (let j=-1;j<=1;j++) {
      const px=x+j*.31, h=1.52+random()*1.12;
      fire.tube(0xff4725,px,.94+h/2,z,.018,.42,h,6,0,0,-.2*j);
      fire.tube(0xffc544,px+.14,.81+h*.34,z+.19,.018,.29,h*.72,6,0,0,-.24*j);
    }
  }
  bone.mesh(corner);
  const flames = fire.mesh(corner,true);
  const progress=new T.Mesh(new T.RingGeometry(7.19,7.54,120,1,Math.PI/2,-Math.PI*2),
    new T.MeshBasicMaterial({color:0xffb437,side:T.DoubleSide}));
  progress.rotation.x=-Math.PI/2;
  progress.position.y=.075;
  corner.add(progress);
  return (world,t) => {
    jets.material.color.copy(mist).lerp(sparks,world.blend);
    pool.material.color.copy(cold).lerp(hot,world.blend);
    jets.scale.y=1+.17*Math.sin(t*3.7);
    jets.rotation.y=.024*Math.sin(t*1.5);
    progress.visible=world.dwell>0 && !world.active;
    if (progress.visible) progress.geometry.setDrawRange(0,6*Math.floor(20*world.dwell));
    flames.visible=world.active;
    if (world.active) flames.scale.y=1+.065*Math.sin(t*3.2)+.045*Math.sin(t*5);
  };
}
