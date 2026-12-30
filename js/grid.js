import { CONFIG } from './config.js';

/**
 * Grid model for Mycelium Alembic.
 * Cell types: 'empty' | 'pathway' | 'junction' | 'dead-end' | 'station'
 * Directions: 0 = N, 1 = E, 2 = S, 3 = W
 */

const OPPOSITE = [2, 3, 0, 1];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

export class AlembicGrid {
  /**
   * @param {number} cols
   * @param {number} rows
   */
  constructor(cols = 8, rows = 6, level = 1) {
    this.cols = cols;
    this.rows = rows;
    this.level = level;
    this.cells = [];
    this.hazardTimer = 0;
    this.hazardInterval = level === 2 ? 2.6 : 3.5;
    this.hazardCycles = [];
    this.buildInitialLayout(level);
    this.recomputeConnections();
  }

  /**
   * Creates a structured puzzle/simulation layout with pathways, junctions,
   * dead-ends, and alembic processing stations (some connected, some disconnected).
   */
  buildInitialLayout(level = 1) {
    this.cells = Array.from({ length: this.rows }, (_, r) =>
      Array.from({ length: this.cols }, (_, c) => ({
        row: r,
        col: c,
        type: 'empty',
        ports: [false, false, false, false], // [N, E, S, W]
        stationRole: null, // 'source' | 'condenser' | 'vessel'
        vaporType: null, // 'ether' | 'mist' | 'amber' (for sources)
        vapors: [], // active vapor fractions reaching this cell
        compatible: true, // whether arriving vapor fractions can be processed together
        condensationProgress: 0, // 0..1 liquid condensation / fill level
        temperature: 22, // °C (safe limit: 85°C)
        overheated: false,
        operatingState: 'offline', // 'active' | 'condensing' | 'collecting' | 'conflict' | 'overheated' | 'offline'
        connected: false,
      }))
    );

    const setCell = (r, c, type, ports, stationRole = null, vaporType = null) => {
      const cell = this.cells[r]?.[c];
      if (!cell) return;
      cell.type = type;
      cell.ports = [...ports];
      cell.stationRole = stationRole;
      cell.vaporType = vaporType;
    };

    if (level === 2) {
      // Level 2 (9x7): Twin Alembics — larger network, multiple condensers & vessels
      this.hazardCycles = [
        { cells: [{ row: 2, col: 4 }, { row: 3, col: 4 }], index: 0, ports: [true, false, false, false] },
        { cells: [{ row: 5, col: 2 }, { row: 6, col: 2 }], index: 0, ports: [false, true, false, false] },
        { cells: [{ row: 5, col: 6 }, { row: 6, col: 6 }], index: 0, ports: [true, false, false, false] },
      ];

      // Upper Alembic Array (Row 1)
      setCell(1, 0, 'station', [false, true, false, false], 'source', 'ether');
      setCell(1, 1, 'pathway', [true, false, true, false]); // N-S -> needs rotation to E-W
      setCell(1, 2, 'junction', [false, true, true, true]); // E-S-W
      setCell(1, 3, 'pathway', [false, true, false, true]); // E-W
      setCell(1, 4, 'station', [false, true, false, true], 'condenser');
      setCell(1, 5, 'pathway', [true, false, true, false]); // N-S -> needs rotation to E-W
      setCell(1, 6, 'pathway', [false, true, false, true]); // E-W
      setCell(1, 7, 'station', [false, false, false, true], 'vessel');

      // Central Mist Feed (Row 3 -> splits up to (1,2) and down to (4,2))
      setCell(3, 0, 'station', [false, true, false, false], 'source', 'mist');
      setCell(3, 1, 'pathway', [false, true, false, true]); // E-W
      setCell(3, 2, 'junction', [true, false, true, true]); // N-S-W
      setCell(2, 2, 'pathway', [false, true, false, true]); // E-W -> needs rotation to N-S

      // Lower Alembic Array (Row 4-5)
      setCell(5, 0, 'station', [false, true, false, false], 'source', 'ether');
      setCell(5, 1, 'pathway', [false, true, false, true]); // E-W
      setCell(4, 2, 'junction', [true, true, true, false]); // N-E-S
      setCell(4, 3, 'pathway', [true, false, true, false]); // N-S -> needs rotation to E-W
      setCell(4, 4, 'station', [false, true, false, true], 'condenser');
      setCell(4, 5, 'pathway', [false, true, false, true]); // E-W
      setCell(4, 6, 'pathway', [true, false, true, false]); // N-S -> needs rotation to E-W
      setCell(4, 7, 'station', [false, false, false, true], 'vessel');

      // Moving dormant spore dead-ends
      setCell(2, 4, 'dead-end', [true, false, false, false]);
      setCell(5, 2, 'dead-end', [false, true, false, false]);
      setCell(5, 6, 'dead-end', [true, false, false, false]);
      return;
    }

    this.hazardCycles = [
      { cells: [{ row: 4, col: 2 }, { row: 5, col: 2 }], index: 0, ports: [true, false, false, false] },
      { cells: [{ row: 4, col: 5 }, { row: 5, col: 5 }], index: 0, ports: [false, true, false, false] },
    ];

    // Level 1: Controlled introductory puzzle
    // Row 1: Spore Ether Source (1,0) -> (1,1) -> (1,2) -> down to (2,2)
    setCell(1, 0, 'station', [false, true, false, false], 'source', 'ether');
    setCell(1, 1, 'pathway', [false, true, false, true]); // E-W (aligned)
    setCell(1, 2, 'pathway', [true, false, false, true]); // N-W (needs 1 click/rotation to S-W)

    // Row 3: Grove Mist Source (3,0) -> (3,1) -> (3,2) -> up to (2,2)
    setCell(3, 0, 'station', [false, true, false, false], 'source', 'mist');
    setCell(3, 1, 'pathway', [true, false, true, false]); // N-S (needs 1 rotation to E-W)
    setCell(3, 2, 'pathway', [true, false, false, true]); // N-W (aligned)

    // Row 2: Central Junction (2,2) -> Condenser (2,3) -> Pathway (2,4) -> Vessel (2,5)
    setCell(2, 2, 'junction', [true, true, true, false]); // N-E-S (aligned)
    setCell(2, 3, 'station', [false, true, false, true], 'condenser');
    setCell(2, 4, 'pathway', [true, false, true, false]); // N-S (needs 1 rotation to E-W)
    setCell(2, 5, 'station', [false, false, false, true], 'vessel');

    // Cycling dormant spore dead-end hazard below the main route
    setCell(4, 2, 'dead-end', [true, false, false, false]);
    setCell(4, 5, 'dead-end', [false, true, false, false]);
  }

  /**
   * Rotates a rotatable cell (pathway, junction, dead-end) 90 degrees clockwise.
   * @param {number} row
   * @param {number} col
   * @returns {boolean} True if rotated.
   */
  rotateCell(row, col) {
    const cell = this.cells[row]?.[col];
    if (!cell || cell.type === 'empty' || cell.type === 'station' || cell.type === 'dead-end') {
      return false;
    }

    const [n, e, s, w] = cell.ports;
    cell.ports = [w, n, e, s];
    this.recomputeConnections();
    return true;
  }

  /**
   * Checks whether movement from (row, col) in direction dir (0=N,1=E,2=S,3=W)
   * is valid: target must exist, not be empty, have a mutual port, and both cells must be connected.
   * @param {number} row
   * @param {number} col
   * @param {number} dir
   * @returns {{ row: number, col: number } | null}
   */
  getMoveTarget(row, col, dir) {
    const current = this.cells[row]?.[col];
    if (!current || !current.connected || !current.ports[dir]) return null;

    const nr = row + DY[dir];
    const nc = col + DX[dir];
    const neighbor = this.cells[nr]?.[nc];
    if (!neighbor || neighbor.type === 'empty' || neighbor.type === 'dead-end' || !neighbor.connected) {
      return null;
    }
    if (!neighbor.ports[OPPOSITE[dir]]) return null;

    return { row: nr, col: nc };
  }

  /**
   * Returns all valid adjacent nodes reachable from (row, col).
   * @param {number} row
   * @param {number} col
   * @returns {Array<{ row: number, col: number }>}
   */
  getSelectableNeighbors(row, col) {
    const targets = [];
    for (let dir = 0; dir < 4; dir++) {
      const target = this.getMoveTarget(row, col, dir);
      if (target) targets.push(target);
    }
    return targets;
  }

  /**
   * Runs BFS from all 'source' stations to mark connected vs. disconnected cells.
   */
  recomputeConnections() {
    const queue = [];

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.cells[r][c];
        cell.connected = false;
        cell.vapors = [];
        cell.compatible = true;
        cell.operatingState = 'offline';
        if (cell.type === 'station' && cell.stationRole === 'source') {
          cell.connected = true;
          cell.operatingState = 'active';
          if (cell.vaporType) cell.vapors.push(cell.vaporType);
          queue.push(cell);
        }
      }
    }

    while (queue.length > 0) {
      const current = queue.shift();
      for (let dir = 0; dir < 4; dir++) {
        if (!current.ports[dir]) continue;

        const nr = current.row + DY[dir];
        const nc = current.col + DX[dir];
        const neighbor = this.cells[nr]?.[nc];
        if (!neighbor || neighbor.type === 'empty') continue;

        // Mutual port match required
        if (neighbor.ports[OPPOSITE[dir]]) {
          let changed = false;
          if (!neighbor.connected) {
            neighbor.connected = true;
            changed = true;
          }
          for (const v of current.vapors) {
            if (!neighbor.vapors.includes(v)) {
              neighbor.vapors.push(v);
              changed = true;
            }
          }
          neighbor.compatible = this.areVaporsCompatible(neighbor.vapors);

          if (neighbor.type === 'station') {
            neighbor.operatingState = !neighbor.compatible
              ? 'conflict'
              : neighbor.stationRole === 'condenser'
                ? 'condensing'
                : neighbor.stationRole === 'vessel'
                  ? 'collecting'
                  : 'active';
          }
          if (changed) queue.push(neighbor);
        }
      }
    }
  }

  /**
   * Checks whether a list of vapor fractions can be processed together.
   * @param {string[]} vapors
   * @returns {boolean}
   */
  areVaporsCompatible(vapors) {
    if (vapors.length <= 1) return true;
    const first = CONFIG.vapors[vapors[0]];
    if (!first) return true;
    return vapors.every((v) => first.compatibleWith.includes(v));
  }

  /**
   * Returns true if a cell's open port points to a blocked/empty cell or a mismatched port.
   * @param {number} row
   * @param {number} col
   * @param {number} dir
   * @returns {boolean}
   */
  isPortMisaligned(row, col, dir) {
    const cell = this.cells[row]?.[col];
    if (!cell || !cell.ports[dir]) return false;
    const neighbor = this.cells[row + DY[dir]]?.[col + DX[dir]];
    if (!neighbor || neighbor.type === 'empty') return true;
    return !neighbor.ports[OPPOSITE[dir]];
  }

  /**
   * Returns true if any open port on the cell is misaligned.
   * @param {number} row
   * @param {number} col
   * @returns {boolean}
   */
  hasMisalignedPorts(row, col) {
    for (let d = 0; d < 4; d++) {
      if (this.isPortMisaligned(row, col, d)) return true;
    }
    return false;
  }

  /**
   * Advances condensation in correctly aligned, compatible chambers.
   * Incorrectly routed or conflicting vapor drains progress and produces no elixir.
   * @param {number} dt - Delta time in seconds.
   */
  updateCondensation(dt) {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.cells[r][c];
        if (cell.type !== 'station') continue;

        const validRoute =
          cell.connected && cell.compatible && !this.hasMisalignedPorts(r, c);

        if (cell.stationRole === 'condenser') {
          if (validRoute && cell.vapors.length > 0) {
            cell.operatingState = 'condensing';
            cell.condensationProgress = (cell.condensationProgress + dt * 0.4) % 1;
          } else {
            cell.condensationProgress = Math.max(0, cell.condensationProgress - dt * 0.6);
            cell.operatingState = !cell.connected ? 'offline' : 'conflict';
          }
        } else if (cell.stationRole === 'vessel') {
          if (cell.overheated) {
            cell.temperature = Math.max(22, cell.temperature - dt * 4);
            cell.condensationProgress = 0;
            cell.isPure = false;
            cell.operatingState = 'overheated';
          } else if (validRoute && cell.vapors.length > 0) {
            cell.temperature = Math.min(100, cell.temperature + dt * 5.5);
            if (cell.temperature >= 85) {
              cell.overheated = true;
              cell.condensationProgress = 0;
              cell.isPure = false;
              cell.operatingState = 'overheated';
            } else {
              cell.operatingState = 'collecting';
              cell.condensationProgress = Math.min(1, cell.condensationProgress + dt * 0.25);
            }
          } else {
            cell.temperature = Math.max(22, cell.temperature - dt * 8);
            cell.condensationProgress = Math.max(0, cell.condensationProgress - dt * 0.5);
            cell.operatingState = !cell.connected ? 'offline' : 'conflict';
          }
        }
      }
    }
  }

  /**
   * Vents/cools a flask, reducing its temperature and clearing overheat below 70°C.
   * @param {number} row
   * @param {number} col
   * @returns {boolean}
   */
  coolFlask(row, col) {
    const cell = this.cells[row]?.[col];
    if (!cell || cell.type !== 'station' || cell.stationRole !== 'vessel') return false;
    cell.temperature = Math.max(22, cell.temperature - 28);
    if (cell.temperature < 70) {
      cell.overheated = false;
    }
    return true;
  }

  /**
   * Cycles dormant spore dead-ends between safe patrol positions on a timer
   * without disrupting existing pathways, stations, or collision rules.
   * @param {number} dt - Delta time in seconds.
   */
  updateHazards(dt) {
    this.hazardTimer += dt;
    if (this.hazardTimer < this.hazardInterval) return;
    this.hazardTimer = 0;

    let moved = false;
    for (const cycle of this.hazardCycles) {
      const currPos = cycle.cells[cycle.index];
      const nextIndex = (cycle.index + 1) % cycle.cells.length;
      const nextPos = cycle.cells[nextIndex];

      const currCell = this.cells[currPos.row]?.[currPos.col];
      const nextCell = this.cells[nextPos.row]?.[nextPos.col];

      if (currCell?.type === 'dead-end' && nextCell?.type === 'empty') {
        currCell.type = 'empty';
        currCell.ports = [false, false, false, false];
        currCell.connected = false;
        currCell.vapors = [];

        nextCell.type = 'dead-end';
        nextCell.ports = [...cycle.ports];
        cycle.index = nextIndex;
        moved = true;
      }
    }

    if (moved) {
      this.recomputeConnections();
    }
  }

  /**
   * Returns true when every collection vessel is connected and receiving compatible vapor.
   * @returns {boolean}
   */
  isSolved() {
    let vesselCount = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.cells[r][c];
        if (cell.type === 'station' && cell.stationRole === 'vessel') {
          vesselCount++;
          if (!cell.connected || !cell.compatible) return false;
        }
      }
    }
    return vesselCount > 0;
  }

  /**
   * Evaluates purity across all collection flasks against the required vapor fractions.
   * Only valid, compatible combinations containing all required fractions produce pure elixir.
   * @param {string[]} [requiredVapors=['ether', 'mist']]
   * @returns {{ purity: number, pureVessels: number, totalVessels: number, allPure: boolean }}
   */
  getPurityReport(requiredVapors = ['ether', 'mist']) {
    let totalVessels = 0;
    let pureVessels = 0;
    let puritySum = 0;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.cells[r][c];
        if (cell.type !== 'station' || cell.stationRole !== 'vessel') continue;

        totalVessels++;
        const valid =
          cell.connected &&
          cell.compatible &&
          !cell.overheated &&
          !this.hasMisalignedPorts(r, c) &&
          cell.vapors.length > 0;

        if (!valid) {
          cell.isPure = false;
          continue;
        }

        const matched = requiredVapors.filter((v) => cell.vapors.includes(v)).length;
        const ratio = matched / requiredVapors.length;
        cell.isPure = ratio === 1;
        if (cell.isPure) pureVessels++;
        puritySum += ratio * 100;
      }
    }

    const purity = totalVessels > 0 ? Math.round(puritySum / totalVessels) : 0;
    return {
      purity,
      pureVessels,
      totalVessels,
      allPure: totalVessels > 0 && pureVessels === totalVessels,
    };
  }
}
