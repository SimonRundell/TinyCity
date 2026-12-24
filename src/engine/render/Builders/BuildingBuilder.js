/**
 * BuildingBuilder.js — procedural low-poly meshes for every building type.
 * Each builder returns a THREE.Group made of boxes, prisms and cylinders
 * using palette colours. Variation comes from a seeded PRNG so a given
 * save always renders the same building the same way.
 */

import * as THREE from 'three';
import { palette, buildingVariants } from '../../../data/palette.js';
import { assetLoader } from '../AssetLoader.js';
import { makeGlowTexture } from '../glowTexture.js';

/** Builds a soft additive-blended "lit window" glow, hidden until Renderer toggles it on at night. */
function buildWindowGlow() {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(palette.windowLit),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.scale.set(0.35, 0.35, 1);
  sprite.position.set(0, 0.35, 0.45);
  sprite.visible = false;
  sprite.userData.isNightGlow = true;
  return sprite;
}

/** Small seeded PRNG (mulberry32) so building variation is deterministic. */
function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const matCache = new Map();
function mat(color) {
  const key = color;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshLambertMaterial({ color }));
  }
  return matCache.get(key);
}

function box(w, h, d, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function roofPrism(w, d, h, color) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const mesh = new THREE.Mesh(geo, mat(color));
  mesh.castShadow = true;
  return mesh;
}

function windows(group, w, h, d, floors, cols, color = palette.windowDay) {
  const windowMat = mat(color);
  windowMat.userData.isWindow = true;
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const wx = -w / 2 + (w / (cols + 1)) * (c + 1);
      const wy = 0.4 + f * (h / floors);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), windowMat);
      win.position.set(wx, wy, d / 2 + 0.01);
      group.add(win);
      const winBack = win.clone();
      winBack.position.z = -d / 2 - 0.01;
      winBack.rotation.y = Math.PI;
      group.add(winBack);
    }
  }
}

/**
 * Builds a procedural building group.
 * @param {string} buildingId
 * @param {number} seed
 * @param {number} level 1+, taller/fancier at higher levels
 * @param {[number,number]} size footprint [w,h] in tiles
 * @returns {THREE.Group}
 */
export function buildBuildingMesh(buildingId, seed, level, size) {
  const rng = makeRng(seed);
  const group = new THREE.Group();
  const [fw, fh] = size;
  const wallColor = buildingVariants.walls[Math.floor(rng() * buildingVariants.walls.length)];
  const roofColor = buildingVariants.roofs[Math.floor(rng() * buildingVariants.roofs.length)];
  const w = fw * 0.86;
  const d = fh * 0.86;

  switch (buildingId) {
    case 'cottage': {
      const glb = assetLoader.get('house', seed);
      if (glb) {
        group.add(glb);
        group.add(buildWindowGlow());
        break;
      }
      // Falls through to the terrace's procedural shape until the GLB loads.
    }
    // eslint-disable-next-line no-fallthrough
    case 'terrace':
    case 'familyHouse':
    case 'bungalow':
    case 'bnb': {
      const glb = assetLoader.get(buildingId, seed);
      if (glb) {
        group.add(glb);
        group.add(buildWindowGlow());
        break;
      }
      const h = 0.8 + level * 0.15;
      const body = box(w, h, d, wallColor);
      body.position.y = h / 2;
      group.add(body);
      const roof = roofPrism(w + 0.1, d + 0.1, 0.5, roofColor);
      roof.position.y = h;
      group.add(roof);
      windows(group, w, h, d, 1, Math.max(1, fw));
      break;
    }
    case 'flats':
    case 'tower':
    case 'penthouseApartments': {
      const floors = buildingId === 'tower' || buildingId === 'penthouseApartments' ? 4 + level : 3 + level;
      const h = floors * 0.55;
      const body = box(w * 0.9, h, d * 0.9, wallColor);
      body.position.y = h / 2;
      group.add(body);
      const cap = box(w * 0.95, 0.2, d * 0.95, roofColor);
      cap.position.y = h + 0.1;
      group.add(cap);
      windows(group, w * 0.9, h, d * 0.9, floors, Math.max(2, fw * 2), palette.windowLit);
      break;
    }
    case 'cornerShop':
    case 'market':
    case 'supermarket':
    case 'cafe':
    case 'fastFoodOutlet':
    case 'restaurant':
    case 'fancyRestaurant':
    case 'villagePub':
    case 'townPub':
    case 'cityPub': {
      const glb = buildingId !== 'market' ? assetLoader.get(buildingId, seed) : null;
      if (glb) {
        group.add(glb);
        break;
      }
      const h = buildingId === 'supermarket' ? 1.0 : 0.9;
      const body = box(w, h, d, wallColor);
      body.position.y = h / 2;
      group.add(body);
      const awning = box(w * 1.05, 0.08, d * 0.3, palette.wallRed);
      awning.position.set(0, h * 0.75, d / 2 + 0.1);
      group.add(awning);
      windows(group, w, h, d, 1, Math.max(1, fw * 2), palette.windowLit);
      break;
    }
    case 'marketStall': {
      const glb = assetLoader.get('marketStall', seed);
      if (glb) {
        group.add(glb);
        break;
      }
      const tableH = 0.32;
      const table = box(w * 0.75, tableH, d * 0.75, palette.wallBrown ?? wallColor);
      table.position.y = tableH / 2;
      group.add(table);
      const canopyColor = palette.wallRed ?? roofColor;
      const canopy = roofPrism(w * 0.95, d * 0.95, 0.35, canopyColor);
      canopy.position.y = 0.75;
      group.add(canopy);
      const poleGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6);
      for (const [px, pz] of [
        [-w * 0.4, -d * 0.4],
        [w * 0.4, -d * 0.4],
        [-w * 0.4, d * 0.4],
        [w * 0.4, d * 0.4],
      ]) {
        const pole = new THREE.Mesh(poleGeo, mat(palette.roofSlate));
        pole.position.set(px, 0.3, pz);
        pole.castShadow = true;
        group.add(pole);
      }
      break;
    }
    case 'workshop':
    case 'office':
    case 'factory':
    case 'shoppingMall':
    case 'largeFactory':
    case 'distributionCentre':
    case 'highriseOffice':
    case 'nightclub':
    case 'motel': {
      const industrialChimney = buildingId === 'factory' || buildingId === 'largeFactory';
      const h = buildingId === 'factory' ? 1.4 : buildingId === 'shoppingMall' ? 1.2 : industrialChimney ? 1.3 : 1.1;
      const body = box(w, h, d, wallColor);
      body.position.y = h / 2;
      group.add(body);
      if (industrialChimney) {
        const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 1.3, 8), mat(palette.roofSlate));
        chimney.position.set(w / 3, h + 0.6, d / 3);
        chimney.castShadow = true;
        group.add(chimney);
      }
      if (buildingId === 'shoppingMall') {
        const awning = box(w * 1.05, 0.08, d * 0.25, palette.wallRed);
        awning.position.set(0, h * 0.7, d / 2 + 0.08);
        group.add(awning);
      }
      const twoFloors = buildingId === 'office' || buildingId === 'shoppingMall' || buildingId === 'highriseOffice';
      windows(group, w, h, d, twoFloors ? 2 : 1, Math.max(1, fw * 2));
      break;
    }
    case 'clinic':
    case 'school':
    case 'smallLibrary':
    case 'townLibrary':
    case 'centralLibrary':
    case 'secondarySchool':
    case 'university':
    case 'citizensAdvice':
    case 'townHall':
    case 'cityHall':
    case 'theatre':
    case 'operaHouse':
    case 'hospital':
    case 'tramStation':
    case 'tubeStation': {
      const h = 0.95;
      const body = box(w, h, d, palette.wallCream);
      body.position.y = h / 2;
      group.add(body);
      const sign = box(0.5, 0.3, 0.05, buildingId === 'clinic' ? palette.wallRed : palette.wallBlue);
      sign.position.set(0, h + 0.2, d / 2);
      group.add(sign);
      windows(group, w, h, d, 1, Math.max(2, fw * 2), palette.windowLit);
      break;
    }
    case 'generator': {
      const glb = assetLoader.get('generator', seed);
      if (glb) {
        group.add(glb);
        break;
      }
      // Small shed with a tall exhaust stack and a yellow power stripe.
      const shed = box(w * 0.8, 0.5, d * 0.7, palette.wallGrey);
      shed.position.y = 0.25;
      group.add(shed);
      const stripe = box(w * 0.82, 0.1, d * 0.72, palette.power);
      stripe.position.y = 0.45;
      group.add(stripe);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 8), mat(palette.roofSlate));
      stack.position.set(w * 0.25, 0.75, -d * 0.15);
      stack.castShadow = true;
      group.add(stack);
      break;
    }
    case 'pumpHouse': {
      const glb = assetLoader.get('pumpHouse', seed);
      if (glb) {
        group.add(glb);
        break;
      }
      // Little brick-blue pump house with a pipe and a water tank on top.
      const body = box(w * 0.75, 0.5, d * 0.75, palette.wallBlue);
      body.position.y = 0.25;
      group.add(body);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), mat(palette.water));
      tank.position.y = 0.65;
      tank.castShadow = true;
      group.add(tank);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6), mat(palette.roofSlate));
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(w * 0.4, 0.2, 0);
      group.add(pipe);
      break;
    }
    case 'waterPlant': {
      // Low works building with two round settling tanks.
      const body = box(w, 0.6, d * 0.45, palette.wallCream);
      body.position.set(0, 0.3, -d * 0.25);
      group.add(body);
      for (let i = 0; i < 2; i++) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14), mat(palette.wallBlue));
        tank.position.set((i - 0.5) * (w * 0.55), 0.15, d * 0.22);
        tank.castShadow = true;
        group.add(tank);
        const surface = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 14), mat(palette.water));
        surface.position.set((i - 0.5) * (w * 0.55), 0.31, d * 0.22);
        group.add(surface);
      }
      break;
    }
    case 'powerPlant': {
      const body = box(w, 1.0, d, palette.wallGrey);
      body.position.y = 0.5;
      group.add(body);
      for (let i = 0; i < 2; i++) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 10), mat(palette.wallGrey));
        tower.position.set((i - 0.5) * (w / 2), 1.3, 0);
        tower.castShadow = true;
        group.add(tower);
      }
      break;
    }
    case 'depot': {
      const body = box(w, 0.8, d, palette.wallSand);
      body.position.y = 0.4;
      group.add(body);
      const door = box(w * 0.5, 0.5, 0.05, palette.roofSlate);
      door.position.set(0, 0.3, d / 2);
      group.add(door);
      break;
    }
    case 'park':
    case 'fountain':
    case 'largePark': {
      if (buildingId === 'park' || buildingId === 'largePark') {
        const glb = assetLoader.get('park', seed);
        if (glb) {
          group.add(glb);
          break;
        }
      }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(w / 2.2, w / 2.2, 0.08, 10), mat(palette.grassDry));
      base.position.y = 0.04;
      group.add(base);
      if (buildingId === 'fountain') {
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.2, 10), mat(palette.water));
        bowl.position.y = 0.15;
        group.add(bowl);
      } else {
        const bush = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), mat(palette.treeLeaf));
        bush.position.y = 0.3;
        group.add(bush);
      }
      break;
    }
    case 'tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.4, 6), mat(palette.treeTrunk));
      trunk.position.y = 0.2;
      trunk.castShadow = true;
      group.add(trunk);
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.55, 7), mat(rng() > 0.5 ? palette.treeLeaf : palette.treeLeafDark));
      leaf.position.y = 0.65;
      leaf.castShadow = true;
      group.add(leaf);
      break;
    }
    case 'statue': {
      // A small stone pedestal with a narrow standing figure on top.
      const pedestal = box(w * 0.5, 0.25, d * 0.5, palette.wallGrey);
      pedestal.position.y = 0.125;
      group.add(pedestal);
      const figure = box(w * 0.18, 0.5, d * 0.18, palette.roofSlate);
      figure.position.y = 0.25 + 0.25;
      group.add(figure);
      break;
    }
    default: {
      const body = box(w, 0.6, d, wallColor);
      body.position.y = 0.3;
      group.add(body);
    }
  }

  return group;
}

/** Builds a simple tree/rock cluster for a nature tile. */
export function buildNatureMesh(seed) {
  const rng = makeRng(seed);
  const group = new THREE.Group();
  if (rng() > 0.25) {
    const glb = assetLoader.get('tree', seed);
    if (glb) {
      glb.rotation.y = rng() * Math.PI * 2;
      group.add(glb);
      return group;
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.35, 6), mat(palette.treeTrunk));
    trunk.position.y = 0.175;
    group.add(trunk);
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 7), mat(rng() > 0.5 ? palette.treeLeaf : palette.treeLeafDark));
    leaf.position.y = 0.55;
    group.add(leaf);
  } else {
    const glb = assetLoader.get('rock', seed);
    if (glb) {
      glb.rotation.y = rng() * Math.PI * 2;
      group.add(glb);
      return group;
    }
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), mat(palette.wallGrey));
    rock.position.y = 0.12;
    rock.rotation.set(rng(), rng(), rng());
    group.add(rock);
  }
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}
