/**
 * Sky.js — day/night colour, fog and light intensity as a function of the
 * current time of day (0..1, 0 = dawn). Pure math, used by Renderer.js.
 */

import * as THREE from 'three';
import { palette } from '../../data/palette.js';

const skyDay = new THREE.Color(palette.skyDay);
const skyDusk = new THREE.Color(palette.skyDusk);
const skyNight = new THREE.Color(palette.skyNight);

/** @param {number} t time of day, 0..1 (0 = dawn, 0.5 = dusk start, 1 = next dawn). */
export function skyColourAt(t) {
  const c = new THREE.Color();
  if (t < 0.45) {
    c.copy(skyDay);
  } else if (t < 0.55) {
    c.copy(skyDay).lerp(skyDusk, (t - 0.45) / 0.1);
  } else if (t < 0.7) {
    c.copy(skyDusk).lerp(skyNight, (t - 0.55) / 0.15);
  } else if (t < 0.9) {
    c.copy(skyNight);
  } else {
    c.copy(skyNight).lerp(skyDay, (t - 0.9) / 0.1);
  }
  return c;
}

/** @returns {number} directional light intensity, dimmer at night. */
export function sunIntensityAt(t) {
  if (t > 0.65 && t < 0.92) return 0.08;
  if (t > 0.55) return 0.3;
  if (t < 0.1) return 0.5;
  return 1.0;
}

/** @returns {boolean} true when windows and street lamps should be lit. */
export function isNightAt(t) {
  return t > 0.55 || t < 0.08;
}
