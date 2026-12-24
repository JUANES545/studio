const atlas = document.querySelector('#atlas');
const stage = atlas.querySelector('.stage');
const paths = atlas.querySelector('.paths');
const tools = atlas.querySelector('.tools');
const origin = atlas.querySelector('.origin');
const selection = document.querySelector('#selection');
const projects = [...document.querySelectorAll('[data-pin]')];
const filters = document.querySelector('.filters');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const pause = tools.querySelector('[data-action="motion"]');
let paused = motion.matches;
let visible = false;
let terrain;
let active;
let frame;
let last = 0;
let elapsed = 0;

function svg(tag) {
  return document.createElementNS('http://www.w3.org/2000/svg', tag);
}

const nodes = projects.map((project, index) => {
  const [x, y] = project.dataset.pin.split(' ').map(Number);
  const name = project.querySelector('h3').textContent;
  const button = document.createElement('button');
  button.className = `pin ${x > 70 ? 'east' : 'west'}`;
  button.style.left = `${x}%`;
  button.style.top = `${y}%`;
  button.title = name;
  button.setAttribute('aria-label', name);
  button.setAttribute('aria-pressed', 'false');
  const icon = new Image(40, 40);
  icon.alt = '';
  icon.src = `art/${project.id}.${project.dataset.icon || 'webp'}`;
  button.append(icon);
  atlas.querySelector('.pins').append(button);

  const group = svg('g');
  const path = svg('path');
  const spark = svg('circle');
  spark.setAttribute('r', 4);
  group.append(path, spark);
  paths.append(group);
  const node = { button, group, path, spark, x: x * 14.4, y: y * 10.6, project, name, index };
  button.addEventListener('click', () => select(node));
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') preview(node);
  });
  button.addEventListener('pointerleave', () => preview(active));
  button.addEventListener('focus', () => preview(node));
  button.addEventListener('blur', () => preview(active));
  return node;
});

function preview(node) {
  for (const item of nodes) item.group.classList.toggle('active', item === node);
  if (!node) {
    selection.textContent = 'Choose an icon to explore a project.';
    return;
  }
  const link = selection.querySelector('a') || document.createElement('a');
  link.href = node === origin ? '#contact' : `#${node.project.id}`;
  link.textContent = node === origin ? 'Bogotá, Colombia · Contact me ↓' : `${node.name} ↓`;
  if (!link.isConnected) selection.replaceChildren(link);
}

function select(node) {
  active = node;
  origin.setAttribute('aria-pressed', String(node === origin));
  for (const item of nodes) item.button.setAttribute('aria-pressed', String(item === node));
  preview(node);
  terrain?.focus(node === origin ? 'home' : node?.x);
  requestDraw();
}

origin.hidden = false;
origin.addEventListener('click', () => select(active === origin ? undefined : origin));

function connections(x, y) {
  origin.style.left = `${x / 14.4}%`;
  origin.style.top = `${y / 10.6}%`;
  for (const node of nodes) {
    node.control = Math.min(y, node.y) - Math.abs(node.x - x) * .2;
    node.path.setAttribute('d', `M${x} ${y} Q${(x + node.x) / 2} ${node.control} ${node.x} ${node.y}`);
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
  if (active?.project?.hidden) select();
  document.querySelector('#count').textContent =
    `${nodes.filter(node => !node.project.hidden).length} featured projects shown.`;
}

filters.hidden = false;
filters.addEventListener('click', event => {
  if (event.target.dataset.filter) filter(event.target.dataset.filter);
});
window.addEventListener('hashchange', () => {
  const node = nodes.find(item => `#${item.project.id}` === location.hash);
  if (node?.project.hidden) {
    filter('all');
    node.project.scrollIntoView();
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
  if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
}

function draw(time) {
  frame = 0;
  if (!visible || document.hidden) return;
  const dt = Math.min(time - last, 50);
  last = time;
  terrain?.draw(dt, paused);
  if (!paused && terrain) elapsed += dt;
  for (const node of nodes) {
    if (node.project.hidden) continue;
    const t = (elapsed / (3400 + node.index * 180) + node.index * .16) % 1;
    const [x, y] = node.start;
    node.spark.setAttribute('cx', x + t * (node.x - x));
    node.spark.setAttribute('cy', (1 - t) ** 2 * y + 2 * t * (1 - t) * node.control + t * t * node.y);
  }
  if (!paused && terrain) requestDraw();
}

function setPaused(value) {
  paused = value;
  pause.textContent = paused ? 'Play' : 'Pause';
  terrain?.rest();
  requestDraw();
}
motion.addEventListener('change', () => setPaused(motion.matches));
tools.addEventListener('click', event => {
  const action = event.target.dataset.action;
  if (!action) return;
  if (action === 'motion') return setPaused(!paused);
  if (action === 'reset') select();
  terrain.control(action);
  requestDraw();
});

const canvas = stage.querySelector('canvas');
const poster = stage.querySelector('.relief');
function fallback(error) {
  if (error) console.warn('Using static relief:', error);
  terrain?.dispose();
  terrain = undefined;
  canvas.hidden = true;
  poster.hidden = false;
  tools.hidden = true;
  connections(855.7, 491.9);
  document.querySelector('#hint').textContent = 'Static map. Icons represent projects, not locations.';
  requestDraw();
}

let started = false;
const observer = new IntersectionObserver(async ([entry]) => {
  visible = entry.isIntersecting;
  requestDraw();
  if (!visible || started || navigator.connection?.saveData) return;
  started = true;
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return fallback();
    const { createTerrain } = await import('./terrain.js');
    terrain = await createTerrain(canvas, context, connections, requestDraw, () => paused, () => origin.click());
    if (context.isContextLost()) return fallback();
    canvas.addEventListener('webglcontextlost', () => fallback('WebGL context lost'), { once: true });
    canvas.hidden = false;
    terrain.draw(0, true);
    poster.hidden = true;
    tools.hidden = false;
    document.querySelector('#hint').textContent = 'Drag to rotate. Paths represent projects, not locations.';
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
});
