import {cityBounds} from './plaza.js';

// Keep the longest nose clear of the end rail at -207, including under nitro.
export const west=-200;
export const airport={id:'airport',x:-60,z:54,angle:-Math.PI/2};
export const ascent={id:'ascent',x:-60,z:0,angle:-Math.PI/2};
export const lookout={id:'lookout',x:-194,z:0,angle:Math.PI/2};
export const airfield={id:'airfield',x:-184,z:54,angle:Math.PI/2};
export const tunnel=[-112,-87], bridge=[-162,-122];
export const escapeGates=[-82,-116,-151,-191];
export function exposure(x,z) {
  if (Math.abs(z)>8 || x<tunnel[0] || x>tunnel[1]) return 1;
  return Math.max(0,1-Math.min(x-tunnel[0],tunnel[1]-x)/4);
}
export function altitude(x,z) {
  if (z>27 || x>=-70) return 0;
  const u=Math.min(1,(-70-x)/120);
  return 23*u*u*(3-2*u);
}
export function gradient(x,z) {
  const u=(-70-x)/120;
  return z<=27 && u>0 && u<1 ? -138*u*(1-u)/120 : 0;
}
export function confine(car,oldX,oldZ) {
  const center=oldZ>27 ? 54 : 0;
  const width=car.x<-179 ? 9 : 5.7;
  if (oldX>=cityBounds.west && Math.abs(oldZ-center)>width) {
    car.x=cityBounds.west;
    car.vx=Math.abs(car.vx)*.25;
    return;
  }
  if (Math.abs(car.z-center)>width) {
    car.z=center+Math.sign(car.z-center)*width;
    car.vz*=-.22;
  }
  if (car.x<west) {
    car.x=west;
    car.vx=0;
  }
}
