/**
 * Vehicles.js — instanced rendering for vehicle agents from Traffic.js.
 * One InstancedMesh per vehicle kind keeps draw calls low even with
 * hundreds of vehicles on screen. Each instance also gets a per-instance
 * tint colour (see VehicleBuilder.js for how that stays off the wheels).
 */

import * as THREE from 'three';
import { palette } from '../../data/palette.js';
import { buildCarGeometry, buildVanGeometry } from './Builders/VehicleBuilder.js';

const KIND_SHAPE = {
  commuter: 'car',
  shopper: 'car',
  delivery: 'van',
  collector: 'van',
  trade: 'van',
};

/** Fixed body colour per kind, or null for kinds that vary (see palette.carBody). */
const KIND_FIXED_COLOR = {
  commuter: null,
  shopper: null,
  delivery: palette.vanBody,
  collector: palette.collectorVan,
  trade: palette.roadBorder,
};

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const LANE_OFFSET = 0.22; // keeps left-hand traffic in its own half of the road tile

export class VehicleRenderer {
  constructor(maxPerKind = 320) {
    this.maxPerKind = maxPerKind;
    this.group = new THREE.Group();
    this.meshesByKind = {};

    const geometries = { car: buildCarGeometry(), van: buildVanGeometry() };
    for (const kind of ['commuter', 'shopper', 'delivery', 'collector', 'trade']) {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      const mesh = new THREE.InstancedMesh(geometries[KIND_SHAPE[kind]], mat, maxPerKind);
      mesh.castShadow = true;
      mesh.count = 0;
      this.group.add(mesh);
      this.meshesByKind[kind] = mesh;
    }
  }

  /** @param {Map<string,object>} vehicles from TrafficSystem */
  update(vehicles) {
    const counters = { commuter: 0, shopper: 0, delivery: 0, collector: 0, trade: 0 };
    for (const v of vehicles.values()) {
      const mesh = this.meshesByKind[v.kind];
      if (!mesh) continue;
      const i = counters[v.kind]++;
      if (i >= this.maxPerKind) continue;

      const a = v.path[v.index];
      const b = v.path[v.index + 1] ?? a;
      const [ax, az] = a.split(',').map(Number);
      const [bx, bz] = b.split(',').map(Number);
      let dx = bx - ax;
      let dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      // Left-hand traffic: offset perpendicular to travel direction, to the driver's
      // left — i.e. up(0,1,0) × forward(dx,0,dz) = (dz, 0, -dx) for this right-handed scene.
      const x = ax + 0.5 + (bx - ax) * v.t + dz * LANE_OFFSET;
      const z = az + 0.5 + (bz - az) * v.t + -dx * LANE_OFFSET;
      dummy.position.set(x, 0.055, z);
      const angle = Math.atan2(bx - ax, bz - az);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.setScalar(v.congested ? 0.96 : 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const fixedColor = KIND_FIXED_COLOR[v.kind];
      tint.set(fixedColor ?? palette.carBody[v.colorIndex % palette.carBody.length]);
      mesh.setColorAt(i, tint);
    }
    for (const kind of Object.keys(counters)) {
      const mesh = this.meshesByKind[kind];
      mesh.count = counters[kind];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
