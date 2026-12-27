import * as T from '../vendor/three.module.min.js';
import { decal, texture, model } from './model.js';
import { trials, blocks } from './physics.js';
import { avenues, streets as crossStreets, cityBounds, monument, signZ } from './plaza.js';

// Keep lamp highlights, contact patches and the physical garden plots aligned.
export const plots = [];
for (const x of [-61,-37,-12,12,30,50]) {
  for (const z of [-43,-13,12,42,65]) {
    if ((z===-13 || z===42) && [-61,-12,30].includes(x)) continue;
    if (z===12 && (Math.abs(x)<=37 || x===50)) continue;
    if ((z===-43 || z===-13) && x>=-37 && x<=30) continue;
    if (z===65 && x===30) continue;
    if (x===-37 && z===42) continue;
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
  for (const stop of [...stops,...blocks]) {
    const {x,z,dataset}=stop;
    spill(x-9,z-7.7,dataset.color,8,11,.46);
    for (const s of [-1,1]) {
      spill(x-9+s*4.8,z-8,dataset.color,1.65,14,.73);
      spill(x-9+s*2.2,z-7.7,'#ff944e',1.5,6,.44);
    }
    spill(x-3.3,z-11.5,'#00bdff',2.8,12,.53);
    if (blocks.includes(stop)) continue;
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

function roadLabels(scene,stops) {
  const labels=[...stops,...trials], row=96;
  const atlas=texture(512,1024,ctx=>{
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='700 67px "Space Grotesk", sans-serif';
    labels.forEach((place,i)=>{
      ctx.fillStyle=place.goal ? '#ffdf82' : '#b3fbff';
      ctx.shadowColor=place.goal ? '#ff922b' : '#1fdaff';
      ctx.shadowBlur=6;
      ctx.fillText((place.name || place.dataset.sign).toUpperCase(),256,(i+.5)*row,484);
    });
  });
  const vertices=[],uv=[],indices=[];
  labels.forEach(({x,z,goal},i)=>{
    const w=goal ? 5.8 : 3.8, h=goal ? 1.1 : .72;
    if (goal) z+=8.3;
    for(const s of [1,-1]) for(const side of [-1,1]) {
      vertices.push(x+w*side,.029,z+s*h);
      uv.push((side+1)/2,1-(i+(s+1)/2)*row/1024);
    }
    const k=i*4;
    indices.push(k,k+1,k+2,k+2,k+1,k+3);
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({map:atlas,transparent:true,depthWrite:false})));
}

export function streets(scene, stops, random) {
  const map = texture(2048, 2048, ctx => {
    ctx.scale(12.8,12.8);
    ctx.translate(80,80);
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
    rect('#0b2836',0,0,160,160);
    for (let i = 0; i < 18000; i++) rect(random() > .5 ? '#081f35' : '#103143', random()*136-73,random()*150-75,.25 + random(),.3);
    for (const [color,w] of [['#192847',18],['#091425',16.5],['#182547',15.4],['#0a142b',14.7]]) {
      for (const x of avenues) rect(color, x,0,w,145);
      for (const z of crossStreets) rect(color, -7,z,126,w);
    }
    for (const x of avenues) {
      for (const z of [-27,27]) {
        for (const s of [-1,1]) {
          line('#ddad57',.1,[x+s*.15,z-16,x+s*.15,z+16]);
          line('#49b9df',.14,[x+s*7,z-18,x+s*7,z+18],[2,.32]);
          line('#135bc2',.1,[x+s*7.25,z-18,x+s*7.25,z+18]);
          line('#f1b548',.32,[x+s*8.2,z-18,x+s*8.2,z+18],[1,.85]);
        }
        for (let i=-6;i<=6;i++) rect('#66829f',x+i,z-17,.57,1.55);
      }
    }
    for (const z of crossStreets) {
      for (const x of [-24.5,20]) {
        const d=Math.abs(x)-9;
        line('#b7c7ca',.16,[x-d,z,x+d,z],[2,1]);
        for (const s of [-1,1]) {
          line('#91b9cc',.14,[x-d,z+s*7,x+d,z+s*7]);
          line('#e99749',.28,[x-d,z+s*8,x+d,z+s*8],[1,1]);
        }
      }
    }
    rect('#182842',-3,21,41,32);
    for (let i=-12;i<9;i++) for (let j=3;j<19;j++) {
      rect((i+j)%2 ? '#0e1f36' : '#10223b',i*2,j*2,1.94,1.94);
    }
    for (const r of [6.4,6.9,7.2]) ring('#21d8d1',monument.x,monument.z,r,.13,[1.3,.28]);
    for (const r of [11.6,12.2,15]) ring('#396887',0,signZ,r,.1,[1.8,.27]);
    line('#52dfdb',.16,[-14,signZ+.7,14,signZ+.7]);
    for (let i=-6;i<=6;i++) rect('#6998aa',i,signZ+13.5,.53,1.47);
    for (const { x,z } of [...stops,...blocks]) {
      rect('#111a3a',x-9,z-12,12.6,8.4);
    }
    for (const { x,z, dataset } of stops) {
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
      ctx.fillStyle='#b3fbff';
      for (const side of [-1,1]) {
        ctx.save();
        ctx.translate(x+side*2.18,z-side*2.18);
        ctx.rotate(-.76);
        ring(dataset.color,0,0,.93,.14);
        ctx.beginPath();
        ctx.moveTo(-.28,-.52);
        ctx.lineTo(.53,0);
        ctx.lineTo(-.28,.52);
        ctx.fill();
        ctx.restore();
      }
    }
    for (const [i, t] of trials.entries()) {
      const {x,z} = t;
      rect(['#431c3c','#074442','#192752','#472336'][i],x,z,15.8,24);
      for (let k = -7; k <= 7; k++) rect('#ffffff0a',x+k,z,.51,24);
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ff8f15';
      line('#ffd96c',.22,[x-7.4,z+11.5,x-7.4,z-11.5,x+7.4,z-11.5,x+7.4,z+11.5,x-7.4,z+11.5]);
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
    for (let i = 0; i < 85000; i++) rect(random() < .5 ? '#789cf51a' : '#06092746', random()*132-73,random()*146-73,.23,.075);
  });
  const grain=texture(128,128,ctx=>{
    const pixels=ctx.createImageData(128,128);
    for(let i=0;i<pixels.data.length;i+=4) {
      const v=128+Math.sin(i*1.273)*Math.cos(i*i*.37)*110;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;
      pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const surface=new T.MeshBasicMaterial({map});
  surface.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:grain};
    shader.fragmentShader='uniform sampler2D grain;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb *= .84 + .32 * texture2D(grain, vUv * 54.).r;');
  };
  surface.addEventListener('dispose',()=>grain.dispose());
  decal(scene,0,0,0,160,160,surface);
  roadLabels(scene,stops);
  const fixtures = model();
  const {x,z} = trials[2];
  const goalX=trials[1].x, goalZ=trials[1].z-9;
  fixtures.face(0x406087, [x-4,0,z+4],[x+4,0,z+4],[x+4,2.52,z-3],[x-4,2.52,z-3]);
  for (const s of [-1,1]) {
    const a = x+s*4;
    fixtures.face(0x182b4b,[a,0,z+4],[a,0,z-3],[a,2.52,z-3]);
    fixtures.box(0xffc535,a,1.26,z+.5,.22,.13,7.44,.346);
    fixtures.box(0xffedc7,goalX+s*5,1.8,goalZ,.24,3.6,.24);
  }
  for (let i = 0; i < 3; i++) {
    const y = 1.85 - i * .55;
    for (const s of [-1,1]) {
      fixtures.face(0x85f8ff,[x,y+.38,z+i*1.54-2],[x+s*2.5,y-.17,z+i*1.54-.5],
        [x+s*2.5,y-.41,z+i*1.54+.18],[x,y+.14,z+i*1.54-1.32]);
    }
  }
  fixtures.box(0xffedc7,goalX,3.6,goalZ,10.25,.24,.24);
  for (let i=0;i<=16;i++) fixtures.box(0x87bcbe,goalX-5+i*.625,1.8,goalZ-2.5,.045,3.6,.045);
  for (let i=0;i<=6;i++) fixtures.box(0x87bcbe,goalX,i*.6,goalZ-2.5,10,.045,.045);
  for (let j=cityBounds.west-1;j<=cityBounds.east+1;j+=2) {
    for (const z of [cityBounds.north-2,cityBounds.south+2]) fixtures.box(j%4 ? 0xffb734 : 0x42567a,j,.38,z,1.94,.76,.5);
  }
  for (let j=cityBounds.north-1;j<=cityBounds.south+1;j+=2) {
    for (const x of [cityBounds.west-2,cityBounds.east+2]) {
      if (Math.abs(j)>7 && (x>0 || Math.abs(j-54)>7)) fixtures.box(Math.abs(j)%4===1 ? 0xffb734 : 0x42567a,x,.38,j,.5,.76,1.94);
    }
  }
  fixtures.mesh(scene);
}
