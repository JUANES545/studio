// Two straights joined by semicircular mountain passes. Distance increases clockwise.
export const track = { id:'circuit', x:88, z:4 };
export const cityExit = { id:'city', x:48, z:0 };
export const radius = 33, straight = 120, halfWidth = 8;
export const gap={x:track.x+radius*2,approach:-51,ramp:-26,edge:-12,end:5,height:3};
export const hoops=[-9,-3,3];
export const pit=(x,z)=>Math.abs(x-gap.x)<=11 && z>=gap.edge && z<gap.end;
export const incline=(x,z)=>Math.abs(x-gap.x)<=11 && z>=gap.ramp && z<gap.edge;
export const slope=gap.height/(gap.edge-gap.ramp);
export const launchGrid={id:'jump-grid',x:gap.x,z:gap.approach};
const cx = track.x+radius, end = straight/2, arc = Math.PI*radius;
const start = 10;
export const length = 2*(arc+straight);
export const gates = [0, end-start+arc/2, end-start+arc, length/2+end-start, length-arc/2-end-start];
export const trap = length/2+18;

export function elevation(x) {
  const u = Math.min(1,Math.max(0,(x-track.x)/(2*radius)));
  return 8*u*u*(3-2*u);
}

export function grade(x) {
  const u = (x-track.x)/(2*radius);
  return u>0 && u<1 ? 24*u*(1-u)/radius : 0;
}

export function pointAt(distance) {
  let d = (distance+start+length)%length;
  if (d<end) return {x:track.x,z:-d,angle:0};
  d -= end;
  if (d<arc) {
    const a=d/radius;
    return {x:cx-radius*Math.cos(a),z:-end-radius*Math.sin(a),angle:a};
  }
  d -= arc;
  if (d<straight) return {x:cx+radius,z:d-end,angle:Math.PI};
  d -= straight;
  if (d<arc) {
    const a=d/radius;
    return {x:cx+radius*Math.cos(a),z:end+radius*Math.sin(a),angle:Math.PI+a};
  }
  return {x:track.x,z:end-(d-arc),angle:0};
}

export function distanceAt(x,z) {
  if (z < -end) return end-start + radius*Math.atan2(-z-end,cx-x);
  if (z > end) return end-start+arc+straight + radius*Math.atan2(z-end,x-cx);
  if (x>cx) return end-start+arc+z+end;
  return (length-z-start)%length;
}

export function offsetAt(x,z) {
  return Math.hypot(x-cx,Math.max(0,Math.abs(z)-end))-radius;
}

export function limitCircuit(car,previousX) {
  if (car.x<=52) return;
  if (car.x<track.x-halfWidth && Math.abs(car.z)<=6) return;
  if (previousX<track.x-halfWidth && car.x<track.x-halfWidth) {
    car.z = Math.sign(car.z)*6;
    car.vz *= -.25;
    return;
  }
  const dx=car.x-cx, dz=car.z-Math.max(-end,Math.min(end,car.z));
  const r=Math.hypot(dx,dz);
  const correction=r-Math.max(radius-halfWidth,Math.min(radius+halfWidth,r));
  if (!correction || !r) return;
  const nx=dx/r, nz=dz/r;
  car.x -= nx*correction;
  car.z -= nz*correction;
  const impact=car.vx*nx+car.vz*nz;
  car.vx -= nx*impact*1.25;
  car.vz -= nz*impact*1.25;
}

export function lapTimer() {
  const lap = { running:false, next:0, best:0, last:0, laps:0, speed:0, record:0, start:0, wrong:false, landed:false };
  let previous, reverse = 0;
  function reset() {
    previous = undefined;
    reverse = 0;
    lap.last = 0;
    lap.running = lap.wrong = false;
    lap.landed=false;
    lap.next = lap.speed = 0;
  }
  function update(car,time) {
    if (car.x<track.x-halfWidth || Math.abs(offsetAt(car.x,car.z))>halfWidth+.001) {
      if (previous!==undefined) reset();
      return;
    }
    const d=distanceAt(car.x,car.z), from=previous;
    previous=d;
    if (from===undefined) return;
    let delta=d-from;
    if (delta>length/2) delta-=length;
    if (delta<-length/2) delta+=length;
    // No physical step at 90 Hz can skip a metre. Reject discontinuities and U-turns.
    if (Math.abs(delta)>1) { reset(); return; }
    reverse = Math.min(3,Math.max(0,reverse-delta));
    if (reverse>2) {
      lap.running=false;
      lap.next=0;
      lap.last=0;
      lap.wrong=true;
    } else if (!reverse) lap.wrong=false;
    if (delta<=0 || lap.wrong) return;
    if (from>d) {
      if (lap.running && lap.landed && lap.next===gates.length) {
        lap.last=time-lap.start;
        lap.best=lap.best ? Math.min(lap.best,lap.last) : lap.last;
        lap.laps++;
      } else lap.last=0;
      lap.start=time;
      lap.landed=false;
      lap.speed=0;
      lap.running=true;
      lap.next=1;
    } else if (lap.running) {
      if (from<trap && d>=trap) {
        lap.speed=Math.round(car.speed*3.6);
      }
      if (lap.landed && lap.speed>lap.record) lap.record=lap.speed;
      if (lap.next<gates.length && from<gates[lap.next] && d>=gates[lap.next]) lap.next++;
    }
  }
  return Object.assign(lap,{update,reset});
}
