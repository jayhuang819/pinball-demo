/**
 * Dragon Ball Z 3D Pinball Shared 2D Steel-Ball Physics Engine
 * Models a solid 16mm steel ball rolling on an inclined wooden board
 * with thin steel nails (low restitution, tangential friction, rotational inertia)
 * and a realistic Hooke's-law spring plunger.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PinballPhysics = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---- Board Geometry Constants (Logical Pixels, ~1px = 0.75mm) ----
  const BOARD = {
    WIDTH: 460,
    HEIGHT: 610,
    LEFT_WALL: 24,
    RIGHT_WALL: 436,
    LAUNCH_WALL_X: 408,
    LAUNCH_WALL_TOP: 152,
    LAUNCH_LANE_CX: 422,
    PLUNGER_REST_Y: 548,
    ARCH_CX: 230,
    ARCH_CY: 155,
    ARCH_RX: 206, // Right edge 436, Left edge 24 (C1 tangent with vertical walls)
    ARCH_RY: 122, // Apex at y = 33
    FIN_TOP_Y: 452,
    FLOOR_Y: 568,
    SENSOR_Y: 542,
    FIN_HALF_W: 3.0,
    NUM_SLOTS: 11,
    BALL_R: 8.5,  // 16mm chrome steel ball (diameter ~17px)
    PEG_R: 2.9,   // Slender steel nail / pin (diameter ~5.8px)
  };

  BOARD.PLAY_WIDTH = BOARD.LAUNCH_WALL_X - BOARD.LEFT_WALL; // 384
  BOARD.SLOT_W = BOARD.PLAY_WIDTH / BOARD.NUM_SLOTS; // 34.909...
  BOARD.PLAY_CX = (BOARD.LEFT_WALL + BOARD.LAUNCH_WALL_X) / 2; // 216

  // ---- Heavy Steel Ball + Thin Steel Nail Physics Parameters ----
  // Rolling solid sphere effective acceleration: a = (5/7) * g * sin(9.5 deg)
  // Low restitution on thin steel nails (0.30) & wood (0.26) -> crisp, heavy, low-bounce deflections!
  const PHYSICS = {
    GRAVITY: 760,             // Heavy rolling-sphere downslope acceleration (px/s^2)
    DT: 1 / 60,               // Base frame step (s)
    SUBSTEPS: 10,             // 600 Hz sub-stepping -> zero tunneling at any speed
    RESTITUTION_PEG: 0.30,    // Heavy steel ball on thin steel nail (short crisp deflection)
    RESTITUTION_WALL: 0.26,   // Steel ball on lacquered wooden rail
    RESTITUTION_KICKER: 0.36, // Side wall deflector nail/guide
    RESTITUTION_FIN: 0.20,    // Steel ball on lane divider fin
    NAIL_TANGENTIAL_DAMP: 0.90, // Tangential friction/spin transfer on steel nail contact
    WALL_TANGENTIAL_DAMP: 0.96, // Tangential friction on wood wall impact
    DRAG_PER_SUB: 0.99945,    // Realistic wooden board rolling resistance per substep
    ARCH_FRICTION: 0.9966,    // Rolling rail friction along curved top wood/acrylic arch
    SPRING_JITTER: 0.018,     // Realistic +/-1.8% physical hand/spring release variance
    PEG_ANGLE_JITTER: 0.025,  // Micro surface roughness / nail wear variance (rad)
  };

  // ---- Realistic Spring Plunger Velocity Curve (0%..100% pull distance) ----
  // 0%..17% pull: too weak -> heavy marble rolls partway up launch lane & falls back down onto plunger!
  // 18%..38% pull: light -> clears top-right shoulder into right slots (S8-S11)
  // 39%..70% pull: medium -> crests top center into middle slots (S4-S8)
  // 71%..100% pull: strong -> whips around top arch into left slots (S1-S4)
  function powerToVelocity(powerPct) {
    const p = Math.max(0, Math.min(100, powerPct)) / 100;
    if (p <= 0.16) {
      // Weak pull (0%..16%): 200 -> 820 px/s -> heavy marble rises partway and rolls back down!
      return 200 + (p / 0.16) * 620;
    }
    // Active playfield launch range (17%..100%): smooth Hooke's law climb 920 -> 1450 px/s
    const u = (p - 0.16) / 0.84;
    return 920 + u * 530;
  }

  // ---- Nail Layout Definition (52 Symmetric Steel Nails + 8 Wall Deflectors) ----
  // Upper row nails have orange guide sleeves (redCap: true);
  // Lower Galton lattice nails are gleaming slender steel nails.
  function buildPegs() {
    const pegs = [];
    const addRow = (rowIdx, zone, coords, redCap) => {
      for (const [x, y] of coords) {
        pegs.push({ x, y, r: BOARD.PEG_R, row: rowIdx, zone, redCap: Boolean(redCap) });
      }
    };

    // Row 0: Upper Arch Deflector Nails (7 red-sleeved guide pins matching photo)
    addRow(0, 'arch_deflector', [
      [76, 134], [122, 112], [169, 100], [216, 96], [263, 100], [310, 112], [356, 134],
    ], true);

    // Row 1: Upper-Mid Deflector Nails (8 red-sleeved nails)
    addRow(1, 'galton_1', [
      [56, 178], [102, 178], [148, 178], [193, 178], [239, 178], [284, 178], [330, 178], [376, 178],
    ], true);

    // Row 2: Steel Galton Lattice Tier 2 (7 steel nails)
    addRow(2, 'galton_2', [
      [78, 224], [124, 224], [170, 224], [216, 224], [262, 224], [308, 224], [354, 224],
    ], false);

    // Row 3: Steel Galton Lattice Tier 3 (8 steel nails)
    addRow(3, 'galton_3', [
      [56, 270], [102, 270], [148, 270], [193, 270], [239, 270], [284, 270], [330, 270], [376, 270],
    ], false);

    // Row 4: Steel Galton Lattice Tier 4 (7 steel nails)
    addRow(4, 'galton_4', [
      [78, 316], [124, 316], [170, 316], [216, 316], [262, 316], [308, 316], [354, 316],
    ], false);

    // Row 5: Steel Galton Lattice Tier 5 (8 steel nails)
    addRow(5, 'galton_5', [
      [56, 362], [102, 362], [148, 362], [193, 362], [239, 362], [284, 362], [330, 362], [376, 362],
    ], false);

    // Row 6: Lower Gatekeeper Nails (7 steel nails above divider fins)
    addRow(6, 'lower_gate', [
      [74, 406], [121, 406], [168, 406], [216, 406], [264, 406], [311, 406], [358, 406],
    ], false);

    return pegs;
  }

  // ---- Side Wall Kicker Guides (Flush-mounted so marbles never wedge or slide down gutter) ----
  function buildWallKickers() {
    return [
      { x: BOARD.LEFT_WALL + 2, y: 162, r: 12.0, side: 'left', isUpper: true },
      { x: BOARD.LEFT_WALL + 1, y: 248, r: 8.0, side: 'left' },
      { x: BOARD.LEFT_WALL + 1, y: 340, r: 8.0, side: 'left' },
      { x: BOARD.LEFT_WALL + 1, y: 416, r: 7.5, side: 'left' },
      { x: BOARD.LAUNCH_WALL_X - 2, y: 162, r: 9.0, side: 'right', isUpper: true },
      { x: BOARD.LAUNCH_WALL_X - 1, y: 248, r: 8.0, side: 'right' },
      { x: BOARD.LAUNCH_WALL_X - 1, y: 340, r: 8.0, side: 'right' },
      { x: BOARD.LAUNCH_WALL_X - 1, y: 416, r: 7.5, side: 'right' },
    ];
  }

  // ---- Bottom Lane Divider Fins (10 internal orange fins forming 11 slots) ----
  function buildDividers() {
    const dividers = [];
    for (let i = 1; i < BOARD.NUM_SLOTS; i++) {
      dividers.push({
        x: BOARD.LEFT_WALL + i * BOARD.SLOT_W,
        topY: BOARD.FIN_TOP_Y,
        bottomY: BOARD.FLOOR_Y,
        halfW: BOARD.FIN_HALF_W,
      });
    }
    return dividers;
  }

  const PEGS = buildPegs();
  const WALL_KICKERS = buildWallKickers();
  const DIVIDERS = buildDividers();

  // ---- Seeded PRNG (Mulberry32) ----
  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getSlotCenterX(slotIndex) {
    return BOARD.LEFT_WALL + (slotIndex + 0.5) * BOARD.SLOT_W;
  }

  function getSlotFromX(x) {
    const idx = Math.floor((x - BOARD.LEFT_WALL) / BOARD.SLOT_W);
    return Math.max(0, Math.min(BOARD.NUM_SLOTS - 1, idx));
  }

  function createBall(powerPct, options) {
    const opts = options || {};
    const rng = opts.rng || Math.random;
    const baseV = powerToVelocity(powerPct);
    const jitterScale = opts.noJitter ? 0 : PHYSICS.SPRING_JITTER;
    const u = (rng() + rng() - 1) * jitterScale;
    const v0 = baseV * (1 + u);
    const vx0 = opts.noJitter ? 0 : (rng() - 0.5) * 16;

    return {
      x: BOARD.LAUNCH_LANE_CX,
      y: BOARD.PLUNGER_REST_Y,
      vx: vx0,
      vy: -v0,
      r: BOARD.BALL_R,
      powerPct,
      hasExitedLaunch: false,
      settled: false,
      relaunchNeeded: false,
      slot: -1,
      time: 0,
      pegHits: 0,
      stallTimer: 0,
      guidedMode: opts.guidedMode || 'pure',
      targetSlot: typeof opts.targetSlot === 'number' ? opts.targetSlot : -1,
      lastHitPeg: -1,
    };
  }

  // ---- Exact Closest Point on Top Semi-Ellipse (4 Newton Iterations) ----
  function collideTopArch(ball) {
    if (ball.y >= BOARD.ARCH_CY) return false;
    const cx = BOARD.ARCH_CX;
    const cy = BOARD.ARCH_CY;
    const rx = BOARD.ARCH_RX;
    const ry = BOARD.ARCH_RY;
    const dx = ball.x - cx;
    const dy = ball.y - cy;

    const normSq = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
    if (normSq < 0.72) return false;

    let t = Math.atan2(dy / ry, dx / rx);
    if (t > 0) t = t < Math.PI / 2 ? 0 : -Math.PI;

    for (let k = 0; k < 4; k++) {
      const ct = Math.cos(t);
      const st = Math.sin(t);
      const ex = rx * ct;
      const ey = ry * st;
      const f = (ex - dx) * (-rx * st) + (ey - dy) * (ry * ct);
      const df =
        rx * rx * st * st +
        ry * ry * ct * ct -
        (ex - dx) * (rx * ct) -
        (ey - dy) * (ry * st);
      if (Math.abs(df) < 1e-9) break;
      t -= f / df;
      if (t > 0) t = 0;
      if (t < -Math.PI) t = -Math.PI;
    }

    const ct = Math.cos(t);
    const st = Math.sin(t);
    const ex = cx + rx * ct;
    const ey = cy + ry * st;

    let nx = -ry * ct;
    let ny = -rx * st;
    const nLen = Math.hypot(nx, ny);
    nx /= nLen;
    ny /= nLen;

    const dist = (ball.x - ex) * nx + (ball.y - ey) * ny;
    if (dist < ball.r) {
      const pen = ball.r - dist;
      ball.x += nx * pen;
      ball.y += ny * pen;

      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        // Heavy steel ball hugs curved wood rail smoothly without popping off
        const e = Math.abs(vn) < 55 ? 0.04 : PHYSICS.RESTITUTION_WALL * 0.5;
        ball.vx -= (1 + e) * vn * nx;
        ball.vy -= (1 + e) * vn * ny;
        ball.vx *= PHYSICS.ARCH_FRICTION;
        ball.vy *= PHYSICS.ARCH_FRICTION;
      }
      return true;
    }
    return false;
  }

  // ---- Heavy Steel Ball vs Thin Steel Nail / Bumper Collision ----
  function collideCircle(ball, cx, cy, cr, restitution, rng, isPeg, pegIdx) {
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const minDist = ball.r + cr;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist) return false;

    const dist = Math.sqrt(distSq) || 0.0001;
    let nx = dx / dist;
    let ny = dy / dist;

    const pen = minDist - dist;
    ball.x += nx * pen;
    ball.y += ny * pen;

    if (isPeg && rng) {
      const ang = (rng() - 0.5) * 2 * PHYSICS.PEG_ANGLE_JITTER;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rnx = nx * ca - ny * sa;
      const rny = nx * sa + ny * ca;
      nx = rnx;
      ny = rny;
    }

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      // Decompose into normal + tangential components for realistic spin/friction loss
      const tx = -ny;
      const ty = nx;
      const vt = ball.vx * tx + ball.vy * ty;

      // Very low upward bounce on heavy glass-on-steel collision
      const impactSpeed = -vn;
      const newVn = impactSpeed * restitution;
      const newVt = vt * (isPeg ? PHYSICS.NAIL_TANGENTIAL_DAMP : PHYSICS.WALL_TANGENTIAL_DAMP);

      ball.vx = nx * newVn + tx * newVt;
      ball.vy = ny * newVn + ty * newVt;

      // Prevent dead-top balancing on a rounded nail head under low restitution
      if (isPeg && ny < -0.75 && Math.abs(ball.vx) < 22) {
        const side = ball.x >= cx ? 1 : -1;
        ball.vx += side * 24;
      }

      if (isPeg && impactSpeed > 32) {
        ball.pegHits++;
        ball.lastHitPeg = pegIdx;

        // Optional educational guided demo mode (OFF in default pure physics mode)
        if (ball.guidedMode === 'micro_bias' && ball.targetSlot >= 0 && ball.y > 140 && ball.y < 385) {
          const targetX = getSlotCenterX(ball.targetSlot);
          let aimX = targetX;
          if (Math.abs(targetX - cx) < 14) {
            aimX = cx + (ball.x >= cx ? 24 : -24);
          }
          const errX = aimX - ball.x;
          const progress = Math.max(0, Math.min(1, (ball.y - 140) / 245));
          const desiredVx = Math.max(-200, Math.min(200, errX * (1.2 + 2.0 * progress)));
          const blend = 0.35 + 0.45 * progress;
          ball.vx = ball.vx * (1 - blend) + desiredVx * blend;
        }
        return true;
      }
      return !isPeg && impactSpeed > 32;
    }
    return false;
  }

  function collideVerticalWall(ball, wallX, topY, bottomY, halfW, restitution, rng) {
    if (ball.y < topY) {
      return collideCircle(ball, wallX, topY, halfW, restitution, rng, false, -1);
    }
    if (ball.y <= bottomY) {
      const dx = ball.x - wallX;
      const minX = ball.r + halfW;
      if (Math.abs(dx) < minX) {
        const sign = dx >= 0 ? 1 : -1;
        ball.x = wallX + sign * minX;
        if (ball.vx * sign < 0) {
          ball.vx = -ball.vx * restitution;
          ball.vy *= PHYSICS.WALL_TANGENTIAL_DAMP;
        }
        return true;
      }
    }
    return false;
  }

  function stepBall(ball, options) {
    if (ball.settled || ball.relaunchNeeded) return null;

    const opts = options || {};
    const rng = opts.rng || Math.random;
    const subDt = PHYSICS.DT / PHYSICS.SUBSTEPS;
    const events = [];

    for (let s = 0; s < PHYSICS.SUBSTEPS; s++) {
      // Heavy inclined-plane rolling gravity
      ball.vy += PHYSICS.GRAVITY * subDt;

      // Optional educational guided demo mode (OFF in default pure physics mode)
      if (
        ball.guidedMode === 'micro_bias' &&
        ball.hasExitedLaunch &&
        ball.targetSlot >= 0 &&
        ball.y > 260 &&
        ball.y < BOARD.FIN_TOP_Y + 2
      ) {
        const targetX = getSlotCenterX(ball.targetSlot);
        if (ball.y < 412) {
          let aimX = targetX;
          for (let i = PEGS.length - 7; i < PEGS.length; i++) {
            const p = PEGS[i];
            if (Math.abs(aimX - p.x) < 13) {
              aimX += ball.x <= p.x ? -15 : 15;
              break;
            }
          }
          const errX = aimX - ball.x;
          const steerAcc = Math.max(-1300, Math.min(1300, errX * 15 - ball.vx * 3.8));
          ball.vx += steerAcc * subDt;
        } else if (ball.vy > 10 && ball.y < BOARD.FIN_TOP_Y - 8) {
          const dy = Math.max(3, BOARD.FIN_TOP_Y - 14 - ball.y);
          const tToFin = Math.max(0.02, dy / Math.max(95, ball.vy));
          const desiredVx = Math.max(-440, Math.min(440, (targetX - ball.x) / tToFin));
          ball.vx += (desiredVx - ball.vx) * Math.min(1, 100 * subDt);
        }
      }

      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      ball.vx *= PHYSICS.DRAG_PER_SUB;
      ball.vy *= PHYSICS.DRAG_PER_SUB;

      if (!ball.hasExitedLaunch && ball.x < BOARD.LAUNCH_WALL_X - ball.r - 1) {
        ball.hasExitedLaunch = true;
        events.push({ type: 'launch_exit' });
      }

      // 1. Top elliptical arch
      if (collideTopArch(ball)) {
        if (s === 0) events.push({ type: 'arch' });
      }

      // 2. Outer left & right walls
      if (ball.y >= BOARD.ARCH_CY) {
        if (ball.x - ball.r < BOARD.LEFT_WALL) {
          ball.x = BOARD.LEFT_WALL + ball.r;
          if (ball.vx < 0) {
            const impact = Math.abs(ball.vx);
            ball.vx = -ball.vx * PHYSICS.RESTITUTION_WALL;
            ball.vy *= PHYSICS.WALL_TANGENTIAL_DAMP;
            if (impact > 45) events.push({ type: 'wall', speed: impact });
          }
        }
        if (ball.x + ball.r > BOARD.RIGHT_WALL) {
          ball.x = BOARD.RIGHT_WALL - ball.r;
          if (ball.vx > 0) {
            const impact = Math.abs(ball.vx);
            ball.vx = -ball.vx * PHYSICS.RESTITUTION_WALL;
            ball.vy *= PHYSICS.WALL_TANGENTIAL_DAMP;
            if (impact > 45) events.push({ type: 'wall', speed: impact });
          }
        }
      }

      // 3. Launch lane inner wall + One-Way Gate
      if (ball.hasExitedLaunch) {
        if (ball.x + ball.r > BOARD.LAUNCH_WALL_X) {
          ball.x = BOARD.LAUNCH_WALL_X - ball.r;
          if (ball.vx > 0) {
            const impact = Math.abs(ball.vx);
            ball.vx = -ball.vx * PHYSICS.RESTITUTION_WALL;
            ball.vy *= PHYSICS.WALL_TANGENTIAL_DAMP;
            if (impact > 45) events.push({ type: 'wall', speed: impact });
          }
        }
      } else {
        collideVerticalWall(
          ball,
          BOARD.LAUNCH_WALL_X,
          BOARD.LAUNCH_WALL_TOP,
          BOARD.FLOOR_Y,
          2.5,
          PHYSICS.RESTITUTION_WALL,
          rng
        );
      }

      // 4. Steel nail collisions + Side wall kickers
      if (ball.hasExitedLaunch && ball.y > 75 && ball.y < 430) {
        for (let i = 0; i < PEGS.length; i++) {
          const p = PEGS[i];
          if (Math.abs(ball.y - p.y) > 15 || Math.abs(ball.x - p.x) > 15) continue;
          const speedBefore = Math.hypot(ball.vx, ball.vy);
          if (collideCircle(ball, p.x, p.y, p.r, PHYSICS.RESTITUTION_PEG, rng, true, i)) {
            events.push({ type: 'peg', pegIdx: i, speed: speedBefore });
          }
        }
        for (let i = 0; i < WALL_KICKERS.length; i++) {
          const k = WALL_KICKERS[i];
          if (Math.abs(ball.y - k.y) > 22 || Math.abs(ball.x - k.x) > 22) continue;
          const speedBefore = Math.hypot(ball.vx, ball.vy);
          if (collideCircle(ball, k.x, k.y, k.r, PHYSICS.RESTITUTION_KICKER, rng, false, -1)) {
            events.push({ type: 'kicker', idx: i, speed: speedBefore });
          }
        }
      }

      // 5. Bottom orange divider fins
      if (ball.hasExitedLaunch && ball.y > BOARD.FIN_TOP_Y - ball.r - 4) {
        for (let i = 0; i < DIVIDERS.length; i++) {
          const d = DIVIDERS[i];
          if (Math.abs(ball.x - d.x) > ball.r + d.halfW + 4) continue;
          const speedBefore = Math.hypot(ball.vx, ball.vy);
          if (collideVerticalWall(ball, d.x, d.topY, d.bottomY, d.halfW, PHYSICS.RESTITUTION_FIN, rng)) {
            if (speedBefore > 35) events.push({ type: 'fin', speed: speedBefore });
          }
        }
      }

      // 6. Bottom floor
      if (ball.y + ball.r > BOARD.FLOOR_Y) {
        ball.y = BOARD.FLOOR_Y - ball.r;
        if (ball.vy > 0) ball.vy = -ball.vy * 0.18;
        ball.vx *= 0.82;
      }

      // 7. Weak pull fell back down onto the spring plunger (completely natural!)
      if (!ball.hasExitedLaunch && ball.y >= BOARD.PLUNGER_REST_Y - 1 && ball.vy > 0) {
        ball.relaunchNeeded = true;
        ball.vx = 0;
        ball.vy = 0;
        ball.y = BOARD.PLUNGER_REST_Y;
        events.push({ type: 'relaunch' });
        break;
      }

      // 8. Optical slot sensor trigger
      if (ball.hasExitedLaunch && ball.y >= BOARD.SENSOR_Y) {
        ball.settled = true;
        ball.slot = getSlotFromX(ball.x);
        events.push({ type: 'slot', slot: ball.slot });
        break;
      }
    }

    ball.time += PHYSICS.DT;

    // Anti-stall micro-vibration if a marble balances dead-center on a nail apex
    if (!ball.settled && !ball.relaunchNeeded && ball.hasExitedLaunch) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < 14) {
        ball.stallTimer += PHYSICS.DT;
        if (ball.stallTimer > 0.18) {
          ball.vx += (rng() < 0.5 ? -1 : 1) * 26;
          ball.vy += 14;
          ball.stallTimer = 0;
        }
      } else {
        ball.stallTimer = 0;
      }
    }

    return events;
  }

  function simulateShot(powerPct, options) {
    const ball = createBall(powerPct, options);
    const maxFrames = 60 * 12;
    for (let f = 0; f < maxFrames; f++) {
      stepBall(ball, options);
      if (ball.settled || ball.relaunchNeeded) break;
    }
    return {
      slot: ball.slot,
      settled: ball.settled,
      relaunchNeeded: ball.relaunchNeeded,
      time: ball.time,
      pegHits: ball.pegHits,
      powerPct,
    };
  }

  function runMonteCarlo(samplesPerPower, powerValues, seed) {
    const rng = createRng(seed || 20261224);
    const counts = new Array(BOARD.NUM_SLOTS).fill(0);
    const byPower = {};
    let totalSettled = 0;
    let totalRelaunch = 0;
    let totalStuck = 0;
    let totalPegHits = 0;

    for (const p of powerValues) {
      const pCounts = new Array(BOARD.NUM_SLOTS).fill(0);
      let pSettled = 0;
      let pRelaunch = 0;
      for (let i = 0; i < samplesPerPower; i++) {
        const res = simulateShot(p, { rng });
        if (res.settled && res.slot >= 0) {
          counts[res.slot]++;
          pCounts[res.slot]++;
          totalSettled++;
          pSettled++;
          totalPegHits += res.pegHits;
        } else if (res.relaunchNeeded) {
          totalRelaunch++;
          pRelaunch++;
        } else {
          totalStuck++;
        }
      }
      byPower[p] = {
        counts: pCounts,
        probs: pCounts.map((c) => (pSettled > 0 ? c / pSettled : 0)),
        settled: pSettled,
        relaunchRate: pRelaunch / samplesPerPower,
      };
    }

    return {
      totalSamples: samplesPerPower * powerValues.length,
      totalSettled,
      totalRelaunch,
      totalStuck,
      avgPegHits: totalSettled > 0 ? totalPegHits / totalSettled : 0,
      counts,
      probs: counts.map((c) => (totalSettled > 0 ? c / totalSettled : 0)),
      byPower,
    };
  }

  // ---- Arcade Multiplier Table (2, 4, 6, 8, 10) ----
  const MULTIPLIERS = [
    { mult: 2,  weight: 0.35, litCount: 4, label: '2倍',  color: '#38bdf8' },
    { mult: 4,  weight: 0.25, litCount: 3, label: '4倍',  color: '#4ade80' },
    { mult: 6,  weight: 0.18, litCount: 2, label: '6倍',  color: '#facc15' },
    { mult: 8,  weight: 0.13, litCount: 1, label: '8倍',  color: '#fb923c' },
    { mult: 10, weight: 0.09, litCount: 1, label: '10倍', color: '#f43f5e' },
  ];

  function rollMultiplier(rng) {
    const r = (rng || Math.random)();
    let acc = 0;
    for (const tier of MULTIPLIERS) {
      acc += tier.weight;
      if (r <= acc) return tier;
    }
    return MULTIPLIERS[MULTIPLIERS.length - 1];
  }

  function pickLitLanes(count, rng) {
    const rand = rng || Math.random;
    const pool = Array.from({ length: BOARD.NUM_SLOTS }, (_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, count).sort((a, b) => a - b);
  }

  return {
    BOARD,
    PHYSICS,
    PEGS,
    WALL_KICKERS,
    DIVIDERS,
    MULTIPLIERS,
    createRng,
    powerToVelocity,
    getSlotCenterX,
    getSlotFromX,
    createBall,
    stepBall,
    simulateShot,
    runMonteCarlo,
    rollMultiplier,
    pickLitLanes,
  };
});
