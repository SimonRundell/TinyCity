/**
 * Tools.js — the active tool state machine (road, build, bulldoze,
 * inspect) and the geometry helpers for drag-to-draw roads and ghost
 * preview meshes. Three.js is used here only for the preview visuals.
 */

import * as THREE from 'three';
import { palette } from '../../data/palette.js';
import { buildingsById } from '../../data/buildings.js';

export const TOOLS = {
  ROAD: 'road',
  BUILD: 'build',
  BULLDOZE: 'bulldoze',
  INSPECT: 'inspect',
};

/** Computes an L-shaped line of tile coordinates between two points (drag to draw). */
export function roadLineCells(start, end) {
  const cells = [];
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  if (Math.abs(dx) >= Math.abs(dz)) {
    const stepX = dx >= 0 ? 1 : -1;
    for (let x = start.x; x !== end.x + stepX; x += stepX) cells.push([x, start.z]);
    const stepZ = dz >= 0 ? 1 : -1;
    for (let z = start.z + stepZ; dz !== 0 && z !== end.z + stepZ; z += stepZ) cells.push([end.x, z]);
  } else {
    const stepZ = dz >= 0 ? 1 : -1;
    for (let z = start.z; z !== end.z + stepZ; z += stepZ) cells.push([start.x, z]);
    const stepX = dx >= 0 ? 1 : -1;
    for (let x = start.x + stepX; dx !== 0 && x !== end.x + stepX; x += stepX) cells.push([x, end.z]);
  }
  return cells;
}

const ghostMat = {
  valid: new THREE.MeshBasicMaterial({ color: palette.okGreen, transparent: true, opacity: 0.45 }),
  invalid: new THREE.MeshBasicMaterial({ color: palette.warnRed, transparent: true, opacity: 0.45 }),
};

/** Builds a flat translucent ghost footprint for build/road preview. */
export function buildFootprintGhost(cells, valid) {
  const group = new THREE.Group();
  const mat = valid ? ghostMat.valid : ghostMat.invalid;
  for (const [x, z] of cells) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.96), mat);
    mesh.position.set(x + 0.5, 0.05, z + 0.5);
    group.add(mesh);
  }
  return group;
}

const frontIndicatorMat = new THREE.MeshBasicMaterial({ color: palette.windowLit });

/**
 * Builds a ghost footprint sized for a building's full footprint, anchored
 * at (x,z), with a small bar marking which side will face a road — so a
 * player rotating the pending building with the arrow keys (only possible
 * when no road is touched yet to autodetect from) can see the choice.
 * @param {number} x
 * @param {number} z
 * @param {string} buildingId
 * @param {boolean} valid
 * @param {number} [facing] degrees (0/90/180/270), the side that will face a road
 */
export function buildBuildingGhost(x, z, buildingId, valid, facing = 0) {
  const def = buildingsById[buildingId];
  const [w, h] = def.size;
  const mat = valid ? ghostMat.valid : ghostMat.invalid;
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.1, h * 0.96), mat);
  mesh.position.set(0, 0.05, 0);
  group.add(mesh);
  const front = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.12, 0.12), frontIndicatorMat);
  front.position.set(0, 0.1, h / 2 - 0.1);
  group.add(front);
  group.rotation.y = (facing * Math.PI) / 180;
  group.position.set(x + w / 2, 0, z + h / 2);
  return group;
}
