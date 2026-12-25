import * as T from '../vendor/three.module.min.js';
import { decal, model } from './model.js';
import { monument } from './plaza.js';

const bronze=0x956341, gold=0xe5af63, patina=0x396561, dark=0x31232a;
const leather=0x201d26, black=0x100f18, trim=0x67524a, aqua=0x65fff0, cream=0xffefd9;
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
      Math.hypot(dx,dy,dz),8,Math.atan2(dz,dy),0,-Math.atan2(dx,Math.hypot(dy,dz)));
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

  // A relaxed stance, one hand resting on the tank, one near the Maltese.
  for (const s of [-1,1]) {
    const x=s*.39-.22;
    const foot=[x+s*.18,1.04,.09+s*.18], knee=[x+s*.11,1.98,.16], hip=[x,2.91,-.05];
    rod(leather,knee,hip,.285,.38);
    rod(black,foot,knee,.22,.286);
    orb(leather,...knee,.285,.29,.32);
    rod(trim,foot,[foot[0],1.48,foot[2]],.27,.24);
    orb(black,foot[0],.925,foot[2]+.18,.32,.265,.57,-.06,s*.14);
    m.box(0x161618,foot[0],.745,foot[2]+.17,.58,.11,.95,0,s*.14);
    for (let j=0;j<3;j++) m.box(bronze,foot[0],1.04+j*.11,foot[2]+.34,.34,.042,.12);
    m.box(gold,foot[0]+s*.23,1.31,foot[2]+.09,.08,.14,.22);
  }
  const x=-.22;
  m.tube(black,x,2.93,0,.61,.64,.54,10);
  m.tube(bronze,x,3.13,0,.67,.67,.16,10);
  m.box(gold,x,3.13,.64,.34,.18,.06);
  m.tube(leather,x,3.82,0,.87,.67,1.39,10);
  m.face(black,[x-.42,4.5,.76],[x+.43,4.5,.76],[x,3.35,.72]);
  m.tube(0xe8b389,x,4.61,.03,.32,.32,.51,10);
  for (const s of [-1,1]) {
    const shoulder=[x+s*.84,4.28,0], elbow=[x+s*1.14,3.62,.12];
    const wrist=s===1 ? [1.36,3.08,-.27] : [-1.53,3,.53];
    orb(leather,...shoulder,.445,.394,.44);
    rod(leather,elbow,shoulder,.27,.36);
    rod(black,wrist,elbow,.204,.28);
    orb(trim,...elbow,.294,.267,.292);
    orb(0xf3c09b,...wrist,.205,.275,.21);
    rod(aqua,[x+s*.72,4.55,.31],[x+s*1.12,4.33,.24],.036,.036,lights);
    rod(bronze,[x+s*.99,4.27,.31],[x+s*1.23,3.71,.28],.035);
    m.face(trim,[x+s*.35,4.7,.39],[x+s*.68,4.45,.59],[x+s*.13,3.78,.83]);
    m.face(0x443235,[x+s*.63,4.27,.65],[x+s*.58,4.03,.7],[x+s*.04,3.55,.79]);
    rod(gold,[x+s*.61,3.72,.52],[x+s*.33,3.49,.67],.026);
    tip(gold,x+s*.49,4.36,.691,.055,.055,.05);
  }
  rod(gold,[x-.02,3.19,.687],[x+.18,4.01,.839],.027);
  m.box(gold,x+.19,3.98,.86,.068,.16,.04);
  const skin=0xf0bc91;
  orb(skin,x,5.37,.12,.79,.89,.737,.05);
  orb(skin,x,5.02,.36,.55,.49,.47);
  orb(black,x,5.72,-.15,.959,1.01,.898);
  for (const s of [-1,1]) {
    orb(skin,x+s*.736,5.24,.1,.14,.24,.13);
    orb(cream,x+s*.287,5.315,.813,.157,.121,.058);
    orb(0x281c1a,x+s*.287,5.31,.856,.084,.104,.047);
    tip(cream,x+s*.287+.026,5.36,.9,.028,.028,.019);
    rod(black,[x+s*.12,5.54,.796],[x+s*.453,5.57,.71],.034,.051);
    rod(0x804336,[x,4.896,.824],[x+s*.168,4.94,.787],.018,.025);
    for (let i=0;i<5;i++) {
      const xp=x+s*(.61+.055*i);
      rod(i%2 ? leather : black,[xp,5.97,-.67+i*.28],
        [xp+s*.08,4.47+i*.128,-.7+i*.29],.227,.02);
    }
  }
  tip(0xe2a781,x,5.109,.847,.082,.12,.092);
  for (let i=-4;i<=4;i++) {
    const a=i*.186;
    rod(i%2 ? 0x282531 : black,[x+a*.88,6.27-.39*a*a,.22],
      [x+a-.18,5.63+.29*Math.sin(i*1.8)-.12*a*a,.91-.59*a*a],.272,.009);
    rod(black,[x+a*.6,6.15,.07],[x+a*1.25+.14,6.79-.64*a*a,-.04],.28,.008);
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
  dog(.66,2.48,false);

  // A bronze sport bike in profile, with separate forks, brake rotors and fairings.
  const wheelRing=new T.TorusGeometry(.69,.142,7,24);
  for (const cx of [1.89,4.24]) {
    m.shape(wheelRing,black,cx,1.536,-.72,1,1,1);
    m.tube(bronze,cx,1.536,-.72,.557,.557,.132,20,pi/2);
    m.tube(black,cx,1.536,-.629,.467,.467,.12,20,pi/2);
    for (let j=0;j<7;j++) {
      const a=j*2*pi/7;
      rod(trim,[cx,1.536,-.548],[cx+.51*Math.cos(a),1.536+.51*Math.sin(a),-.548],.058);
    }
    m.tube(gold,cx,1.536,-.51,.147,.147,.16,12,pi/2);
    lights.shape(wheelRing,aqua,cx,1.536,-.532,.78,.78,.1);
    m.tube(0xc19b62,cx,1.536,-.468,.29,.29,.045,20,pi/2);
    m.tube(dark,cx,1.536,-.419,.123,.123,.071,12,pi/2);
    for (let i=0;i<8;i++) {
      const angle=i*pi/4;
      m.tube(dark,cx+.211*Math.cos(angle),1.536+.211*Math.sin(angle),-.437,.031,.031,.026,6,pi/2);
    }
  }
  for (const z of [-.95,-.42]) rod(gold,[4.24,1.53,z],[3.65,3.43,z],.084);
  rod(trim,[1.89,1.536,-.42],[2.82,1.793,-.42],.117);
  orb(dark,2.55,2,-.72,.91,.73,.48);
  orb(bronze,2.95,2.83,-.72,.793,.531,.481);
  m.box(black,2.19,2.635,-.72,1.38,.184,.73,0,0,-.224);
  m.face(0xbd7540,[.495,2.94,-.37],[1.93,2.476,-.37],[2.365,2.1,-.37],[1.319,2.371,-.37]);
  m.face(bronze,[2.31,1.22,-.239],[3.16,1.28,-.261],[3.57,2.58,-.236],[2.89,2.559,-.21]);
  m.face(dark,[2.89,2.55,-.211],[3.73,3.26,-.224],[4.35,2.645,-.292],[3.51,2.286,-.23]);
  m.face(0x22515f,[3.613,3.154,-.287],[3.52,3.83,-.457],[4.35,2.645,-.316]);
  rod(aqua,[2.34,1.31,-.189],[3.55,2.587,-.186],.044,.044,lights);
  rod(aqua,[3.684,2.88,-.158],[4.32,2.661,-.219],.07,.037,lights);
  rod(aqua,[.56,2.87,-.31],[1.866,2.46,-.295],.034,.034,lights);
  m.face(0xbb6842,[2.7,2.72,-.181],[3.66,3.24,-.221],[4.62,2.681,-.27],[3.29,2.094,-.181]);
  m.face(0x493331,[3.36,2.73,-.133],[4.58,2.679,-.254],[3.35,2.372,-.126]);
  rod(aqua,[3.82,2.85,-.122],[4.55,2.686,-.214],.072,.026,lights);
  rod(cream,[4.55,2.686,-.214],[4.14,2.506,-.213],.077,.024,lights);
  rod(black,[3.47,3.33,-1.26],[3.21,3.39,.19],.089);
  rod(trim,[3.26,3.35,.053],[3.085,3.808,.163],.042);
  orb(black,3.03,3.826,.196,.23,.117,.079);
  rod(gold,[3.208,3.398,.194],[3.531,3.316,.166],.036);
  rod(edgeMetal,[1.38,2.019,-.227],[2.573,1.533,-.169],.122,.098);
  rod(black,[1.341,2.034,-.227],[1.589,1.947,-.228],.137);
  for (let i=0;i<5;i++) m.box(edgeMetal,2.372,1.804+i*.105,-.177,.524,.046,.129,0,0,.12);
  const cast=m.mesh(group);
  cast.material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x765743,shininess:21});
  lights.mesh(group,true);
  return group;
}
const edgeMetal=0xc29066;
