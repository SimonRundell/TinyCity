/**
 * Loop.js — drives the render loop with requestAnimationFrame. The
 * simulation itself advances on a fixed tick accumulator inside
 * Game.update(); this file just supplies real delta time each frame.
 */

export class Loop {
  /**
   * @param {import('./Game.js').Game} game
   * @param {import('./render/Renderer.js').Renderer} renderer
   * @param {(dayFraction:number)=>void} onDayFraction
   */
  constructor(game, renderer, onDayFraction) {
    this.game = game;
    this.renderer = renderer;
    this.onDayFraction = onDayFraction;
    this.running = false;
    this.lastTime = 0;
    this._frame = this.frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this._frame);
  }

  stop() {
    this.running = false;
  }

  frame(now) {
    if (!this.running) return;
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.lastDt = dt;

    this.game.update(dt);

    const ticksPerGameDay = this.game.config.ticksPerGameDay;
    const dayFraction = this.game.tickAccum / ticksPerGameDay;
    this.onDayFraction?.(dayFraction);
    this.renderer.updateSky(dayFraction);
    this.renderer.update(dt, this.game);

    requestAnimationFrame(this._frame);
  }
}
