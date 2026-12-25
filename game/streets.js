import * as T from '../vendor/three.module.min.js';
import { decal, texture, model } from './model.js';
import { trials } from './physics.js';

// Keep lamp highlights, contact patches and the physical garden plots aligned.
export const plots = [];
for (const x of [-48,-30,-10,10,30,48]) {
  for (const z of [-28,-10,8,26,45]) {
    if ((z===-10 || z===26) && [-48,-10,30].includes(x)) continue;
    plots.push({x,z});
  }
}

// The camera faces northwest. Bake broken reflections toward the viewer into
// the street atlas; the car's lights move independently over this layer.
function rain(ctx,stops) {
  let seed = 768;
  const noise = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296);
  ctx.save();
  function spill(x,z,color,width,length,power) {
    ctx.save();
    ctx.translate(x,z);
    ctx.rotate(-.74);
    ctx.scale(width,length);
    const g = ctx.createRadialGradient(0,.27,0,0,.27,.71);
    g.addColorStop(0,color);
    g.addColorStop(1,color+'00');
    ctx.globalAlpha = power*.62;
    ctx.fillStyle = g;
    ctx.fillRect(-.75,-.5,1.5,1.5);
    ctx.fillStyle = color;
    for (let i=0;i<130;i++) {
      const v = noise(), u = (noise()+noise()-1)*(.25+v*.45);
      ctx.globalAlpha = (1-v)*power*noise();
      ctx.fillRect(u-.14,v,.07+noise()*.25,.004+noise()*.009);
    }
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const {x,z,dataset} of stops) {
    spill(x-7,z-5.7,dataset.color,8,11,.46);
    for (const s of [-1,1]) {
      spill(x-7+s*4.8,z-6,dataset.color,1.65,14,.73);
      spill(x-7+s*2.2,z-5.7,'#ff944e',1.5,6,.44);
    }
    spill(x-1.3,z-9.5,'#00bdff',2.8,12,.53);
    for (let i=0;i<8;i++) {
      const a = i*Math.PI/4;
      spill(x+Math.cos(a)*4.7,z+Math.sin(a)*4.7,'#00dbff',1.4,4,.26);
    }
  }
  for (const {x,z} of plots) {
    spill(x+.7,z+2.1,'#ff9539',2.8,8,.58);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(x,z);
    ctx.scale(1,1.55);
    const shadow = ctx.createRadialGradient(0,0,.6,0,0,2.6);
    shadow.addColorStop(0,'#000218dd');
    shadow.addColorStop(1,'#00021800');
    ctx.fillStyle = shadow;
    ctx.fillRect(-3,-3,6,6);
    ctx.restore();
  }
  ctx.restore();
}

export function streets(scene, stops, random) {
  const map = texture(2048, 2048, ctx => {
    ctx.scale(16, 16);
    ctx.translate(64, 64);
    function rect(color, x, z, w, d) {
      ctx.fillStyle = color;
      ctx.fillRect(x - w / 2, z - d / 2, w, d);
    }
    function line(color, width, coords, dash = []) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
      ctx.stroke();
    }
    function ring(color, x, z, r, w, dash = []) {
      ctx.beginPath();
      ctx.arc(x,z,r,0,Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.setLineDash(dash);
      ctx.stroke();
    }
    function lettering(text, x, z, size, color) {
      ctx.textAlign = 'center';
      ctx.font = `bold ${size}px "Space Grotesk", sans-serif`;
      ctx.fillStyle = color;
      ctx.fillText(text, x, z);
    }
    rect('#0b2836',0,0,128,128);
    for (let i = 0; i < 18000; i++) rect(random() > .5 ? '#081f35' : '#103143', random()*112-56,random()*108-54,.25 + random(),.3);
    const avenues = [-40,0,40], streets = [-36,0,36];
    for (const [color,w] of [['#192847',13],['#091425',11.6],['#182547',10.5],['#0a142b',9.7]]) {
      for (const x of avenues) rect(color, x,0,w,105);
      for (const z of streets) rect(color, 0,z,111,w);
    }
    for (const x of avenues) {
      for (const z of [-18,18]) {
        for (const s of [-1,1]) {
          line('#ddad57',.1,[x+s*.15,z-10,x+s*.15,z+10]);
          line('#49b9df',.13,[x+s*4.7,z-11,x+s*4.7,z+11],[2,.32]);
          line('#135bc2',.09,[x+s*4.91,z-11,x+s*4.91,z+11]);
          line('#f1b548',.32,[x+s*5.72,z-11,x+s*5.72,z+11],[1,.85]);
        }
        for (let i = -4; i < 5; i++) rect('#66829f',x+i,z-10.8,.57,1.55);
      }
    }
    for (const z of streets) {
      for (const x of [-20,20]) {
        line('#b7c7ca',.16,[x-13,z,x+13,z],[2,1]);
        for (const s of [-1,1]) {
          line('#91b9cc',.12,[x-13,z+s*4.76,x+13,z+s*4.76]);
          line('#e99749',.28,[x-13,z+s*5.66,x+13,z+s*5.66],[1,1]);
        }
      }
    }
    for (const { x,z, dataset } of stops) {
      rect('#111a3a',x-7,z-10,12.6,8.4);
      ring('#061425',x,z,4.7,1.05);
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#00eaff';
      ring('#00e4ff',x,z,4.72,.29,[1.9,.32]);
      ring('#ceffff',x,z,4.72,.105,[1.9,.32]);
      ring('#078afa',x,z,4.16,.1);
      ctx.shadowBlur = 0;
      for (let i = 0; i < 32; i++) {
        const a = i * Math.PI / 16;
        rect('#b5fafa',x+Math.cos(a)*3.82,z+Math.sin(a)*3.82,.14,.14);
      }
      lettering(dataset.sign.toUpperCase(),x,z+.38,1.06,'#b3fbff');
    }
    for (const [i, t] of trials.entries()) {
      const {x,z} = t;
      rect(['#431c3c','#074442','#192752','#472336'][i],x,z,15.8,24);
      for (let k = -7; k <= 7; k++) rect('#ffffff0a',x+k,z,.51,24);
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ff8f15';
      line('#ffd96c',.22,[x-7.4,z+11.5,x-7.4,z-11.5,x+7.4,z-11.5,x+7.4,z+11.5,x-7.4,z+11.5]);
      lettering(t.name.toUpperCase(),x,z+8.3,1.65,'#ffdc76');
      ctx.shadowBlur = 0;
      for (const s of [-1,1]) {
        for (let j = -8; j < 8; j += 3) line('#ffe8a5',.24,[x+s*6-.6,z+j,x+s*6,z+j-.55,x+s*6+.6,z+j]);
      }
      if (i === 1) {
        ring('#fafbda',x,z,3,.15);
        rect('#fafbda',x,z,14.8,.16);
        line('#fafbda',.14,[x-5,z-11,x-5,z-6,x+5,z-6,x+5,z-11]);
      } else if (i === 2) {
        for (let j = -8; j < 8; j++) rect('#fff1bc',x+j*.64,z-8+(j%2===0?.32:-.32),.64,.64);
      }
    }
    rain(ctx,stops);
    for (let i = 0; i < 85000; i++) rect(random() < .5 ? '#789cf51a' : '#06092746', random()*110-55,random()*104-52,.23,.075);
  });
  decal(scene,0,0,0,128,128,new T.MeshBasicMaterial({ map }));
  const fixtures = model();
  const {x,z} = trials[2];
  fixtures.face(0x406087, [x-4,0,z+4],[x+4,0,z+4],[x+4,2.52,z-3],[x-4,2.52,z-3]);
  for (const s of [-1,1]) {
    const a = x+s*4;
    fixtures.face(0x182b4b,[a,0,z+4],[a,0,z-3],[a,2.52,z-3]);
    fixtures.box(0xffc535,a,1.26,z+.5,.22,.13,7.44,.346);
    fixtures.box(0xffedc7,20+s*5,1.8,-27,.24,3.6,.24);
  }
  for (let i = 0; i < 3; i++) {
    const y = 1.85 - i * .55;
    for (const s of [-1,1]) {
      fixtures.face(0x85f8ff,[x,y+.38,z+i*1.54-2],[x+s*2.5,y-.17,z+i*1.54-.5],
        [x+s*2.5,y-.41,z+i*1.54+.18],[x,y+.14,z+i*1.54-1.32]);
    }
  }
  fixtures.box(0xffedc7,20,3.6,-27,10.25,.24,.24);
  for (let i = 0; i <= 16; i++) fixtures.box(0x87bcbe,15+i*.625,1.8,-29.5,.045,3.6,.045);
  for (let i = 0; i <= 6; i++) fixtures.box(0x87bcbe,20,i*.6,-29.5,10,.045,.045);
  for (let j = -53; j <= 53; j += 2) {
    for (const s of [-1,1]) {
      fixtures.box(j%4===1 ? 0xffb734 : 0x42567a,j,.38,s*51,1.94,.76,.5);
      if (s<0 || Math.abs(j)>7) fixtures.box(j%4===1 ? 0xffb734 : 0x42567a,s*54,.38,j,.5,.76,1.94);
    }
  }
  fixtures.mesh(scene);
}
