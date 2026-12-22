/**
 * CameraRig.js — an orbit/pan/zoom camera around a target point on the
 * grid. Supports 90-degree snap rotation with a smooth tween (Q/E) and
 * free orbit while the right mouse button is held.
 */

import * as THREE from 'three';

export class CameraRig {
  /** @param {THREE.PerspectiveCamera} camera */
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3(12, 0, 12);
    this.radius = 28;
    this.minRadius = 8;
    this.maxRadius = 60;
    this.yaw = Math.PI / 4;
    this.pitch = Math.atan(1 / Math.sqrt(2)); // ~35.26 degrees, classic isometric
    this.minPitch = 0.25;
    this.maxPitch = 1.3;
    this.yawTweenTarget = null;
    this.updateCameraPosition();
  }

  orbit(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch + dPitch));
    this.yawTweenTarget = null;
  }

  pan(dx, dz) {
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    this.target.addScaledVector(right, dx);
    this.target.addScaledVector(forward, dz);
  }

  zoom(delta) {
    this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius + delta));
  }

  /** Smoothly rotates 90 degrees (snapped) around the target. */
  snapRotate(direction) {
    const base = this.yawTweenTarget ?? this.yaw;
    this.yawTweenTarget = base + direction * (Math.PI / 2);
  }

  /** Call every frame with delta seconds. */
  update(dt) {
    if (this.yawTweenTarget != null) {
      const diff = this.yawTweenTarget - this.yaw;
      if (Math.abs(diff) < 0.001) {
        this.yaw = this.yawTweenTarget;
        this.yawTweenTarget = null;
      } else {
        this.yaw += diff * Math.min(1, dt * 6);
      }
    }
    this.updateCameraPosition();
  }

  updateCameraPosition() {
    const x = this.target.x + this.radius * Math.cos(this.pitch) * Math.sin(this.yaw);
    const y = this.radius * Math.sin(this.pitch);
    const z = this.target.z + this.radius * Math.cos(this.pitch) * Math.cos(this.yaw);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.target);
  }
}
