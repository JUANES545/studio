import * as T from '../vendor/three.module.min.js';
import { clamp } from './physics.js';
import { elevation, track, straight, radius } from './circuit.js';
import { west,altitude } from './west.js';

const ease=T.MathUtils.smoothstep;

// Only objects crossing the sightline get private fade materials. Return to the
// shared originals once opaque, so the rest of the city keeps its normal depth pass.
export function sightlines(objects) {
  const last=new T.Vector3(Infinity,0,0), eye=new T.Vector3();
  const fades=objects.map(([root,width,height])=>({root,width,height,alpha:1,moving:!!root.userData.moving}));
  let settling=false;
  function paint(item,alpha) {
    if (!item.parts) {
      item.parts=[];
      item.root.traverse(node=>{
        if (!node.material) return;
        const solid=node.material, ghost=solid.clone();
        ghost.transparent=true;
        ghost.depthWrite=false;
        item.parts.push({node,solid,ghost});
      });
    }
    for (const {node,solid,ghost} of item.parts) {
      ghost.opacity=solid.opacity*alpha;
      node.material=alpha===1 ? solid : ghost;
    }
    item.alpha=alpha;
  }
  function update(camera,target,dt,instant) {
    const p=camera.position;
    const stationary=!settling && last.distanceToSquared(target)<1e-6 && eye.distanceToSquared(p)<1e-6;
    eye.copy(p);last.copy(target);
    const dx=p.x-target.x,dz=p.z-target.z,length=Math.hypot(dx,dz)||1;
    settling=false;
    for (const item of fades) {
      if (stationary && !item.moving) continue;
      const q=item.root.position, x=q.x-target.x,z=q.z-target.z;
      const along=(dx*x+dz*z)/length;
      const side=Math.abs(x*dz-z*dx)/length;
      const y=target.y+(p.y-target.y)*clamp((along-item.width*.5)/length,0,1);
      const across=1-ease(side,item.width*.68,item.width+2.6);
      const depth=ease(along,-1,item.width*.65)*(1-ease(along,length,length+item.width));
      const cover=across*depth*(1-ease(y-q.y,item.height-.5,item.height+2.5));
      const tunnel=item.root.userData.tunnel && Math.abs(z)<10;
      const goal=tunnel ? ease(Math.abs(x),10,20) :
        1-.94*(item.moving ? Math.max(cover,1-ease(Math.hypot(x,z),2.5,6)) : cover);
      if (goal===item.alpha) continue;
      const diff=goal-item.alpha;
      const step=instant || Math.abs(diff)<.002 ? diff : clamp(diff,-dt*4.5,dt*3.1);
      if (step!==diff) settling=true;
      paint(item,step===diff ? goal : item.alpha+step);
    }
  }
  function dispose() {
    for (const f of fades) if (f.parts) {
      for (const {node,solid,ghost} of f.parts) { node.material=solid; ghost.dispose(); }
    }
  }
  return {update,dispose,get changing(){return settling;},get alpha(){return fades.map(f=>f.alpha);}};
}

export function overview(canvas,camera,stops,buildings) {
  const center=new T.Vector3(),ray=new T.Vector3(),point=new T.Vector3(),orientation=new T.Quaternion();
  const pick=new T.Raycaster(), uv=new T.Vector2();
  let free=false, scale=1, desired=1;
  function zoom(delta) { desired=clamp(desired*Math.exp(delta*.0012),.74,3.8); }
  function pan(dx,dy,focus) {
    if (!free) center.copy(focus);
    free=true;
    const units=2*camera.position.distanceTo(center)*Math.tan(camera.fov*Math.PI/360)/canvas.clientHeight;
    const limit=straight/2+radius+6;
    center.x=clamp(center.x+(-dx+dy*1.4)*units*.707,west,track.x+2*radius+8);
    center.z=clamp(center.z+(dx+dy*1.4)*units*.707,-limit,limit);
    center.y=elevation(center.x)+altitude(center.x,center.z)+1;
  }
  function apply(focus,dt,reduced) {
    scale+= (desired-scale)*(reduced ? 1 : 1-Math.exp(-12*dt));
    if (Math.abs(desired-scale)<.001) scale=desired;
    if (free) {
      camera.position.set(center.x+12*scale,center.y+20*scale,center.z+12*scale);
      camera.lookAt(center);
    } else if (scale!==1) {
      orientation.copy(camera.quaternion);
      camera.position.sub(focus).multiplyScalar(scale).add(focus);
      camera.position.y+=Math.max(0,scale-1)*8;
      camera.lookAt(focus.x,focus.y+1.25,focus.z);
      camera.quaternion.slerp(orientation,1-ease(Math.abs(scale-1),0,.32));
    }
    camera.updateMatrixWorld();
  }
  function projectAt(x,y) {
    const box=canvas.getBoundingClientRect();
    uv.set(2*(x-box.left)/box.width-1,1-2*(y-box.top)/box.height);
    pick.setFromCamera(uv,camera);
    ray.copy(pick.ray.direction);
    if (ray.y>=0) return;
    const distance=-camera.position.y/ray.y;
    pick.ray.at(distance,point);
    const stop=stops.find(s=>Math.hypot(point.x-s.x,point.z-s.z)<5);
    if (!stop) return;
    pick.far=distance-.1;
    const obscured=pick.intersectObjects(buildings,true).some(hit=>
      hit.object.material.depthWrite && hit.object.material.opacity>.5);
    if (!obscured) return stop;
  }
  function marker(stop) {
    point.set(stop.x,0,stop.z).project(camera);
    if (Math.abs(point.x)>1 || Math.abs(point.y)>1 || Math.abs(point.z)>1) return;
    return {id:stop.id,x:(1+point.x)*canvas.clientWidth/2,y:(1-point.y)*canvas.clientHeight/2};
  }
  return {pan,zoom,apply,projectAt,center,follow(){free=false;},
    get free(){return free;},get scale(){return scale;},get changing(){return desired!==scale;},
    get info(){return {free,scale,x:center.x,z:center.z,markers:stops.map(marker).filter(Boolean)};}};
}
