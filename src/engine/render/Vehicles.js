/**
 * Vehicles.js — instanced rendering for vehicle agents from Traffic.js.
 * One InstancedMesh per vehicle kind keeps draw calls low even with
 * hundreds of vehicles on screen. Each instance also gets a per-instance
 * tint colour (see VehicleBuilder.js for how that stays off the wheels).
 */

import * as THREE from 'three';
import { palette } from '../../data/palette.js';
import { buildCarGeometry, buildVanGeometry, buildCarGLB, buildTruckGLB, buildHeadlightGeometry } from './Builders/VehicleBuilder.js';
import { makeGlowTexture } from './glowTexture.js';

const HEADLIGHT_COLOR = 0xfff2c2;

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
const headlightDummy = new THREE.Object3D();
const tint = new THREE.Color();
const WHITE = new THREE.Color(0xffffff);
const LANE_OFFSET = 0.22; // keeps left-hand traffic in its own half of the road tile
const MAX_HEADLIGHTS = 320;

export class VehicleRenderer {
  constructor(maxPerKind = 320) {
    this.maxPerKind = maxPerKind;
    this.group = new THREE.Group();
    this.meshesByKind = {};
    // Kinds whose mesh is the hi3d GLB: its baked texture already *is* the
    // paint job, so instance tinting is skipped for them (see update()) —
    // multiplying a tint over a dark, detailed texture just muddies it.
    this.glbShapedKinds = new Set();
    // kind -> the car variant currently applied, so upgradeCar() can skip
    // re-upgrading a kind that's already on the right variant (see there).
    this.appliedVariant = {};
    this.truckUpgraded = false;

    const geometries = { car: buildCarGeometry(), van: buildVanGeometry() };
    for (const kind of ['commuter', 'shopper', 'delivery', 'collector', 'trade']) {
      const mesh = this._makeMesh(geometries[KIND_SHAPE[kind]]);
      this.group.add(mesh);
      this.meshesByKind[kind] = mesh;
    }

    // One shared, additive-blended glow plane per vehicle, shown at night
    // only — much cheaper than a real light per car.
    this.headlightMesh = new THREE.InstancedMesh(
      buildHeadlightGeometry(),
      new THREE.MeshBasicMaterial({
        map: makeGlowTexture(HEADLIGHT_COLOR),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        // The glow plane sits just 0.01 above the road, so a plain depth
        // test flickers it against the coplanar road surface. Keep depth
        // testing on (so buildings still occlude it) and use a polygon
        // offset to win the fight with the road instead of disabling the
        // test outright.
        depthTest: true,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        side: THREE.DoubleSide,
      }),
      MAX_HEADLIGHTS,
    );
    this.headlightMesh.renderOrder = 10;
    this.headlightMesh.count = 0;
    this.headlightMesh.visible = false;
    this.group.add(this.headlightMesh);

    // The car/truck GLBs usually haven't finished loading when the renderer
    // is first built; if they already have (e.g. a hot reload), use them
    // immediately.
    this.upgradeCar();
    this.upgradeTruck();
  }

  /** @param {THREE.BufferGeometry} geometry @param {THREE.Material} [material] */
  _makeMesh(geometry, material) {
    const mat = material ?? new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.InstancedMesh(geometry, mat, this.maxPerKind);
    mesh.castShadow = true;
    mesh.count = 0;
    return mesh;
  }

  /**
   * Swaps the commuter/shopper ("car" shape) meshes over to the hi3d GLB
   * once each variant has loaded. Cars are instanced per vehicle *kind*
   * rather than per vehicle, so true per-instance recolouring isn't
   * possible here — instead each kind gets its own fixed colour variant,
   * which at least tells commuters and shoppers apart on the road.
   */
  upgradeCar() {
    const variantByKind = { commuter: 'car', shopper: 'car-blue' };
    for (const kind of ['commuter', 'shopper']) {
      const variant = variantByKind[kind];
      // Three separate colour variant files each finish loading
      // independently and each re-call upgradeCar() for *every* kind, not
      // just the one whose file just arrived — skip a kind that's already
      // on this exact variant so a mesh already in use is never
      // needlessly disposed-and-rebuilt (each rebuild clones a fresh
      // material, so this was previously just wasteful; this guard closes
      // it off entirely rather than relying on that alone).
      if (this.appliedVariant[kind] === variant) continue;
      const baked = buildCarGLB(variant);
      if (!baked) continue; // this variant hasn't loaded yet; upgradeCar() runs again when it does
      const old = this.meshesByKind[kind];
      this.group.remove(old);
      old.geometry.dispose();
      old.material.dispose();
      const mesh = this._makeMesh(baked.geometry, baked.material);
      this.group.add(mesh);
      this.meshesByKind[kind] = mesh;
      this.glbShapedKinds.add(kind);
      this.appliedVariant[kind] = variant;
    }
  }

  /** Swaps the delivery/collector/trade ("van" shape) meshes over to the hi3d truck GLB once it has loaded. */
  upgradeTruck() {
    if (this.truckUpgraded) return; // only one truck variant exists; nothing to re-upgrade to
    const baked = buildTruckGLB();
    if (!baked) return;
    for (const kind of ['delivery', 'collector', 'trade']) {
      const old = this.meshesByKind[kind];
      this.group.remove(old);
      old.geometry.dispose();
      old.material.dispose();
      const mesh = this._makeMesh(baked.geometry, baked.material);
      this.group.add(mesh);
      this.meshesByKind[kind] = mesh;
      this.glbShapedKinds.add(kind);
    }
    this.truckUpgraded = true;
  }

  /** @param {Map<string,object>} vehicles from TrafficSystem @param {boolean} [isNight] */
  update(vehicles, isNight = false) {
    const counters = { commuter: 0, shopper: 0, delivery: 0, collector: 0, trade: 0 };
    let headlightCount = 0;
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

      if (this.glbShapedKinds.has(v.kind)) {
        mesh.setColorAt(i, WHITE);
      } else {
        const fixedColor = KIND_FIXED_COLOR[v.kind];
        tint.set(fixedColor ?? palette.carBody[v.colorIndex % palette.carBody.length]);
        mesh.setColorAt(i, tint);
      }

      if (isNight && headlightCount < MAX_HEADLIGHTS) {
        headlightDummy.position.set(x, 0, z);
        headlightDummy.rotation.set(0, angle, 0);
        headlightDummy.updateMatrix();
        this.headlightMesh.setMatrixAt(headlightCount++, headlightDummy.matrix);
      }
    }
    for (const kind of Object.keys(counters)) {
      const mesh = this.meshesByKind[kind];
      mesh.count = counters[kind];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.headlightMesh.visible = isNight;
    this.headlightMesh.count = headlightCount;
    this.headlightMesh.instanceMatrix.needsUpdate = true;
  }
}
