import * as T from '../vendor/three.module.min.js';
import {model,texture,decal} from './model.js';
import {altitude,bridge,tunnel,west} from './west.js';

const ink=0x102042, cyan=0x48fbff, gold=0xffb52e, stone=0x475276;

export function board(scene,text,x,y,z,color='#59faff') {
  const map=texture(384,80,ctx=>{
    ctx.fillStyle='#061228';
    ctx.fillRect(0,0,384,80);
    ctx.fillStyle=color;
    ctx.fillRect(0,72,384,8);
    ctx.font='bold 49px "Space Grotesk", sans-serif';
    ctx.textAlign='center';
    ctx.fillText(text,192,55,366);
  });
  const sign=decal(scene,x,y,z,8,1.67,new T.MeshBasicMaterial({map}));
  sign.rotation.set(0,.7,0);
  return sign;
}

export function district(scene,obstacles) {
  const deck=model(),lights=model(),bank=model();
  const rock=new T.DodecahedronGeometry();
  for (const z of [0,54]) {
      for (let x=west-8;x<-66;x+=2) {
      const y=altitude(x,z)+.012;
      const p=(dx,dz,h=0)=>[x+dx,altitude(x+dx,z)+.012+h,z+dz];
      const stripe=(m,color,left,right,h)=>m.face(color,p(0,left,h),p(2,left,h),p(2,right,h),p(0,right,h));
      const w=x<-180?13:8;
      stripe(deck,0x1d3350,-w,w,0);
      if (x%4===0) stripe(lights,0xffe9ab,-.11,.11,.045);
      for (const side of [-1,1]) {
        stripe(lights,cyan,side*(w-.8),side*(w-.62),.04);
        deck.face(stone,p(0,w*side,-1.1),p(2,w*side,-1.1),p(2,w*side,.68),p(0,w*side,.68));
        stripe(lights,x%6===0?gold:0x2362ac,side*(w-.19),side*w,.68);
      }
      if (z) continue;
      if (x>=bridge[0] && x<=bridge[1]) {
        if (x%10===0) for (const side of [-1,1]) {
          deck.box(stone,x,(y-4)/2,side*6,1.1,y+4,1.1);
          lights.box(cyan,x+.59,(y-4)/2,side*6,.07,y+4,.14);
        }
      } else if (x%6===0) {
        bank.box(0x153f42,x,y/2-4,0,6,y+5,w*2+3);
        for (const s of [-1,1]) bank.shape(rock,0x295263,x,y-1,s*(w+5),5,4,4,.1,x);
      }
    }
    for (const s of [-1,1]) lights.box(gold,west-7,altitude(west,z)+.28,z+s*6,.32,.55,11.8);
  }
  for (const x of [-154,-130]) for (const s of [-1,1]) {
    const y=altitude(x,0),z=s*8.5;
    deck.box(stone,x,y+4,z,1.2,12,1.1);
    lights.box(cyan,x+.62,y+5,z,.08,10,.31);
    for (const dir of [-1,1]) for (const dx of [4,8,12]) {
      const end=altitude(x+dx*dir,0);
      lights.face(gold,[x,y+9,z],[x,y+9.16,z],[x+dx*dir,end+1,z],[x+dx*dir,end+.84,z]);
    }
  }
  for (let x=tunnel[0];x<tunnel[1];x+=5) {
    const y=altitude(x+2.5,0),roof=model();
    for (const side of [-1,1]) {
      const wall=side<0 ? deck : roof;
      const wx=side<0 ? x+2.5 : 0,wy=side<0 ? y : 0;
      wall.box(ink,wx,wy+4,side*8.5,5.1,10,1);
      for (const h of [1.8,6]) wall.box(cyan,wx,wy+h,side*7.92,4,.14,.14);
      wall.box(gold,wx,wy+4,side*7.96,.14,5,.14);
      roof.box(stone,0,8.4,side*7,5.1,1,3.5,-side*.72);
    }
    roof.box(stone,0,10,0,5.1,1,13);
    roof.box(gold,0,9.45,0,.5,.1,10);
    const segment=roof.mesh(scene,true);
    segment.position.set(x+2.5,y,0);
    segment.userData.tunnel=true;
    obstacles.push([segment,7.5,11]);
  }
  for(const [text,x,z] of [['MONSERRATE',-78,-8],['EL DORADO',-78,46]]) {
    const y=altitude(x,z);
    deck.box(stone,x,y+2,z,.38,4,.38);
    obstacles.push([board(scene,text,x,y+4.6,z),4,1]);
  }
  bank.box(0x0a243f,-151,-5.5,10,152,2,153);
  bank.box(0x19405b,-145,-4,3,42,.35,60);
  for(let i=0;i<42;i++) {
    const x=-211+i*3;
    bank.shape(rock,i%2?0x194454:0x183148,x,-3,-33-i%5,9,10+i%9,11);
    bank.box(0x405578,x,i%5-3,76+i%4,2,8,2);
    lights.box(i%2?cyan:gold,x+.7,i%5+.41,77.02+i%4,.35,.32,.1);
  }
  for(let i=0;i<4;i++) {
    const x=-197+i*4;
    deck.tube(stone,x,24,-10,.17,.4,2.3,8);
    deck.tube(ink,x,25.2,-10,.36,.56,2,10,Math.PI/2);
    lights.tube(cyan,x,25.2,-9,.3,.3,.12,10,Math.PI/2);
  }
  // Keep the runway separate from the drivable perimeter road.
  deck.box(ink,-150,-.3,27,135,.6,19);
  for(let i=0;i<32;i++) {
    const x=-211+i*4;
    lights.box(0xf1ffff,x,.05,27,2,.06,.24);
    for(const side of [-1,1]) lights.box(i%4?cyan:gold,x,.09,27+side*8,.33,.18,.36);
  }
  deck.box(stone,-172,3,12,42,6,10);
  lights.box(0x28afff,-172,4.2,17.1,41,2,.1);
  for(let i=0;i<13;i++) deck.box(ink,-191+3*i,4,17.2,.23,3,.2);
  deck.tube(stone,-142,6,14,1.7,2.8,12,8);
  lights.tube(cyan,-142,12,14,4.6,3.5,2.5,8);
  deck.tube(ink,-142,13.4,14,4.8,4.8,.46,8);
  lights.box(0xff285b,-142,15,14,.24,3,.24);
  board(scene,'BOG  •  13L',-172,7.1,17.4,'#ffcf53').rotation.y=0;
  deck.mesh(scene,true);
  bank.mesh(scene);
  lights.mesh(scene,true);
  const plane=model();
  plane.tube(0xe9faff,0,0,0,1.12,1,12,10,0,0,Math.PI/2);
  plane.tube(0xf1ffff,-7,0,0,0,1.12,2,10,0,0,Math.PI/2);
  plane.box(0x194475,-5.4,.68,0,1.2,.17,1.76);
  for (const s of [-1,1]) {
    plane.face(0xbad2dd,[-2,0,0],[2,0,s*9],[3.5,0,s*9],[2,0,0]);
    plane.tube(0xff5031,.7,-.65,s*3.6,.63,.63,2.6,8,0,0,Math.PI/2);
    plane.box(s===1?cyan:0xff3333,2.6,.1,s*9,1.4,.23,.28);
    for (let i=0;i<10;i++) plane.box(ink,-4+i,.2,s*1.03,.48,.35,.11);
  }
  plane.face(0xff343c,[3,0,0],[6,3.5,0],[7,3.5,0],[6,0,0]);
  const jet=plane.mesh(scene,true);
  return t=>{
    const run=t%23;
    jet.position.set(-80-.59*run*run,1.9+.28*Math.max(0,run-9)**2,27);
    jet.rotation.z=-.26*T.MathUtils.smoothstep(run,8,11);
    jet.scale.setScalar(T.MathUtils.smoothstep(run,0,1)*(1-T.MathUtils.smoothstep(run,17,22)));
    return jet.position.y;
  };
}
