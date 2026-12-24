// One motor and one reusable effects voice. Never construct audio before opt-in.
export function sound(button) {
  let context, motor, volume, tone, envelope;
  let enabled = false, paused = false, airborne = false;
  function voice(type) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    gain.gain.value = 0;
    oscillator.type = type;
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    return [oscillator,gain.gain];
  }
  function fail(error) {
    console.error('Audio unavailable:',error);
    enabled = false;
    button.disabled = true;
    button.title = 'Audio unavailable';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-pressed','false');
    dispose();
  }
  function sync() {
    if (!context) return;
    const play = enabled && !paused && !document.hidden;
    (play ? context.resume() : context.suspend()).catch(fail);
  }
  function cue(from,to,length=.18) {
    if (!enabled || paused) return;
    const now = context.currentTime;
    tone.frequency.cancelScheduledValues(now);
    tone.frequency.setValueAtTime(from,now);
    tone.frequency.exponentialRampToValueAtTime(to,now+length);
    envelope.cancelScheduledValues(now);
    envelope.setValueAtTime(envelope.value,now);
    envelope.linearRampToValueAtTime(.09,now+.012);
    envelope.exponentialRampToValueAtTime(.0001,now+length);
  }
  function toggle() {
    try {
      if (!context) {
        context = new AudioContext();
        [motor,volume] = voice('sine');
        [tone,envelope] = voice('triangle');
      }
      enabled = !enabled;
      button.setAttribute('aria-pressed',String(enabled));
      button.title = enabled ? 'Mute sound' : 'Enable sound';
      sync();
      cue(330,660);
    } catch (error) {
      fail(error);
    }
  }
  function update(car) {
    if (!enabled || paused) return;
    const now = context.currentTime;
    const speed = Math.min(1,car.speed/36);
    motor.frequency.setTargetAtTime((car.hover ? 90 : 52) + speed*140 + (car.turbo ? 95 : 0),now,.055);
    volume.setTargetAtTime((car.hover ? .028 : .012)+speed*.045,now,.08);
    if (airborne && (car.contact || car.y===0)) cue(130,43,.24);
    airborne = !car.contact && car.y>0;
  }
  function dispose() {
    if (context && context.state !== 'closed') context.close();
    context = null;
  }
  return { toggle, update, cue, dispose, pause(value) { paused = value; sync(); } };
}
