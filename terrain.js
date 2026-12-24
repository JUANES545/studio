import * as THREE from './vendor/three.module.min.js';

const { clamp, degToRad } = THREE.MathUtils;
const bogota = new THREE.Vector3(15.896, 6.5, 7.289);

// The two meshes share a curved datum. Colombia has its own raised, gold surface.
function addLand(scene, buffer, offset, colombia, light) {
  const header = new DataView(buffer, offset);
  const [count, faces, shore, borders] = [0, 4, 8, 12].map(i => header.getUint32(i, true));
  offset += 16;
  const points = new Int16Array(buffer, offset, count * 3);
  offset += points.byteLength;
  const indices = new Uint16Array(buffer, offset, faces + shore + borders);
  const positions = new Float32Array(count * 3);
  const heights = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = points[3 * i] / 128;
    const z = points[3 * i + 2] / 128;
    heights[i] = points[3 * i + 1] / 840;
    const base = -(x * x + z * z) * .00085;
    positions[3 * i] = x;
    positions[3 * i + 1] = base + heights[i] + (colombia ? 3.3 : 0);
    positions[3 * i + 2] = z;
  }
  const position = new THREE.BufferAttribute(positions, 3);
  function indexed(start, end) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setIndex(new THREE.BufferAttribute(indices.subarray(start, end), 1));
    return geometry;
  }
  const top = indexed(0, faces);
  top.setAttribute('height', new THREE.BufferAttribute(heights, 1));
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { gold: { value: colombia }, light: { value: light } },
    vertexShader: `
      attribute float height;
      varying float altitude;
      varying vec3 point;
      varying vec2 projected;
      void main() {
        altitude = height;
        point = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        projected = gl_Position.xy;
      }`,
    fragmentShader: `
      uniform bool gold;
      uniform vec3 light;
      varying float altitude;
      varying vec3 point;
      varying vec2 projected;
      void main() {
        vec3 normal = normalize(cross(dFdx(point), dFdy(point)));
        if (normal.y < 0.) normal = -normal;
        vec3 side = normalize(vec3(-.76 + light.x, .56, -.34 - light.y));
        float sun = max(0., dot(normal, side));
        vec2 delta = (projected - light.xy) * vec2(1.35, 1.);
        float beam = light.z * exp(-6. * dot(delta, delta));
        float edge = pow(1. - abs(dot(normal, normalize(cameraPosition - point))), 3.);
        float peak = clamp(altitude / 4.5, 0., 1.);
        vec3 seaBlue = vec3(.025,.16,.36) + sun * vec3(.07,.34,.39) + peak * vec3(.56,.43,.29)
          + (edge * .32 + beam * (.45 + .55 * sun)) * vec3(.12,.45,.36);
        vec3 ochre = vec3(.92,.55,.06) + sun * vec3(.16,.36,.16) + peak * vec3(.12,.14,.38);
        float level = altitude * 1.4;
        float width = max(.012, fwidth(level));
        float contour = 1. - smoothstep(0., width, abs(fract(level + .5) - .5));
        float ink = contour * smoothstep(.1,.4,level) * (1. - smoothstep(.35,.95,width));
        gl_FragColor = vec4((gold ? ochre + beam * .12 : seaBlue) + ink * vec3(.15,.21,.20), 1.);
      }`
  });
  const surface = new THREE.Mesh(top, material);
  if (colombia) surface.name = 'Colombia';
  scene.add(surface);
  const walls = [];
  for (let i = faces; i < faces + shore; i += 2) {
    const a = indices[i], b = indices[i + 1];
    const p = new THREE.Vector3().fromBufferAttribute(position, a);
    const q = new THREE.Vector3().fromBufferAttribute(position, b);
    const floor = (colombia ? 3.3 : 0) + 2.5;
    const lowP = new THREE.Vector3(p.x, p.y - heights[a] - floor, p.z);
    const lowQ = new THREE.Vector3(q.x, q.y - heights[b] - floor, q.z);
    walls.push(p, q, lowQ, p, lowQ, lowP);
  }
  scene.add(new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(walls),
    new THREE.MeshBasicMaterial({ color: colombia ? 0x2850ac : 0x0b3971, side: THREE.DoubleSide })));
  function outline(start, end, color, opacity) {
    const line = new THREE.LineSegments(indexed(start, end),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    line.position.y = .12;
    scene.add(line);
  }
  outline(faces, faces + shore, colombia ? 0xfff7cb : 0x79eaff, .96);
  outline(faces + shore, indices.length, colombia ? 0xffdf75 : 0x74dbff, .36);
  return offset + indices.byteLength;
}

export async function createTerrain(canvas, context, connections, requestDraw, paused, selectHome) {
  const response = await fetch(new URL('./art/americas.bin', import.meta.url));
  if (!response.ok) throw new Error(`Elevation model: HTTP ${response.status}`);
  const data = await response.arrayBuffer();
  const scene = new THREE.Scene();
  const light = new THREE.Vector3();
  const pointer = new THREE.Vector3();
  const offset = addLand(scene, data, 0, false, light);
  addLand(scene, data, offset, true, light);
  const camera = new THREE.OrthographicCamera(-72, 72, 53, -53, 1, 500);
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const target = new THREE.Vector3();
  const center = new THREE.Vector3();
  const events = new AbortController();
  const { signal } = events;
  let angle = 0, zoom = 1, scroll = 0, focus = 0, lift = 0;
  let yaw = 0, pitch = 38, scale = 1, dirty = true, drag;

  function resize() {
    const width = canvas.parentElement.clientWidth;
    if (!width) return;
    const ratio = Math.min(devicePixelRatio, width < 600 ? 1.75 : 1.5);
    const w = Math.round(width * ratio), h = Math.round(width * ratio * 106 / 144);
    if (canvas.width === w && canvas.height === h) return;
    renderer.setSize(w, h, false);
    dirty = true;
    requestDraw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas.parentElement);
  resize();
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x: event.clientX, angle };
    canvas.setPointerCapture(event.pointerId);
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (!event.isPrimary) return;
    if (drag) {
      angle = clamp(drag.angle + (event.clientX - drag.x) * .12, -18, 18);
    } else if (!paused() && event.pointerType === 'mouse') {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
      const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
      pointer.set(2 * x - 1, 1 - 2 * y, 1);
    }
    requestDraw();
  }, { signal });
  canvas.addEventListener('pointerup', event => {
    if (!drag || !event.isPrimary || Math.abs(event.clientX - drag.x) > 4) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera({
      x: 2 * event.offsetX / canvas.clientWidth - 1,
      y: 1 - 2 * event.offsetY / canvas.clientHeight
    }, camera);
    if (ray.intersectObject(scene.getObjectByName('Colombia')).length) selectHome();
  }, { signal });
  canvas.addEventListener('lostpointercapture', () => { drag = undefined; }, { signal });
  canvas.addEventListener('pointerleave', () => { pointer.set(0, 0, 0); requestDraw(); }, { signal });
  window.addEventListener('scroll', () => {
    if (paused()) return;
    scroll = clamp(window.scrollY / innerHeight, 0, 1) * 5;
    requestDraw();
  }, { signal, passive: true });

  return {
    invalidate() { dirty = true; },
    control(action) {
      if (action === 'left' || action === 'right') angle = clamp(angle + (action === 'left' ? -6 : 6), -18, 18);
      if (action === 'in' || action === 'out') zoom = clamp(zoom + (action === 'in' ? .15 : -.15), .85, 1.5);
      if (action === 'reset') {
        angle = lift = scroll = focus = 0;
        pointer.set(0, 0, 0);
        zoom = 1;
        target.set(0, 0, 0);
      }
    },
    focus(destination) {
      const home = destination === 'home';
      const node = destination && !home;
      const x = node ? destination.x / 720 - 1 : 0;
      const y = node ? 1 - destination.y / 530 : 0;
      focus = x * 14;
      lift = home ? 5 : 6 * y;
      zoom = home ? 1.45 : node ? 1.12 : 1;
      target.copy(bogota).multiplyScalar(home ? 1 : node ? .28 : 0);
      target.x += x * 11;
      target.z -= y * 9;
      pointer.set(.65 * x, .65 * y, destination ? 1 : 0);
    },
    rest() { pointer.set(0, 0, 0); scroll = 0; },
    draw(dt, instant) {
      const heading = clamp(angle + focus + pointer.x * 5, -20, 20);
      const elevation = 38 - pointer.y * 3 + lift + scroll;
      const settled = Math.abs(heading - yaw) + Math.abs(elevation - pitch) +
        Math.abs(zoom - scale) * 100 + center.distanceTo(target) + 5 * light.distanceTo(pointer) < .01;
      if (settled && !dirty) return;
      const k = instant || drag ? 1 : 1 - Math.exp(-dt / 160);
      yaw += (heading - yaw) * k;
      pitch += (elevation - pitch) * k;
      scale += (zoom - scale) * k;
      center.lerp(target, k);
      light.lerp(pointer, k);
      camera.position.setFromSphericalCoords(240, degToRad(90 - pitch), degToRad(12 + yaw)).add(center);
      camera.lookAt(center);
      camera.rotateZ(degToRad(-21));
      camera.zoom = scale;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const pin = bogota.clone().project(camera);
      connections((1 + pin.x) * 720, (1 - pin.y) * 530);
      dirty = false;
    },
    dispose() {
      events.abort();
      observer.disconnect();
      scene.traverse(object => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
    }
  };
}
