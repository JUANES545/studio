import * as T from '../vendor/three.module.min.js';
import { model, halos } from './model.js';

const vermilion = 0xf21a34, red = 0xb40928, ruby = 0x6d0920;
const pearl = 0xf5fbff, silver = 0xc2d1de, edge = 0x72889e;
const carbon = 0x0c1020, intake = 0x030613, cyan = 0x20faff, ice = 0xb9ffff;
const half = Math.PI/2;

function turbine() {
  const hub = model();
  hub.tube(0x0a0d17,0,0,0,.494,.494,.34,24);
  // Revolve the turbine lip as one stepped profile without hidden end caps.
  const profile = [[.49,.17],[.44,.214],[.372,.23],[.331,.237],[.32,.241],[.28,.245],[.075,.249]];
  const colors = [0x191e30,edge,intake,cyan,carbon,intake];
  for (let i=0;i<24;i++) {
    function point(j,angle) {
      const [r,y] = profile[j];
      return [r*Math.cos(angle),y,r*Math.sin(angle)];
    }
    const a=i*Math.PI/12, b=(i+1)*Math.PI/12;
    for (let j=0;j<colors.length;j++) hub.face(colors[j],point(j,a),point(j,b),point(j+1,b),point(j+1,a));
  }
  for (let i=0;i<7;i++) {
    const a = i*Math.PI*2/7;
    hub.face(silver,[0,.27,0],[.36*Math.cos(a),.261,.36*Math.sin(a)],
      [.36*Math.cos(a+.29),.261,.36*Math.sin(a+.29)],
      [.16*Math.cos(a+.58),.27,.16*Math.sin(a+.58)]);
  }
  hub.tube(vermilion,0,.273,0,.105,.13,.034,10);
  return hub;
}

export function condor() {
  const pivot = new T.Group(), shell = model(), lamps = model(), glass = model(), bloom = halos();
  // Nose to tail: half breadth, spine, shoulder and lower edge of the wheel cutout.
  const stations = [
    [-3.18,.74,.45,.49,.27],[-3.02,1.29,.56,.62,.23],[-2.58,1.47,.69,.77,.28],
    [-2.35,1.49,.76,.93,.59],[-2.18,1.53,.8,1.04,.86],[-1.84,1.55,.89,1.14,1.01],
    [-1.49,1.51,.94,1.13,.93],[-1.21,1.43,.95,1.06,.61],[-1.03,1.38,.98,.99,.27],
    [-.28,1.31,1.03,.96,.24],[.62,1.37,1.01,1.06,.24],[1.13,1.5,1,1.2,.32],
    [1.28,1.58,1.01,1.24,.77],[1.6,1.62,1.04,1.29,.99],[1.96,1.64,1.05,1.26,.99],
    [2.23,1.62,1.06,1.22,.81],[2.43,1.58,1.07,1.18,.42],[2.79,1.43,1.12,1.09,.33]
  ];
  const canopy = [
    [-1.57,.75,.93,.98],[-1.29,1.04,1.02,1.08],[-.53,.91,1.42,1.49],
    [-.18,.83,1.53,1.61],[.45,.78,1.53,1.63],[.96,.75,1.39,1.5],[1.84,.58,1.09,1.15]
  ];
  const wheels = [];
  const hub = turbine().mesh(pivot);
  for (const side of [-1,1]) {
    const p = (x,y,z) => [x*side,y,z];
    function strip(part,color,a,b,width) {
      const start = p(...a), end = p(...b);
      part.face(color,start,end,[end[0],end[1]+width,end[2]],[start[0],start[1]+width,start[2]]);
    }
    let last;
    for (const [z,w,spine,h,bottom] of stations) {
      const row = [p(0,spine,z),p(w*.56,spine+.02,z),p(w*.84,h,z),p(w,h-.09,z),
        p(w-.05,bottom,z),p(w-.33,bottom-.02,z)];
      if (last) {
        const colors = [z>1 ? carbon : z<-.9 ? vermilion : pearl,z<-.9 ? silver : vermilion,vermilion,red,carbon];
        for (let j=0;j<colors.length;j++) shell.face(colors[j],last[j],last[j+1],row[j+1],row[j]);
      }
      last = row;
    }
    last = null;
    for (const [z,w,h,top] of canopy) {
      const row = [p(0,top,z),p(w*.8,top-.025,z),p(w,h,z),p(w+.13,1.01,z)];
      if (last) {
        const colors = [z<0 || z>.96 ? 0x142f49 : 0x091725,0x2c5777,0x08152a];
        for (let j=0;j<3;j++) glass.face(colors[j],last[j],last[j+1],row[j+1],row[j]);
      }
      last = row;
    }
    glass.face(0x366488,p(.92,1.415,-.51),p(.84,1.527,-.18),p(.99,1.035,-.54),p(1.065,1.04,-.99));
    shell.face(pearl,p(.75,1.54,.44),p(.9,1.5,.47),p(1.28,1.25,1.98),p(.64,1.12,1.73));
    shell.face(red,p(1.12,1,.56),p(.91,1.51,.45),p(1.28,1.25,1.98),p(1.4,1.18,1.5));
    strip(lamps,cyan,[.89,1.515,.45],[1.29,1.246,1.99],.018);
    strip(shell,edge,[.81,1.58,.47],[.62,1.16,1.8],.026);
    strip(lamps,cyan,[1.14,1.022,-1.26],[.89,1.562,-.17],.022);
    strip(shell,pearl,[.89,1.562,-.17],[.81,1.558,.46],.048);
    shell.box(carbon,side*1.31,1.075,-.77,.48,.074,.092,0,0,side*.39);
    shell.face(vermilion,p(1.44,1.11,-.9),p(1.65,1.145,-.89),p(1.75,1.22,-.64),p(1.43,1.25,-.66));
    shell.face(0x264766,p(1.43,1.25,-.66),p(1.75,1.22,-.64),p(1.69,1.128,-.64),p(1.44,1.115,-.66));
    shell.face(red,p(1.65,1.145,-.89),p(1.75,1.22,-.64),p(1.69,1.128,-.64));
    strip(lamps,cyan,[1.46,1.244,-.663],[1.74,1.22,-.644],.014);
    shell.face(carbon,p(1.39,.21,-1.12),p(1.56,.18,1.16),p(1.57,.44,1.22),p(1.35,.38,-.97));
    shell.face(intake,p(1.36,.39,-.17),p(1.53,1.06,1.04),p(1.56,.43,1.16));
    strip(lamps,cyan,[1.405,.245,-1.1],[1.57,.23,1.13],.04);
    strip(shell,pearl,[1.36,.38,-.36],[1.5,.95,.96],.05);
    shell.face(intake,p(0,.46,-3.19),p(.74,.41,-3.19),p(.74,.17,-3.21),p(0,.16,-3.21));
    shell.face(carbon,p(.74,.41,-3.19),p(1.34,.55,-3.045),p(1.37,.23,-3.06),p(.74,.17,-3.21));
    shell.face(ruby,p(.58,.19,-3.25),p(1.43,.22,-3.08),p(1.53,.23,-2.5),p(.47,.2,-3.18));
    strip(lamps,cyan,[0,.166,-3.24],[.74,.186,-3.24],.04);
    strip(lamps,cyan,[.74,.186,-3.24],[1.43,.225,-3.1],.04);
    strip(lamps,ice,[.58,.429,-3.221],[1.27,.536,-3.062],.065);
    strip(lamps,cyan,[1.27,.536,-3.062],[1.46,.717,-2.57],.047);
    for (let j=0;j<3;j++) {
      const x=.84+j*.13, z=-3.205+j*.031;
      strip(lamps,ice,[x,.456+j*.019,z],[x+.076,.328+j*.018,z+.008],.035);
    }
    shell.face(carbon,p(.46,.737,-2.49),p(.81,.88,-2.055),p(.87,1.001,-1.56),p(.59,.985,-1.66));
    // Recessed light bridge, blade spoiler, split diffuser and twin jet throats.
    shell.face(carbon,p(0,1.12,2.797),p(1.43,1,2.797),p(1.4,.33,2.797),p(0,.24,2.797));
    shell.face(vermilion,p(.7,1.12,2.81),p(1.52,1.05,2.81),p(1.61,1.13,2.33),p(.66,1.13,2.42));
    shell.face(ruby,p(1.37,1,2.8),p(1.55,1.04,2.65),p(1.42,.24,2.72),p(1.17,.41,2.81));
    shell.box(carbon,side*.94,1.19,2.48,.095,.34,.27,-.36);
    shell.box(carbon,side*.72,1.36,2.52,1.44,.065,.31,.12,0,-side*.026);
    shell.box(vermilion,side*1.46,1.35,2.53,.052,.16,.43,.2);
    strip(lamps,0xff1342,[0,1.324,2.688],[1.44,1.294,2.688],.022);
    strip(lamps,0xff1a4c,[0,.98,2.824],[1.34,.89,2.824],.07);
    strip(lamps,0xff3258,[1.34,.89,2.824],[1.08,.707,2.824],.06);
    strip(lamps,0xff1743,[1.08,.707,2.824],[.58,.779,2.824],.045);
    strip(lamps,0xffc8a3,[.4,1.013,2.829],[1.32,.932,2.829],.017);
    strip(lamps,cyan,[.06,.227,2.82],[1.37,.31,2.82],.035);
    shell.box(carbon,side*.68,.235,2.79,1.36,.105,.33,.12);
    for (let j=0;j<4;j++) shell.box(0x23324a,side*(.17+j*.3),.292,2.791,.031,.17,.3,-.31);
    for (let j=0;j<5;j++) shell.box(edge,side*.35,1.176-j*.007,1.8+j*.13,.68,.043,.079,.18);
    for (const [r,z,color] of [[.222,2.808,edge],[.173,2.847,cyan],[.135,2.87,intake]]) {
      (color===cyan ? lamps : shell).tube(color,side*.29,.6,z,r,r,.071,12,half);
    }
    bloom.add(0xff003e,side*.84,.93,2.86,2.49,.93,0,.99);
    bloom.add(cyan,side*.29,.6,2.93,1.2,.95,0,.67);
    bloom.add(0x58dfff,side*1.05,.52,-3.19,1.69,.62,0,.56);
    bloom.add(cyan,side*1.5,.26,.15,3.8,.65,half,.6);
    for (const z of [-1.8,1.784]) {
      const wheel = wheels.length ? hub.clone() : hub;
      wheel.position.set(side*1.39,.24,z);
      if (wheel!==hub) pivot.add(wheel);
      wheels.push({wheel,side,y:.24});
    }
  }
  shell.box(carbon,0,.254,0,2.19,.2,5.36);
  shell.box(carbon,0,.99,.21,2,.1,2.24);
  const body = shell.mesh(pivot);
  body.material = new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x413442,shininess:26});
  const canopyMesh = glass.mesh(pivot);
  canopyMesh.material = new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x688aba,shininess:46});
  lamps.mesh(pivot,true);
  bloom.mesh(pivot);
  return {pivot,wheels};
}
