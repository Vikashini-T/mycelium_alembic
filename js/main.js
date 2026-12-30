import { Renderer } from './renderer.js';

/**
 * Core application bootstrap and frame loop for Mycelium Alembic.
 */
class MyceliumAlembic {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.statusEl = document.getElementById('hud-status');
    this.statusTextEl = this.statusEl?.querySelector('.status-text');

    this.renderer = new Renderer(this.canvas);
    this.isInitialized = false;
    this.isRunning = false;
    this.lastTimestamp = 0;
    this.rafId = null;

    this.handleResize = this.handleResize.bind(this);
    this.loop = this.loop.bind(this);
  }

  /**
   * Initializes the canvas, listeners, and starts the render loop.
   */
  init() {
    if (this.isInitialized || !this.canvas) return;

    this.renderer.resize();
    window.addEventListener('resize', this.handleResize);

    this.isInitialized = true;
    this.isRunning = true;
    this.setStatus('Alembic Ready', true);

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * Updates the HUD status badge.
   * @param {string} label
   * @param {boolean} ready
   */
  setStatus(label, ready = false) {
    if (this.statusTextEl) {
      this.statusTextEl.textContent = label;
    }
    if (this.statusEl) {
      this.statusEl.classList.toggle('is-ready', ready);
    }
  }

  handleResize() {
    this.renderer.resize();
  }

  /**
   * Main animation frame loop.
   * @param {number} timestamp
   */
  loop(timestamp) {
    if (!this.isRunning) return;

    const dt = Math.min((timestamp - this.lastTimestamp) / 1000, 0.1);
    this.lastTimestamp = timestamp;

    this.update(dt);
    this.renderer.render();

    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * Placeholder update hook for future simulation mechanics.
   * @param {number} _dt - Delta time in seconds.
   */
  update(_dt) {
    // Gameplay mechanics will be added in future iterations.
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new MyceliumAlembic();
  game.init();
});
