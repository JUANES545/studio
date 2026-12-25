// Two pitched voices and a shared noise bed. No nodes before explicit opt-in.
export function sound(button) {
  let context, motor, volume, tone, envelope, mix, filter, noise, rain, rush;
  let enabled = false, paused = false, airborne = false, boost = false;
  let idleHover, idleRain;
  function voice(type) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    gain.gain.value = 0;
    if (type==='motor') {
      const harmonics=new Float32Array([0,1,.52,.29,.19,.13,.08,.045,.026]);
      oscillator.setPeriodicWave(context.createPeriodicWave(new Float32Array(harmonics.length),harmonics));
      filter=context.createBiquadFilter();
      filter.frequency.value=180;
      filter.Q.value=.58;
      oscillator.connect(filter).connect(gain);
    } else {
      oscillator.type=type;
      oscillator.connect(gain);
    }
    gain.connect(mix);
    oscillator.start();
    return [oscillator,gain.gain];
  }
  function noiseBed(frequency,type) {
    const band=context.createBiquadFilter();
    band.type=type;
    band.frequency.value=frequency;
    band.Q.value=.46;
    const gain=context.createGain();
    gain.gain.value=0;
    noise.connect(band).connect(gain).connect(mix);
    return gain.gain;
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
  function cue(from,to,length=.18,finish=0) {
    if (!enabled || paused) return;
    const now = context.currentTime;
    tone.frequency.cancelScheduledValues(now);
    tone.frequency.setValueAtTime(from,now);
    tone.frequency.exponentialRampToValueAtTime(to,now+length);
    envelope.cancelScheduledValues(now);
    envelope.setValueAtTime(envelope.value,now);
    envelope.linearRampToValueAtTime(.09,now+.012);
    envelope.exponentialRampToValueAtTime(.0001,now+length);
    if (finish) {
      tone.frequency.setValueAtTime(finish,now+length);
      envelope.linearRampToValueAtTime(.078,now+length+.02);
      envelope.exponentialRampToValueAtTime(.0001,now+length+.38);
    }
  }
  function toggle() {
    try {
      if (!context) {
        context = new AudioContext();
        mix=context.createGain();
        mix.gain.value=.7;
        mix.connect(context.destination);
        [motor,volume] = voice('motor');
        [tone,envelope] = voice('triangle');
        const buffer=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
        const samples=buffer.getChannelData(0);
        for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
        noise=context.createBufferSource();
        noise.buffer=buffer;
        noise.loop=true;
        rain=noiseBed(4100,'highpass');
        rush=noiseBed(880,'bandpass');
        noise.start();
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
  function update(car,raining,load) {
    if (!enabled || paused) return;
    const idle=!load && !car.turbo && car.speed<.01 && (car.contact || car.wheelContact);
    if (idle && car.hover===idleHover && raining===idleRain) return;
    idleHover=idle ? car.hover : undefined;
    idleRain=raining;
    const now = context.currentTime;
    const speed = Math.min(1,car.speed/36);
    const acceleration=Math.abs(load);
    const rpm=car.hover ? 94+speed*156 : 48+speed*185;
    motor.frequency.setTargetAtTime(rpm+acceleration*13+(car.turbo ? 103 : 0),now,.065);
    filter.frequency.setTargetAtTime(car.hover ? rpm*1.46 : 240+speed*1010+acceleration*330,now,.11);
    volume.setTargetAtTime(.035+speed*.062+acceleration*.034,now,.085);
    rain.setTargetAtTime(raining ? .028 : 0,now,.15);
    rush.setTargetAtTime(speed*.061+(car.turbo ? .105 : 0),now,.09);
    if (boost!==car.turbo) cue(car.turbo ? 185 : 520,car.turbo ? 740 : 145,.21);
    boost=car.turbo;
    const supported=car.contact>0 || car.wheelContact;
    if (airborne && supported) cue(142,37,.25);
    airborne = !supported;
  }
  function dispose() {
    if (context && context.state !== 'closed') {
      motor?.stop();
      tone?.stop();
      noise?.stop();
      context.close();
    }
    context = null;
  }
  return { toggle, update, cue, dispose, pause(value) { paused = value; sync(); } };
}
