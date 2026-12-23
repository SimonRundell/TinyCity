/**
 * VehicleBuilder.js — procedural low-poly car and van shapes: a chassis,
 * a raised cabin, and four wheels, merged into one BufferGeometry per
 * vehicle kind so each kind still draws as a single InstancedMesh.
 *
 * Every vertex carries a baked colour (white for bodywork, near-black for
 * wheels). Combined with MeshLambertMaterial's `vertexColors` and
 * InstancedMesh's per-instance colour, three.js multiplies the two
 * together in its shader — so tinting an instance (to vary car colour)
 * paints the bodywork but leaves the wheels dark, without needing a
 * second draw call per vehicle.
 */

import * as THREE from 'three';
import { assetLoader } from '../AssetLoader.js';

const WHITE = new THREE.Color(0xffffff);
const WHEEL_COLOUR = new THREE.Color(0x1b1c20);
const GLASS_COLOUR = new THREE.Color(0x2b3542);

function box(w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(x, y, z);
  return geo;
}

/** A wheel cylinder with its axis along the local X axis. */
function wheel(radius, width, x, y, z) {
  const geo = new THREE.CylinderGeometry(radius, radius, width, 8);
  geo.rotateZ(Math.PI / 2);
  geo.translate(x, y, z);
  return geo;
}

/** Merges {geometry, color} parts into one BufferGeometry with a baked vertex colour attribute. */
function mergeColoured(parts) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  let indexOffset = 0;
  for (const { geometry, color } of parts) {
    const pos = geometry.attributes.position;
    const norm = geometry.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
      colors.push(color.r, color.g, color.b);
    }
    const idx = geometry.index;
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
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  merged.setIndex(indices);
  return merged;
}

/** A small saloon car: chassis + a narrower greenhouse cabin + four wheels. Local +Z is "forward". */
export function buildCarGeometry() {
  const length = 0.46;
  const width = 0.24;
  const chassisH = 0.1;
  const cabinH = 0.1;
  const wheelR = 0.055;
  const wheelW = 0.05;
  const wx = width / 2 - 0.01;
  const wz = length / 2 - wheelR - 0.03;

  return mergeColoured([
    { geometry: box(width, chassisH, length, 0, chassisH / 2, 0), color: WHITE },
    { geometry: box(width * 0.74, cabinH, length * 0.52, 0, chassisH + cabinH / 2, -length * 0.03), color: WHITE },
    { geometry: box(width * 0.7, cabinH * 0.55, length * 0.12, 0, chassisH + cabinH * 0.72, length * 0.2), color: GLASS_COLOUR },
    { geometry: wheel(wheelR, wheelW, -wx, wheelR, wz), color: WHEEL_COLOUR },
    { geometry: wheel(wheelR, wheelW, wx, wheelR, wz), color: WHEEL_COLOUR },
    { geometry: wheel(wheelR, wheelW, -wx, wheelR, -wz), color: WHEEL_COLOUR },
    { geometry: wheel(wheelR, wheelW, wx, wheelR, -wz), color: WHEEL_COLOUR },
  ]);
}

/**
 * hi3d's reconstructed mesh orientation doesn't line up with the game's
 * "local +Z is forward" convention; rotate it into place once here rather
 * than fighting it per-instance. Tweak after a visual check in-game.
 */
const CAR_GLB_ROTATION_Y = 0;

/**
 * Bakes a loaded car GLB variant into instancing-ready {geometry, material},
 * or null if that variant hasn't loaded (or failed to load) yet.
 * @param {string} [variant] one of the names registered in AssetLoader's
 *   car VARIANTS list (see Vehicles.js — each vehicle *kind* gets a fixed
 *   variant, since cars are instanced per kind rather than per vehicle).
 */
export function buildCarGLB(variant = 'car') {
  const baked = assetLoader.getBakedGeometry(variant);
  if (!baked) return null;
  if (CAR_GLB_ROTATION_Y) {
    baked.geometry.rotateY(CAR_GLB_ROTATION_Y);
  }
  return baked;
}

/** Same deal as CAR_GLB_ROTATION_Y, but for the truck/van GLB. */
const TRUCK_GLB_ROTATION_Y = 0;

/** Bakes the loaded truck.glb into instancing-ready {geometry, material}, or null if it hasn't loaded yet. */
export function buildTruckGLB() {
  const baked = assetLoader.getBakedGeometry('truck');
  if (!baked) return null;
  if (TRUCK_GLB_ROTATION_Y) {
    baked.geometry.rotateY(TRUCK_GLB_ROTATION_Y);
  }
  return baked;
}

/** A flat glow plane lying on the ground ahead of a vehicle's front bumper, for a headlight cone at night. */
export function buildHeadlightGeometry() {
  const width = 0.3;
  const length = 0.6;
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(Math.PI / 2); // lie flat, local +Y (length) becomes +Z (forward)
  geo.translate(0, 0.01, length / 2 + 0.2);
  return geo;
}

/** A boxier delivery/collector van: taller single cargo box, no separate cabin step. */
export function buildVanGeometry() {
  const length = 0.5;
  const width = 0.26;
  const bodyH = 0.2;
  const cabH = 0.08;
  const wheelR = 0.06;
  const wheelW = 0.05;
  const wx = width / 2 - 0.01;
  const wz = length / 2 - wheelR - 0.03;

  return mergeColoured([
    { geometry: box(width, bodyH, length * 0.68, 0, bodyH / 2, -length * 0.14), color: WHITE },
    { geometry: box(width * 0.96, bodyH + cabH, length * 0.3, 0, (bodyH + cabH) / 2, length * 0.34), color: WHITE },
    { geometry: box(width * 0.8, cabH * 0.6, 0.03, 0, bodyH + cabH * 0.5, length * 0.46), color: GLASS_COLOUR },
    { geometry: wheel(wheelR, wheelW, -wx, wheelR, wz), color: WHEEL_COLOUR },
    { geometry: wheel(wheelR, wheelW, wx, wheelR, wz), color: WHEEL_COLOUR },
    { geometry: wheel(wheelR, wheelW, -wx, wheelR, -wz), color: WHEEL_COLOUR },
    { geometry: wheel(wheelR, wheelW, wx, wheelR, -wz), color: WHEEL_COLOUR },
  ]);
}
