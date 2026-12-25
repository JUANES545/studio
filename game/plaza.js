export const plaza = {id:'plaza',x:0,z:32};
export const monument = {id:'monument',x:-16,z:8,radius:5.65};
export const cityBounds = {west:-67,east:52,north:-70,south:70};
export const avenues = [-49,0,40], streets = [-54,0,54];
export const signZ=22;

export function signPhysics() {
  const pieces=[];
  let index=0;
  for (const letter of 'JUANES DEVELOPER') {
    const x=(index++-7.5)*1.65;
    if (letter!==' ') pieces.push({letter,home:x,radius:.78});
  }
  let moved=false, moving=false;
  function reset() {
    moved=moving=false;
    for (const b of pieces) {
      Object.assign(b,{x:b.home,z:signZ,vx:0,vz:0,tilt:0,spin:0,hit:false});
    }
  }
  reset();
  function advance(car,dt,bump) {
    if (!moving && (Math.abs(car.z-signZ)>12 || Math.abs(car.x)>19)) return;
    moving=false;
    for (let i=0;i<pieces.length;i++) {
      const b=pieces[i];
      const first=!b.hit;
      if (car.y<(b.tilt>1.35 ? .7 : 2.8)) bump(car,b,2.42);
      if (first && b.hit) {
        b.vx+=(b.x<car.x ? -1 : 1)*Math.min(10,car.speed*.5);
        b.vz+=Math.sign(car.vz)*Math.min(5,Math.abs(car.vz)*.3);
      }
      for (let j=0;j<i;j++) {
        const a=pieces[j];
        if (a.hit || b.hit) bump(a,b,1.54);
      }
      if (!b.hit) continue;
      moved=true;
      b.tilt=Math.min(Math.PI/2,b.tilt+dt*(3.1+Math.abs(b.vz)*.18));
      b.spin+=dt*(b.vx*.18+b.vz*.055*(i%2 ? -1 : 1));
      b.x+=b.vx*dt;
      b.z+=b.vz*dt;
      const drag=Math.exp(-2.9*dt);
      b.vx*=drag;
      b.vz*=drag;
      if (b.tilt<Math.PI/2 || Math.abs(b.vx)+Math.abs(b.vz)>.02) moving=true;
      // Keep loose pieces inside the plaza, away from the plinth and trial lanes.
      if (Math.abs(b.x)>16) {b.x=Math.sign(b.x)*16;b.vx*=-.45;}
      if (b.z<16.8 || b.z>31) {b.z=Math.min(31,Math.max(16.8,b.z));b.vz*=-.4;}
    }
  }
  return {pieces,reset,advance,get moved(){return moved;},get moving(){return moving;}};
}

export function ritual(circle) {
  let dwell=0, latched=false, active=false, blend=0, manual=false;
  function advance(car,dt) {
    const inside=Math.hypot(car.x-circle.x,car.z-circle.z)<4.15 && car.y<2.5;
    if (!inside) {
      latched=false;
      dwell=0;
    } else if (!active && !latched) {
      dwell+=dt;
      if (dwell>=6-1e-8) {
        active=latched=true;
        manual=false;
      }
    }
    blend=Math.max(0,Math.min(1,blend+(active ? dt : -dt)/2.2));
  }
  function restore() {
    active=manual=false;
    dwell=0;
    latched=true;
  }
  return {
    advance,restore,
    toggle(){if (active) restore(); else manual=!manual;},
    leave(){dwell=0;latched=false;},
    get lit(){return manual || active;},
    get active(){return active;},
    get blend(){return blend;},
    get dwell(){return dwell;},
    get changing(){return (!latched && dwell>0 && !active) || blend!==Number(active);}
  };
}
