import { CONFIG } from './config.js';

/**
 * Renders the single-screen subterranean fungal-grove environment:
 * underground walls, clear playable area, hyphae networks, fungal roots,
 * glowing mushrooms, laboratory alambic structures, and atmospheric lighting.
 */
export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.playArea = { x: 0, y: 0, w: 0, h: 0 };
    this.gridLayout = { x: 0, y: 0, cellSize: 48, cols: 8, rows: 6 };
    this.spores = [];
    this.mushrooms = [];
    this.hyphae = [];
  }

  /**
   * Resizes the canvas backing store and rebuilds layout-dependent scenery.
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, CONFIG.canvas.maxDpr);
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const padX = Math.max(44, Math.min(96, this.width * 0.08));
    const padY = Math.max(40, Math.min(80, this.height * 0.09));
    this.playArea = {
      x: padX,
      y: padY,
      w: Math.max(120, this.width - padX * 2),
      h: Math.max(120, this.height - padY * 2),
    };

    this.buildScenery();
  }

  /**
   * Generates deterministic scenery positions relative to current canvas size.
   */
  buildScenery() {
    const { width, height, playArea } = this;

    // Ambient drifting spores
    this.spores = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 137.5) % width),
      y: ((i * 89.3) % height),
      r: 1 + (i % 3) * 0.7,
      speed: 6 + (i % 5) * 3,
      phase: i * 0.8,
      amber: i % 4 === 0,
    }));

    // Glowing mushroom clusters anchored along the cavern walls
    this.mushrooms = [
      { x: playArea.x - 10, y: playArea.y + playArea.h * 0.25, scale: 1.0, amber: false },
      { x: playArea.x - 6, y: playArea.y + playArea.h * 0.72, scale: 0.85, amber: true },
      { x: playArea.x + playArea.w + 8, y: playArea.y + playArea.h * 0.3, scale: 0.95, amber: true },
      { x: playArea.x + playArea.w + 10, y: playArea.y + playArea.h * 0.78, scale: 1.1, amber: false },
      { x: playArea.x + playArea.w * 0.22, y: playArea.y - 6, scale: 0.8, amber: false },
      { x: playArea.x + playArea.w * 0.78, y: playArea.y + playArea.h + 8, scale: 0.9, amber: true },
    ];

    // Branching hyphae paths along the playable floor
    this.hyphae = [
      [
        [playArea.x, playArea.y + playArea.h * 0.28],
        [playArea.x + playArea.w * 0.18, playArea.y + playArea.h * 0.34],
        [playArea.x + playArea.w * 0.32, playArea.y + playArea.h * 0.26],
      ],
      [
        [playArea.x + playArea.w, playArea.y + playArea.h * 0.74],
        [playArea.x + playArea.w * 0.8, playArea.y + playArea.h * 0.66],
        [playArea.x + playArea.w * 0.66, playArea.y + playArea.h * 0.75],
      ],
      [
        [playArea.x + playArea.w * 0.24, playArea.y + playArea.h],
        [playArea.x + playArea.w * 0.3, playArea.y + playArea.h * 0.84],
        [playArea.x + playArea.w * 0.42, playArea.y + playArea.h * 0.88],
      ],
    ];
  }

  /**
   * Renders the full subterranean fungal-grove scene and structured grid.
   * @param {number} [time=0] - Elapsed time in seconds.
   * @param {import('./grid.js').AlembicGrid} [grid]
   * @param {{ selected?: {row:number, col:number}, hovered?: {row:number, col:number}|null }} [uiState]
   */
  render(time = 0, grid = null, uiState = {}) {
    const { ctx, width, height } = this;
    ctx.clearRect(0, 0, width, height);

    this.drawCavernBackdrop();
    this.drawPlayableArea();
    this.drawHyphaeAndRoots();
    if (grid) {
      this.drawGrid(grid, time, uiState);
    }
    this.drawUndergroundWalls();
    this.drawLabStructures(time);
    this.drawMushrooms(time);
    this.drawAtmosphericLighting(time);
  }

  /**
   * Draws an alembic station (vapor input, condensation chamber, or collection flask)
   * with its current operating state visually indicated.
   */
  drawStationNode(midX, midY, cellSize, cell, time) {
    const { ctx } = this;
    const isConn = cell.connected;
    const rStation = cellSize * 0.3;
    const pulse = 0.65 + 0.35 * Math.sin(time * 3);

    const accent =
      cell.stationRole === 'vessel'
        ? '#d99b43'
        : cell.stationRole === 'condenser'
          ? '#6ee7d0'
          : '#3dd6b5';

    // Outer chamber ring
    ctx.beginPath();
    ctx.arc(midX, midY, rStation, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1613';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isConn ? accent : '#52655d';
    ctx.stroke();

    // Role-specific inner visual
    if (cell.stationRole === 'source') {
      // Vapor Input: glowing vent core + rising mist dot
      ctx.beginPath();
      ctx.arc(midX, midY, rStation * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.5 + 0.4 * pulse;
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (cell.stationRole === 'condenser') {
      // Condensation Chamber: progress arc + animated condensate droplets
      ctx.beginPath();
      ctx.arc(midX, midY, rStation * 0.55, 0, Math.PI * 1.5);
      ctx.strokeStyle = isConn ? accent : '#5c7068';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (cell.operatingState === 'condensing') {
        // Progress ring
        ctx.beginPath();
        ctx.arc(
          midX,
          midY,
          rStation * 0.78,
          -Math.PI * 0.5,
          -Math.PI * 0.5 + Math.PI * 2 * cell.condensationProgress
        );
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Falling condensate droplet & rising bubbles
        const dropY = midY - rStation * 0.35 + ((time * 18) % (rStation * 0.7));
        ctx.beginPath();
        ctx.arc(midX, dropY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#a8f5e5';
        ctx.fill();

        for (let b = 0; b < 3; b++) {
          const bx = midX + Math.sin(time * 2 + b * 2.1) * (rStation * 0.32);
          const by = midY + rStation * 0.4 - ((time * 14 + b * 7) % (rStation * 0.75));
          ctx.beginPath();
          ctx.arc(bx, by, 1.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(168, 245, 229, 0.65)';
          ctx.fill();
        }
      }
    } else if (cell.stationRole === 'vessel') {
      // Collection Flask: elixir fill level driven by condensationProgress
      const fillRatio = cell.operatingState === 'collecting' ? Math.max(0.25, cell.condensationProgress) : 0;
      if (fillRatio > 0) {
        ctx.beginPath();
        ctx.arc(midX, midY, rStation * 0.62, Math.PI * (1 - fillRatio * 0.8), Math.PI * (fillRatio * 0.8), true);
        ctx.fillStyle = `rgba(217, 155, 67, ${0.45 + 0.35 * pulse})`;
        ctx.fill();

        // Subtle rising elixir bubbles
        for (let b = 0; b < 2; b++) {
          const bx = midX + (b === 0 ? -4 : 4);
          const by = midY + rStation * 0.35 - ((time * 10 + b * 5) % (rStation * 0.45));
          ctx.beginPath();
          ctx.arc(bx, by, 1.4, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 230, 175, 0.7)';
          ctx.fill();
        }
      }

      // Temperature bar & overheating warning
      const tempRatio = Math.min(1, Math.max(0, (cell.temperature - 20) / 80));
      const barH = rStation * 1.5;
      const barX = midX + rStation + 5;
      const barY = midY - barH * 0.5;
      ctx.fillStyle = 'rgba(13, 21, 18, 0.9)';
      ctx.fillRect(barX, barY, 4, barH);
      ctx.fillStyle = cell.overheated
        ? '#e06c75'
        : cell.temperature >= 70
          ? '#d99b43'
          : '#3dd6b5';
      ctx.fillRect(barX, barY + barH * (1 - tempRatio), 4, barH * tempRatio);

      if (cell.temperature >= 70) {
        ctx.beginPath();
        ctx.arc(midX, midY, rStation + 4, 0, Math.PI * 2);
        ctx.strokeStyle = cell.overheated
          ? `rgba(224, 108, 117, ${0.6 + 0.4 * pulse})`
          : `rgba(217, 155, 67, ${0.4 + 0.4 * pulse})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Operating state label
    ctx.font = `600 ${Math.max(8, Math.floor(cellSize * 0.14))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const stateLabel =
      cell.overheated
        ? `OVERHEATED ${Math.round(cell.temperature)}°C`
        : cell.stationRole === 'vessel' && cell.operatingState === 'collecting'
          ? `${cell.isPure ? 'PURE' : 'IMPURE'} ${Math.round(cell.temperature)}°C`
          : cell.operatingState.toUpperCase();
    ctx.fillStyle = !cell.compatible || cell.overheated ? '#e06c75' : isConn ? accent : '#7a9188';
    ctx.fillText(stateLabel, midX, midY + rStation + 3);

    // Vapor fraction compatibility pips
    if (isConn && cell.vapors.length > 0) {
      const pipR = 3.2;
      const startX = midX - ((cell.vapors.length - 1) * 9) * 0.5;
      cell.vapors.forEach((vKey, idx) => {
        ctx.beginPath();
        ctx.arc(startX + idx * 9, midY - rStation - 6, pipR, 0, Math.PI * 2);
        ctx.fillStyle = CONFIG.vapors[vKey]?.color || '#3dd6b5';
        ctx.fill();
      });
    }
  }

  /**
   * Maps a canvas-local (CSS px) point to a grid cell { row, col } or null.
   * @param {number} x
   * @param {number} y
   * @param {import('./grid.js').AlembicGrid} grid
   */
  getCellAtPoint(x, y, grid) {
    const { x: gx, y: gy, cellSize } = this.gridLayout;
    const col = Math.floor((x - gx) / cellSize);
    const row = Math.floor((y - gy) / cellSize);
    if (row < 0 || row >= grid.rows || col < 0 || col >= grid.cols) return null;
    return { row, col };
  }

  /**
   * Draws the structured grid, pathways, junctions, dead-ends, and stations.
   * @param {import('./grid.js').AlembicGrid} grid
   * @param {number} time
   * @param {{ selected?: {row:number, col:number}, hovered?: {row:number, col:number}|null }} [uiState]
   */
  drawGrid(grid, time, uiState = {}) {
    const { ctx, playArea } = this;
    const pad = 14;
    const cellSize = Math.floor(
      Math.min((playArea.w - pad * 2) / grid.cols, (playArea.h - pad * 2) / grid.rows)
    );
    const totalW = cellSize * grid.cols;
    const totalH = cellSize * grid.rows;
    const gx = Math.floor(playArea.x + (playArea.w - totalW) * 0.5);
    const gy = Math.floor(playArea.y + (playArea.h - totalH) * 0.5);

    this.gridLayout = { x: gx, y: gy, cellSize, cols: grid.cols, rows: grid.rows };

    const selected = uiState.selected || null;
    const hovered = uiState.hovered || null;
    const selectable = selected ? grid.getSelectableNeighbors(selected.row, selected.col) : [];

    for (let r = 0; r < grid.rows; r++) {
      for (let c = 0; c < grid.cols; c++) {
        const cell = grid.cells[r][c];
        const cx = gx + c * cellSize;
        const cy = gy + r * cellSize;
        const midX = cx + cellSize * 0.5;
        const midY = cy + cellSize * 0.5;

        // Subtle cell slot
        ctx.save();
        ctx.strokeStyle = 'rgba(61, 214, 181, 0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 2, cy + 2, cellSize - 4, cellSize - 4);

        if (cell.type === 'empty') {
          ctx.restore();
          continue;
        }

        const isConn = cell.connected;
        const pulse = 0.75 + 0.25 * Math.sin(time * 2.5 + r + c);

        // Draw port arms (N, E, S, W)
        const dirs = [
          [0, -cellSize * 0.5],
          [cellSize * 0.5, 0],
          [0, cellSize * 0.5],
          [-cellSize * 0.5, 0],
        ];

        ctx.lineCap = 'round';
        for (let d = 0; d < 4; d++) {
          if (!cell.ports[d]) continue;
          const [dx, dy] = dirs[d];

          if (isConn) {
            // Connected: glowing bioluminescent teal conduit
            ctx.strokeStyle = `rgba(61, 214, 181, ${0.22 * pulse})`;
            ctx.lineWidth = Math.max(8, cellSize * 0.22);
            ctx.beginPath();
            ctx.moveTo(midX, midY);
            ctx.lineTo(midX + dx, midY + dy);
            ctx.stroke();

            ctx.strokeStyle = '#3dd6b5';
            ctx.lineWidth = Math.max(3, cellSize * 0.08);
            ctx.beginPath();
            ctx.moveTo(midX, midY);
            ctx.lineTo(midX + dx, midY + dy);
            ctx.stroke();

            // Animated vapor fraction packets traveling along connected pathways
            const vaporKey = cell.vapors[d % Math.max(1, cell.vapors.length)];
            const vaporColor = CONFIG.vapors[vaporKey]?.color || '#3dd6b5';
            const t = (time * 0.75 + (r + c + d) * 0.25) % 1;
            const px = midX + dx * t;
            const py = midY + dy * t;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(2.5, cellSize * 0.065), 0, Math.PI * 2);
            ctx.fillStyle = vaporColor;
            ctx.fill();
          } else {
            // Disconnected: dim dormant moss-slate with dashed core
            ctx.strokeStyle = 'rgba(90, 115, 105, 0.35)';
            ctx.lineWidth = Math.max(5, cellSize * 0.14);
            ctx.beginPath();
            ctx.moveTo(midX, midY);
            ctx.lineTo(midX + dx, midY + dy);
            ctx.stroke();

            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = 'rgba(217, 155, 67, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(midX, midY);
            ctx.lineTo(midX + dx, midY + dy);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Incorrect alignment indicator: unsealed/mismatched port cap
          if (grid.isPortMisaligned(r, c, d)) {
            ctx.beginPath();
            ctx.arc(midX + dx * 0.92, midY + dy * 0.92, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(224, 108, 117, 0.85)';
            ctx.fill();
          }
        }

        // Cell-type specific centerpiece
        if (cell.type === 'junction') {
          ctx.beginPath();
          ctx.arc(midX, midY, cellSize * 0.16, 0, Math.PI * 2);
          ctx.fillStyle = isConn ? '#16382e' : '#141c19';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = isConn ? '#3dd6b5' : '#6c8279';
          ctx.stroke();
        } else if (cell.type === 'dead-end') {
          // Dormant spore dead-end hazard: distinct dark-crimson/amber spore bulb
          const rDead = cellSize * 0.18;
          ctx.beginPath();
          ctx.arc(midX, midY, rDead, 0, Math.PI * 2);
          ctx.fillStyle = '#1f1215';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = isConn ? '#e06c75' : '#8a4a52';
          ctx.stroke();

          // Hazard cross inside bulb
          const off = rDead * 0.45;
          ctx.beginPath();
          ctx.moveTo(midX - off, midY - off);
          ctx.lineTo(midX + off, midY + off);
          ctx.moveTo(midX + off, midY - off);
          ctx.lineTo(midX - off, midY + off);
          ctx.strokeStyle = '#e06c75';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else if (cell.type === 'station') {
          this.drawStationNode(midX, midY, cellSize, cell, time);
        }

        ctx.restore();
      }
    }

    // Highlight selectable neighbor nodes
    for (const n of selectable) {
      const nx = gx + n.col * cellSize + cellSize * 0.5;
      const ny = gy + n.row * cellSize + cellSize * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(nx, ny, cellSize * 0.36, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(61, 214, 181, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // Highlight hovered cell
    if (hovered) {
      const hx = gx + hovered.col * cellSize;
      const hy = gy + hovered.row * cellSize;
      ctx.save();
      ctx.strokeStyle = 'rgba(215, 228, 222, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hx + 3, hy + 3, cellSize - 6, cellSize - 6);
      ctx.restore();
    }

    // Highlight currently selected node
    if (selected) {
      const sx = gx + selected.col * cellSize + cellSize * 0.5;
      const sy = gy + selected.row * cellSize + cellSize * 0.5;
      const ringPulse = 0.8 + 0.2 * Math.sin(time * 4);
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, cellSize * 0.38, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(61, 214, 181, ${0.9 * ringPulse})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawCavernBackdrop() {
    const { ctx, width, height } = this;
    const { theme } = CONFIG;

    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.75
    );
    bgGrad.addColorStop(0, theme.cavernInner);
    bgGrad.addColorStop(1, theme.cavernOuter);

    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  }

  drawPlayableArea() {
    const { ctx, playArea } = this;
    const { theme, canvas: canvasCfg } = CONFIG;

    // Distinct, visually clear playable floor
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(playArea.x, playArea.y, playArea.w, playArea.h, 12);
    ctx.fillStyle = 'rgba(13, 21, 18, 0.72)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(61, 214, 181, 0.22)';
    ctx.stroke();
    ctx.clip();

    // Subtle reference grid inside playable area
    ctx.strokeStyle = theme.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const step = canvasCfg.gridSpacing;
    for (let x = playArea.x + step; x < playArea.x + playArea.w; x += step) {
      ctx.moveTo(x, playArea.y);
      ctx.lineTo(x, playArea.y + playArea.h);
    }
    for (let y = playArea.y + step; y < playArea.y + playArea.h; y += step) {
      ctx.moveTo(playArea.x, y);
      ctx.lineTo(playArea.x + playArea.w, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawHyphaeAndRoots() {
    const { ctx, hyphae, playArea } = this;

    ctx.save();
    ctx.lineCap = 'round';

    // Delicate hyphae networks
    ctx.strokeStyle = 'rgba(61, 214, 181, 0.16)';
    ctx.lineWidth = 1.5;
    for (const branch of hyphae) {
      ctx.beginPath();
      ctx.moveTo(branch[0][0], branch[0][1]);
      for (let i = 1; i < branch.length; i++) {
        ctx.lineTo(branch[i][0], branch[i][1]);
      }
      ctx.stroke();
    }

    // Thicker fungal roots emerging from corners
    ctx.strokeStyle = 'rgba(42, 66, 56, 0.7)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, playArea.y * 0.6);
    ctx.quadraticCurveTo(playArea.x * 0.5, playArea.y * 0.9, playArea.x + 12, playArea.y + 18);
    ctx.moveTo(this.width, this.height - playArea.y * 0.5);
    ctx.quadraticCurveTo(
      this.width - playArea.x * 0.5,
      this.height - playArea.y * 0.85,
      playArea.x + playArea.w - 14,
      playArea.y + playArea.h - 16
    );
    ctx.stroke();
    ctx.restore();
  }

  drawUndergroundWalls() {
    const { ctx, width, height, playArea } = this;
    ctx.save();
    ctx.fillStyle = '#090e0c';
    ctx.strokeStyle = '#1b2923';
    ctx.lineWidth = 2;

    // Top-left & bottom-right rock formations framing the cavern
    const rocks = [
      [0, 0, playArea.x * 0.75, 0, playArea.x * 0.45, playArea.y * 0.85, 0, playArea.y * 1.1],
      [width, 0, width - playArea.x * 0.7, 0, width - playArea.x * 0.4, playArea.y * 0.8, width, playArea.y],
      [0, height, 0, height - playArea.y, playArea.x * 0.5, height - playArea.y * 0.7, playArea.x * 0.8, height],
      [width, height, width - playArea.x * 0.8, height, width - playArea.x * 0.45, height - playArea.y * 0.75, width, height - playArea.y],
    ];

    for (const r of rocks) {
      ctx.beginPath();
      ctx.moveTo(r[0], r[1]);
      for (let i = 2; i < r.length; i += 2) {
        ctx.lineTo(r[i], r[i + 1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawLabStructures(time) {
    const { ctx, playArea } = this;
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.8);

    // Left-edge copper/glass alembic condenser
    const lx = playArea.x * 0.48;
    const ly = playArea.y + playArea.h * 0.5;
    this.drawAlembicVessel(lx, ly, pulse, '#3dd6b5');

    // Right-edge collector flask
    const rx = playArea.x + playArea.w + playArea.x * 0.52;
    const ry = playArea.y + playArea.h * 0.5;
    this.drawAlembicVessel(rx, ry, 1 - pulse, '#d99b43');
  }

  drawAlembicVessel(x, y, glow, color) {
    const { ctx } = this;
    ctx.save();

    // Pedestal
    ctx.fillStyle = '#18221e';
    ctx.strokeStyle = '#2c3d36';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x - 14, y + 14, 28, 10);
    ctx.strokeRect(x - 14, y + 14, 28, 10);

    // Glass flask
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 25, 22, 0.85)';
    ctx.fill();
    ctx.strokeStyle = '#8b6f47';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing elixir core
    ctx.beginPath();
    ctx.arc(x, y + 2, 7, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.35 + glow * 0.3;
    ctx.fill();

    // Copper neck
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#a67c4e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - 13);
    ctx.lineTo(x, y - 24);
    ctx.stroke();

    ctx.restore();
  }

  drawMushrooms(time) {
    const { ctx, mushrooms } = this;

    for (let i = 0; i < mushrooms.length; i++) {
      const m = mushrooms[i];
      const pulse = 0.75 + 0.25 * Math.sin(time * 1.4 + i);
      const color = m.amber ? '#d99b43' : '#3dd6b5';

      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.scale(m.scale, m.scale);

      // Soft bioluminescent halo
      const halo = ctx.createRadialGradient(0, -6, 2, 0, -6, 26);
      halo.addColorStop(0, m.amber ? `rgba(217, 155, 67, ${0.24 * pulse})` : `rgba(61, 214, 181, ${0.26 * pulse})`);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -6, 26, 0, Math.PI * 2);
      ctx.fill();

      // Stem
      ctx.strokeStyle = '#5a7369';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.quadraticCurveTo(2, -1, 0, -7);
      ctx.stroke();

      // Glowing cap
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, -8, 10, 5.5, 0, Math.PI, 0);
      ctx.fill();

      ctx.restore();
    }
  }

  drawAtmosphericLighting(time) {
    const { ctx, width, height, spores } = this;

    // Drifting bioluminescent spores
    ctx.save();
    for (const s of spores) {
      const y = (s.y - time * s.speed) % height;
      const drawY = y < 0 ? y + height : y;
      const drawX = s.x + Math.sin(time * 0.9 + s.phase) * 8;

      ctx.fillStyle = s.amber ? 'rgba(217, 155, 67, 0.35)' : 'rgba(61, 214, 181, 0.35)';
      ctx.beginPath();
      ctx.arc(drawX, drawY, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Soft cavern vignette
    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.35,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(3, 5, 4, 0.65)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }
}
