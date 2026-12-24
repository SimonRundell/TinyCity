/**
 * Renderer.js — owns the three.js scene, camera, lights, ground slab and
 * keeps the visible city in sync with the Game's world data. The engine's
 * simulation never imports this file; this file reads the engine.
 */

import * as THREE from 'three';
import { palette } from '../../data/palette.js';
import { CameraRig } from './CameraRig.js';
import { buildBuildingMesh, buildNatureMesh } from './Builders/BuildingBuilder.js';
import { buildRoadMesh } from './RoadMesh.js';
import { VehicleRenderer } from './Vehicles.js';
import { assetLoader } from './AssetLoader.js';
import { EffectsSystem } from './Effects.js';
import { skyColourAt, sunIntensityAt, isNightAt } from './Sky.js';
import { TILE_NATURE } from '../World.js';
import { buildingsById } from '../../data/buildings.js';

const QUALITY_PRESETS = {
  low: { shadowMapSize: 512, pixelRatio: 1, shadows: false, vehicleCap: 60 },
  medium: { shadowMapSize: 1024, pixelRatio: Math.min(1.5, window.devicePixelRatio || 1), shadows: true, vehicleCap: 150 },
  high: { shadowMapSize: 2048, pixelRatio: window.devicePixelRatio || 1, shadows: true, vehicleCap: 300 },
};

export class Renderer {
  /** @param {HTMLElement} container */
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.webgl = new THREE.WebGLRenderer({ antialias: true });
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.webgl.domElement);

    this.cameraRig = new CameraRig(this.camera);
    this.quality = 'medium';
    this.timeScale = { dayFraction: 0 };
    this.isNight = false;

    this.buildingMeshes = new Map(); // buildingId -> Group
    this.natureMeshes = new Map(); // tileKey -> Group
    this.roadGroup = null;
    this.lastRoadsVersion = -1;
    this.worldSize = 48; // corrected to the real value on the first syncWorld anyway

    this.setupLights();
    this.setupGround();
    this.vehicleRenderer = new VehicleRenderer();
    this.scene.add(this.vehicleRenderer.group);
    this.effects = new EffectsSystem(this.scene);

    this.ghost = null;
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.overlayMode = 'none';
    this.overlayGroup = new THREE.Group();
    this.scene.add(this.overlayGroup);
    this.overlayShapeGeos = {
      good: new THREE.CircleGeometry(0.22, 16),
      warn: new THREE.ConeGeometry(0.22, 0.3, 3),
      bad: new THREE.PlaneGeometry(0.34, 0.34),
    };

    this.resize();
    window.addEventListener('resize', () => this.resize());

    // GLB models (tree/car/house) land some time after the first frame;
    // whatever was already built procedurally gets torn down and rebuilt
    // the next time syncWorld runs so it picks up the real asset.
    assetLoader.preload((name) => this.onAssetReady(name));
  }

  /** Rebuilds already-placed meshes that should now use a freshly-loaded GLB. @param {string} name e.g. 'tree', 'house', 'house-beige', 'car-blue' */
  onAssetReady(name) {
    // React StrictMode mounts this effect twice in dev, so a discarded
    // Renderer from the throwaway first pass can still be sitting around
    // when its asset-load callbacks eventually fire, minutes into a real
    // session — this is a stale instance, not the live one, so it must no-op.
    if (this.disposed) return;
    const base = name.split('-')[0]; // colour variants (house-beige, car-blue, ...) rebuild the same things as their base asset
    if (base === 'tree' || base === 'rock') {
      for (const [key, mesh] of this.natureMeshes) {
        this.scene.remove(mesh);
        this.natureMeshes.delete(key);
      }
    } else if (base === 'car') {
      this.vehicleRenderer.upgradeCar();
    } else if (base === 'truck') {
      this.vehicleRenderer.upgradeTruck();
    } else {
      const buildingId = base === 'house' ? 'cottage' : base;
      for (const [id, mesh] of this.buildingMeshes) {
        if (mesh.userData.buildingId !== buildingId) continue;
        this.scene.remove(mesh);
        this.buildingMeshes.delete(id);
      }
    }
  }

  setQuality(quality) {
    this.quality = quality;
    const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.medium;
    this.webgl.shadowMap.enabled = preset.shadows;
    this.sun.castShadow = preset.shadows;
    this.sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    this.webgl.setPixelRatio(preset.pixelRatio);
  }

  setupLights() {
    this.ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(this.ambient);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.0);
    this.sun.position.set(10, 18, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    // Sized for the 48x48 starting grid (see .config.json's gridStart) —
    // widen this again if the grid ever grows further.
    this.sun.shadow.camera.left = -40;
    this.sun.shadow.camera.right = 40;
    this.sun.shadow.camera.top = 40;
    this.sun.shadow.camera.bottom = -40;
    this.sun.shadow.camera.far = 100;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
  }

  setupGround() {
    this.groundGroup = new THREE.Group();
    this.scene.add(this.groundGroup);
    this.buildGround(this.worldSize);
  }

  buildGround(size) {
    while (this.groundGroup.children.length) this.groundGroup.remove(this.groundGroup.children[0]);
    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(size, 0.4, size),
      new THREE.MeshLambertMaterial({ color: palette.grass })
    );
    grass.position.set(size / 2, -0.2, size / 2);
    grass.receiveShadow = true;
    this.groundGroup.add(grass);

    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(size + 0.6, 1.0, size + 0.6),
      new THREE.MeshLambertMaterial({ color: palette.soil })
    );
    soil.position.set(size / 2, -0.9, size / 2);
    this.groundGroup.add(soil);

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(size + 1.1, 0.3, size + 1.1),
      new THREE.MeshLambertMaterial({ color: palette.stoneBase })
    );
    base.position.set(size / 2, -1.55, size / 2);
    this.groundGroup.add(base);

    this.cameraRig.target.set(size / 2, 0, size / 2);
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.webgl.setSize(w, h);
  }

  /** @param {{x:number,z:number}} ndc normalized device coords in [-1,1] */
  pickGroundTile(ndcX, ndcY) {
    this.raycaster.setFromCamera({ x: ndcX, y: ndcY }, this.camera);
    const point = new THREE.Vector3();
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, point);
    if (!hit) return null;
    return { x: Math.floor(point.x), z: Math.floor(point.z), point };
  }

  /** Projects a world position to pixel coordinates within the canvas, or null if behind the camera. */
  worldToScreen(x, y, z) {
    const vec = new THREE.Vector3(x, y, z).project(this.camera);
    if (vec.z > 1) return null;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return { x: ((vec.x + 1) / 2) * w, y: ((1 - vec.y) / 2) * h };
  }

  setGhost(mesh) {
    if (this.ghost) this.scene.remove(this.ghost);
    this.ghost = mesh;
    if (mesh) this.scene.add(mesh);
  }

  setOverlayMode(mode) {
    this.overlayMode = mode;
  }

  /** Rebuilds the overlay indicators above buildings/roads. Cheap: grid is small. */
  updateOverlay(game) {
    while (this.overlayGroup.children.length) this.overlayGroup.remove(this.overlayGroup.children[0]);
    if (this.overlayMode === 'none') return;

    const addIndicator = (x, z, severity, color) => {
      const geo = this.overlayShapeGeos[severity];
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      mesh.position.set(x, 1.6, z);
      mesh.rotation.x = severity === 'warn' ? 0 : -Math.PI / 2;
      this.overlayGroup.add(mesh);
    };

    if (this.overlayMode === 'traffic') {
      const graph = game.trafficSystem.graph;
      for (const [key, load] of graph.edgeLoad) {
        const [a, b] = key.split('|');
        const cap = Math.min(graph.capacity(a), graph.capacity(b));
        if (load <= cap) continue;
        const [ax, az] = a.split(',').map(Number);
        const [bx, bz] = b.split(',').map(Number);
        addIndicator(ax + 0.5 + (bx - ax) * 0.5, az + 0.5 + (bz - az) * 0.5, 'bad', palette.warnRed);
      }
    } else {
      for (const b of game.world.buildings.values()) {
        const def = buildingsById[b.buildingId];
        const cx = b.x + b.w / 2;
        const cz = b.z + b.h / 2;
        if (this.overlayMode === 'happiness' && def.category === 'housing') {
          const happiness = b.tenantIds
            .map((id) => game.tenantSystem.tenants.get(id)?.happiness)
            .filter((h) => h != null);
          if (!happiness.length) continue;
          const avg = happiness.reduce((s, h) => s + h, 0) / happiness.length;
          if (avg >= 60) addIndicator(cx, cz, 'good', palette.okGreen);
          else if (avg >= 35) addIndicator(cx, cz, 'warn', 0xe0a53c);
          else addIndicator(cx, cz, 'bad', palette.warnRed);
        }
        if (this.overlayMode === 'power' || this.overlayMode === 'water') {
          const kind = this.overlayMode;
          if (def.supplies === kind) {
            // Plants: green when comfortable, amber near capacity, red when offline or full.
            if (!b.online) addIndicator(cx, cz, 'bad', palette.warnRed);
            else if (b.load >= b.supply) addIndicator(cx, cz, 'bad', palette.warnRed);
            else if (b.load >= b.supply * 0.8) addIndicator(cx, cz, 'warn', 0xe0a53c);
            else addIndicator(cx, cz, 'good', palette.okGreen);
          } else if (def[kind] > 0) {
            const ok = kind === 'power' ? b.powered : b.watered;
            addIndicator(cx, cz, ok ? 'good' : 'bad', ok ? palette.okGreen : palette.warnRed);
          }
        }
        if (this.overlayMode === 'noise' && def.happiness < 0) {
          addIndicator(cx, cz, 'warn', palette.noise);
        }
      }
    }
  }

  /** Syncs three.js meshes with the current world + game state. Cheap diff, not full rebuild. */
  syncWorld(game) {
    const world = game.world;
    if (world.size !== this.worldSize) {
      this.worldSize = world.size;
      this.buildGround(world.size);
    }

    if (world.roadsVersion !== this.lastRoadsVersion) {
      this.lastRoadsVersion = world.roadsVersion;
      if (this.roadGroup) this.scene.remove(this.roadGroup);
      this.roadGroup = buildRoadMesh(world);
      this.scene.add(this.roadGroup);
    }

    // Nature tiles (added once at world creation, removed when cleared).
    for (const [key, tile] of world.tiles) {
      if (tile.type !== TILE_NATURE) continue;
      if (!this.natureMeshes.has(key)) {
        const [x, z] = key.split(',').map(Number);
        const mesh = buildNatureMesh(tile.natureSeed || 0);
        mesh.position.set(x + 0.5, 0, z + 0.5);
        this.scene.add(mesh);
        this.natureMeshes.set(key, mesh);
      }
    }
    for (const [key, mesh] of this.natureMeshes) {
      const tile = world.tiles.get(key);
      if (!tile || tile.type !== TILE_NATURE) {
        this.scene.remove(mesh);
        this.natureMeshes.delete(key);
      }
    }

    // Buildings.
    for (const [id, b] of world.buildings) {
      if (!this.buildingMeshes.has(id)) {
        const mesh = buildBuildingMesh(b.buildingId, b.seed, b.level, [b.w, b.h]);
        mesh.userData.buildingId = b.buildingId;
        mesh.position.set(b.x + b.w / 2, 0, b.z + b.h / 2);
        this.scene.add(mesh);
        this.buildingMeshes.set(id, mesh);
      }
      // Re-synced every pass (cheap) so a building that gets a road later
      // (recomputeConnectivity) turns to face it without needing a rebuild.
      this.buildingMeshes.get(id).rotation.y = ((b.facing || 0) * Math.PI) / 180;
    }
    for (const [id, mesh] of this.buildingMeshes) {
      if (!world.buildings.has(id)) {
        this.scene.remove(mesh);
        this.buildingMeshes.delete(id);
      }
    }

    this.vehicleRenderer.update(game.trafficSystem.vehicles, this.isNight);
  }

  /** @param {number} dayFraction 0..1, where this sits within the current game day. */
  updateSky(dayFraction) {
    const colour = skyColourAt(dayFraction);
    this.scene.background = colour;
    this.scene.fog = new THREE.Fog(colour.getHex(), 30, 55);
    this.sun.intensity = sunIntensityAt(dayFraction);
    this.ambient.intensity = isNightAt(dayFraction) ? 0.35 : 0.6;
    const night = isNightAt(dayFraction);
    this.isNight = night;
    for (const mesh of this.buildingMeshes.values()) {
      mesh.traverse((o) => {
        if (o.isMesh && o.material?.userData?.isWindow) {
          o.material.color.set(night ? palette.windowLit : palette.windowDay);
        }
        if (o.isSprite && o.userData.isNightGlow) {
          o.visible = night;
        }
      });
    }
  }

  update(dt, game) {
    this.cameraRig.update(dt);
    this.effects.update(dt);
    this.syncWorld(game);
    this.updateOverlay(game);
    this.webgl.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.webgl.dispose();
    if (this.webgl.domElement.parentNode) {
      this.webgl.domElement.parentNode.removeChild(this.webgl.domElement);
    }
  }
}
