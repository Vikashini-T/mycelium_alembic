import { Renderer } from './renderer.js';
import { AlembicGrid } from './grid.js';

/**
 * Core application bootstrap and frame loop for Mycelium Alembic.
 */
class MyceliumAlembic {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.statusEl = document.getElementById('hud-status');
    this.statusTextEl = this.statusEl?.querySelector('.status-text');
    this.purityEl = document.getElementById('hud-purity');
    this.movesEl = document.getElementById('hud-moves');
    this.levelEl = document.getElementById('hud-level');
    this.objectiveEl = document.getElementById('hud-objective');
    this.tempEl = document.getElementById('hud-temp');
    this.levelBannerEl = document.getElementById('level-banner');
    this.nextLevelBtn = document.getElementById('btn-next-level');
    this.muteBtn = document.getElementById('btn-mute');
    this.isMuted = false;
    this.menuOverlay = document.getElementById('menu-overlay');
    this.menuScreens = Array.from(document.querySelectorAll('.menu-screen'));
    this.activeScreenId = 'screen-main';
    this.gameState = 'menu'; // 'menu' | 'playing' | 'paused' | 'won' | 'lost'

    this.grid = new AlembicGrid(8, 6, 1);
    this.movesRemaining = 12;
    this.exactMatchRefunded = false;
    this.refundFeedbackTimer = null;
    this.selectedNode = { row: 1, col: 0 };
    this.hoveredCell = null;
    this.renderer = new Renderer(this.canvas);
    this.isInitialized = false;
    this.isRunning = false;
    this.lastTimestamp = 0;
    this.rafId = null;

    this.handleResize = this.handleResize.bind(this);
    this.loop = this.loop.bind(this);
  }

  /**
   * Initializes the canvas, menu navigation, listeners, and starts the render loop.
   */
  init() {
    if (this.isInitialized || !this.canvas) return;

    this.renderer.resize();
    window.addEventListener('resize', this.handleResize);
    this.bindInputEvents();
    this.bindMenuEvents();

    this.isInitialized = true;
    this.isRunning = true;
    this.syncPuzzleStatus();

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * Binds keyboard and mouse controls for node selection, movement, and rotation.
   */
  bindInputEvents() {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.hoveredCell = this.renderer.getCellAtPoint(
        e.clientX - rect.left,
        e.clientY - rect.top,
        this.grid
      );
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoveredCell = null;
    });

    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const hit = this.renderer.getCellAtPoint(
        e.clientX - rect.left,
        e.clientY - rect.top,
        this.grid
      );
      if (!hit) return;

      if (this.movesRemaining <= 0) return;

      const selectable = this.grid.getSelectableNeighbors(
        this.selectedNode.row,
        this.selectedNode.col
      );
      const isSelectable = selectable.some((n) => n.row === hit.row && n.col === hit.col);

      let actionTaken = false;
      if (isSelectable) {
        this.selectedNode = { row: hit.row, col: hit.col };
        actionTaken = true;
      } else if (this.grid.coolFlask(hit.row, hit.col)) {
        actionTaken = true;
      } else if (this.grid.rotateCell(hit.row, hit.col)) {
        if (!this.grid.cells[this.selectedNode.row]?.[this.selectedNode.col]?.connected) {
          this.selectedNode = { row: 1, col: 0 };
        }
        actionTaken = true;
      }

      if (actionTaken) {
        this.consumeMove();
      }
      this.syncPuzzleStatus();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.gameState === 'playing') {
          this.pauseGame();
        } else if (this.gameState === 'paused') {
          this.resumeGame();
        }
        return;
      }

      if (this.gameState !== 'playing') return;
      if (this.movesRemaining <= 0) return;

      const dirMap = {
        ArrowUp: 0,
        KeyW: 0,
        ArrowRight: 1,
        KeyD: 1,
        ArrowDown: 2,
        KeyS: 2,
        ArrowLeft: 3,
        KeyA: 3,
      };

      if (e.code in dirMap) {
        e.preventDefault();
        const target = this.grid.getMoveTarget(
          this.selectedNode.row,
          this.selectedNode.col,
          dirMap[e.code]
        );
        if (target) {
          this.selectedNode = target;
          this.consumeMove();
          this.syncPuzzleStatus();
        }
      } else if (e.code === 'KeyR' || e.code === 'Space') {
        e.preventDefault();
        const target = this.hoveredCell || this.selectedNode;
        if (this.grid.rotateCell(target.row, target.col)) {
          this.consumeMove();
          this.syncPuzzleStatus();
        }
      }
    });
  }

  /**
   * Consumes one move from the budget and refunds +2 moves only when
   * the alembic alignment achieves an exact match (all vessels pure).
   */
  consumeMove() {
    this.movesRemaining = Math.max(0, this.movesRemaining - 1);
    const report = this.grid.getPurityReport();
    if (report.allPure && !this.exactMatchRefunded) {
      this.exactMatchRefunded = true;
      this.movesRemaining += 2;
      this.showRefundFeedback();
      this.playTone(660, 0.14);
    } else if (!report.allPure) {
      this.exactMatchRefunded = false;
      this.playTone(340, 0.06);
    }
  }

  /**
   * Plays a subtle Web Audio API feedback tone when unmuted.
   */
  playTone(freq, duration) {
    if (this.isMuted) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.05, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }

  /**
   * Displays a clear visual highlight on the HUD moves badge when a refund is earned.
   */
  showRefundFeedback() {
    if (!this.movesEl) return;
    this.movesEl.textContent = `Moves: ${this.movesRemaining} (+2 Refund!)`;
    this.movesEl.classList.add('is-refunded');
    if (this.refundFeedbackTimer) clearTimeout(this.refundFeedbackTimer);
    this.refundFeedbackTimer = window.setTimeout(() => {
      this.movesEl?.classList.remove('is-refunded');
      this.syncPuzzleStatus();
    }, 1600);
  }

  pauseGame() {
    this.gameState = 'paused';
    this.showStateScreen('Simulation Paused', 'Paused', 'Take a moment to inspect the hyphae network.', 'Resume');
  }

  resumeGame() {
    this.gameState = 'playing';
    this.menuOverlay?.classList.remove('is-visible');
  }

  showStateScreen(badge, title, message, primaryLabel) {
    const badgeEl = document.getElementById('state-badge');
    const titleEl = document.getElementById('state-title');
    const msgEl = document.getElementById('state-message');
    const primaryBtn = document.getElementById('btn-state-primary');
    if (badgeEl) badgeEl.textContent = badge;
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (primaryBtn) primaryBtn.textContent = primaryLabel;
    this.showScreen('screen-state');
    this.menuOverlay?.classList.add('is-visible');
  }

  /**
   * Updates the HUD status based on whether all collection vessels are harmonized.
   */
  syncPuzzleStatus() {
    const report = this.grid.getPurityReport();

    // Compute max vessel temperature & overheat check
    let maxTemp = 22;
    let anyOverheated = false;
    for (let r = 0; r < this.grid.rows; r++) {
      for (let c = 0; c < this.grid.cols; c++) {
        const cell = this.grid.cells[r][c];
        if (cell.type === 'station' && cell.stationRole === 'vessel') {
          maxTemp = Math.max(maxTemp, cell.temperature);
          if (cell.overheated) anyOverheated = true;
        }
      }
    }

    if (this.levelEl) this.levelEl.textContent = `Level ${this.grid.level}`;
    if (this.objectiveEl) {
      this.objectiveEl.textContent = `Flasks: ${report.pureVessels}/${report.totalVessels}`;
    }
    if (this.tempEl) {
      this.tempEl.textContent = `Temp: ${Math.round(maxTemp)}°C`;
      this.tempEl.classList.toggle('is-warn', maxTemp >= 70 && !anyOverheated);
      this.tempEl.classList.toggle('is-danger', anyOverheated);
    }

    if (this.purityEl) {
      this.purityEl.textContent = report.allPure
        ? `Purity: 100% (${report.pureVessels}/${report.totalVessels} Pure)`
        : `Purity: ${report.purity}%`;
      this.purityEl.classList.toggle('is-pure', report.allPure);
    }

    if (this.movesEl && !this.movesEl.classList.contains('is-refunded')) {
      this.movesEl.textContent = `Moves: ${this.movesRemaining}`;
      this.movesEl.classList.toggle('is-low', this.movesRemaining > 0 && this.movesRemaining <= 3);
      this.movesEl.classList.toggle('is-empty', this.movesRemaining <= 0);
    }

    if (anyOverheated) {
      this.setStatus('Flask Overheated!', false);
      if (this.gameState === 'playing') {
        this.gameState = 'lost';
        this.showStateScreen('Failure', 'Flask Overheated!', 'A collection flask exceeded its safe 85°C limit.', 'Restart Level');
      }
    } else if (report.allPure) {
      this.setStatus('Pure Elixir Isolated!', true);
      if (this.gameState === 'playing') {
        this.gameState = 'won';
        const nextLabel = this.grid.level === 1 ? 'Next Level (Level 2)' : 'Play Again';
        this.showStateScreen('Victory', 'Pure Elixir Isolated!', 'All alembic flasks are harmonized at 100% purity.', nextLabel);
      }
    } else if (this.movesRemaining <= 0) {
      this.setStatus('Out of Moves', false);
      if (this.gameState === 'playing') {
        this.gameState = 'lost';
        this.showStateScreen('Failure', 'Out of Moves', 'You ran out of moves before isolating pure elixir.', 'Restart Level');
      }
    } else {
      this.setStatus('Simulation Active', true);
    }
  }

  /**
   * Wires up main menu, instructions, and credits navigation.
   */
  bindMenuEvents() {
    document.getElementById('btn-play')?.addEventListener('click', () => {
      this.menuOverlay?.classList.remove('is-visible');
      this.gameState = 'playing';
      this.syncPuzzleStatus();
    });

    document.getElementById('btn-pause')?.addEventListener('click', () => {
      if (this.gameState === 'playing') this.pauseGame();
      else if (this.gameState === 'paused') this.resumeGame();
    });

    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.loadLevel(this.grid.level);
    });

    document.getElementById('btn-state-primary')?.addEventListener('click', () => {
      if (this.gameState === 'paused') {
        this.resumeGame();
      } else if (this.gameState === 'won') {
        this.loadLevel(this.grid.level === 1 ? 2 : 1);
      } else {
        this.loadLevel(this.grid.level);
      }
    });

    document.getElementById('btn-state-restart')?.addEventListener('click', () => {
      this.loadLevel(this.grid.level);
    });

    document.getElementById('btn-state-menu')?.addEventListener('click', () => {
      this.gameState = 'menu';
      this.showScreen('screen-main');
      this.menuOverlay?.classList.add('is-visible');
    });

    document.getElementById('btn-instructions')?.addEventListener('click', () => {
      this.showScreen('screen-instructions');
    });

    document.getElementById('btn-credits')?.addEventListener('click', () => {
      this.showScreen('screen-credits');
    });

    this.nextLevelBtn?.addEventListener('click', () => {
      const next = this.grid.level === 1 ? 2 : 1;
      this.loadLevel(next);
    });

    this.muteBtn?.addEventListener('click', () => {
      this.isMuted = !this.isMuted;
      if (this.muteBtn) {
        this.muteBtn.textContent = this.isMuted ? 'Sound: Off' : 'Sound: On';
        this.muteBtn.setAttribute('aria-pressed', String(this.isMuted));
      }
    });

    document.querySelectorAll('[data-back-to]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-back-to');
        if (targetId) this.showScreen(targetId);
      });
    });
  }

  /**
   * Loads a specific level (1 or 2) with its grid dimensions and move budget.
   * @param {number} level
   */
  loadLevel(level) {
    this.grid = level === 2 ? new AlembicGrid(9, 7, 2) : new AlembicGrid(8, 6, 1);
    this.movesRemaining = level === 2 ? 14 : 12;
    this.exactMatchRefunded = false;
    this.selectedNode = { row: 1, col: 0 };
    this.hoveredCell = null;
    this.gameState = 'playing';
    this.menuOverlay?.classList.remove('is-visible');

    if (this.nextLevelBtn) {
      this.nextLevelBtn.textContent = level === 2 ? 'Level 1' : 'Level 2';
    }
    if (this.levelBannerEl) {
      this.levelBannerEl.innerHTML =
        level === 2
          ? '<strong>Level 2: Twin Alembics</strong> — Align both upper &amp; lower networks with <em>Spore Ether</em> &amp; <em>Grove Mist</em>. Watch for moving dormant spores!'
          : '<strong>Level 1: First Distillation</strong> — Rotate conduits to guide <em>Spore Ether</em> &amp; <em>Grove Mist</em> into the flask. Click the flask to cool it; avoid dormant spore dead-ends.';
    }
    this.syncPuzzleStatus();
  }

  /**
   * Smoothly transitions between menu screens.
   * @param {string} targetId
   */
  showScreen(targetId) {
    if (targetId === this.activeScreenId) return;

    const current = document.getElementById(this.activeScreenId);
    const next = document.getElementById(targetId);
    if (!next) return;

    if (current) {
      current.classList.remove('is-active');
      window.setTimeout(() => {
        if (!current.classList.contains('is-active')) {
          current.hidden = true;
        }
      }, 320);
    }

    next.hidden = false;
    requestAnimationFrame(() => {
      next.classList.add('is-active');
    });

    this.activeScreenId = targetId;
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
    this.renderer.render(timestamp * 0.001, this.grid, {
      selected: this.selectedNode,
      hovered: this.hoveredCell,
    });

    this.rafId = requestAnimationFrame(this.loop);
  }

  /**
   * Advances simulation state each frame.
   * @param {number} dt - Delta time in seconds.
   */
  update(dt) {
    if (this.gameState !== 'playing') return;
    this.grid.updateHazards(dt);
    this.grid.updateCondensation(dt);
    this.syncPuzzleStatus();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new MyceliumAlembic();
  game.init();
});
