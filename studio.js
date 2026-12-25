const atlas = document.querySelector('#atlas');
const stage = atlas.querySelector('.stage');
const paths = atlas.querySelector('.paths');
const tools = atlas.querySelector('.tools');
const origin = atlas.querySelector('.origin');
const selection = document.querySelector('#selection');
const projects = [...document.querySelectorAll('#work [data-pin]'), document.querySelector('#game')];
const filters = document.querySelector('.filters');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pause = document.querySelector('#motion');
const backdrop = document.querySelector('#andes');
let paused = motion.matches;
let visible = false;
let terrain;
let pass;
let lastPass = 0;
let active;
let frame;
let last = 0;
let elapsed = 0;

function svg(tag) {
  return document.createElementNS('http://www.w3.org/2000/svg', tag);
}

const nodes = projects.map((project, index) => {
  const [x, y] = project.dataset.pin.split(' ').map(Number);
  const name = project.querySelector('h2, h3').textContent;
  const button = document.createElement('button');
  button.className = `pin ${x > 70 ? 'east' : 'west'}`;
  button.style.left = `${x}%`;
  button.style.top = `${y}%`;
  button.title = name;
  button.setAttribute('aria-label', name);
  button.setAttribute('aria-pressed', 'false');
  const icon = new Image(40, 40);
  icon.alt = '';
  icon.src = `art/${project.dataset.icon || `${project.id}.webp`}`;
  button.append(icon);
  atlas.querySelector('.pins').append(button);

  const group = svg('g');
  const path = svg('path');
  const spark = svg('circle');
  const trace = svg('path');
  trace.classList.add('trace');
  trace.setAttribute('pathLength', 1);
  spark.setAttribute('r', 4);
  group.append(path, trace, spark);
  paths.append(group);
  const node = { button, group, path, trace, spark, x: x * 14.4, y: y * 10.6, project, name, index };
  button.addEventListener('click', event => {
    select(node);
    if (event.detail === 0) selection.querySelector('.detail').focus({ preventScroll: true });
  });
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && !selection.contains(document.activeElement)) preview(node);
  });
  button.addEventListener('focus', () => preview(node));
  return node;
});

function preview(node) {
  for (const item of nodes) item.group.classList.toggle('active', item === node);
  selection.hidden = !node;
  document.querySelector('#hint').hidden = Boolean(node);
  if (!node) return;
  const home = node === origin;
  const detail = selection.querySelector('.detail');
  detail.href = home ? '#contact' : `#${node.project.id}`;
  detail.textContent = home ? 'Bogotá, Colombia · Contact me ↓' : `${node.name} ↓`;
  selection.querySelector('p').textContent = home ? 'My home base in the Andes.' : node.project.dataset.preview;
  const action = selection.querySelector('.try');
  action.hidden = home;
  if (!home) {
    const demo = ['deck', 'agent'].includes(node.project.id);
    const link = node.project.querySelector('#cat, .actions a');
    action.href = demo ? '#bridge' : link.href;
    action.textContent = demo ? 'Try controls ↓' : node.project.id === 'game' ? 'Play ↗' : 'Download ↗';
    action.setAttribute('aria-label', `${action.textContent.slice(0, -2)}: ${node.name}`);
  }
}

function select(node) {
  active = node;
  origin.setAttribute('aria-pressed', String(node === origin));
  for (const item of nodes) {
    item.button.setAttribute('aria-pressed', String(item === node));
    item.group.classList.toggle('chosen', item === node);
  }
  preview(node);
  terrain?.focus(node === origin ? 'home' : node);
  requestDraw();
}

origin.hidden = false;
origin.addEventListener('click', () => select(active === origin ? undefined : origin));
atlas.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const previous = active;
  if (selection.contains(document.activeElement)) (previous?.button || origin).focus();
  select();
});

function connections(x, y) {
  origin.style.left = `${x / 14.4}%`;
  origin.style.top = `${y / 10.6}%`;
  for (const node of nodes) {
    node.control = Math.min(y, node.y) - Math.abs(node.x - x) * .2;
    const curve = `M${x} ${y} Q${(x + node.x) / 2} ${node.control} ${node.x} ${node.y}`;
    node.path.setAttribute('d', curve);
    node.trace.setAttribute('d', curve);
    node.start = [x, y];
  }
}

function filter(category) {
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === category));
  }
  for (const item of document.querySelectorAll('[data-category]')) {
    item.hidden = category !== 'all' && item.dataset.category !== category;
  }
  for (const node of nodes) {
    node.button.hidden = node.project.hidden;
    node.group.style.display = node.project.hidden ? 'none' : '';
  }
  document.querySelector('.pair').hidden = category === 'web';
  document.querySelector('.academic').hidden = category === 'desktop';
  if (active?.project?.hidden) select();
  else preview(active);
  document.querySelector('#count').textContent = `${document.querySelectorAll('[data-category]:not([hidden])').length} projects shown.`;
}

filters.hidden = false;
filters.addEventListener('click', event => {
  if (event.target.dataset.filter) filter(event.target.dataset.filter);
});
window.addEventListener('hashchange', () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.closest('[hidden]')) {
    filter('all');
    target.scrollIntoView();
  }
});
document.querySelector('#explore').addEventListener('click', event => {
  event.preventDefault();
  const first = nodes.find(node => !node.project.hidden);
  select(first);
  atlas.scrollIntoView({ block: 'nearest', behavior: paused ? 'instant' : 'smooth' });
  first.button.focus({ preventScroll: true });
});

function requestDraw() {
  if ((visible || pass) && !document.hidden && !frame) frame = requestAnimationFrame(draw);
}

function draw(time) {
  frame = 0;
  if (document.hidden) return;
  const dt = Math.min(time - last, 50);
  last = time;
  if (!paused && (pass || terrain)) elapsed += dt;
  if (pass && !paused && elapsed - lastPass >= 1000 / 30) {
    pass.draw(elapsed, elapsed - lastPass);
    lastPass = elapsed;
  }
  if (!paused && (pass || (visible && terrain))) requestDraw();
  if (!visible || (!terrain && pass && !paused)) return;
  terrain?.draw(dt, paused);
  for (const node of nodes) {
    if (node.project.hidden) continue;
    const t = (elapsed / (3400 + node.index * 180) + node.index * .16) % 1;
    const [x, y] = node.start;
    node.spark.setAttribute('cx', x + t * (node.x - x));
    node.spark.setAttribute('cy', (1 - t) ** 2 * y + 2 * t * (1 - t) * node.control + t * t * node.y);
  }
}

function setPaused(value) {
  paused = value;
  pause.textContent = paused ? 'Resume' : 'Pause';
  pause.setAttribute('aria-label', `${pause.textContent} motion`);
  document.body.classList.toggle('moving', !paused && Boolean(terrain));
  backdrop.hidden = paused || !pass;
  if (!paused && !pass && !navigator.connection?.saveData) startPass();
  terrain?.rest();
  requestDraw();
}
motion.addEventListener('change', () => setPaused(motion.matches));
pause.addEventListener('click', () => setPaused(!paused));
tools.addEventListener('click', event => {
  const action = event.target.dataset.action;
  if (!action) return;
  if (action === 'reset') select();
  terrain.control(action);
  requestDraw();
});

const canvas = stage.querySelector('canvas');
const poster = stage.querySelector('.relief');
const hint = document.querySelector('#hint');
hint.textContent = 'Choose an icon. Paths represent projects, not locations.';
let passStarted = false;
async function startPass() {
  if (passStarted) return;
  passStarted = true;
  try {
    const context = backdrop.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!context) return;
    const { createPass } = await import('./andes.js');
    if (context.isContextLost()) return;
    backdrop.hidden = false;
    pass = createPass(backdrop, context);
    backdrop.hidden = paused;
    pause.hidden = false;
    backdrop.addEventListener('webglcontextlost', () => {
      pass.dispose();
      pass = undefined;
      backdrop.hidden = true;
      pause.hidden = !terrain;
    }, { once: true });
    requestDraw();
  } catch (error) {
    backdrop.hidden = true;
    console.warn('Using plain background:', error);
  }
}
function fallback(error) {
  if (error) console.warn('Using static relief:', error);
  terrain?.dispose();
  terrain = undefined;
  canvas.hidden = true;
  poster.hidden = false;
  tools.hidden = true;
  pause.hidden = !pass;
  document.body.classList.remove('moving');
  connections(855.7, 491.9);
  hint.textContent = 'Static map. Choose an icon to preview a project.';
  requestDraw();
}

let started = false;
const observer = new IntersectionObserver(async entries => {
  visible = entries.at(-1).isIntersecting;
  if (visible) terrain?.invalidate();
  requestDraw();
  if (!visible || started || navigator.connection?.saveData) return;
  started = true;
  try {
    // The map can sit on one frame while the separate pass keeps compositing.
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!context) return fallback();
    const { createTerrain } = await import('./terrain.js');
    terrain = await createTerrain(canvas, context, connections, requestDraw, () => paused, () => origin.click());
    if (context.isContextLost()) return fallback();
    canvas.addEventListener('webglcontextlost', () => fallback('WebGL context lost'), { once: true });
    canvas.hidden = false;
    terrain.draw(0, true);
    poster.hidden = true;
    tools.hidden = false;
    pause.hidden = false;
    document.body.classList.toggle('moving', !paused);
    hint.textContent = 'Drag to rotate or choose a project. Paths are symbolic.';
    if (active) select(active);
    requestDraw();
  } catch (error) {
    fallback(error);
  }
});
connections(855.7, 491.9);
preview();
setPaused(paused);
observer.observe(stage);
document.addEventListener('visibilitychange', requestDraw);
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  cancelAnimationFrame(frame);
  observer.disconnect();
  terrain?.dispose();
  pass?.dispose();
});

const bridge = document.querySelector('#bridge');
const demo = bridge.querySelector('.demo');
const tracks = ['Bogotá', 'Los Andes', 'Caribe'];
let track = 0;
let volume = 50;
let playing = false;

function updateDemo() {
  demo.classList.toggle('playing', playing);
  demo.querySelector('output').textContent = `${tracks[track]} · ${playing ? 'Playing' : 'Paused'} · ${volume}%`;
  demo.querySelector('meter').value = volume;
  demo.querySelector('[data-key="toggle"]').setAttribute('aria-label', playing ? 'Pause demo track' : 'Play demo track');
  demo.querySelector('[data-key="up"]').disabled = volume === 100;
  demo.querySelector('[data-key="down"]').disabled = volume === 0;
}
demo.addEventListener('click', event => {
  const key = event.target.closest('button')?.dataset.key;
  if (!key) return;
  if (key === 'toggle') playing = !playing;
  if (key === 'next') track = (track + 1) % tracks.length;
  if (key === 'prev') track = (track + tracks.length - 1) % tracks.length;
  if (key === 'up') volume += 10;
  if (key === 'down') volume -= 10;
  updateDemo();
  if (!paused) demo.querySelector('.signal').animate(
    [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 240 }
  );
});
updateDemo();
bridge.querySelector('img').hidden = true;
bridge.querySelector('figcaption').hidden = demo.hidden = false;

const copy = document.querySelector('#copy');
const address = document.querySelector('#email');
const feedback = document.querySelector('#copied');
copy.hidden = false;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(address.textContent);
    feedback.textContent = 'Email address copied.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = 'Clipboard unavailable. Copy the selected address manually.';
  }
});
