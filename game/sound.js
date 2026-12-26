// A bounded bank of voices, created once from a user gesture.
export function sound(button) {
  let context, motor, volume, tone, envelope, mix, filter, noise, rain, rush;
  let spray, skid, slip, rumble, thunder, hiss, wash;
  let enabled=true, paused=false, airborne=false, boost=false, jumping=false;
  let idleHover, idleRain, nextWeather=0;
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
    return {gain:gain.gain,frequency:band.frequency};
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
    const source=context;
    (play ? source.resume() : source.suspend()).catch(error=>{
      if (source===context) fail(error);
    });
  }
  function cue(from,to,length=.18,finish=0) {
    if (!enabled || paused || !context || document.hidden) return;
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
  function unlock() {
    if (!enabled || context || button.disabled) return;
    try {
      if (!context) {
        context = new AudioContext();
        mix=context.createGain();
        mix.gain.value=.54;
        const limiter=context.createDynamicsCompressor();
        limiter.threshold.value=-12;
        limiter.ratio.value=10;
        mix.connect(limiter).connect(context.destination);
        [motor,volume] = voice('motor');
        [tone,envelope] = voice('triangle');
        [skid,slip]=voice('triangle');
        [rumble,thunder]=voice('sine');
        const buffer=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
        const samples=buffer.getChannelData(0);
        for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
        noise=context.createBufferSource();
        noise.buffer=buffer;
        noise.loop=true;
        rain=noiseBed(1800,'lowpass');
        spray=noiseBed(5100,'bandpass');
        rush=noiseBed(880,'bandpass');
        hiss=noiseBed(3000,'highpass');
        wash=noiseBed(120,'lowpass');
        noise.start();
      }
      sync();
    } catch (error) {
      fail(error);
    }
  }
  function toggle() {
    enabled=!enabled;
    button.setAttribute('aria-pressed',String(enabled));
    button.title=enabled ? 'Mute sound' : 'Enable sound';
    if (context) sync(); else unlock();
  }
  function strike(infernal) {
    if (!enabled || paused || !context || document.hidden) return;
    const now=context.currentTime;
    rumble.frequency.setValueAtTime(infernal ? 79 : 124,now);
    rumble.frequency.exponentialRampToValueAtTime(infernal ? 24 : 38,now+2.9);
    wash.frequency.setValueAtTime(infernal ? 300 : 950,now);
    wash.frequency.exponentialRampToValueAtTime(85,now+1.7);
    for (const gain of [thunder,wash.gain]) {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(.0001,now);
      gain.linearRampToValueAtTime(gain===thunder ? .115 : .46,now+.065);
      gain.exponentialRampToValueAtTime(.045,now+.62);
      gain.linearRampToValueAtTime(.085,now+.89);
      gain.exponentialRampToValueAtTime(.0001,now+3.6);
    }
  }
  function update(car,raining,load) {
    if (!enabled || paused || !context) return;
    const now = context.currentTime;
    if (now>=nextWeather || Boolean(raining)!==idleRain) {
      nextWeather=now+.18+Math.random()*.29;
      idleRain=Boolean(raining);
      rain.gain.setTargetAtTime(raining*.075,now,.35);
      rain.frequency.setTargetAtTime(900+Math.random()*1300,now,.33);
      spray.gain.setTargetAtTime(raining*(.015+Math.random()*.039),now,.15);
      spray.frequency.setTargetAtTime(3200+Math.random()*3900,now,.28);
    }
    const idle=!load && !car.turbo && car.speed<.01 && !car.skid && car.drift<.01 && (car.contact || car.wheelContact);
    if (idle && car.hover===idleHover) return;
    idleHover=idle ? car.hover : undefined;
    const speed = Math.min(1,car.speed/36);
    const acceleration=Math.abs(load);
    const rpm=car.hover ? 94+speed*156 : 48+speed*185;
    motor.frequency.setTargetAtTime(rpm+acceleration*13+(car.turbo ? 103 : 0),now,.065);
    filter.frequency.setTargetAtTime(car.hover ? rpm*1.46 : 240+speed*1010+acceleration*330,now,.11);
    volume.setTargetAtTime(.035+speed*.062+acceleration*.034,now,.085);
    rush.gain.setTargetAtTime(speed*.061+(car.turbo ? .21 : 0)+car.skid*.13,now,.09);
    rush.frequency.setTargetAtTime(car.turbo ? 1650 : 580+speed*540,now,.18);
    skid.frequency.setTargetAtTime(car.hover ? 188+speed*160 : 700+car.skid*280+Math.sin(now*32)*43,now,.04);
    slip.setTargetAtTime(car.hover ? car.drift*.05 : car.skid*.067,now,.045);
    if (car.jumping && !jumping) cue(170,510,.16);
    jumping=car.jumping;
    if (boost!==car.turbo) {
      const gain=hiss.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value,now);
      gain.linearRampToValueAtTime(car.turbo ? .21 : .125,now+.025);
      gain.exponentialRampToValueAtTime(.0001,now+(car.turbo ? .46 : .27));
      cue(car.turbo ? 185 : 520,car.turbo ? 740 : 145,.21);
    }
    boost=car.turbo;
    const supported=car.contact>0 || car.wheelContact;
    if (airborne && supported) cue(142,37,.25);
    airborne = !supported;
  }
  function dispose() {
    if (context && context.state !== 'closed') {
      motor?.stop();
      tone?.stop();
      skid?.stop();
      rumble?.stop();
      noise?.stop();
      context.close();
    }
    context = null;
  }
  return { unlock,toggle,update,cue,strike,dispose,pause(value) { paused=value; sync(); } };
}
