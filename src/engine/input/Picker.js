/**
 * Picker.js — converts a mouse/pointer event into a tile coordinate by
 * raycasting against the tile plane through the renderer's camera.
 */

/**
 * @param {PointerEvent} event
 * @param {HTMLElement} domElement
 * @param {import('../render/Renderer.js').Renderer} renderer
 * @returns {{x:number,z:number,point:import('three').Vector3}|null}
 */
export function pickTileFromEvent(event, domElement, renderer) {
  const rect = domElement.getBoundingClientRect();
  const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  return renderer.pickGroundTile(ndcX, ndcY);
}
