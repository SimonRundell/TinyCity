/**
 * RoadMesh.js — builds the road surface as a single merged mesh, auto
 * tiling into straights, corners, T-junctions and crossroads from each
 * tile's neighbour bitmask. Rebuilt whenever roads change.
 */

import * as THREE from 'three';
import { palette } from '../../data/palette.js';
import { tileKey, TILE_ROAD } from '../World.js';

const TILE_SIZE = 1;

/**
 * @param {import('../World.js').World} world
 * @returns {THREE.Group}
 */
export function buildRoadMesh(world) {
  const group = new THREE.Group();
  const surfaceGeoms = [];
  const lineGeoms = [];

  for (const [key, tile] of world.tiles) {
    if (tile.type !== TILE_ROAD) continue;
    const [x, z] = key.split(',').map(Number);
    const isAvenue = tile.roadKind === 'avenue';
    const color = tile.border ? palette.roadBorder : isAvenue ? palette.roadAvenue : palette.roadStreet;
    const height = isAvenue ? 0.06 : 0.05;
    const n = world.tiles.get(tileKey(x, z - 1))?.type === TILE_ROAD;
    const s = world.tiles.get(tileKey(x, z + 1))?.type === TILE_ROAD;
    const e = world.tiles.get(tileKey(x + 1, z))?.type === TILE_ROAD;
    const w = world.tiles.get(tileKey(x - 1, z))?.type === TILE_ROAD;
    const cx = x + 0.5;
    const cz = z + 0.5;
    const arms = [];
    if (n) arms.push([0, -1]);
    if (s) arms.push([0, 1]);
    if (e) arms.push([1, 0]);
    if (w) arms.push([-1, 0]);
    const isCorner = arms.length === 2 && !(n && s) && !(e && w);

    const geo = isCorner
      ? cornerSurface(cx, cz, arms[0], arms[1], height)
      : new THREE.BoxGeometry(TILE_SIZE * 0.98, height, TILE_SIZE * 0.98).translate(cx, height / 2, cz);
    surfaceGeoms.push({ geo, color });

    const y = height + 0.003;
    if (isCorner) {
      // Curved centre line: quarter circle around the inner corner point.
      const [da, db] = arms;
      const px = cx + 0.5 * (da[0] + db[0]);
      const pz = cz + 0.5 * (da[1] + db[1]);
      const steps = 8;
      let prev = null;
      for (let i = 0; i <= steps; i++) {
        const th = (i / steps) * (Math.PI / 2);
        const pt = [
          px - 0.5 * (db[0] * Math.cos(th) + da[0] * Math.sin(th)),
          pz - 0.5 * (db[1] * Math.cos(th) + da[1] * Math.sin(th)),
        ];
        if (prev) lineGeoms.push(lineSegment(prev, pt, height, y));
        prev = pt;
      }
    } else if (arms.length >= 3) {
      // Junction: stub lines stop short of the centre, with a stop bar on each arm
      // (except the through-road on a T, which keeps a continuous line).
      const through = arms.length === 3 ? (n && s && (e || w) ? 'ns' : 'ew') : null;
      for (const [dx, dz] of arms) {
        const isThroughArm = through === 'ns' ? dz !== 0 : through === 'ew' ? dx !== 0 : false;
        if (isThroughArm) {
          lineGeoms.push(lineSegment([cx + dx * 0.5, cz + dz * 0.5], [cx, cz], height, y));
        } else {
          lineGeoms.push(lineSegment([cx + dx * 0.5, cz + dz * 0.5], [cx + dx * 0.3, cz + dz * 0.3], height, y));
          const bx = cx + dx * 0.28;
          const bz = cz + dz * 0.28;
          const bar = new THREE.BoxGeometry(dx === 0 ? 0.5 : 0.06, height + 0.005, dz === 0 ? 0.5 : 0.06);
          bar.translate(bx, y, bz);
          lineGeoms.push(bar);
        }
      }
    } else {
      if (n || s) {
        const lg = new THREE.BoxGeometry(0.06, height + 0.005, TILE_SIZE * (n && s ? 1 : 0.6));
        lg.translate(cx, y, cz);
        lineGeoms.push(lg);
      }
      if (e || w) {
        const lg = new THREE.BoxGeometry(TILE_SIZE * (e && w ? 1 : 0.6), height + 0.005, 0.06);
        lg.translate(cx, y, cz);
        lineGeoms.push(lg);
      }
    }
  }

  // Group by colour to keep draw calls low (streets vs avenues).
  const byColor = new Map();
  for (const { geo, color } of surfaceGeoms) {
    if (!byColor.has(color)) byColor.set(color, []);
    byColor.get(color).push(geo);
  }
  for (const [color, geos] of byColor) {
    const merged = mergeGeometries(geos);
    const mesh = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ color }));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (lineGeoms.length) {
    const merged = mergeGeometries(lineGeoms);
    const mesh = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ color: palette.roadLine, transparent: true, opacity: 0.35 }));
    group.add(mesh);
  }

  return group;
}

/**
 * Road surface for a corner tile: the usual slab, but with the outer corner
 * (the one away from both connecting arms) rounded off.
 * @param {number} cx tile centre x (tiles)
 * @param {number} cz tile centre z (tiles)
 * @param {number[]} da first arm direction [dx, dz]
 * @param {number[]} db second arm direction [dx, dz]
 * @param {number} height slab height
 * @returns {THREE.BufferGeometry}
 */
function cornerSurface(cx, cz, da, db, height) {
  const half = 0.49;
  const r = 0.4;
  const ox = -(da[0] + db[0]); // sign of outer corner on x
  const oz = -(da[1] + db[1]);
  const pts = [];
  // Walk the four corners; replace the outer one with an arc.
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sz] of corners) {
    if (sx === ox && sz === oz) {
      const ax = cx + sx * (half - r);
      const az = cz + sz * (half - r);
      const base = Math.atan2(sz, sx);
      // Arc spans 90 degrees centred on the corner direction, in loop order.
      for (let i = 0; i <= 8; i++) {
        const a = base - Math.PI / 4 + (i / 8) * (Math.PI / 2);
        pts.push([ax + r * Math.cos(a), az + r * Math.sin(a)]);
      }
    } else {
      pts.push([cx + sx * half, cz + sz * half]);
    }
  }
  const shape = new THREE.Shape();
  pts.forEach(([px, pz], i) => (i ? shape.lineTo(px, -pz) : shape.moveTo(px, -pz)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * A thin road-marking box between two points on the road surface.
 * @param {number[]} p0 start [x, z] in tiles
 * @param {number[]} p1 end [x, z] in tiles
 * @param {number} height road slab height
 * @param {number} y vertical centre of the marking
 * @returns {THREE.BufferGeometry}
 */
function lineSegment(p0, p1, height, y) {
  const dx = p1[0] - p0[0];
  const dz = p1[1] - p0[1];
  const len = Math.hypot(dx, dz) + 0.02;
  const g = new THREE.BoxGeometry(0.06, height + 0.005, len);
  g.rotateY(Math.atan2(dx, dz));
  g.translate((p0[0] + p1[0]) / 2, y, (p0[1] + p1[1]) / 2);
  return g;
}

/** Minimal BufferGeometry merge (avoids pulling in three/examples just for this). */
function mergeGeometries(geoms) {
  if (geoms.length === 1) return geoms[0];
  const positions = [];
  const normals = [];
  let indexOffset = 0;
  const indices = [];
  for (const g of geoms) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
    }
    const idx = g.index;
    if (idx) {
      for (let i = 0; i < idx.count; i++) indices.push(idx.getX(i) + indexOffset);
    } else {
      for (let i = 0; i < pos.count; i++) indices.push(i + indexOffset);
    }
    indexOffset += pos.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setIndex(indices);
  return merged;
}
