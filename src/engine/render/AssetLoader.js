/**
 * AssetLoader.js — loads the hi3d-generated GLB models (tree, car, house)
 * once, normalises each to the game's tile/unit scale, and hands out
 * cheap clones for the procedural builders to drop in instead of their
 * primitive geometry. Geometry and materials are shared across clones;
 * only the clone's own transform differs, matching how buildBuildingMesh
 * and buildNatureMesh already hand back per-instance THREE.Group objects.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Per-model normalisation target: which axis to measure and the final
 * size (in world units) that axis should become. hi3d exports are
 * normalised to a ~1-unit bounding box with no consistent scale between
 * assets, so each one needs its own target to sit right on a tile.
 */
const MODEL_CONFIG = {
  tree: { url: '/models/tree.glb', axis: 'y', target: 0.75 },
  rock: { url: '/models/rock.glb', axis: 'y', target: 0.35 },
  car: { url: '/models/car.glb', axis: 'z', target: 0.5 },
  'car-blue': { url: '/models/car-blue.glb', axis: 'z', target: 0.5 },
  'car-yellow': { url: '/models/car-yellow.glb', axis: 'z', target: 0.5 },
  truck: { url: '/models/truck.glb', axis: 'z', target: 0.6 },
  house: { url: '/models/house.glb', axis: 'x', target: 0.86 },
  'house-beige': { url: '/models/house-beige.glb', axis: 'x', target: 0.86 },
  'house-bluegrey': { url: '/models/house-bluegrey.glb', axis: 'x', target: 0.86 },
  familyHouse: { url: '/models/familyHouse.glb', axis: 'x', target: 1.72 },
  terrace: { url: '/models/terrace.glb', axis: 'x', target: 1.72 },
  cornerShop: { url: '/models/cornerShop.glb', axis: 'x', target: 0.86 },
  marketStall: { url: '/models/marketStall.glb', axis: 'x', target: 0.86 },
  generator: { url: '/models/generator.glb', axis: 'x', target: 0.86 },
  pumpHouse: { url: '/models/pumpHouse.glb', axis: 'x', target: 0.86 },
  supermarket: { url: '/models/supermarket.glb', axis: 'x', target: 1.72 },
  park: { url: '/models/park.glb', axis: 'x', target: 0.86 },
};

/** Base asset name -> every colour variant available for it (base included). */
const VARIANTS = {
  car: ['car', 'car-blue', 'car-yellow'],
  house: ['house', 'house-beige', 'house-bluegrey'],
};

/** Scales, grounds and centres a loaded glTF scene, then wraps it so callers can clone a plain Group. */
function normalize(scene, { axis, target }) {
  scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      // The optimize pass that shrank these GLBs pruned vertex normals as
      // "derivable"; without them every light's diffuse term is zero and
      // the model renders flat black. Rebuild smooth normals from the mesh.
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    }
  });

  const rawSize = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
  const extent = rawSize[axis];
  const scale = extent > 0 ? target / extent : 1;
  scene.scale.setScalar(scale);

  const scaledBox = new THREE.Box3().setFromObject(scene);
  scene.position.x -= (scaledBox.min.x + scaledBox.max.x) / 2;
  scene.position.z -= (scaledBox.min.z + scaledBox.max.z) / 2;
  scene.position.y -= scaledBox.min.y;

  const wrapper = new THREE.Group();
  wrapper.add(scene);
  return wrapper;
}

class AssetLoader {
  constructor() {
    this.loader = new GLTFLoader();
    this.templates = new Map();
    this.jobs = new Map(); // name -> in-flight load Promise, shared across callers
  }

  /**
   * Starts loading every configured model. Safe to call many times (e.g. once
   * per Renderer instance, since React StrictMode mounts effects twice in
   * dev) — each call gets its own `onModelReady` notified exactly once per
   * model, whether that model was already cached, already loading, or
   * starting fresh here.
   * @param {(name: string) => void} [onModelReady]
   */
  preload(onModelReady) {
    for (const [name, cfg] of Object.entries(MODEL_CONFIG)) {
      if (!this.jobs.has(name)) {
        const job = this.loader
          .loadAsync(cfg.url)
          .then((gltf) => {
            this.templates.set(name, normalize(gltf.scene, cfg));
          })
          .catch((err) => {
            console.warn(`AssetLoader: failed to load "${name}" from ${cfg.url}`, err);
          });
        this.jobs.set(name, job);
      }
      this.jobs.get(name).then(() => {
        if (this.templates.has(name)) onModelReady?.(name);
      });
    }
  }

  /** @param {string} name @returns {boolean} */
  has(name) {
    return this.templates.has(name);
  }

  /**
   * Resolves a base asset name to one of its loaded colour variants,
   * deterministic per seed so a given building/vehicle always renders the
   * same variant. Falls back to `name` itself if it has no registered
   * variants, or none of them have loaded yet.
   * @param {string} name @param {number} [seed] @returns {string}
   */
  variantName(name, seed = 0) {
    const variants = VARIANTS[name];
    if (!variants) return name;
    const loaded = variants.filter((v) => this.templates.has(v));
    if (!loaded.length) return name;
    return loaded[Math.abs(seed) % loaded.length];
  }

  /** @param {string} name @param {number} [seed] picks a deterministic colour variant, see variantName() @returns {THREE.Group|null} a fresh clone, ready to position/rotate like a procedural Group. */
  get(name, seed = 0) {
    const template = this.templates.get(this.variantName(name, seed));
    return template ? template.clone(true) : null;
  }

  /**
   * Flattens a model's single mesh into one world-space BufferGeometry plus
   * its material, for use as InstancedMesh geometry (vehicles). Returns
   * null if the model isn't loaded or has no mesh.
   * @param {string} name
   */
  getBakedGeometry(name) {
    const template = this.templates.get(name);
    if (!template) return null;
    template.updateWorldMatrix(true, true);
    let found = null;
    template.traverse((o) => {
      if (!found && o.isMesh) found = o;
    });
    if (!found) return null;
    const geometry = found.geometry.clone();
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    geometry.applyMatrix4(found.matrixWorld);
    // Cloned like the geometry, not shared: a car/truck's colour variants
    // each finish loading independently, re-triggering VehicleRenderer's
    // upgradeCar()/upgradeTruck() for every kind every time one arrives.
    // Sharing the template's material meant an earlier call's mesh got its
    // material disposed out from under it by a later one, leaving it with
    // no shader program — rendering as a flat dark silhouette.
    return { geometry, material: found.material.clone() };
  }
}

export const assetLoader = new AssetLoader();
