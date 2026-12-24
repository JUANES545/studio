import * as THREE from './vendor/three.module.min.js';

// A stylized mountain pass, separate from the geographic elevation model.
// Each vertex stores its lateral offset, stripe index and distance down the road.
export function createPass(canvas, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, 1, .1, 40);
  const mobile = matchMedia('(max-width: 60rem)').matches;
  const rows = mobile ? 42 : 68;
  const columns = mobile ? 90 : 150;
  const vertices = [];
  for (let i = 0; i < rows; i++) {
    const z = 19 * (i / rows) ** 1.5;
    for (let j = 0; j < columns; j++) {
      const x = j * 32 / columns - 16;
      vertices.push(x, 0, z, x + 32 / columns, 0, z);
    }
  }
  for (let stripe = 1; stripe <= 3; stripe++) {
    for (let j = 0; j < 180; j++) {
      const x = (stripe - 2) * .09;
      vertices.push(x, stripe, j / 10, x, stripe, (j + 1) / 10);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const uniforms = {
    progress: { value: 0 }, time: { value: 0 }, cursor: { value: new THREE.Vector2() }
  };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      uniform float progress, time;
      uniform vec2 cursor;
      varying vec4 tint;
      void main() {
        float x = position.x;
        float z = position.z;
        float d = z + progress;
        float road = 1.2 * cos(.75 * d) + .7 * sin(.28 * d) + cursor.x * .35;
        float side = smoothstep(.28, 3.9, abs(x));
        float ridge = 1.5 + .65 * sin(1.14 * x + .7 * d) + .41 * cos(.8 * d - 2.3 * x)
          + .21 * sin(4.7 * x + .66 * d + time * .12) + .07 * cos(9. * x - d);
        float height = side * ridge + .08 * sin(d) + .12 * cursor.y * side;
        vec4 clip = projectionMatrix * modelViewMatrix * vec4(x + road, height, -z, 1.);
        vec2 screen = clip.xy / clip.w;
        float nearCursor = exp(-5. * dot(screen - cursor, screen - cursor));
        float farFade = 1. - smoothstep(7., 18., z);
        float strength = .075 + .095 * nearCursor + .09 * smoothstep(.7, 1., abs(screen.x));
        tint = vec4(.14, .68, .98, strength * farFade * (.4 + .6 * side));
        if (position.y > .5) {
          vec3 color = position.y < 1.5 ? vec3(1.,.82,.22) :
            position.y < 2.5 ? vec3(.20,.48,1.) : vec3(1.,.23,.37);
          float pulse = pow(.5 + .5 * sin(1.4 * d - time * 1.55), 8.);
          tint = vec4(color, farFade * (.18 + .26 * pulse + .14 * nearCursor));
        }
        gl_Position = clip;
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main() { gl_FragColor = tint; }`
  });
  const pass = new THREE.LineSegments(geometry, material);
  pass.frustumCulled = false;
  scene.add(pass);
  const pointer = new THREE.Vector2();
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  let progress = 0;
  function resize() {
    const w = innerWidth, h = innerHeight;
    const ratio = Math.min(devicePixelRatio, 1.25, Math.sqrt(1800000 / (w * h)));
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize, options);
  window.addEventListener('pointermove', event => {
    if (event.isPrimary) pointer.set(2 * event.clientX / innerWidth - 1, 1 - 2 * event.clientY / innerHeight);
  }, options);
  window.addEventListener('scroll', () => { progress = 2.4 * scrollY / innerHeight; }, options);
  resize();
  return {
    draw(elapsed, dt) {
      const k = 1 - Math.exp(-dt / 220);
      const cursor = uniforms.cursor.value.lerp(pointer, k);
      uniforms.progress.value += (progress - uniforms.progress.value) * k;
      uniforms.time.value = elapsed / 1000;
      camera.position.set(.55 * cursor.x, 1.45 + .28 * cursor.y, 2.4);
      camera.lookAt(0, 1.3 + .2 * Math.sin(uniforms.progress.value), -6);
      renderer.render(scene, camera);
    },
    dispose() {
      events.abort();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    }
  };
}
