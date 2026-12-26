const names = {
  xbox: ['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS'],
  playstation: ['×','○','□','△','L1','R1','L2','R2','Share','Options','L3','R3'],
  generic: ['1','2','3','4','5','6','7','8','9','10','11','12']
};

export function family(id) {
  if (/054c\b|dualsense|dualshock|playstation|\bsony\b/i.test(id)) return 'playstation';
  if (/045e\b|xbox|xinput|\bmicrosoft\b/i.test(id)) return 'xbox';
  return 'generic';
}

export function glyphs(type) {
  const labels=names[type];
  for (const element of document.querySelectorAll('kbd[data-pad]')) {
    const button=Number(element.dataset.pad);
    element.textContent=labels ? labels[button] : '';
    element.hidden=!labels;
  }
  document.body.dataset.pad=labels ? type : '';
}

export function controller(onInput,action) {
  const states=new Map();
  const output={x:0,up:0,pedal:0,turbo:false,drift:false};
  let active, connected=false, scanAt=0;
  function neutral() {
    output.x=output.up=output.pedal=0;
    output.turbo=output.drift=false;
  }
  function clear() {
    neutral();
    for (const state of states.values()) state.locked=state.held;
  }
  function disconnect(index) {
    states.delete(index);
    if (active===index) {
      active=undefined;
      neutral();
      onInput(null);
    }
    connected=states.size>0;
  }
  function poll(road,menu,now) {
    if (!connected && now<scanAt) return null;
    const pads=navigator.getGamepads?.();
    scanAt=now+500;
    if (!pads) return;
    for (const index of states.keys()) {
      const p=pads[index];
      if (p?.mapping!=='standard' || p.connected===false || states.get(index).id!==p.id) disconnect(index);
    }
    for (let index=0;index<pads.length;index++) {
      const pad=pads[index];
      if (pad?.mapping!=='standard' || pad.connected===false || pad.buttons.length<16 || pad.axes.length<2) continue;
      let state=states.get(index);
      if (!state) {
        state={id:pad.id,type:family(pad.id),locked:true,mask:0,x:0,y:0,trigger:0,direction:0};
        states.set(index,state);
        connected=true;
        if (active===undefined) {
          active=index;
          onInput(state.type);
        }
      }
      const buttons=pad.buttons;
      let mask=0;
      for (let i=0;i<16;i++) if (buttons[i].pressed) mask|=1<<i;
      const x=pad.axes[0], y=-pad.axes[1], magnitude=Math.hypot(x,y);
      const scale=magnitude>.17 ? Math.min(1,(magnitude-.17)/.83)/magnitude : 0;
      const trigger=road && buttons[6].value>.08 ? -buttons[6].value : buttons[7].value-buttons[6].value;
      const pedal=Math.abs(trigger)>.08 ? trigger : 0;
      const pressed=mask&~state.mask;
      state.mask=mask;
      state.held=Boolean(mask || scale || pedal);
      const dpad=mask&0xf000;
      const direction=!menu ? 0 : dpad || (Math.max(Math.abs(x),Math.abs(y))>.55
        ? 1<<(Math.abs(x)>Math.abs(y) ? (x<0?14:15) : (y>0?12:13)) : 0);
      if (!direction) state.direction=0;
      if (!state.held) {
        state.locked=false;
        state.x=state.y=state.trigger=0;
        if (active===index) neutral();
        continue;
      }
      if (state.locked) continue;
      const moved=menu ? direction && direction!==state.direction :
        Math.abs(x*scale-state.x)+Math.abs(y*scale-state.y)+Math.abs(pedal-state.trigger)>.045;
      if (pressed || moved) {
        state.x=x*scale;
        state.y=y*scale;
        state.trigger=pedal;
        active=index;
        onInput(state.type);
      }
      if (active!==index) continue;
      output.x=x*scale;
      output.up=y*scale;
      output.pedal=pedal;
      output.turbo=buttons[5].pressed;
      output.drift=buttons[4].pressed;
      if (menu && direction && !(pressed&0xfff)) {
        if (direction!==state.direction || now>=state.repeatAt) {
          state.repeatAt=now+(direction===state.direction ? 155 : 380);
          state.direction=direction;
          action(direction);
        }
      } else if (pressed) action(pressed);
    }
    return connected ? output : null;
  }
  return {poll,clear,disconnect,connect(){scanAt=0;}};
}
