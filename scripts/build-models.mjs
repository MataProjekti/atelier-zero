/**
 * ATELIER ZERO — procedural GLB model pipeline.
 * Builds the showroom and configurator models from code, then optimises them
 * with glTF-Transform (dedup, prune, weld, Meshopt compression).
 *
 * Output: apps/web/public/models/*.glb
 * Usage:  npm run models:build
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { Euler, Quaternion } from 'three';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('apps/web/public/models');
mkdirSync(OUT_DIR, { recursive: true });

// ── Geometry helpers ─────────────────────────────────────────────────────────
function computeNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3;
    const ib = indices[i + 1] * 3;
    const ic = indices[i + 2] * 3;
    const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2];
    const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2];
    const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    for (const idx of [ia, ib, ic]) {
      normals[idx] += nx;
      normals[idx + 1] += ny;
      normals[idx + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len;
    normals[i + 1] /= len;
    normals[i + 2] /= len;
  }
  return Array.from(normals);
}

function box(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2;
  const faces = [
    { n: [1, 0, 0], v: [[x, -y, -z], [x, y, -z], [x, y, z], [x, -y, z]] },
    { n: [-1, 0, 0], v: [[-x, -y, z], [-x, y, z], [-x, y, -z], [-x, -y, -z]] },
    { n: [0, 1, 0], v: [[-x, y, -z], [-x, y, z], [x, y, z], [x, y, -z]] },
    { n: [0, -1, 0], v: [[-x, -y, z], [-x, -y, -z], [x, -y, -z], [x, -y, z]] },
    { n: [0, 0, 1], v: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] },
    { n: [0, 0, -1], v: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] },
  ];
  const positions = [];
  const normals = [];
  const indices = [];
  faces.forEach((face, fi) => {
    const base = fi * 4;
    face.v.forEach((v) => {
      positions.push(...v);
      normals.push(...face.n);
    });
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return { positions, normals, indices };
}

function cylinder(rTop, rBottom, height, segments = 40, open = false) {
  const positions = [];
  const indices = [];
  const half = height / 2;
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    positions.push(rBottom * c, -half, rBottom * s);
    positions.push(rTop * c, half, rTop * s);
  }
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
    indices.push(a, d, c, a, b, d);
  }
  if (!open) {
    const addCap = (radius, y, up) => {
      const center = positions.length / 3;
      positions.push(0, y, 0);
      const ringStart = positions.length / 3;
      for (let i = 0; i <= segments; i += 1) {
        const a = (i / segments) * Math.PI * 2;
        positions.push(radius * Math.cos(a), y, radius * Math.sin(a));
      }
      for (let i = 0; i < segments; i += 1) {
        const r0 = ringStart + i, r1 = ringStart + i + 1;
        if (up) indices.push(center, r1, r0);
        else indices.push(center, r0, r1);
      }
    };
    if (rBottom > 0.0001) addCap(rBottom, -half, false);
    if (rTop > 0.0001) addCap(rTop, half, true);
  }
  return { positions, indices, normals: computeNormals(positions, indices) };
}

function sphere(radius, seg = 36, rings = 24) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let i = 0; i <= rings; i += 1) {
    const phi = (i / rings) * Math.PI;
    for (let j = 0; j <= seg; j += 1) {
      const theta = (j / seg) * Math.PI * 2;
      const nx = Math.sin(phi) * Math.cos(theta), ny = Math.cos(phi), nz = Math.sin(phi) * Math.sin(theta);
      positions.push(radius * nx, radius * ny, radius * nz);
      normals.push(nx, ny, nz);
    }
  }
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < seg; j += 1) {
      const a = i * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  return { positions, normals, indices };
}

function torus(R, r, radialSeg = 20, tubularSeg = 72) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let i = 0; i <= tubularSeg; i += 1) {
    const u = (i / tubularSeg) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= radialSeg; j += 1) {
      const v = (j / radialSeg) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      positions.push((R + r * cv) * cu, r * sv, (R + r * cv) * su);
      normals.push(cv * cu, sv, cv * su);
    }
  }
  for (let i = 0; i < tubularSeg; i += 1) {
    for (let j = 0; j < radialSeg; j += 1) {
      const a = i * (radialSeg + 1) + j, b = (i + 1) * (radialSeg + 1) + j;
      const c = b + 1, d = a + 1;
      indices.push(a, d, b, b, d, c);
    }
  }
  return { positions, normals, indices };
}

function lathe(profile, segments = 64, radialMod = null) {
  const positions = [];
  const indices = [];
  const rows = profile.length;
  for (let j = 0; j <= segments; j += 1) {
    const theta = (j / segments) * Math.PI * 2;
    const ct = Math.cos(theta), st = Math.sin(theta);
    for (let i = 0; i < rows; i += 1) {
      const [r, y] = profile[i];
      const mod = radialMod ? radialMod(theta, i / (rows - 1)) : 1;
      positions.push(r * mod * ct, y, r * mod * st);
    }
  }
  for (let j = 0; j < segments; j += 1) {
    for (let i = 0; i < rows - 1; i += 1) {
      const a = j * rows + i, b = (j + 1) * rows + i, c = (j + 1) * rows + i + 1, d = j * rows + i + 1;
      indices.push(a, c, b, a, d, c);
    }
  }
  return { positions, indices, normals: computeNormals(positions, indices) };
}

// ── Document helpers ─────────────────────────────────────────────────────────
function hexToLinear(hex) {
  const value = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  return rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
}

function createBuilder() {
  const doc = new Document();
  doc.getRoot().getAsset().generator = 'ATELIER ZERO procedural studio';
  const buffer = doc.createBuffer();
  const scene = doc.createScene('Scene');
  doc.getRoot().setDefaultScene(scene);
  const materials = new Map();

  function material(name, hex, metallic = 0, roughness = 0.5, emissiveHex = null, emissiveStrength = 1, alphaMode = 'OPAQUE') {
    if (materials.has(name)) return materials.get(name);
    const mat = doc.createMaterial(name)
      .setBaseColorFactor([...hexToLinear(hex), 1])
      .setMetallicFactor(metallic)
      .setRoughnessFactor(roughness)
      .setAlphaMode(alphaMode);
    if (emissiveHex) mat.setEmissiveFactor(hexToLinear(emissiveHex).map((c) => c * emissiveStrength));
    materials.set(name, mat);
    return mat;
  }

  function addNode(name, parts, transform = {}) {
    const node = doc.createNode(name);
    const mesh = doc.createMesh(name);
    for (const part of parts) {
      const geo = part.geometry;
      const pos = doc.createAccessor().setType('VEC3').setArray(new Float32Array(geo.positions)).setBuffer(buffer);
      const nor = doc.createAccessor().setType('VEC3').setArray(new Float32Array(geo.normals)).setBuffer(buffer);
      const maxIndex = Math.max(...geo.indices);
      const idx = doc.createAccessor()
        .setType('SCALAR')
        .setArray(maxIndex > 65535 ? new Uint32Array(geo.indices) : new Uint16Array(geo.indices))
        .setBuffer(buffer);
      const prim = doc.createPrimitive().setAttribute('POSITION', pos).setAttribute('NORMAL', nor).setIndices(idx).setMaterial(part.material);
      mesh.addPrimitive(prim);
    }
    node.setMesh(mesh);
    const [tx, ty, tz] = transform.t ?? [0, 0, 0];
    node.setTranslation([tx, ty, tz]);
    if (transform.r) {
      const q = new Quaternion().setFromEuler(new Euler(...transform.r));
      node.setRotation([q.x, q.y, q.z, q.w]);
    }
    if (transform.s) node.setScale(transform.s);
    scene.addChild(node);
    return node;
  }

  async function write(filename) {
    await doc.transform(dedup(), prune(), weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
    const bytes = await io.writeBinary(doc);
    const outPath = path.join(OUT_DIR, filename);
    writeFileSync(outPath, bytes);
    let raw = 0;
    for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) raw += prim.getAttribute('POSITION').getCount();
    console.log(`  built ${filename} — ${(bytes.byteLength / 1024).toFixed(1)} kB, ${doc.getRoot().listNodes().length} nodes, ~${raw} vertices`);
  }

  return { material, addNode, write };
}

// ── Models ───────────────────────────────────────────────────────────────────
async function buildLamp() {
  const b = createBuilder();
  const metal = b.material('metal', '#C9CDD2', 0.92, 0.28);
  const shade = b.material('shade', '#F2E8D5', 0.0, 0.42, '#FFD9A0', 0.5);
  const wood = b.material('wood', '#5C3A24', 0.0, 0.46);
  const accent = b.material('accent', '#EDE8DC', 0.3, 0.4);
  const stone = b.material('stone', '#B8B0A1', 0.05, 0.84);
  const glow = b.material('glow', '#FFE9C9', 0.0, 0.6, '#FFD08A', 1.4);
  const trim = b.material('trim', '#2A2C31', 0.85, 0.35);

  // Turned timber base with a soft chamfered edge and a slim metal foot ring.
  b.addNode('base', [
    {
      geometry: lathe([[0.0, 0], [0.36, 0], [0.4, 0.008], [0.45, 0.028], [0.468, 0.062], [0.468, 0.098], [0.452, 0.114], [0.0, 0.118]], 96),
      material: wood,
    },
    { geometry: torus(0.452, 0.007, 16, 96), material: trim },
  ], { t: [0, -1.408, 0] });

  // Hand-fluted column: 24 flutes, dense lathe profile for a smooth silhouette.
  b.addNode('body', [{
    geometry: lathe(
      [[0.1, 0], [0.112, 0.03], [0.12, 0.09], [0.119, 0.45], [0.116, 0.9], [0.108, 1.18], [0.097, 1.27], [0.09, 1.3]],
      144,
      (theta) => 1 + 0.055 * Math.cos(24 * theta),
    ),
    material: metal,
  }, { geometry: torus(0.102, 0.012, 16, 96), material: trim }], { t: [0, -1.28, 0] });

  // Layered collar: machined rings in metal and accent.
  b.addNode('collar', [
    { geometry: lathe([[0.13, 0], [0.16, 0.008], [0.168, 0.028], [0.168, 0.052], [0.15, 0.066], [0.0, 0.07]], 96), material: metal },
    { geometry: cylinder(0.118, 0.126, 0.04, 72), material: accent },
    { geometry: lathe([[0.1, 0], [0.12, 0.014], [0.122, 0.06], [0.108, 0.085], [0.0, 0.09]], 96), material: metal },
  ], { t: [0, 0.09, 0] });

  // Opal shade: deeper curved dome with a rolled rim.
  b.addNode('shade', [
    {
      geometry: lathe([[0.742, 0], [0.746, 0.026], [0.734, 0.086], [0.686, 0.16], [0.582, 0.238], [0.436, 0.3], [0.26, 0.336], [0.09, 0.35], [0.0, 0.353]], 128),
      material: shade,
    },
    { geometry: torus(0.742, 0.016, 18, 128), material: shade },
  ], { t: [0, 0.78, 0] });

  b.addNode('accent', [{ geometry: torus(0.168, 0.02, 20, 96), material: accent }], { t: [0, 0.166, 0] });
  b.addNode('comp-diffuser', [
    { geometry: cylinder(0.69, 0.69, 0.03, 96), material: glow },
    { geometry: torus(0.69, 0.028, 18, 96), material: metal },
  ], { t: [0, 0.795, 0] });
  b.addNode('comp-uplight', [
    { geometry: lathe([[0.26, 0], [0.31, 0.012], [0.32, 0.04], [0.28, 0.066], [0.0, 0.07]], 96), material: glow },
    { geometry: torus(0.29, 0.016, 16, 96), material: metal },
  ], { t: [0, 1.13, 0] });
  b.addNode('comp-counterweight', [
    { geometry: torus(0.31, 0.085, 28, 96), material: stone },
    { geometry: cylinder(0.3, 0.32, 0.05, 96), material: stone },
  ], { t: [0, -1.16, 0], s: [1, 0.55, 1] });
  await b.write('lamp.glb');
}

async function buildPendant() {
  const b = createBuilder();
  const metal = b.material('metal', '#C9CDD2', 0.92, 0.28);
  const shade = b.material('shade', '#F2E8D5', 0.0, 0.42, '#FFD9A0', 0.5);
  const accent = b.material('accent', '#EDE8DC', 0.3, 0.4);
  const glow = b.material('glow', '#FFE9C9', 0.0, 0.6, '#FFD08A', 1.4);
  const cable = b.material('cable', '#1B1C1F', 0.4, 0.6);
  const trim = b.material('trim', '#2A2C31', 0.85, 0.35);

  // Ring body: rounded outer ring plus a slim inner chamfer for a soft rolled edge.
  b.addNode('body', [
    { geometry: torus(0.72, 0.118, 36, 144), material: metal },
    { geometry: torus(0.72, 0.086, 20, 144), material: trim },
  ], { t: [0, 0.25, 0] });
  b.addNode('shade', [
    { geometry: torus(0.72, 0.064, 26, 144), material: shade },
    { geometry: torus(0.72, 0.03, 16, 144), material: glow },
    { geometry: cylinder(0.66, 0.66, 0.03, 120), material: shade },
  ], { t: [0, 0.145, 0] });
  b.addNode('accent', [{ geometry: torus(0.94, 0.016, 16, 144), material: accent }], { t: [0, 0.25, 0] });
  b.addNode('cable-left', [
    { geometry: cylinder(0.011, 0.011, 1.35, 16, true), material: cable },
    { geometry: cylinder(0.02, 0.02, 0.09, 20), material: trim },
  ], { t: [-0.34, 0.87, 0] });
  b.addNode('cable-right', [
    { geometry: cylinder(0.011, 0.011, 1.35, 16, true), material: cable },
    { geometry: cylinder(0.02, 0.02, 0.09, 20), material: trim },
  ], { t: [0.34, 0.87, 0] });
  b.addNode('canopy', [
    { geometry: lathe([[0.21, 0], [0.22, 0.012], [0.215, 0.04], [0.17, 0.058], [0.085, 0.062], [0.07, 0.09], [0.0, 0.095]], 96), material: cable },
    { geometry: torus(0.208, 0.008, 14, 96), material: accent },
  ], { t: [0, 1.5, 0] });
  b.addNode('comp-diffuser', [
    { geometry: cylinder(0.67, 0.67, 0.024, 120), material: glow },
    { geometry: torus(0.665, 0.014, 14, 120), material: metal },
  ], { t: [0, 0.06, 0] });
  b.addNode('comp-uplight', [{ geometry: torus(0.46, 0.042, 24, 120), material: glow }], { t: [0, 0.56, 0] });
  await b.write('pendant.glb');
}

async function buildTableLamp() {
  const b = createBuilder();
  const metal = b.material('metal', '#C9CDD2', 0.9, 0.32);
  const opal = b.material('opal', '#F4EEE2', 0.0, 0.55, '#FFD9A0', 0.75);
  const accent = b.material('accent', '#A4472E', 0.35, 0.45);
  const wood = b.material('wood', '#5C3A24', 0.0, 0.5);
  b.addNode('base', [{ geometry: cylinder(0.36, 0.4, 0.075, 56), material: wood }, { geometry: torus(0.37, 0.022, 14, 56), material: accent }], { t: [0, -0.72, 0] });
  b.addNode('stem', [{ geometry: cylinder(0.04, 0.05, 0.86, 32), material: metal }, { geometry: cylinder(0.12, 0.16, 0.06, 44), material: metal }], { t: [0, -0.27, 0] });
  b.addNode('globe', [{ geometry: sphere(0.34, 44, 28), material: opal }], { t: [0, 0.38, 0] });
  b.addNode('accent', [{ geometry: torus(0.09, 0.022, 14, 44), material: accent }], { t: [0, 0.02, 0] });
  await b.write('table-lamp.glb');
}

async function buildSconce() {
  const b = createBuilder();
  const graphite = b.material('graphite', '#1B1C1F', 0.55, 0.55);
  const glow = b.material('glow', '#FFE9C9', 0.0, 0.6, '#FFD08A', 1.5);
  const inner = b.material('inner', '#B7BCC2', 0.9, 0.3);
  b.addNode('plate', [{ geometry: box(0.2, 1.0, 0.05), material: graphite }], { t: [0, 0, -0.11] });
  b.addNode('body', [{ geometry: box(0.13, 0.96, 0.12), material: graphite }], { t: [0, 0, -0.02] });
  b.addNode('inner', [{ geometry: box(0.07, 0.8, 0.02), material: inner }], { t: [0, 0, 0.05] });
  b.addNode('light-top', [{ geometry: box(0.118, 0.035, 0.035), material: glow }], { t: [0, 0.44, 0.055] });
  b.addNode('light-bottom', [{ geometry: box(0.118, 0.035, 0.035), material: glow }], { t: [0, -0.44, 0.055] });
  await b.write('sconce.glb');
}

async function buildChair() {
  const b = createBuilder();
  const frame = b.material('frame', '#1B1C1F', 0.65, 0.48);
  const fabric = b.material('fabric', '#E4DCCB', 0.0, 0.92);
  const leather = b.material('leather', '#7A4B2A', 0.05, 0.62);
  // Sled runners and frame
  for (const side of [-1, 1]) {
    b.addNode(`runner-${side}`, [{ geometry: cylinder(0.026, 0.026, 0.95, 20, true), material: frame }], { t: [side * 0.43, -0.62, 0], r: [Math.PI / 2, 0, 0] });
    b.addNode(`front-leg-${side}`, [{ geometry: cylinder(0.024, 0.024, 0.55, 20, true), material: frame }], { t: [side * 0.43, -0.36, 0.34], r: [-0.16, 0, 0] });
    b.addNode(`back-leg-${side}`, [{ geometry: cylinder(0.024, 0.024, 0.95, 20, true), material: frame }], { t: [side * 0.43, -0.2, -0.34], r: [0.2, 0, 0] });
    b.addNode(`arm-${side}`, [{ geometry: cylinder(0.03, 0.03, 0.86, 20, true), material: frame }, { geometry: cylinder(0.024, 0.024, 0.24, 20, true), material: frame }], { t: [side * 0.45, 0.1, 0.0], r: [Math.PI / 2, 0, 0] });
  }
  b.addNode('seat', [{ geometry: box(0.86, 0.09, 0.74), material: fabric }, { geometry: box(0.86, 0.1, 0.11), material: leather }], { t: [0, -0.11, 0.03], r: [0.06, 0, 0] });
  b.addNode('back', [{ geometry: box(0.86, 0.72, 0.085), material: fabric }, { geometry: box(0.88, 0.075, 0.11), material: leather }], { t: [0, 0.34, -0.37], r: [-0.22, 0, 0] });
  await b.write('chair.glb');
}

async function buildConsole() {
  const b = createBuilder();
  const wood = b.material('wood', '#5C3A24', 0.0, 0.46);
  const accent = b.material('accent', '#24262A', 0.6, 0.42);
  const stone = b.material('stone', '#B8B0A1', 0.05, 0.84);
  const metal = b.material('metal', '#6B6E75', 0.75, 0.36);
  const trim = b.material('trim', '#2A2C31', 0.8, 0.4);

  // Top slab with a softened lip, shadow gap and a thin metal inlay.
  b.addNode('body-top', [
    { geometry: box(2.2, 0.066, 0.5), material: wood },
    { geometry: box(2.24, 0.018, 0.52), material: wood },
    { geometry: box(2.14, 0.016, 0.46), material: trim },
  ], { t: [0, 0.428, 0] });
  // Carcass: main volume, inset front frame and vertical reveals.
  b.addNode('body-carcass', [
    { geometry: box(2.06, 0.42, 0.42), material: wood },
    { geometry: box(2.08, 0.014, 0.43), material: trim },
    { geometry: box(2.06, 0.012, 0.44), material: trim },
    { geometry: box(0.012, 0.36, 0.02), material: trim },
    { geometry: box(0.012, 0.36, 0.02), material: trim },
  ], { t: [0, 0.17, -0.02] });
  b.addNode('base', [
    { geometry: box(1.74, 0.11, 0.34), material: accent },
    { geometry: box(1.8, 0.016, 0.37), material: trim },
    { geometry: box(0.12, 0.03, 0.38), material: trim },
    { geometry: box(0.12, 0.03, 0.38), material: trim },
  ], { t: [0, -0.12, -0.02] });
  b.addNode('accent', [
    { geometry: cylinder(0.012, 0.012, 0.64, 24, true), material: accent },
    { geometry: cylinder(0.012, 0.012, 0.64, 24, true), material: accent },
    { geometry: cylinder(0.026, 0.026, 0.03, 24), material: accent },
    { geometry: cylinder(0.026, 0.026, 0.03, 24), material: accent },
  ], { t: [0.5, 0.17, 0.208], r: [0, 0, Math.PI / 2] });
  b.addNode('comp-drawer', [
    { geometry: box(0.78, 0.28, 0.028), material: wood },
    { geometry: box(0.74, 0.012, 0.032), material: trim },
    { geometry: cylinder(0.012, 0.012, 0.3, 24, true), material: metal },
  ], { t: [-0.5, 0.17, 0.205] });
  b.addNode('comp-channel', [
    { geometry: box(1.64, 0.045, 0.08), material: stone },
    { geometry: box(1.6, 0.012, 0.09), material: trim },
  ], { t: [0, 0.02, -0.265] });
  await b.write('console.glb');
}

async function buildMirror() {
  const b = createBuilder();
  const frame = b.material('frame', '#B7BCC2', 0.95, 0.28);
  const glass = b.material('glass', '#DDE3E8', 0.9, 0.04);
  const accent = b.material('accent', '#1F4BFF', 0.4, 0.35);
  b.addNode('frame', [{ geometry: torus(0.92, 0.04, 20, 96), material: frame }], { t: [0, 0, 0], r: [Math.PI / 2, 0, 0] });
  b.addNode('glass', [{ geometry: cylinder(0.9, 0.9, 0.025, 96), material: glass }], { t: [0, 0, -0.012], r: [Math.PI / 2, 0, 0] });
  b.addNode('accent', [{ geometry: torus(0.06, 0.012, 12, 40), material: accent }], { t: [0, -0.92, -0.05] });
  await b.write('mirror.glb');
}

async function buildHero() {
  const b = createBuilder();
  const chrome = b.material('chrome', '#B9BEC4', 1.0, 0.14);
  const warm = b.material('warm', '#F6E9D2', 0.0, 0.45, '#FFD49A', 1.15);
  const graphite = b.material('graphite', '#1B1C1F', 0.55, 0.58);
  const electric = b.material('electric', '#1F4BFF', 0.25, 0.3, '#1F4BFF', 0.75);
  const stone = b.material('stone', '#D8CDBA', 0.05, 0.82);

  b.addNode('plinth', [{ geometry: lathe([[0.0, 0], [0.8, 0], [0.86, 0.02], [0.87, 0.1], [0.84, 0.14], [0.0, 0.14]], 120), material: stone }], { t: [0, -1.35, 0] });
  b.addNode('ring-a', [{ geometry: torus(0.92, 0.055, 32, 160), material: chrome }], { t: [0, 0.05, 0], r: [1.15, 0.35, 0.1] });
  b.addNode('ring-b', [{ geometry: torus(0.68, 0.045, 32, 160), material: chrome }], { t: [0, 0.05, 0], r: [-0.65, 0.9, 0.55] });
  b.addNode('ring-c', [{ geometry: torus(0.43, 0.032, 26, 128), material: chrome }], { t: [0, 0.05, 0], r: [0.3, -0.5, 1.2] });
  b.addNode('orb', [{ geometry: sphere(0.27, 72, 48), material: warm }], { t: [0, 0.05, 0] });
  b.addNode('facet', [{ geometry: sphere(0.085, 28, 20), material: electric }], { t: [0.72, 0.62, 0.35] });
  b.addNode('facet-b', [{ geometry: sphere(0.055, 24, 18), material: chrome }], { t: [-0.62, -0.7, 0.44] });
  await b.write('hero.glb');
}

async function main() {
  console.log('Building ATELIER ZERO GLB models (Meshopt compressed)…');
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  await buildHero();
  await buildLamp();
  await buildPendant();
  await buildTableLamp();
  await buildSconce();
  await buildChair();
  await buildConsole();
  await buildMirror();
  console.log('Models written to apps/web/public/models');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
