/**
 * glowTexture.js — small radial-gradient canvas textures for additive glow
 * effects (headlight cones, lit windows). Cached per colour so repeated
 * calls (once per instanced mesh / sprite type) share one GPU texture.
 */

import * as THREE from 'three';

const cache = new Map();
const tmpColor = new THREE.Color();

/** @param {number} colorHex @returns {THREE.CanvasTexture} a soft white-centre falloff tinted to colorHex. */
export function makeGlowTexture(colorHex) {
  if (cache.has(colorHex)) return cache.get(colorHex);
  tmpColor.set(colorHex);
  const r = Math.round(tmpColor.r * 255);
  const g = Math.round(tmpColor.g * 255);
  const b = Math.round(tmpColor.b * 255);

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `rgba(${r},${g},${b},0.9)`);
  gradient.addColorStop(0.5, `rgba(${r},${g},${b},0.35)`);
  gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  cache.set(colorHex, texture);
  return texture;
}
