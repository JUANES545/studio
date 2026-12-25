import * as T from '../vendor/three.module.min.js';
import { decal, model } from './model.js';
import { monument } from './plaza.js';

const bronze=0x956341, gold=0xe5af63, patina=0x396561, dark=0x31232a;
const leather=0x201d26, black=0x100f18, trim=0x67524a, aqua=0x65fff0, cream=0xffefd9;
const graphite=0x212732, steel=0x647482, satin=0x363f4a;
const stone=new T.DodecahedronGeometry(), facet=new T.IcosahedronGeometry();
const pi=Math.PI;

// Local +Z is the viewing side. All static details share two draw calls.
export function sculpture(scene) {
  const group=new T.Group(), m=model(), lights=model();
  group.position.set(monument.x,0,monument.z);
  group.rotation.y=.53;
  scene.add(group);
  const orb=(color,...args)=>m.shape(stone,color,...args);
  const tip=(color,...args)=>m.shape(facet,color,...args);
  function rod(color,a,b,r,top=r,part=m) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    part.tube(color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,top,r,
      Math.hypot(dx,dy,dz),6,Math.atan2(dz,dy),0,-Math.atan2(dx,Math.hypot(dy,dz)));
  }
  function profile(rings,color) {
    const point=([y,w,d,z],i)=>[x+w*Math.sin(i*pi/8),y,z+d*Math.cos(i*pi/8)];
    for (let j=1;j<rings.length;j++) for (let i=0;i<16;i++) {
      m.face(color,point(rings[j-1],i),point(rings[j-1],i+1),point(rings[j],i+1),point(rings[j],i));
    }
  }
  for (const [r,y,h,c] of [[5.6,.14,.28,bronze],[5.43,.32,.14,gold],[5.28,.5,.21,patina],[5.15,.63,.12,0x6f4434]]) {
    m.tube(c,0,y,0,r,r,h,40);
  }
  lights.tube(aqua,0,.405,0,5.4,5.4,.055,40);
  lights.tube(aqua,0,.651,0,5.22,5.22,.045,40);
  for (let j=0;j<40;j++) {
    const a=j*pi/20;
    m.box(gold,5.41*Math.sin(a),.286,5.41*Math.cos(a),.43,.32,.17,0,a);
    lights.box(aqua,5.41*Math.sin(a),.31,5.41*Math.cos(a),.121,.21,.197,0,a);
  }
  decal(group,0,.024,0,15,15);

  const x=-.32;
  for (const s of [-1,1]) {
    const leg=s*.39+x;
    const foot=[leg+s*.18,1.04,.09+s*.18], knee=[leg+s*.11,1.98,.16], hip=[leg,2.91,-.05];
    rod(leather,knee,hip,.285,.38);
    rod(black,foot,knee,.22,.286);
    orb(leather,...knee,.285,.29,.32);
    rod(graphite,foot,[foot[0],1.48,foot[2]],.27,.24);
    orb(black,foot[0],.925,foot[2]+.18,.32,.265,.57,-.06,s*.14);
    m.box(0x161618,foot[0],.745,foot[2]+.17,.58,.11,.95,0,s*.14);
    for (let j=0;j<3;j++) m.box(bronze,foot[0],1.04+j*.11,foot[2]+.34,.34,.042,.12);
    m.box(gold,foot[0]+s*.23,1.31,foot[2]+.09,.08,.14,.22);
  }
  m.tube(black,x,2.93,0,.61,.64,.54,10);
  profile([[2.89,.68,.53,0],[3.77,.73,.54,0],[4.27,.87,.49,0],[4.5,.54,.38,0]],leather);
  m.face(0x30303b,[x-.43,4.46,.57],[x+.43,4.46,.57],[x+.35,2.91,.56],[x-.35,2.91,.56]);
  m.face(0x242433,[x-.25,3.99,.58],[x-.044,3.53,.58],[x-.25,3.09,.58]);
  m.face(0x272732,[x+.02,3.3,.58],[x+.27,3.41,.58],[x+.25,3.16,.58]);
  m.tube(0xe8b389,x,4.579,.025,.285,.27,.48,10);
  m.tube(black,x,4.446,0,.35,.397,.091,12);
  for (const s of [-1,1]) {
    const p=(offset,y,z)=>[x+s*offset,y,z];
    const shoulder=[x+s*.84,4.28,0], elbow=[x+s*1.14,3.62,.12];
    const wrist=s===1 ? [1.36,2.99,-.27] : [-1.49,3.03,.42];
    orb(leather,...shoulder,.445,.394,.44);
    rod(leather,elbow,shoulder,.27,.36);
    rod(black,wrist,elbow,.204,.28);
    orb(graphite,...elbow,.294,.267,.292);
    orb(0xf3c09b,...wrist,.205,.275,.21);
    rod(aqua,[x+s*.72,4.55,.31],[x+s*1.12,4.33,.24],.036,.036,lights);
    rod(steel,p(.99,4.27,.31),p(1.23,3.71,.28),.018);
    m.face(black,p(.32,4.5,.61),p(.84,4.41,.34),p(.732,2.87,.31),p(.29,2.82,.68));
    m.face(0x181929,p(.32,4.5,.61),p(.46,4.17,.657),p(.29,2.82,.68));
    m.face(satin,p(.34,4.69,.39),p(.73,4.46,.54),p(.48,4.2,.7),p(.32,4.38,.69));
    m.face(0x36313b,p(.31,4.45,.69),p(.714,4.19,.57),p(.265,3.781,.705));
    rod(steel,p(.265,3.781,.705),p(.292,2.82,.69),.019);
    rod(steel,p(.64,3.61,.472),p(.418,3.398,.61),.023);
    tip(gold,...p(.43,4.15,.702),.051,.051,.04);
    for (let j=0;j<3;j++) rod(0x33343f,p(.77,4.43-j*.065,.365),p(1.06,4.29-j*.065,.314),.024);
  }
  const skin=0xf2bd96;
  profile([[4.59,.119,.18,.342],[4.649,.293,.389,.246],[4.787,.475,.564,.177],
    [5.036,.633,.621,.166],[5.373,.717,.682,.123],[5.78,.739,.678,.1],
    [6.152,.598,.565,.048],[6.37,.2,.26,.034]],skin);
  profile([[5.89,.821,.784,-.092],[6.162,.9,.796,-.094],[6.436,.657,.597,-.082],
    [6.55,.42,.474,-.12],[6.594,.088,.09,-.19],[6.6,0,0,-.19]],black);
  orb(black,x,5.62,-.355,.824,.956,.58);
  for (const s of [-1,1]) {
    const p=(offset,y,z)=>[x+s*offset,y,z];
    orb(skin,...p(.697,5.251,.086),.121,.206,.118);
    const inner=p(.118,5.307,.815), outer=p(.465,5.334,.674);
    const top=p(.279,5.389,.777), lower=p(.268,5.231,.784);
    m.face(0xffe8cb,inner,top,outer,lower);
    rod(black,inner,top,.009,.018);
    rod(black,top,outer,.019,.012);
    orb(0x46291f,...p(.282,5.31,.787),.083,.088,.044);
    orb(0x180f14,...p(.282,5.31,.81),.051,.064,.03);
    tip(cream,x+s*.282+.019,5.344,.844,.022,.023,.014);
    rod(black,p(.12,5.545,.812),p(.324,5.592,.755),.03,.041);
    rod(black,p(.324,5.592,.755),p(.502,5.548,.65),.041,.012);
    rod(0x974e47,p(0,4.898,.794),p(.123,4.913,.771),.023,.017);
    rod(0x7e473c,p(.123,4.913,.771),p(.191,4.948,.748),.017,.008);
    for (let i=0;i<4;i++) {
      const w=.62+i*.036;
      rod(i%2 ? 0x191926 : black,p(w,5.91,-.61+i*.196),p(w+.017,4.59+i*.152,-.66+i*.189),.23,.025);
    }
    rod(black,p(.723,5.879,.305),p(.681,5.184,.38),.126,.016);
  }
  m.face(0xe5a575,[x-.057,5.354,.81],[x+.057,5.354,.81],[x+.08,5.093,.864],[x-.08,5.093,.864]);
  tip(0xf1b289,x,5.098,.862,.097,.073,.078);
  // Layered arcs share a parting and taper towards the temple.
  for (let i=0;i<6;i++) {
    const a=i*.108;
    const points=[[x+.383,6.105+a*.485,.674-a*.48],[x+.047,6.21+a*.584,.823-a*.41],
      [x-.397,6.111+a*.642,.805-a*.445],[x-.686,5.858+a*.59,.61-a*.366],
      [x-.928+a*.331,5.714+a*.163,.424-a*.66]];
    const shade=[0x121321,0x1e2031,black,0x1d1e2c,black,0x242331][i];
    for (let j=0;j<4;j++) rod(shade,points[j],points[j+1],j===0 ? .096 : .143,j===3 ? .009 : .143);
  }
  for (let i=0;i<3;i++) {
    const a=i*.13;
    rod(black,[x+.35,6.107+a*.46,.678-a],[x+.69,6.051+a*.74,.522-a],.092,.18);
    rod(0x161725,[x+.69,6.051+a*.74,.522-a],[x+.841,5.422+a,.311-a],.183,.021);
  }

  function dog(cx,z,winged) {
    const coat=winged ? cream : 0xfffaf2;
    if (winged) for (const s of [-1,1]) {
      for (let i=0;i<6;i++) {
        const start=[cx+s*.38,1.39+i*.075,z-.39];
        const end=[cx+s*(1.79-i*.092),1.81+i*.39,z-.42-i*.025];
        rod(i%2 ? 0xe2cba7 : cream,start,end,.318,.052);
        rod(aqua,[start[0],start[1],start[2]+.2],[end[0],end[1],end[2]+.026],.029,.009,lights);
      }
      orb(0xfff0cd,cx+s*.61,1.81,z-.25,.44,.56,.35,0,0,-s*.6);
    }
    orb(coat,cx,1.422,z,.74,.85,.64);
    orb(coat,cx,2.19,z+.16,.896,.813,.76);
    for (const s of [-1,1]) {
      orb(winged ? 0xe1c9a4 : black,cx+s*.735,2.076,z+.06,.35,.696,.43,0,0,s*.22);
      for (let j=0;j<4;j++) {
        const x=cx+s*(.492+j*.128);
        tip(winged ? j%2 ? 0xffefd8 : 0xebdbba : black,x,1.89+j*.049,z+.34,.17,.438,.185,0,0,s*.23);
        tip(winged || j<2 ? coat : black,cx+s*(.27+j*.1),1.397,z+.209,.174,.513,.256,0,0,s*.13);
      }
      orb(coat,cx+s*.35,.92,z+.41,.274,.264,.361);
      if (!winged) orb(black,cx+s*.349,2.354,z+.727,.33,.36,.17,0,0,s*.37);
      orb(black,cx+s*.31,2.269,z+.89,.145,.16,.099);
      tip(0xfffdf5,cx+s*.31-.04,2.324,z+.99,.052,.051,.028);
      orb(coat,cx+s*.159,1.996,z+.898,.259,.207,.16);
    }
    orb(black,cx,1.863,z+.955,.214,.14,.105);
    orb(0xee7181,cx,1.783,z+1.056,.122,.144,.047);
    orb(black,cx,2.083,z+1.058,.168,.112,.092);
    tip(0xaba6a8,cx-.05,2.12,z+1.142,.036,.02,.015);
    lights.tube(aqua,cx,1.508,z+.17,.69,.685,.087,16);
    orb(gold,cx,1.41,z+.855,.114,.137,.074);
    if (winged) {
      m.tube(0xce2139,cx,3.001,z+.12,.398,.329,.344,12);
      m.tube(gold,cx,2.88,z+.12,.376,.376,.105,12);
      for (let j=0;j<7;j++) {
        const a=j*2*pi/7;
        const x=cx+Math.sin(a)*.364, p=z+.12+Math.cos(a)*.364;
        m.tube(gold,x,3.18,p,.026,.135,.338,5);
        orb(gold,x,3.36,p,.077,.077,.077);
      }
      tip(aqua,cx,3,z+.518,.072,.09,.055);
    } else {
      for (let i=-2;i<=2;i++) tip(coat,cx+i*.134,2.816,z+.391,.187,.3,.211,0,0,-i*.29);
    }
  }
  dog(-2.78,1.41,true);
  dog(.37,2.36,false);

  // A sport bike in profile, with separate forks, brake rotors and fairings.
  const wheelRing=new T.TorusGeometry(.69,.142,6,20);
  const pinstripe=new T.RingGeometry(.525,.576,24);
  for (const cx of [1.89,4.24]) {
    m.shape(wheelRing,black,cx,1.536,-.72,1,1,1);
    m.tube(graphite,cx,1.536,-.72,.557,.557,.132,20,pi/2);
    m.tube(black,cx,1.536,-.629,.467,.467,.12,20,pi/2);
    for (let j=0;j<7;j++) {
      const a=j*2*pi/7;
      rod(steel,[cx,1.536,-.548],[cx+.51*Math.cos(a),1.536+.51*Math.sin(a),-.548],.05);
    }
    m.tube(gold,cx,1.536,-.51,.147,.147,.16,12,pi/2);
    lights.shape(pinstripe,aqua,cx,1.536,-.529,1,1,1);
    m.tube(0xc19b62,cx,1.536,-.468,.29,.29,.045,20,pi/2);
    m.tube(dark,cx,1.536,-.419,.123,.123,.071,12,pi/2);
    for (let i=0;i<8;i++) {
      const angle=i*pi/4;
      m.tube(dark,cx+.211*Math.cos(angle),1.536+.211*Math.sin(angle),-.437,.031,.031,.026,6,pi/2);
    }
  }
  for (const z of [-.95,-.42]) rod(steel,[4.24,1.53,z],[3.65,3.43,z],.084);
  rod(graphite,[1.89,1.536,-.42],[2.82,1.793,-.42],.117);
  orb(black,2.55,2,-.72,.91,.73,.48);
  orb(graphite,2.95,2.83,-.72,.793,.531,.481);
  m.box(black,2.19,2.635,-.72,1.38,.184,.73,0,0,-.224);
  m.face(graphite,[.495,2.94,-.37],[1.93,2.476,-.37],[2.365,2.1,-.37],[1.319,2.371,-.37]);
  m.face(black,[2.31,1.22,-.239],[3.16,1.28,-.261],[3.57,2.58,-.236],[2.89,2.559,-.21]);
  m.face(graphite,[2.89,2.55,-.211],[3.73,3.26,-.224],[4.35,2.645,-.292],[3.51,2.286,-.23]);
  m.face(0x22515f,[3.613,3.154,-.287],[3.52,3.83,-.457],[4.35,2.645,-.316]);
  rod(aqua,[2.34,1.31,-.189],[3.55,2.587,-.186],.044,.044,lights);
  rod(aqua,[3.684,2.88,-.158],[4.32,2.661,-.219],.07,.037,lights);
  rod(aqua,[.56,2.87,-.31],[1.866,2.46,-.295],.034,.034,lights);
  m.face(graphite,[2.7,2.72,-.181],[3.66,3.24,-.221],[4.62,2.681,-.27],[3.29,2.094,-.181]);
  m.face(black,[3.36,2.73,-.133],[4.58,2.679,-.254],[3.35,2.372,-.126]);
  m.face(satin,[2.71,2.717,-.17],[3.653,3.237,-.212],[3.81,3.156,-.212]);
  rod(aqua,[3.82,2.85,-.122],[4.55,2.686,-.214],.072,.026,lights);
  rod(cream,[4.55,2.686,-.214],[4.14,2.506,-.213],.077,.024,lights);
  rod(black,[3.47,3.33,-1.26],[3.21,3.39,.19],.089);
  rod(trim,[3.26,3.35,.053],[3.085,3.808,.163],.042);
  orb(black,3.03,3.826,.196,.23,.117,.079);
  rod(gold,[3.208,3.398,.194],[3.531,3.316,.166],.036);
  rod(steel,[1.38,2.019,-.227],[2.573,1.533,-.169],.122,.098);
  rod(black,[1.341,2.034,-.227],[1.589,1.947,-.228],.137);
  for (let i=0;i<5;i++) m.box(steel,2.372,1.804+i*.105,-.177,.524,.046,.129,0,0,.12);
  const cast=m.mesh(group);
  cast.material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x393841,shininess:32});
  lights.mesh(group,true);
  return group;
}
