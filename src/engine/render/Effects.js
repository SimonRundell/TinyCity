/**
 * Effects.js — short-lived particle bursts for placement dust, bulldoze
 * crumble and goal confetti. Pooled plain objects, no per-frame allocation
 * once warmed up.
 */

import * as THREE from 'three';
import { palette } from '../../data/palette.js';

const GRAVITY = -2.2;

export class EffectsSystem {
  constructor(scene, reducedMotion = false) {
    this.scene = scene;
    this.reducedMotion = reducedMotion;
    this.particles = [];
    const geo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    this.pool = [];
    for (let i = 0; i < 200; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push(mesh);
    }
    this.freeIndex = 0;
  }

  setReducedMotion(v) {
    this.reducedMotion = v;
  }

  burst(x, z, color, count = 10, upward = 1.2) {
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const mesh = this.pool[this.freeIndex];
      this.freeIndex = (this.freeIndex + 1) % this.pool.length;
      mesh.visible = true;
      mesh.material.color.set(color);
      mesh.position.set(x + (Math.random() - 0.5) * 0.3, 0.1, z + (Math.random() - 0.5) * 0.3);
      const vx = (Math.random() - 0.5) * 1.4;
      const vz = (Math.random() - 0.5) * 1.4;
      const vy = Math.random() * upward + 0.6;
      const life = 0.5 + Math.random() * 0.4;
      this.particles.push({ mesh, vx, vy, vz, life, age: 0 });
    }
  }

  dustAt(x, z) {
    this.burst(x, z, palette.stoneBase, 8, 0.8);
  }

  crumbleAt(x, z) {
    this.burst(x, z, palette.roofBrown, 14, 1.0);
  }

  confettiAt(x, z) {
    const colors = [palette.coinGold, palette.okGreen, palette.wallBlue, palette.wallRed];
    for (const c of colors) this.burst(x, z, c, 8, 1.8);
  }

  update(dt) {
    if (this.reducedMotion) return;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        p.mesh.visible = false;
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += GRAVITY * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const s = 1 - p.age / p.life;
      p.mesh.scale.setScalar(Math.max(0.05, s));
    }
  }
}
