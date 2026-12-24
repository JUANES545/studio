import * as T from '../vendor/three.module.min.js';

const cube = new T.BoxGeometry();
const shapes = new Map();
const point = new T.Vector3(), matrix = new T.Matrix4(), rotation = new T.Euler();
const paint = new T.Color();
const enamel = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const light = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });

// Consolidate rigid parts by pivot, not by paint color. Keep each city block cullable.
export function model() {
  const positions = [], colors = [];
  function vertex(x, y, z) {
    positions.push(x, y, z);
    colors.push(paint.r, paint.g, paint.b);
  }
  function face(color, a, b, c, d) {
    paint.set(color).convertSRGBToLinear();
    vertex(...a); vertex(...b); vertex(...c);
    if (d) { vertex(...c); vertex(...d); vertex(...a); }
  }
  function shape(geometry, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    paint.set(color).convertSRGBToLinear();
    matrix.makeRotationFromEuler(rotation.set(rx, ry, rz));
    matrix.scale(point.set(w, h, d));
    matrix.setPosition(x, y, z);
    const { index, attributes } = geometry;
    for (let i = 0; i < (index?.count ?? attributes.position.count); i++) {
      point.fromBufferAttribute(attributes.position, index ? index.getX(i) : i).applyMatrix4(matrix);
      vertex(point.x, point.y, point.z);
    }
  }
  function tube(color, x, y, z, top, base, h, n = 12, rx, ry, rz) {
    const key = `${top / base}:${n}`;
    if (!shapes.has(key)) shapes.set(key, new T.CylinderGeometry(top / base, 1, 1, n));
    shape(shapes.get(key), color, x, y, z, base, h, base, rx, ry, rz);
  }
  function mesh(parent, unlit = false) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    if (!unlit) geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const object = new T.Mesh(geometry, unlit ? light : enamel);
    parent.add(object);
    return object;
  }
  return { box: (...args) => shape(cube, ...args), shape, tube, face, mesh };
}

export function texture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.encoding = T.sRGBEncoding;
  map.anisotropy = 4;
  return map;
}

const shade = texture(128, 128, ctx => {
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, '#000218ed');
  gradient.addColorStop(.54, '#000218b8');
  gradient.addColorStop(1, '#00021800');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
});
const shadow = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false });
const plane = new T.PlaneGeometry();
export function decal(parent, x, y, z, w, h, material = shadow) {
  const mesh = new T.Mesh(plane, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(w, h, 1);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
