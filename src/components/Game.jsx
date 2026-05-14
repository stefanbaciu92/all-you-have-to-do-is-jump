import { useRef, useEffect, useState, useCallback } from 'react';
import { LEVELS } from '../game/levels';

// ─── Constants ────────────────────────────────────────────────────────────────
const W = 800, H = 450;
const GRAVITY = 0.336;
const JUMP_FORCE = -7.5;
const MAX_FALL = 8.4;
const SPD = 1.35;
const PW = 28, PH = 36;
const EW = 26, EH = 30;
const MAX_LIVES = 10;

// ─── Theme per level ──────────────────────────────────────────────────────────
const THEMES = [
  // Stage 1
  { ground: '#2d6e1b', top: '#4aaa2a', enemy: '#cc2211', coin: '#ffcc00', flag: '#ff5500', hill: '#1a4010' },
  { ground: '#4a1a7a', top: '#7a38c0', enemy: '#dd0077', coin: '#00ffcc', flag: '#ff00ee', hill: '#2a0a4a' },
  { ground: '#1a4a1a', top: '#38aa38', enemy: '#ff6600', coin: '#aaff22', flag: '#00ffaa', hill: '#0a2a0a' },
  { ground: '#3a0808', top: '#6a1010', enemy: '#ff0033', coin: '#ffaa00', flag: '#ff4400', hill: '#1a0404' },
  // Stage 2
  { ground: '#5a2000', top: '#aa4400', enemy: '#ff8800', coin: '#ffdd00', flag: '#ff6600', hill: '#2a1000' },
  { ground: '#4a1800', top: '#8a3200', enemy: '#ff6600', coin: '#ffcc00', flag: '#ff4400', hill: '#220c00' },
  { ground: '#3a0e00', top: '#722800', enemy: '#ff5500', coin: '#ffbb00', flag: '#ff3300', hill: '#1a0600' },
  { ground: '#2a0800', top: '#581800', enemy: '#ff4400', coin: '#ffaa00', flag: '#ff2200', hill: '#120400' },
  // Stage 3
  { ground: '#1a3a00', top: '#4a9a1a', enemy: '#88cc22', coin: '#ccff44', flag: '#44ff88', hill: '#0c1e00' },
  { ground: '#0e2e0e', top: '#3a8a1a', enemy: '#77bb22', coin: '#aaffaa', flag: '#55ff44', hill: '#071807' },
  { ground: '#122412', top: '#2e7a12', enemy: '#66aa22', coin: '#99ff88', flag: '#44ee33', hill: '#060f06' },
  { ground: '#0a1e0a', top: '#226622', enemy: '#55991e', coin: '#88ff66', flag: '#33dd22', hill: '#040c04' },
];

// stageIdx = Math.floor(levelIdx / 4);  levelPosInStage = levelIdx % 4
const STAGE_POWERUP = ['fireball', 'shield', 'fireball']; // indexed by stageIdx

// ─── Difficulty ───────────────────────────────────────────────────────────────
const DIFFICULTIES = [
  { label: 'Easy',   mult: 0.3, color: '#44ff88', desc: 'Mobs at 30% speed' },
  { label: 'Medium', mult: 0.6, color: '#ffdd00', desc: 'Mobs at 60% speed' },
  { label: 'Hard',   mult: 1.0, color: '#ff4444', desc: 'Full speed — good luck' },
];

// ─── Build game state ─────────────────────────────────────────────────────────
function buildGame(levelIdx, lives, score, hasPowerup = false, powerupType = 'fireball', diffMult = 1.0) {
  const ld  = LEVELS[levelIdx];
  const rng = (n) => Math.random() * n;
  const stageIdx       = Math.floor(levelIdx / 4);
  const levelPosInStage = levelIdx % 4;
  // Reset powerup when entering the first level of a new stage
  const effectivePowerup     = levelPosInStage === 0 ? false : hasPowerup;
  const effectivePowerupType = levelPosInStage === 0 ? STAGE_POWERUP[stageIdx] : powerupType;

  return {
    phase: 'levelintro',
    levelIdx,
    worldW: ld.worldW,
    bg1: ld.bg1,
    bg2: ld.bg2,
    name: ld.name,
    lives,
    score,
    coinsCollected: 0,
    platforms: ld.platforms.map(p => ({
      ...p,
      ox: p.x,
      oy: p.y,
      pvx: 0,
      pvy: 0,
      ...(p.crumble ? { crumbling: false, crumbleTimer: 0, broken: false } : {}),
      ...(ld.isBoss && p.y < 418 ? { fbHp: getPlatFbHp(diffMult), fbBroken: false } : {}),
    })),
    enemies: ld.enemies.map(e => ({
      x: e.x,
      y: e.y - EH,
      w: EW,
      h: EH,
      x1: e.x1,
      x2: e.x2,
      spd: e.spd * diffMult,
      dir: 1,
      alive: true,
      hp: 3,
      hitFlash: 0,
      fireTimer: Math.floor(rng(200)),
    })),
    coins: ld.coins.map(c => ({
      x: c.x,
      y: c.y,
      r: 8,
      collected: false,
      phase: rng(Math.PI * 2),
    })),
    goal: { x: ld.goal.x, y: ld.goal.y, w: 32, h: 50 },
    player: {
      x: ld.start.x,
      y: ld.start.y - PH,
      vx: 0,
      vy: 0,
      w: PW,
      h: PH,
      onGround: false,
      jumpsLeft: 2,
      facingRight: true,
      invincible: 120,        // spawn immunity (2 s)
      standingOn: null,
      hasPowerup: effectivePowerup,
      powerupType: effectivePowerupType,
      shootCooldown: 0,
      shieldTimer: 0,         // frames remaining on active shield
      shieldCooldown: 0,      // frames until shield can be reactivated
      onVine: null,           // index into gs.vines, or null
      vineGrabCooldown: 0,
    },
    worldH: ld.worldH || H,
    camera: {
      x: 0,
      y: ld.isVineLevel ? Math.max(0, (ld.worldH || H) - H) : 0,
    },
    particles: [],
    playerBullets: [],
    enemyBullets: [],
    powerups: (ld.powerups || []).map(pu => ({ ...pu, collected: false })),
    vines: ld.vines || [],
    wallMobs: (ld.wallMobs || []).map(wm => ({
      x: wm.x, y: wm.y, side: wm.side || 'left',
      w: 24, h: 24,
      alive: true,
      fireTimer: Math.floor(rng(200)),
      hp: 3,
    })),
    isVineLevel: ld.isVineLevel || false,
    stageIdx,
    diffMult,
    timer: 0,
    prevJump: false,
    prevShoot: false,
    powerupMsg: null,    // { type, timer } — shown after pickup
    powerupMsgTimer: 0,
    stars: Array.from({ length: 55 }, () => ({
      x: rng(ld.worldW),
      y: rng(H * 0.72),
      r: rng(1.4) + 0.3,
      layer: Math.floor(rng(3)),
    })),
    hills: Array.from({ length: 18 }, (_, i) => ({
      x: i * (ld.worldW / 18) + rng(80) - 40,
      y: H - 60 - rng(70),
      w: 100 + rng(80),
      layer: rng(1) < 0.5 ? 0 : 1,
    })),
    boss: ld.isBoss ? {
      x: 325, y: 140,
      w: 150, h: 110,
      hp: stageIdx === 0 ? 23 : stageIdx === 1 ? 33 : 38,
      maxHp: stageIdx === 0 ? 23 : stageIdx === 1 ? 33 : 38,
      vx: 1.0,
      floatT: 0,
      hitTimer: 0,
      alive: true,
      // Ground weak spot
      weakSpot: { x: 220, w: 80, active: true, timer: 0, respawnTimer: 0 },
      // Fireballs
      fireTimer: 90,
      fireballs: [],
      stageIdx,
      mirrorTimer: 0,
      mirrorActive: false,
      mirrorDuration: 0,
      walls: [],
      wallTimer: 0,
      berserk: false,
      berserkTimer: 0,
      dynPlatTimer: Math.floor(Math.random() * 300),
    } : null,
    introTimer: ld.isBoss ? 60 : 0,   // boss fight start: 1 s fade-from-black
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function aabb(a, b) {
  return (
    a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y
  );
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function spawnParticles(arr, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    arr.push({
      x, y,
      vx: (Math.random() - 0.5) * 7,
      vy: -Math.random() * 5 - 1,
      r: Math.random() * 4 + 2,
      life: 1,
      decay: Math.random() * 0.05 + 0.025,
      color,
    });
  }
}

function getVineX(vine, timer) {
  if (!vine.swinging) return vine.x;
  return vine.x + Math.sin(timer * (vine.spd ?? 1) * 0.05) * (vine.amp ?? 0);
}

// ─── Physics ──────────────────────────────────────────────────────────────────
function updatePlatforms(gs) {
  const t = gs.timer;
  const crumbleDur = getCrumbleDuration(gs.diffMult);
  for (const p of gs.platforms) {
    const prevX = p.x;
    const prevY = p.y;
    if (p.mx) p.x = p.ox + Math.sin(t * 0.0132 * (p.ms ?? 1)) * p.mr;
    if (p.my) p.y = p.oy + Math.sin(t * 0.0132 * (p.ms ?? 1)) * p.mr;
    p.pvx = p.x - prevX;
    p.pvy = p.y - prevY;

    if (p.crumble && p.crumbling && !p.broken) {
      p.crumbleTimer++;
      if (p.crumbleTimer >= crumbleDur) {
        p.broken = true;
        p.crumbleTimer = crumbleDur;
      }
    }
  }
  // Purge expired dynamic boss platforms
  if (gs.platforms.some(p => p.isDynBoss && p.broken)) {
    gs.platforms = gs.platforms.filter(p => !(p.isDynBoss && p.broken));
  }
}

function resolvePlayer(gs) {
  if (gs.player.onVine !== null) return; // vine physics handled in updatePlayer
  const p = gs.player;

  // Horizontal move + resolve
  p.x += p.vx;
  p.x = clamp(p.x, 0, gs.worldW - p.w);

  for (const pl of gs.platforms) {
    if ((pl.crumble && pl.broken) || pl.fbBroken) continue;
    if (!aabb(p, pl)) continue;
    // Skip horizontal push when player is sitting on top of (or above) this platform.
    // Without this guard, an upward-moving platform that has risen into the player's
    // feet triggers a sideways push that ejects the player off the edge.
    if (p.y + p.h / 2 < pl.y) continue;
    const overlapR = p.x + p.w - pl.x;
    const overlapL = pl.x + pl.w - p.x;
    if (overlapR < overlapL) { p.x -= overlapR; p.vx = 0; }
    else                     { p.x += overlapL; p.vx = 0; }
  }

  // Vertical move + resolve
  p.y += p.vy;
  p.onGround = false;
  p.standingOn = null;

  for (const pl of gs.platforms) {
    if ((pl.crumble && pl.broken) || pl.fbBroken) continue;
    if (!aabb(p, pl)) continue;
    const overlapB = p.y + p.h - pl.y;
    const overlapT = pl.y + pl.h - p.y;

    if (overlapB > 0 && overlapB < overlapT) {
      p.y -= overlapB;
      p.vy = 0;
      p.onGround = true;
      p.jumpsLeft = 2;
      p.standingOn = pl;
    } else if (overlapT > 0 && p.vy < 0) {
      p.y += overlapT;
      p.vy = 0;
    }
  }

  // Boss walls — horizontal collision
  for (const w of (gs.boss?.walls ?? [])) {
    if (!aabb(p, w)) continue;
    if (p.y + p.h / 2 < w.y) continue;
    const overlapR = p.x + p.w - w.x;
    const overlapL = w.x + w.w - p.x;
    if (overlapR < overlapL) { p.x -= overlapR; p.vx = 0; }
    else                     { p.x += overlapL; p.vx = 0; }
  }

  // Carry player horizontally on moving platforms.
  // Vertical carry is not needed: the collision loop above already snaps
  // p.y = pl.y - p.h every frame the player is in contact, so adding pvy
  // here would double-count and push the player into the platform.
  if (p.standingOn) {
    p.x += p.standingOn.pvx;
    p.x = clamp(p.x, 0, gs.worldW - p.w);
  }
}

function updatePlayer(gs, keys) {
  const p = gs.player;

  // ── Vine mode ─────────────────────────────────────────────────────────────
  if (p.onVine !== null) {
    const vine = gs.vines[p.onVine];
    if (!vine) {
      p.onVine = null;
    } else {
      const vineX    = getVineX(vine, gs.timer);
      const climbUp  = keys.has('ArrowUp')    || keys.has('w') || keys.has('W');
      const climbDn  = keys.has('ArrowDown')  || keys.has('s') || keys.has('S');
      const jumpOff  = keys.has(' ') && !gs.prevJump;
      const goLeft   = keys.has('ArrowLeft')  || keys.has('a') || keys.has('A');
      const goRight  = keys.has('ArrowRight') || keys.has('d') || keys.has('D');

      // Track swinging vine
      p.x  = vineX - p.w / 2;
      p.vx = 0;

      // Climb / slide
      if      (climbUp) p.vy = -2.8;
      else if (climbDn) p.vy =  2.8;
      else              p.vy *= 0.75;

      p.y += p.vy;
      if (p.y < vine.y1)           { p.y = vine.y1;           p.vy = 0; }
      if (p.y + p.h > vine.y2)     { p.y = vine.y2 - p.h;     p.vy = 0; }

      // Only Space detaches from vine
      if (jumpOff) {
        p.onVine = null;
        p.vineGrabCooldown = 22;
        p.vy = JUMP_FORCE;
        p.jumpsLeft = 1;
        if (goLeft)  { p.vx = -SPD; p.facingRight = false; }
        if (goRight) { p.vx =  SPD; p.facingRight = true;  }
        spawnParticles(gs.particles, p.x + p.w / 2, p.y + p.h, 6, '#44aa33');
      }

      gs.prevJump = keys.has(' ');
      if (p.shieldTimer   > 0) p.shieldTimer--;
      if (p.shieldCooldown > 0) p.shieldCooldown--;
      if (p.shootCooldown  > 0) p.shootCooldown--;
      if (p.invincible     > 0) p.invincible--;
      return; // skip normal physics
    }
  }
  // ── Regular physics ────────────────────────────────────────────────────────

  const mirrored = gs.boss?.mirrorActive ?? false;
  const rawLeft  = keys.has('ArrowLeft')  || keys.has('a') || keys.has('A');
  const rawRight = keys.has('ArrowRight') || keys.has('d') || keys.has('D');
  const left  = mirrored ? rawRight : rawLeft;
  const right = mirrored ? rawLeft  : rawRight;
  const jump  = keys.has('ArrowUp') || keys.has('w') || keys.has('W') || keys.has(' ');

  if (left)       { p.vx = -SPD; p.facingRight = false; }
  else if (right) { p.vx =  SPD; p.facingRight = true;  }
  else            { p.vx *= 0.72; }

  if (jump && !gs.prevJump && p.jumpsLeft > 0) {
    p.vy = JUMP_FORCE;
    p.jumpsLeft--;
    spawnParticles(gs.particles, p.x + p.w / 2, p.y + p.h, 6, '#aaddff');
  }
  gs.prevJump = jump;

  // F key — fireball shoot or shield toggle
  const shoot = keys.has('f') || keys.has('F');

  // Tick shield timers every frame
  if (p.shieldTimer > 0) {
    p.shieldTimer--;
    if (p.shieldTimer === 0) p.shieldCooldown = SHIELD_COOLDOWN; // natural expiry → cooldown
  }
  if (p.shieldCooldown > 0) p.shieldCooldown--;

  if (p.hasPowerup) {
    if (p.powerupType === 'fireball') {
      if (shoot && !gs.prevShoot && p.shootCooldown === 0) {
        const dir = p.facingRight ? 1 : -1;
        gs.playerBullets.push({
          x: p.x + (p.facingRight ? p.w + 2 : -2),
          y: p.y + p.h * 0.4,
          vx: dir * 7,
          vy: 0,
          r: 7,
          life: 200,
        });
        p.shootCooldown = 20;
        spawnParticles(gs.particles, p.x + p.w / 2, p.y + p.h * 0.4, 4, '#ff8800');
      }
    } else if (p.powerupType === 'shield') {
      // Press Z once to activate shield (if not active and no cooldown)
      if (shoot && !gs.prevShoot && p.shieldTimer === 0 && p.shieldCooldown === 0) {
        p.shieldTimer = SHIELD_DURATION;
        spawnParticles(gs.particles, p.x + p.w / 2, p.y + p.h / 2, 16, '#44ccff');
      }
    }
  }
  gs.prevShoot = shoot;
  if (p.shootCooldown > 0) p.shootCooldown--;

  // Computed for use by hit-detection this frame
  p.shieldActive = p.hasPowerup && p.powerupType === 'shield' && p.shieldTimer > 0;

  p.vy = Math.min(p.vy + GRAVITY, MAX_FALL);

  const prevStandingOn = p.standingOn;
  resolvePlayer(gs);

  // Start crumble timer on first landing
  if (p.standingOn?.crumble && !p.standingOn.crumbling && !p.standingOn.broken) {
    p.standingOn.crumbling = true;
    p.standingOn.crumbleTimer = 0;
    spawnParticles(gs.particles, p.x + p.w / 2, p.standingOn.y, 6, '#886644');
  }

  if (p.invincible > 0) p.invincible--;

  // ── Auto-grab vines when overlapping in mid-air ──────────────────────────
  if (p.onVine === null && p.vineGrabCooldown === 0 && !p.onGround && gs.vines.length > 0) {
    for (let i = 0; i < gs.vines.length; i++) {
      const vine  = gs.vines[i];
      const vineX = getVineX(vine, gs.timer);
      if (
        Math.abs(p.x + p.w / 2 - vineX) < 22 &&
        p.y + p.h > vine.y1 && p.y < vine.y2
      ) {
        p.onVine = i;
        p.vx = 0;
        p.x  = vineX - p.w / 2;
        break;
      }
    }
  }
  if (p.vineGrabCooldown > 0) p.vineGrabCooldown--;
}

function updateEnemies(gs) {
  for (const e of gs.enemies) {
    if (!e.alive) continue;
    e.x += e.spd * e.dir;
    if (e.x <= e.x1)        { e.x = e.x1;       e.dir =  1; }
    if (e.x + e.w >= e.x2)  { e.x = e.x2 - e.w; e.dir = -1; }
  }
}

function checkPlayerEnemies(gs, addScore, onHit, onLostLife) {
  const p = gs.player;
  if (p.invincible > 0) return;

  for (const e of gs.enemies) {
    if (!e.alive || !aabb(p, e)) continue;
    const stompZone = p.vy > 0 && p.y + p.h <= e.y + 12;
    if (stompZone) {
      e.alive = false;
      p.vy = JUMP_FORCE * 0.58;
      spawnParticles(gs.particles, e.x + EW / 2, e.y, 14, THEMES[gs.levelIdx].enemy);
      addScore(100);
    } else {
      p.invincible = 90;
      p.vy = JUMP_FORCE * 0.45;
      p.vx = p.facingRight ? -3 : 3;
      if (p.shieldActive) {
        p.shieldTimer    = 0;
        p.shieldCooldown = SHIELD_COOLDOWN;
        spawnParticles(gs.particles, p.x + p.w / 2, p.y + p.h / 2, 20, '#44ccff');
        onLostLife?.();
      } else if (p.hasPowerup) {
        p.hasPowerup = false;
        p.shootCooldown = 0;
        p.shieldTimer    = 0;
        p.shieldCooldown = 0;
        spawnParticles(gs.particles, p.x + p.w / 2, p.y, 18, '#ffdd00');
        onLostLife?.();
      } else {
        onHit();
        onLostLife?.();
      }
    }
  }
}

function checkCoins(gs, addScore) {
  const p = gs.player;
  for (const c of gs.coins) {
    if (c.collected) continue;
    const nx = clamp(c.x, p.x, p.x + p.w);
    const ny = clamp(c.y, p.y, p.y + p.h);
    const dx = c.x - nx, dy = c.y - ny;
    if (dx * dx + dy * dy < (c.r + 4) * (c.r + 4)) {
      c.collected = true;
      gs.coinsCollected++;
      spawnParticles(gs.particles, c.x, c.y, 8, THEMES[gs.levelIdx].coin);
      addScore(50);

      // All coins collected on this level → restore one missing life
      if (gs.coins.length > 0 && gs.coinsCollected === gs.coins.length) {
        gs.lives++;
        gs.lifeRestoreFlash = 120;
        spawnParticles(gs.particles, p.x + p.w / 2, p.y, 20, '#ff4444');
      }
    }
  }
}

const ENEMY_FIRE_INTERVAL = 240; // 4 s at 60 fps — stage 2 enemies shoot
const SHIELD_DURATION    = 360; // 6 s active window
const SHIELD_COOLDOWN    = 360; // 6 s cooldown after use / break

function updateEnemyBullets(gs, callbacks) {
  const p = gs.player;
  const stageIdx = gs.stageIdx;

  // Stage-2 enemies shoot at the player
  if (stageIdx >= 1) {
    const fireInterval = Math.round(ENEMY_FIRE_INTERVAL / gs.diffMult);
    for (const e of gs.enemies) {
      if (!e.alive) continue;
      e.fireTimer++;
      if (e.fireTimer >= fireInterval) {
        e.fireTimer = 0;
        const bCx = e.x + e.w / 2;
        const bCy = e.y + e.h / 2;
        const pCx = p.x + p.w / 2;
        const pCy = p.y + p.h / 2;
        const dx = pCx - bCx, dy = pCy - bCy;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const spd = 2.8 * gs.diffMult;
        gs.enemyBullets.push({
          x: bCx, y: bCy,
          vx: (dx / dist) * spd,
          vy: (dy / dist) * spd,
          r: 7,
          life: 280,
        });
      }
    }
  }

  // Move bullets and resolve collisions
  for (const b of gs.enemyBullets) {
    b.x += b.vx;
    b.y += b.vy;
    if (!b.isArrow) b.vy += 0.05;
    b.life--;

    if (p.invincible === 0) {
      const hit = (
        b.x + b.r > p.x && b.x - b.r < p.x + p.w &&
        b.y + b.r > p.y && b.y - b.r < p.y + p.h
      );
      if (hit) {
        b.life = 0;
        if (p.shieldActive) {
          // Shield absorbs — break it and start cooldown, no damage
          p.shieldTimer    = 0;
          p.shieldCooldown = SHIELD_COOLDOWN;
          spawnParticles(gs.particles, b.x, b.y, 14, '#44ccff');
          callbacks.lostLife?.();
        } else {
          p.invincible = 90;
          p.vy = JUMP_FORCE * 0.4;
          if (p.hasPowerup) {
            p.hasPowerup = false;
            p.shootCooldown = 0;
            p.shieldTimer    = 0;
            p.shieldCooldown = 0;
            spawnParticles(gs.particles, p.x + p.w / 2, p.y, 18, '#ffdd00');
            callbacks.lostLife?.();
          } else {
            gs.lives--;
            spawnParticles(gs.particles, b.x, b.y, 12, '#ff6600');
            callbacks.lostLife?.();
            if (gs.lives <= 0) { gs.phase = 'gameover'; callbacks.sync(gs); }
          }
        }
      }
    }
  }

  gs.enemyBullets = gs.enemyBullets.filter(
    b => b.life > 0 && b.y < (gs.worldH || H) + 40 && b.y > -40 && b.x > -40 && b.x < gs.worldW + 40
  );
}

function updatePlayerBullets(gs, addScore) {
  for (const b of gs.playerBullets) {
    b.x += b.vx;
    b.life--;

    for (const e of gs.enemies) {
      if (!e.alive || b.life <= 0) continue;
      if (b.x + b.r > e.x && b.x - b.r < e.x + e.w &&
          b.y + b.r > e.y && b.y - b.r < e.y + e.h) {
        b.life = 0;
        e.hp--;
        e.hitFlash = 18;
        spawnParticles(gs.particles, b.x, b.y, 8, '#ff6600');
        if (e.hp <= 0) {
          e.alive = false;
          spawnParticles(gs.particles, e.x + EW / 2, e.y, 14, THEMES[gs.levelIdx].enemy);
          addScore(100);
        }
      }
    }

    // Wall mob hit detection
    for (const wm of gs.wallMobs) {
      if (!wm.alive || b.life <= 0) continue;
      if (b.x + b.r > wm.x - wm.w / 2 && b.x - b.r < wm.x + wm.w / 2 &&
          b.y + b.r > wm.y - wm.h / 2 && b.y - b.r < wm.y + wm.h / 2) {
        b.life = 0;
        wm.hp--;
        spawnParticles(gs.particles, b.x, b.y, 8, '#88ff44');
        if (wm.hp <= 0) {
          wm.alive = false;
          spawnParticles(gs.particles, wm.x, wm.y, 14, '#44ff88');
          addScore(150);
        }
      }
    }
  }
  gs.playerBullets = gs.playerBullets.filter(
    b => b.life > 0 && b.x > -20 && b.x < gs.worldW + 20
  );
}

function updateWallMobs(gs) {
  const p = gs.player;
  const interval = Math.round(200 / gs.diffMult);

  for (const wm of gs.wallMobs) {
    if (!wm.alive) continue;

    if (gs.isVineLevel) {
      const screenY = wm.y - (gs.camera.y ?? 0);
      if (screenY < -120 || screenY > H + 120) continue;
    } else {
      const screenX = wm.x - gs.camera.x;
      if (screenX < -120 || screenX > W + 120) continue;
    }

    wm.fireTimer++;
    if (wm.fireTimer >= interval) {
      wm.fireTimer = 0;
      const dx = p.x + PW / 2 - wm.x;
      const dy = p.y + PH / 2 - wm.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      if (gs.isVineLevel) {
        // Archer shoots an arrow aimed at player
        const spd = 3.2 * gs.diffMult;
        gs.enemyBullets.push({
          x: wm.x, y: wm.y,
          vx: (dx / dist) * spd,
          vy: (dy / dist) * spd,
          r: 5, life: 340,
          isArrow: true,
        });
      } else {
        const spd = 3.0 * gs.diffMult;
        gs.enemyBullets.push({
          x: wm.x, y: wm.y,
          vx: (dx / dist) * spd,
          vy: (dy / dist) * spd,
          r: 7, life: 320,
        });
      }
    }
  }
}

function checkPowerups(gs) {
  const p = gs.player;
  for (const pu of gs.powerups) {
    if (pu.collected) continue;
    const nx = clamp(pu.x, p.x, p.x + p.w);
    const ny = clamp(pu.y, p.y, p.y + p.h);
    const dx = pu.x - nx, dy = pu.y - ny;
    if (dx * dx + dy * dy < 20 * 20) {
      pu.collected = true;
      p.hasPowerup   = true;
      p.powerupType  = pu.type;
      spawnParticles(gs.particles, pu.x, pu.y, 22, pu.type === 'shield' ? '#44ccff' : '#ffee00');
      gs.powerupMsgTimer = 240; // show for 4 s
    }
  }
}

function updateParticles(gs) {
  for (const p of gs.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.18;
    p.life -= p.decay;
  }
  gs.particles = gs.particles.filter(p => p.life > 0);
}

function updateCamera(gs) {
  if (gs.isVineLevel) {
    const targetY = gs.player.y - H * 0.6;
    gs.camera.y = (gs.camera.y ?? 0) + (targetY - (gs.camera.y ?? 0)) * 0.1;
    gs.camera.y = clamp(gs.camera.y, 0, (gs.worldH || H) - H);
    gs.camera.x = 0;
  } else {
    const target = gs.player.x - W / 3;
    gs.camera.x += (target - gs.camera.x) * 0.1;
    gs.camera.x = clamp(gs.camera.x, 0, gs.worldW - W);
  }
}

// ─── Boss ─────────────────────────────────────────────────────────────────────
function getBossFireInterval(diffMult) {
  if (diffMult <= 0.35) return 150; // Easy  2.5 s
  if (diffMult <= 0.65) return 90;  // Medium 1.5 s
  return 60;                         // Hard   1 s
}

function getCrumbleDuration(diffMult) {
  if (diffMult <= 0.35) return 240; // Easy   4 s
  if (diffMult <= 0.65) return 120; // Medium 2 s
  return 60;                         // Hard   1 s
}

function getWallInterval(diffMult) {
  if (diffMult <= 0.35) return 300; // Easy  5 s
  if (diffMult <= 0.65) return 240; // Medium 4 s
  return 180;                        // Hard  3 s
}

function getDynPlatInterval(diffMult) {
  if (diffMult <= 0.35) return 600;  // Easy   10 s
  if (diffMult <= 0.65) return 900;  // Medium 15 s
  return 1200;                        // Hard   20 s
}

function getPlatFbHp(diffMult) {
  if (diffMult <= 0.35) return 10; // Easy
  if (diffMult <= 0.65) return 8;  // Medium
  return 5;                         // Hard
}

const WALL_DURATION = 180; // 3 s — same for all difficulties
const WALL_W = 28;
const WALL_H = 70; // jumpable with a single jump (apex ≈ 84 px)

const BOSS_GROUND_Y = 418;          // top of ground platform
const WEAK_SPOT_H   = 22;
const WEAK_SPOT_Y   = BOSS_GROUND_Y - WEAK_SPOT_H;
const WEAK_SPOT_LIFE = 600;         // 10 s at 60 fps
const FIRE_INTERVAL  = 180;         // 3 s at 60 fps

function randomWeakX(w) {
  return 40 + Math.floor(Math.random() * (760 - w));
}

function updateBoss(gs, addScore, callbacks) {
  const b = gs.boss;
  if (!b || !b.alive) return;

  b.floatT++;

  const hpFrac = b.hp / b.maxHp;
  const speed  = (1.0 + (1 - hpFrac) * 2.2) * gs.diffMult;   // scales with difficulty

  // Float + horizontal movement
  b.y = 140 + Math.sin(b.floatT * 0.025) * 30;
  if (b.hitTimer > 0) {
    b.hitTimer--;
  } else {
    b.x += b.vx * speed;
    if (b.x < 40)         { b.x = 40;         b.vx =  Math.abs(b.vx); }
    if (b.x + b.w > 760)  { b.x = 760 - b.w;  b.vx = -Math.abs(b.vx); }
  }

  const p  = gs.player;
  const ws = b.weakSpot;

  // ── Ground weak spot logic ────────────────────────────────────────────────
  if (ws.active) {
    ws.timer++;

    const playerOnSpot = (
      p.onGround &&
      p.x + p.w > ws.x && p.x < ws.x + ws.w
    );
    const expired = ws.timer >= WEAK_SPOT_LIFE;

    if (playerOnSpot) {
      // Player stood on the spot → damage boss
      b.hp--;
      b.hitTimer = 70;
      ws.active = false;
      ws.timer  = 0;
      ws.respawnTimer = 0;
      spawnParticles(gs.particles, ws.x + ws.w / 2, WEAK_SPOT_Y, 24, '#88ff44');
      addScore(200);

      if (b.hp <= 0) {
        b.alive = false;
        for (let i = 0; i < 8; i++) {
          spawnParticles(
            gs.particles,
            b.x + (i / 8) * b.w,
            b.y + b.h * Math.random(),
            10,
            ['#ff4400', '#ffcc00', '#ff8800', '#ffffff'][i % 4]
          );
        }
        gs.phase = 'levelcomplete';
        callbacks.sync(gs);
        return;
      }
    } else if (expired) {
      ws.active = false;
      ws.timer  = 0;
      ws.respawnTimer = 0;
    }
  } else {
    ws.respawnTimer++;
    if (ws.respawnTimer >= 90) {
      ws.active = true;
      ws.timer  = 0;
      ws.x = randomWeakX(ws.w);
    }
  }

  // ── Mirror spell (stage 2 boss only) ─────────────────────────────────────
  if (b.stageIdx >= 1) {
    if (b.mirrorActive) {
      b.mirrorDuration--;
      if (b.mirrorDuration <= 0) b.mirrorActive = false;
    } else {
      b.mirrorTimer++;
      if (b.mirrorTimer >= 600) { // cast every 10 s
        b.mirrorTimer    = 0;
        b.mirrorActive   = true;
        b.mirrorDuration = 600;
        spawnParticles(gs.particles, 400, 200, 30, '#cc88ff');
      }
    }
  }

  // ── Berserk mode (triggers below 40 % HP) ──────────────────────────────
  if (!b.berserk && b.hp / b.maxHp < 0.4) {
    b.berserk = true;
    b.berserkTimer = 0;
    spawnParticles(gs.particles, b.x + b.w / 2, b.y + b.h / 2, 40, '#ff0000');
    spawnParticles(gs.particles, b.x + b.w / 2, b.y + b.h / 2, 30, '#ff8800');
  }

  // ── Walls (all bosses) ────────────────────────────────────────────────────
  b.wallTimer++;
  if (b.wallTimer >= getWallInterval(gs.diffMult)) {
    b.wallTimer = 0;
    let wx;
    do {
      wx = 50 + Math.floor(Math.random() * 700);
    } while (Math.abs(wx + WALL_W / 2 - (p.x + p.w / 2)) < 70);
    b.walls.push({ x: wx, y: BOSS_GROUND_Y - WALL_H, w: WALL_W, h: WALL_H, life: WALL_DURATION });
  }
  for (const w of b.walls) w.life--;
  b.walls = b.walls.filter(w => w.life > 0);

  // ── Dynamic destruction platforms (stage 2 berserk only) ────────────────
  if (b.stageIdx >= 1 && b.berserk) b.dynPlatTimer++;
  if (b.stageIdx >= 1 && b.berserk && b.dynPlatTimer >= getDynPlatInterval(gs.diffMult)) {
    b.dynPlatTimer = 0;
    const elevPlats = gs.platforms.filter(pl => pl.y < 400 && !pl.isDynBoss && !pl.fbBroken);
    if (elevPlats.length > 0) {
      const base = elevPlats[Math.floor(Math.random() * elevPlats.length)];
      const dynW = Math.max(28, Math.round(base.w * 0.5));
      const maxX = base.x + base.w - dynW;
      const wx2  = maxX > base.x ? base.x + Math.floor(Math.random() * (maxX - base.x + 1)) : base.x;
      gs.platforms.push({
        x: wx2, y: base.y, w: dynW, h: base.h,
        ox: wx2, oy: base.y, pvx: 0, pvy: 0,
        crumble: true, crumbling: true, crumbleTimer: 0, broken: false,
        fbHp: getPlatFbHp(gs.diffMult),
        isDynBoss: true,
      });
    }
  }

  // ── Fireballs — normal or berserk pattern ────────────────────────────────
  if (b.berserk) {
    b.berserkTimer++;
    if (b.stageIdx === 0) {
      // Stage 1 berserk: circle of 12 fireballs every 3 s
      if (b.berserkTimer % 180 === 0) {
        const bCx = b.x + b.w / 2;
        const bCy = b.y + b.h / 2;
        for (let i = 0; i < 12; i++) {
          const angle = (i / 12) * Math.PI * 2;
          b.fireballs.push({ x: bCx, y: bCy, vx: Math.cos(angle) * 2.5, vy: Math.sin(angle) * 2.5, r: 8, life: 360 });
        }
      }
    } else {
      // Stage 2 berserk: machine gun — 4 s on, 6 s off (600-frame cycle)
      const mgCycle = b.berserkTimer % 600;
      if (mgCycle < 240 && mgCycle % 12 === 0) {
        const bCx = b.x + b.w / 2;
        const bCy = b.y + b.h;
        const dx2 = p.x + p.w / 2 - bCx;
        const dy2 = p.y + p.h / 2 - bCy;
        const d2  = Math.sqrt(dx2 * dx2 + dy2 * dy2) || 1;
        b.fireballs.push({ x: bCx, y: bCy, vx: (dx2 / d2) * 4.5, vy: (dy2 / d2) * 4.5, r: 7, life: 300 });
      }
    }
  } else {
    b.fireTimer++;
    if (b.fireTimer >= getBossFireInterval(gs.diffMult)) {
      b.fireTimer = 0;
      const bCx = b.x + b.w / 2;
      const bCy = b.y + b.h;
      const dx = p.x + p.w / 2 - bCx;
      const dy = p.y + p.h / 2 - bCy;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const spd  = 3.8 * gs.diffMult;
      b.fireballs.push({ x: bCx, y: bCy, vx: (dx / dist) * spd, vy: (dy / dist) * spd, r: 9, life: 320 });
    }
  }

  // Move fireballs — platform collision first, then player
  for (const fb of b.fireballs) {
    fb.x += fb.vx;
    fb.y += fb.vy;
    fb.vy += 0.07;
    fb.life--;

    if (fb.life <= 0) continue;

    // Platforms stop fireballs
    for (const pl of gs.platforms) {
      if ((pl.crumble && pl.broken) || pl.fbBroken) continue;
      if (pl.y >= BOSS_GROUND_Y) continue; // ground doesn't block
      if (fb.x + fb.r > pl.x && fb.x - fb.r < pl.x + pl.w &&
          fb.y + fb.r > pl.y && fb.y - fb.r < pl.y + pl.h) {
        fb.life = 0;
        spawnParticles(gs.particles, fb.x, fb.y, 6, '#ff6600');
        if (pl.fbHp !== undefined) {
          pl.fbHp--;
          if (pl.fbHp <= 0) {
            if (pl.crumble || pl.isDynBoss) { pl.broken = true; }
            else { pl.fbBroken = true; }
            spawnParticles(gs.particles, pl.x + pl.w / 2, pl.y, 14, '#886644');
          }
        }
        break;
      }
    }

    if (fb.life <= 0) continue;

    // Player collision
    if (p.invincible === 0) {
      const hit = (
        fb.x + fb.r > p.x && fb.x - fb.r < p.x + p.w &&
        fb.y + fb.r > p.y && fb.y - fb.r < p.y + p.h
      );
      if (hit) {
        fb.life = 0;
        if (p.shieldActive) {
          p.shieldTimer    = 0;
          p.shieldCooldown = SHIELD_COOLDOWN;
          spawnParticles(gs.particles, fb.x, fb.y, 14, '#44ccff');
          callbacks.lostLife?.();
        } else if (p.hasPowerup) {
          p.hasPowerup = false;
          p.shootCooldown = 0;
          p.shieldTimer    = 0;
          p.shieldCooldown = 0;
          p.invincible = 90;
          p.vy = JUMP_FORCE * 0.4;
          spawnParticles(gs.particles, fb.x, fb.y, 18, '#ffdd00');
          callbacks.lostLife?.();
        } else {
          p.invincible = 90;
          p.vy = JUMP_FORCE * 0.4;
          gs.lives--;
          spawnParticles(gs.particles, fb.x, fb.y, 14, '#ff6600');
          callbacks.lostLife?.();
          if (gs.lives <= 0) {
            gs.phase = 'gameover';
            callbacks.sync(gs);
          }
        }
      }
    }
  }
  b.fireballs = b.fireballs.filter(fb => fb.life > 0 && fb.y < H + 30);
}

// ─── Drawing ──────────────────────────────────────────────────────────────────
function drawRound(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawDaytimeBackground(ctx, gs) {
  const { bg1, bg2 } = gs;
  const cameraY = gs.camera.y ?? 0;
  const t = gs.timer;

  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, bg1);
  grad.addColorStop(1, bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Sun (top-right, slight parallax so it barely shifts as you climb)
  const sunY = 58 - cameraY * 0.04;
  if (sunY > -80 && sunY < H + 40) {
    ctx.save();
    ctx.shadowColor = '#ffe866';
    ctx.shadowBlur = 42;
    ctx.fillStyle = '#ffe840';
    ctx.beginPath(); ctx.arc(690, sunY, 32, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(690, sunY, 52, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Clouds — slow vertical parallax so they drift into view as you climb
  const cloudDefs = [
    { x:  70, y:  50, w: 120 },
    { x: 290, y:  22, w:  90 },
    { x: 500, y:  75, w: 140 },
    { x: 155, y: 185, w: 100 },
    { x: 430, y: 160, w: 110 },
    { x: 620, y: 230, w:  85 },
    { x:  80, y: 310, w:  95 },
    { x: 360, y: 290, w: 120 },
    { x: 560, y: 350, w: 100 },
  ];
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (const c of cloudDefs) {
    const drift = Math.sin(t * 0.002 + c.x * 0.01) * 8;
    const cy2 = c.y - cameraY * 0.28 + drift;
    if (cy2 + 40 < -10 || cy2 > H + 10) continue;
    ctx.beginPath();
    ctx.ellipse(c.x,           cy2,       c.w * 0.48, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - c.w * 0.24, cy2 + 6,  c.w * 0.32, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + c.w * 0.26, cy2 + 7,  c.w * 0.28, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBackground(ctx, gs) {
  if (gs.isVineLevel) {
    drawDaytimeBackground(ctx, gs);
    return;
  }

  const { bg1, bg2, camera, stars, hills, levelIdx } = gs;
  const theme = THEMES[levelIdx];
  const cx = camera.x;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, bg1);
  grad.addColorStop(1, bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (const s of stars) {
    const parallax = [0.08, 0.18, 0.3][s.layer];
    const sx = ((s.x - cx * parallax) % W + W) % W;
    ctx.beginPath();
    ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hills silhouettes
  for (const h of hills) {
    const parallax = h.layer === 0 ? 0.3 : 0.5;
    const sx = ((h.x - cx * parallax) % (W + 200) + W + 200) % (W + 200) - 200;
    ctx.fillStyle = h.layer === 0
      ? theme.hill + 'aa'
      : theme.hill + '66';
    ctx.beginPath();
    ctx.ellipse(sx, h.y + 50, h.w / 2, 65, 0, Math.PI, 0);
    ctx.fill();
  }
}

function drawCrumblePlatform(ctx, sx, p, diffMult, timer) {
  if (p.broken) return;

  const maxTime  = getCrumbleDuration(diffMult);
  const progress = p.crumbling ? Math.min(1, p.crumbleTimer / maxTime) : 0;

  // Shake when near the end
  const shakeAmt = progress > 0.6 ? (progress - 0.6) / 0.4 * 3.5 : 0;
  const ox = shakeAmt > 0 ? Math.sin(timer * 1.1) * shakeAmt : 0;
  const oy = shakeAmt > 0 ? Math.cos(timer * 0.9) * shakeAmt * 0.5 : 0;
  const dx = sx + ox;
  const dy = p.y + oy;

  // Base colour shifts from rocky brown → dark red as it crumbles
  const r  = Math.floor(122 + progress * 90);
  const g2 = Math.floor(85  - progress * 65);
  const b2 = Math.floor(51  - progress * 45);
  ctx.fillStyle = `rgb(${r},${g2},${b2})`;
  ctx.fillRect(dx, dy, p.w, p.h);

  // Top strip
  const tr = Math.floor(155 + progress * 80);
  ctx.fillStyle = `rgb(${tr},${Math.floor(110 - progress * 85)},${Math.floor(68 - progress * 60)})`;
  ctx.fillRect(dx, dy, p.w, 5);

  // Highlight
  ctx.fillStyle = 'rgba(255,220,180,0.10)';
  ctx.fillRect(dx, dy, p.w, 2);

  // Crack lines — grow in number and length with progress
  ctx.save();
  ctx.strokeStyle = `rgba(20,8,2,${0.45 + progress * 0.45})`;
  ctx.lineWidth = 1.2;

  const seed = (p.ox * 7 + p.oy * 13) | 0;
  const rnd  = (i) => ((seed * 1664525 + i * 22695477 + 1013904223) & 0x7fffffff) / 0x7fffffff;

  const crackCount = Math.max(1, Math.round(1 + progress * 5));
  for (let c = 0; c < crackCount; c++) {
    const cx2 = dx + 8 + rnd(c * 3)     * (p.w - 16);
    const cy2 = dy + 3 + rnd(c * 3 + 1) * (p.h - 6);
    const len  = (6 + rnd(c * 3 + 2) * 10) * (0.5 + progress * 0.5);
    const ang  = rnd(c * 5) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx2, cy2);
    ctx.lineTo(cx2 + Math.cos(ang) * len, cy2 + Math.sin(ang) * len);
    if (progress > 0.4) {
      const bang = ang + (rnd(c * 7) - 0.5) * 1.3;
      const mx = cx2 + Math.cos(ang) * len * 0.5;
      const my = cy2 + Math.sin(ang) * len * 0.5;
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(bang) * len * 0.5, my + Math.sin(bang) * len * 0.5);
    }
    ctx.stroke();
  }

  // Red danger overlay in the final third
  if (progress > 0.66) {
    const flash = Math.abs(Math.sin(timer * 0.18)) * ((progress - 0.66) / 0.34) * 0.45;
    ctx.fillStyle = `rgba(255,60,0,${flash})`;
    ctx.fillRect(dx, dy, p.w, p.h);
  }

  // Countdown bar above the platform (only while crumbling)
  if (p.crumbling) {
    const frac      = 1 - progress;
    const barColor  = progress < 0.5 ? '#88ee44' : progress < 0.8 ? '#ffaa00' : '#ff3300';
    ctx.fillStyle   = 'rgba(0,0,0,0.45)';
    ctx.fillRect(dx, dy - 6, p.w, 4);
    ctx.fillStyle   = barColor;
    ctx.fillRect(dx, dy - 6, p.w * frac, 4);
  }

  ctx.restore();
}

function drawVines(ctx, gs) {
  const cx = gs.camera.x;
  const t  = gs.timer;

  for (const vine of gs.vines) {
    const vineX = getVineX(vine, t);
    const sx    = vineX - cx;
    if (sx < -30 || sx > W + 30) continue;
    if (gs.isVineLevel) {
      const cy2 = gs.camera.y ?? 0;
      if (vine.y2 < cy2 - 50 || vine.y1 > cy2 + H + 50) continue;
    }

    // Rope shadow
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx + 2, vine.y1);
    ctx.lineTo(sx + 2, vine.y2);
    ctx.stroke();

    // Main rope
    ctx.strokeStyle = '#2e7720';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sx, vine.y1);
    ctx.lineTo(sx, vine.y2);
    ctx.stroke();

    // Highlight strand
    ctx.strokeStyle = '#5aaa44';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 1, vine.y1);
    ctx.lineTo(sx - 1, vine.y2);
    ctx.stroke();
    ctx.restore();

    // Leaves at regular intervals
    ctx.save();
    ctx.fillStyle = '#38991a';
    const spacing = 38;
    for (let ly = vine.y1 + 18; ly < vine.y2 - 8; ly += spacing) {
      const side = ((ly - vine.y1) / spacing | 0) % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.ellipse(sx + side * 9, ly, 8, 4, side * -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Top anchor dot
    ctx.fillStyle = '#1a5510';
    ctx.beginPath();
    ctx.arc(sx, vine.y1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Swinging glow hint
    if (vine.swinging) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = '#88ffaa';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(sx, vine.y1 + 10);
      ctx.lineTo(sx, vine.y1 + 60);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }
}

function drawWallMobs(ctx, gs) {
  const cx     = gs.camera.x;
  const cameraY = gs.camera.y ?? 0;
  const t      = gs.timer;

  for (const wm of gs.wallMobs) {
    if (!wm.alive) continue;
    const sx = wm.x - cx;

    if (gs.isVineLevel) {
      const screenY = wm.y - cameraY;
      if (screenY < -60 || screenY > H + 60) continue;
    } else {
      if (sx < -40 || sx > W + 40) continue;
    }

    const bob = Math.sin(t * 0.07 + wm.x * 0.01) * 2;
    const sy  = wm.y + bob;

    ctx.save();

    if (gs.isVineLevel) {
      // ── Archer on wall ──────────────────────────────────────────────────
      const facingRight = wm.side === 'left';
      const f = facingRight ? 1 : -1;

      // Legs
      ctx.fillStyle = '#332010';
      ctx.fillRect(sx - 5, sy - 2, 4, 10);
      ctx.fillRect(sx + 1,  sy - 2, 4, 10);

      // Torso
      ctx.fillStyle = '#4a2c0a';
      ctx.fillRect(sx - 6, sy - 18, 12, 16);

      // Arm holding bow
      ctx.strokeStyle = '#5a3a14';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + f * 2, sy - 12);
      ctx.lineTo(sx + f * 16, sy - 9);
      ctx.stroke();

      // Bow curve
      const bowCx = sx + f * 18;
      ctx.strokeStyle = '#8b5a2b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bowCx, sy - 9, 14, -Math.PI * 0.65, Math.PI * 0.65, f < 0);
      ctx.stroke();

      // Bowstring
      ctx.strokeStyle = '#d4c090';
      ctx.lineWidth = 1;
      const strAng = Math.PI * 0.65;
      const strX = bowCx + f * 14 * Math.cos(strAng);
      ctx.beginPath();
      ctx.moveTo(strX, sy - 9 - 14 * Math.sin(strAng));
      ctx.lineTo(sx + f * 12, sy - 9);
      ctx.lineTo(strX, sy - 9 + 14 * Math.sin(strAng));
      ctx.stroke();

      // Nocked arrow
      ctx.strokeStyle = '#cc8833';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + f * 12, sy - 9);
      ctx.lineTo(sx + f * 28, sy - 9);
      ctx.stroke();
      ctx.fillStyle = '#999';
      ctx.beginPath();
      ctx.moveTo(sx + f * 28, sy - 9);
      ctx.lineTo(sx + f * 22, sy - 12);
      ctx.lineTo(sx + f * 22, sy - 6);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.fillStyle = '#c89060';
      ctx.beginPath();
      ctx.arc(sx + f * 2, sy - 24, 7, 0, Math.PI * 2);
      ctx.fill();

      // Helmet
      ctx.fillStyle = '#55440a';
      ctx.beginPath();
      ctx.ellipse(sx + f * 2, sy - 29, 7.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eye
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(sx + f * 4, sy - 25, 2, 0, Math.PI * 2);
      ctx.fill();

      // HP pips
      if (wm.hp < 3) {
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < wm.hp ? '#88ff44' : '#333';
          ctx.beginPath(); ctx.arc(sx - 8 + i * 8, sy - 38, 3, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      // ── Original spiked blob ────────────────────────────────────────────
      ctx.shadowColor = '#88cc22';
      ctx.shadowBlur  = 10;
      ctx.fillStyle   = '#446622';
      ctx.beginPath();
      ctx.arc(sx, sy, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#55881a';
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const px2 = sx + Math.cos(angle) * 17;
        const py2 = sy + Math.sin(angle) * 17;
        ctx.beginPath();
        ctx.arc(px2, py2, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      const pdx = gs.player.x + PW / 2 - wm.x;
      const pdy = gs.player.y + PH / 2 - wm.y;
      const pdist = Math.sqrt(pdx * pdx + pdy * pdy) || 1;
      const ex = (pdx / pdist) * 3;
      const ey = (pdy / pdist) * 3;

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ccff44';
      ctx.beginPath(); ctx.arc(sx - 4 + ex, sy - 2 + ey, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 4 + ex, sy - 2 + ey, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#112200';
      ctx.beginPath(); ctx.arc(sx - 4 + ex, sy - 2 + ey, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + 4 + ex, sy - 2 + ey, 2, 0, Math.PI * 2); ctx.fill();

      if (wm.hp < 3) {
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i < wm.hp ? '#88ff44' : '#333';
          ctx.beginPath(); ctx.arc(sx - 8 + i * 8, sy - 18, 3, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    ctx.restore();
  }
}

function drawDragonBoss(ctx, bx, by, bw, bh, flashing, b, t) {
  const cx = bx + bw / 2;

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, BOSS_GROUND_Y + 6, bw / 2 - 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Berserk glow aura
  if (b.hp <= Math.ceil(b.maxHp * 0.25)) {
    const pulse = 0.3 + Math.sin(t * 0.15) * 0.2;
    ctx.save();
    ctx.shadowColor = '#44ffaa'; ctx.shadowBlur = 40;
    ctx.fillStyle   = `rgba(50,220,100,${pulse * 0.22})`;
    drawRound(ctx, bx - 14, by - 14, bw + 28, bh + 28, 20);
    ctx.restore();
  }

  // Wings (behind body)
  const wingFlap = Math.sin(t * 0.08) * 15;
  ctx.save();
  ctx.fillStyle = flashing ? '#aaaaaa' : '#1a5522';
  // Left wing
  ctx.beginPath();
  ctx.moveTo(cx - 30, by + 30);
  ctx.quadraticCurveTo(bx - 55, by - 10 + wingFlap, bx - 35, by + bh - 10);
  ctx.quadraticCurveTo(bx - 20, by + bh + 10, cx - 30, by + 30);
  ctx.fill();
  // Right wing
  ctx.beginPath();
  ctx.moveTo(cx + 30, by + 30);
  ctx.quadraticCurveTo(bx + bw + 55, by - 10 + wingFlap, bx + bw + 35, by + bh - 10);
  ctx.quadraticCurveTo(bx + bw + 20, by + bh + 10, cx + 30, by + 30);
  ctx.fill();
  // Wing membrane lines
  ctx.strokeStyle = flashing ? '#cccccc' : '#2a7733';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - 30, by + 30);
    ctx.quadraticCurveTo(bx - 55 + i * 8, by - 10 + wingFlap + i * 5, bx - 35 + i * 6, by + bh - 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 30, by + 30);
    ctx.quadraticCurveTo(bx + bw + 55 - i * 8, by - 10 + wingFlap + i * 5, bx + bw + 35 - i * 6, by + bh - 10);
    ctx.stroke();
  }
  ctx.restore();

  // Body — scaled elongated shape
  ctx.save();
  ctx.fillStyle = flashing ? '#ffffff' : '#227744';
  drawRound(ctx, bx + 10, by + 20, bw - 20, bh - 20, 12);

  // Belly scales (lighter)
  ctx.fillStyle = flashing ? '#eeeeee' : '#3aaa66';
  drawRound(ctx, bx + 28, by + 38, bw - 56, bh - 52, 10);
  ctx.restore();

  // Back spine ridge
  ctx.save();
  ctx.fillStyle = flashing ? '#cccccc' : '#115533';
  for (let i = 0; i < 5; i++) {
    const sx2 = bx + 22 + i * ((bw - 44) / 4);
    const h2  = 12 - i * 1.5;
    ctx.beginPath();
    ctx.moveTo(sx2, by + 20);
    ctx.lineTo(sx2 - 5, by + 20 + h2);
    ctx.lineTo(sx2 + 5, by + 20 + h2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Head
  ctx.save();
  ctx.fillStyle = flashing ? '#ffffff' : '#1e6a3a';
  ctx.beginPath();
  ctx.ellipse(cx, by + 22, 26, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Snout
  ctx.fillStyle = flashing ? '#eeeeee' : '#2a8a50';
  ctx.beginPath();
  ctx.ellipse(cx, by + 32, 18, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nostrils
  ctx.fillStyle = flashing ? '#aaaaaa' : '#114422';
  ctx.beginPath(); ctx.arc(cx - 6, by + 36, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 6, by + 36, 3, 0, Math.PI * 2); ctx.fill();

  // Eyes — glowing teal
  ctx.shadowColor = '#00ffaa'; ctx.shadowBlur = 14;
  ctx.fillStyle   = flashing ? '#ffffff' : '#00ffcc';
  ctx.beginPath(); ctx.ellipse(cx - 12, by + 18, 8, 7, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 12, by + 18, 8, 7, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur  = 0;
  ctx.fillStyle   = '#002211';
  ctx.beginPath(); ctx.arc(cx - 12, by + 18, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 12, by + 18, 3, 0, Math.PI * 2); ctx.fill();

  // Horns
  ctx.fillStyle = flashing ? '#cccccc' : '#0d4422';
  ctx.beginPath(); ctx.moveTo(cx - 14, by + 6); ctx.lineTo(cx - 22, by - 20); ctx.lineTo(cx - 6, by + 4); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + 14, by + 6); ctx.lineTo(cx + 22, by - 20); ctx.lineTo(cx + 6, by + 4); ctx.fill();
  ctx.restore();

  // Tail
  ctx.save();
  const tailWag = Math.sin(t * 0.05) * 12;
  ctx.strokeStyle = flashing ? '#cccccc' : '#227744';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + bw - 14, by + bh - 10);
  ctx.quadraticCurveTo(bx + bw + 20, by + bh + tailWag, bx + bw + 38, by + bh - 5);
  ctx.stroke();
  // Tail tip
  ctx.fillStyle = flashing ? '#aaaaaa' : '#115533';
  ctx.beginPath();
  ctx.moveTo(bx + bw + 38, by + bh - 5);
  ctx.lineTo(bx + bw + 52, by + bh - 18 + tailWag * 0.5);
  ctx.lineTo(bx + bw + 42, by + bh + 2);
  ctx.fill();
  ctx.restore();
}

function drawPlatforms(ctx, gs) {
  const theme = THEMES[gs.levelIdx];
  const cx = gs.camera.x;

  for (const p of gs.platforms) {
    const sx = p.x - cx;
    if (sx + p.w < -10 || sx > W + 10) continue;

    if (p.fbBroken) continue;

    if (p.crumble) {
      drawCrumblePlatform(ctx, sx, p, gs.diffMult, gs.timer);
      continue;
    }

    // Body
    ctx.fillStyle = theme.ground;
    ctx.fillRect(sx, p.y, p.w, p.h);
    // Grass strip
    ctx.fillStyle = theme.top;
    ctx.fillRect(sx, p.y, p.w, 5);
    // Highlight
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(sx, p.y, p.w, 2);
    // Moving platform pulse glow
    if (p.mx || p.my) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(sx, p.y, p.w, p.h);
    }
  }
}

function drawPlayer(ctx, gs) {
  const p = gs.player;
  const cx = gs.camera.x;
  const t = gs.timer;

  if (p.invincible > 0 && Math.floor(t / 5) % 2 === 1) return;

  const sx = Math.round(p.x - cx);
  const sy = Math.round(p.y);

  // Powerup aura
  if (p.hasPowerup) {
    const pulse = 0.4 + Math.sin(t * 0.18) * 0.3;
    const isShield = p.powerupType === 'shield';
    let color, radius;
    if (isShield) {
      if (p.shieldTimer > 0) {
        color  = '#44ccff'; // active — bright cyan
        radius = 14;
      } else if (p.shieldCooldown > 0) {
        color  = '#886688'; // on cooldown — muted purple
        radius = 6;
      } else {
        color  = '#2288aa'; // ready — dim cyan
        radius = 8;
      }
    } else {
      color  = '#ffee00';
      radius = 8;
    }
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur  = 22;
    ctx.strokeStyle = color;
    ctx.lineWidth   = isShield && p.shieldTimer > 0 ? 3.5 : 2.5;
    ctx.globalAlpha = 0.55 + pulse * 0.3;
    ctx.beginPath();
    ctx.arc(sx + p.w / 2, sy + p.h / 2, p.w / 2 + radius, 0, Math.PI * 2);
    ctx.stroke();
    if (isShield && p.shieldTimer > 0) {
      ctx.fillStyle = `rgba(68,204,255,0.18)`;
      ctx.fill();
    }
    ctx.restore();
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx + p.w / 2, sy + p.h + 2, p.w / 2 - 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = '#3399ff';
  drawRound(ctx, sx, sy, p.w, p.h - 8, 6);

  // Feet
  const legSwing = p.onGround && Math.abs(p.vx) > 0.5
    ? Math.sin(t * 0.28) * 4
    : 0;
  ctx.fillStyle = '#1a66cc';
  ctx.fillRect(sx + 3,       sy + p.h - 10, 10, 8 + Math.max(0, legSwing));
  ctx.fillRect(sx + p.w - 13, sy + p.h - 10, 10, 8 - Math.min(0, legSwing));

  // Visor/eyes
  const eyeOffX = p.facingRight ? p.w - 12 : 2;
  ctx.fillStyle = '#c8e8ff';
  drawRound(ctx, sx + eyeOffX, sy + 7, 10, 10, 3);

  ctx.fillStyle = '#001833';
  const pupilOff = p.facingRight ? 5 : 3;
  ctx.beginPath();
  ctx.arc(sx + eyeOffX + pupilOff, sy + 12, 3, 0, Math.PI * 2);
  ctx.fill();

  // Shine on body
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  drawRound(ctx, sx + 3, sy + 3, 8, 5, 3);
}

function drawEnemies(ctx, gs) {
  const theme = THEMES[gs.levelIdx];
  const cx = gs.camera.x;
  const t = gs.timer;

  for (const e of gs.enemies) {
    if (!e.alive) continue;
    const sx = e.x - cx;
    if (sx + e.w < -10 || sx > W + 10) continue;

    const legSwing = Math.sin(t * 0.22) * 3;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(sx + e.w / 2, e.y + e.h + 2, e.w / 2 - 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = theme.enemy;
    drawRound(ctx, sx, e.y, e.w, e.h - 6, 5);

    // Feet
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(sx + 2,       e.y + e.h - 8, 9, 6 + Math.max(0, legSwing));
    ctx.fillRect(sx + e.w - 11, e.y + e.h - 8, 9, 6 - Math.min(0, legSwing));

    // Eyes
    const eyeOff = e.dir > 0 ? e.w - 13 : 1;
    ctx.fillStyle = 'white';
    ctx.fillRect(sx + eyeOff, e.y + 6, 10, 8);
    ctx.fillStyle = '#111';
    const pupilOff = e.dir > 0 ? 5 : 2;
    ctx.fillRect(sx + eyeOff + pupilOff, e.y + 7, 4, 6);

    // Angry brow
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (e.dir > 0) {
      ctx.moveTo(sx + eyeOff,      e.y + 4);
      ctx.lineTo(sx + eyeOff + 10, e.y + 2);
    } else {
      ctx.moveTo(sx + eyeOff,      e.y + 2);
      ctx.lineTo(sx + eyeOff + 10, e.y + 4);
    }
    ctx.stroke();

    // Hit flash overlay
    if (e.hitFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${e.hitFlash / 18 * 0.6})`;
      drawRound(ctx, sx, e.y, e.w, e.h - 6, 5);
      e.hitFlash--;
    }

    // HP pips (shown when below full health)
    if (e.hp < 3) {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < e.hp ? '#ff4444' : '#333';
        ctx.beginPath();
        ctx.arc(sx + 4 + i * 8, e.y - 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawCoins(ctx, gs) {
  const theme = THEMES[gs.levelIdx];
  const cx = gs.camera.x;
  const t = gs.timer;

  for (const c of gs.coins) {
    if (c.collected) continue;
    const sx = c.x - cx;
    if (sx < -20 || sx > W + 20) continue;

    const bob = Math.sin(t * 0.06 + c.phase) * 3;
    const scaleX = 0.75 + Math.abs(Math.sin(t * 0.04 + c.phase)) * 0.25;

    ctx.save();
    ctx.shadowColor = theme.coin;
    ctx.shadowBlur = 10;
    ctx.fillStyle = theme.coin;
    ctx.beginPath();
    ctx.ellipse(sx, c.y + bob, c.r * scaleX, c.r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(sx - 2, c.y + bob - 2, c.r * scaleX * 0.38, c.r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPowerups(ctx, gs) {
  const cx = gs.camera.x;
  const t  = gs.timer;

  for (const pu of gs.powerups) {
    if (pu.collected) continue;
    const sx = pu.x - cx;
    if (sx < -30 || sx > W + 30) continue;

    const bob  = Math.sin(t * 0.07) * 4;
    const spin = t * 0.04;
    const sy   = pu.y + bob;
    const r    = 13;

    ctx.save();
    const isShield  = pu.type === 'shield';
    const starColor = isShield ? '#44ccff' : '#ffee00';
    const rimColor  = isShield ? '#0088cc' : '#ff9900';
    ctx.shadowColor = starColor;
    ctx.shadowBlur  = 18 + Math.sin(t * 0.12) * 6;
    ctx.translate(sx, sy);
    ctx.rotate(spin);

    // 5-pointed star
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const rad   = i % 2 === 0 ? r : r * 0.42;
      i === 0
        ? ctx.moveTo(Math.cos(angle) * rad, Math.sin(angle) * rad)
        : ctx.lineTo(Math.cos(angle) * rad, Math.sin(angle) * rad);
    }
    ctx.closePath();
    ctx.fillStyle   = starColor;
    ctx.fill();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    // Bright core
    ctx.shadowBlur  = 0;
    ctx.fillStyle   = 'rgba(255,255,200,0.7)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawEnemyBullets(ctx, gs) {
  const cx = gs.camera.x;
  for (const b of gs.enemyBullets) {
    const sx = b.x - cx;
    ctx.save();
    if (b.isArrow) {
      const angle = Math.atan2(b.vy, b.vx);
      const len   = 24;
      // Shaft
      ctx.strokeStyle = '#cc8833';
      ctx.lineWidth   = 2.5;
      ctx.lineCap     = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - Math.cos(angle) * len * 0.7, b.y - Math.sin(angle) * len * 0.7);
      ctx.lineTo(sx, b.y);
      ctx.stroke();
      // Arrowhead
      ctx.save();
      ctx.translate(sx + Math.cos(angle) * len * 0.3, b.y + Math.sin(angle) * len * 0.3);
      ctx.rotate(angle);
      ctx.fillStyle = '#aaaaaa';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-9, -3.5);
      ctx.lineTo(-9,  3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Fletching
      ctx.strokeStyle = 'rgba(180,80,40,0.8)';
      ctx.lineWidth   = 1.5;
      const tx = sx - Math.cos(angle) * len * 0.7;
      const ty = b.y - Math.sin(angle) * len * 0.7;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - Math.sin(angle) * 6, ty + Math.cos(angle) * 6);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.sin(angle) * 6, ty - Math.cos(angle) * 6);
      ctx.stroke();
    } else {
      ctx.shadowColor = '#ff4400';
      ctx.shadowBlur  = 14;
      ctx.fillStyle   = '#ff6600';
      ctx.beginPath(); ctx.arc(sx, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur  = 0;
      ctx.fillStyle   = '#ffee44';
      ctx.beginPath(); ctx.arc(sx, b.y, b.r * 0.42, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawPlayerBullets(ctx, gs) {
  const cx = gs.camera.x;

  for (const b of gs.playerBullets) {
    const sx = b.x - cx;
    ctx.save();
    ctx.shadowColor = '#ff6600';
    ctx.shadowBlur  = 14;
    ctx.fillStyle   = '#ff5500';
    ctx.beginPath();
    ctx.arc(sx, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur  = 0;
    ctx.fillStyle   = '#ffee44';
    ctx.beginPath();
    ctx.arc(sx, b.y, b.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawGoal(ctx, gs) {
  const theme = THEMES[gs.levelIdx];
  const { goal, camera, timer } = gs;
  const sx = goal.x - camera.x;
  if (sx < -60 || sx > W + 60) return;

  const poleH = 56;

  // Pole
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(sx - 2, goal.y - poleH, 5, poleH);

  // Waving flag
  const wave1 = Math.sin(timer * 0.09) * 6;
  const wave2 = Math.sin(timer * 0.09 + 1.2) * 6;
  ctx.fillStyle = theme.flag;
  ctx.beginPath();
  ctx.moveTo(sx + 3, goal.y - poleH);
  ctx.quadraticCurveTo(sx + 18 + wave1, goal.y - poleH + 9, sx + 32 + wave2, goal.y - poleH + 18);
  ctx.quadraticCurveTo(sx + 18 + wave1, goal.y - poleH + 27, sx + 3,          goal.y - poleH + 18);
  ctx.fill();

  // Star atop pole
  ctx.save();
  ctx.fillStyle = '#ffe000';
  ctx.shadowColor = '#ffe000';
  ctx.shadowBlur = 12;
  ctx.translate(sx - 2, goal.y - poleH - 8);
  drawStar(ctx, 0, 0, 8, 4, 5);
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, cx, cy, outer, inner, pts) {
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const ang = (i * Math.PI) / pts - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = cx + r * Math.cos(ang);
    const y = cy + r * Math.sin(ang);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawParticles(ctx, gs) {
  const cx = gs.camera.x;
  for (const p of gs.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cx, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWizardBoss(ctx, bx, by, bw, bh, flashing, b, t) {
  const cx = bx + bw / 2;

  // ── Ground shadow ─────────────────────────────────────────────────────────
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, BOSS_GROUND_Y + 6, bw / 2 - 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // ── Rage aura ─────────────────────────────────────────────────────────────
  if (b.hp <= Math.ceil(b.maxHp * 0.25)) {
    const pulse = 0.3 + Math.sin(t * 0.15) * 0.2;
    ctx.save();
    ctx.shadowColor = '#ff6600';
    ctx.shadowBlur  = 40;
    ctx.fillStyle   = `rgba(255,80,0,${pulse * 0.22})`;
    drawRound(ctx, bx - 14, by - 14, bw + 28, bh + 28, 20);
    ctx.restore();
  }

  // ── Staff (behind body) ───────────────────────────────────────────────────
  ctx.save();
  ctx.strokeStyle = flashing ? '#cccccc' : '#2a1200';
  ctx.lineWidth   = 7;
  ctx.lineCap     = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + bw - 14, by + bh + 10);
  ctx.lineTo(bx + bw - 2,  by - 38);
  ctx.stroke();
  // Staff orb
  ctx.shadowColor = '#ff4400';
  ctx.shadowBlur  = 24;
  const orbPulse  = 0.6 + Math.sin(t * 0.13) * 0.4;
  ctx.fillStyle   = flashing ? '#ffffff' : `rgb(255,${Math.floor(orbPulse * 90)},0)`;
  ctx.beginPath();
  ctx.arc(bx + bw - 1, by - 40, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur  = 0;
  ctx.fillStyle   = 'rgba(255,220,160,0.75)';
  ctx.beginPath();
  ctx.arc(bx + bw - 4, by - 44, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ── Hat ───────────────────────────────────────────────────────────────────
  const hcx = cx + 4;
  // Hat cone
  ctx.fillStyle = flashing ? '#eeeeee' : '#4a000d';
  ctx.beginPath();
  ctx.moveTo(hcx - 42, by + 20);
  ctx.lineTo(hcx + 10, by - 54);
  ctx.lineTo(hcx + 42, by + 20);
  ctx.closePath();
  ctx.fill();
  // Accent band
  ctx.fillStyle = flashing ? '#cccccc' : '#880018';
  ctx.beginPath();
  ctx.moveTo(hcx - 42, by + 20);
  ctx.lineTo(hcx - 26, by - 10);
  ctx.lineTo(hcx + 26, by + 6);
  ctx.lineTo(hcx + 42, by + 20);
  ctx.closePath();
  ctx.fill();
  // Brim
  ctx.fillStyle = flashing ? '#dddddd' : '#350008';
  ctx.beginPath();
  ctx.ellipse(hcx, by + 20, 48, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stars on hat
  ctx.save();
  ctx.shadowColor = '#ffaa00';
  ctx.shadowBlur  = 10;
  ctx.fillStyle   = flashing ? '#aaaaaa' : '#ffcc00';
  for (const [sx, sy] of [[hcx - 16, by - 18], [hcx + 20, by - 6], [hcx + 6, by - 40]]) {
    drawStar(ctx, sx, sy, 5, 2.5, 5);
    ctx.fill();
  }
  ctx.restore();

  // ── Head ─────────────────────────────────────────────────────────────────
  ctx.fillStyle = flashing ? '#ffffff' : '#d4b896';
  ctx.beginPath();
  ctx.arc(cx, by + 46, 28, 0, Math.PI * 2);
  ctx.fill();

  // Bushy eyebrows
  ctx.fillStyle = flashing ? '#aaaaaa' : '#d0d0d0';
  ctx.fillRect(cx - 20, by + 35, 16, 5);
  ctx.fillRect(cx +  4, by + 35, 16, 5);

  // Glowing eyes
  ctx.save();
  ctx.shadowColor = '#ff6600';
  ctx.shadowBlur  = 14;
  ctx.fillStyle   = flashing ? '#ffffff' : '#ff7700';
  ctx.beginPath(); ctx.ellipse(cx - 11, by + 44, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 11, by + 44, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle   = flashing ? '#eeeeee' : '#220000';
  ctx.beginPath(); ctx.arc(cx - 11, by + 45, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 11, by + 45, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Nose & mouth
  ctx.fillStyle   = flashing ? '#dddddd' : '#c09070';
  ctx.beginPath(); ctx.arc(cx, by + 52, 5, 0.3, Math.PI - 0.3); ctx.fill();
  ctx.strokeStyle = flashing ? '#aaaaaa' : '#7a4828';
  ctx.lineWidth   = 2;
  ctx.beginPath(); ctx.arc(cx, by + 63, 9, 0.25, Math.PI - 0.25); ctx.stroke();

  // ── Beard ─────────────────────────────────────────────────────────────────
  ctx.fillStyle = flashing ? '#eeeeee' : '#e8e8e8';
  ctx.beginPath();
  ctx.moveTo(cx - 22, by + 57);
  ctx.bezierCurveTo(cx - 32, by + 82, cx - 22, by + 108, cx - 5,  by + 110);
  ctx.bezierCurveTo(cx +  5, by + 110, cx + 22, by + 102, cx + 22, by + 57);
  ctx.closePath();
  ctx.fill();
  // Strand lines
  ctx.strokeStyle = flashing ? '#cccccc' : '#d0d0d0';
  ctx.lineWidth   = 1.5;
  ctx.lineCap     = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 7, by + 62);
    ctx.quadraticCurveTo(cx + i * 9, by + 82, cx + i * 6, by + 104);
    ctx.stroke();
  }

  // ── Robe ──────────────────────────────────────────────────────────────────
  ctx.fillStyle = flashing ? '#cccccc' : '#6a1008';
  ctx.beginPath();
  ctx.moveTo(cx - 38, by + 60);
  ctx.lineTo(bx + 6,  by + bh + 6);
  ctx.lineTo(bx + bw - 6, by + bh + 6);
  ctx.lineTo(cx + 38, by + 60);
  ctx.closePath();
  ctx.fill();
  // Trim
  ctx.strokeStyle = flashing ? '#ffff88' : '#ff5500';
  ctx.lineWidth   = 2.5;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 38, by + 60);
  ctx.lineTo(bx + 6,  by + bh + 6);
  ctx.lineTo(bx + bw - 6, by + bh + 6);
  ctx.lineTo(cx + 38, by + 60);
  ctx.stroke();
  // Centre line
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(cx, by + 60); ctx.lineTo(cx, by + bh + 6); ctx.stroke();
  // Chest rune
  ctx.save();
  ctx.shadowColor = '#ff4400'; ctx.shadowBlur = 10;
  ctx.strokeStyle = flashing ? '#ffff88' : '#ff8800';
  ctx.lineWidth   = 1.5;
  ctx.beginPath(); ctx.arc(cx, by + 84, 10, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 7, by + 84); ctx.lineTo(cx + 7, by + 84);
  ctx.moveTo(cx, by + 77);     ctx.lineTo(cx, by + 91);
  ctx.stroke();
  ctx.restore();

  // ── Casting arm (left) ────────────────────────────────────────────────────
  ctx.strokeStyle = flashing ? '#cccccc' : '#6a1008';
  ctx.lineWidth   = 12;
  ctx.lineCap     = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 36, by + 66);
  ctx.quadraticCurveTo(bx + 12, by + 58, bx + 6, by + 44);
  ctx.stroke();
  // Hand glow
  ctx.save();
  ctx.shadowColor = '#ff4400'; ctx.shadowBlur = 22;
  ctx.fillStyle   = flashing ? '#ffffff' : '#ff6600';
  ctx.beginPath(); ctx.arc(bx + 5, by + 42, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // ── Mirror-spell purple shimmer (stage 2) ────────────────────────────────
  if (b.mirrorActive) {
    const mPulse = 0.5 + Math.sin(t * 0.2) * 0.5;
    ctx.save();
    ctx.shadowColor = '#cc88ff'; ctx.shadowBlur = 28;
    ctx.strokeStyle = `rgba(180,100,255,${mPulse})`;
    ctx.lineWidth   = 3;
    ctx.beginPath(); ctx.arc(cx, by + 46, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

function drawBossWalls(ctx, gs) {
  const walls = gs.boss?.walls;
  if (!walls?.length) return;

  for (const w of walls) {
    // Fade in first 20 frames, fade out last 30 frames
    const fadeIn  = w.life > WALL_DURATION - 20 ? (WALL_DURATION - w.life) / 20 : 1;
    const fadeOut = w.life < 30 ? w.life / 30 : 1;
    const alpha   = Math.min(fadeIn, fadeOut);

    ctx.save();
    ctx.globalAlpha = alpha;

    // Glowing pillar
    const grad = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
    grad.addColorStop(0,   '#cc1100');
    grad.addColorStop(0.5, '#ff6600');
    grad.addColorStop(1,   '#cc1100');
    ctx.shadowColor = '#ff4400';
    ctx.shadowBlur  = 18;
    ctx.fillStyle   = grad;
    ctx.fillRect(w.x, w.y, w.w, w.h);

    // Edge highlight
    ctx.shadowBlur  = 0;
    ctx.fillStyle   = 'rgba(255,220,100,0.25)';
    ctx.fillRect(w.x, w.y, 4, w.h);
    ctx.fillRect(w.x + w.w - 4, w.y, 4, w.h);

    // Runic marks (3 evenly spaced)
    ctx.strokeStyle = 'rgba(255,240,80,0.7)';
    ctx.lineWidth   = 1.2;
    const seed = (w.x * 17) | 0;
    const rnd  = (i) => ((seed * 1664525 + i * 22695477 + 1013904223) & 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 3; i++) {
      const ry = w.y + 12 + i * (w.h - 12) / 3;
      ctx.beginPath();
      ctx.moveTo(w.x + 6,       ry);
      ctx.lineTo(w.x + w.w - 6, ry);
      ctx.moveTo(w.x + w.w / 2, ry - 5 + rnd(i) * 10);
      ctx.lineTo(w.x + w.w / 2, ry + 5);
      ctx.stroke();
    }

    // Life bar (thin strip at base, shows remaining time)
    const lifeFrac = w.life / WALL_DURATION;
    ctx.fillStyle  = `rgba(255,255,100,0.55)`;
    ctx.fillRect(w.x, BOSS_GROUND_Y - 4, w.w * lifeFrac, 4);

    ctx.restore();
  }
}

function drawBoss(ctx, gs) {
  const b = gs.boss;
  if (!b || !b.alive) return;

  const t   = gs.timer;
  const bx  = b.x;   // camera.x is always 0 in fixed-arena boss level
  const by  = b.y;
  const flashing = b.hitTimer > 0 && Math.floor(t / 5) % 2 === 0;

  // ── Ground weak spot ──────────────────────────────────────────────────────
  const ws = b.weakSpot;
  if (ws.active) {
    const timeLeft = 1 - ws.timer / WEAK_SPOT_LIFE;
    const urgency  = timeLeft < 0.3 ? 1 - timeLeft / 0.3 : 0; // 0→1 in last 30%
    const pulse    = 0.55 + Math.sin(t * (0.1 + urgency * 0.25)) * 0.45;

    ctx.save();
    ctx.shadowColor = urgency > 0.5 ? '#ff8800' : '#44ff44';
    ctx.shadowBlur  = 20 * pulse;

    // Glow pool on the ground
    const grad = ctx.createLinearGradient(ws.x, WEAK_SPOT_Y, ws.x, BOSS_GROUND_Y);
    grad.addColorStop(0, urgency > 0.5 ? `rgba(255,140,0,${0.9 * pulse})` : `rgba(50,230,50,${0.9 * pulse})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(ws.x, WEAK_SPOT_Y, ws.w, WEAK_SPOT_H);

    // Solid bright strip at ground line
    ctx.fillStyle = urgency > 0.5
      ? `rgba(255,180,0,${pulse})`
      : `rgba(100,255,100,${pulse})`;
    ctx.fillRect(ws.x, BOSS_GROUND_Y - 4, ws.w, 4);

    // Countdown arc above the spot
    const cx2 = ws.x + ws.w / 2;
    const cy2 = WEAK_SPOT_Y - 18;
    ctx.strokeStyle = urgency > 0.5 ? '#ff8800' : '#44ff44';
    ctx.lineWidth = 3;
    ctx.lineCap   = 'butt';
    ctx.beginPath();
    ctx.arc(cx2, cy2, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timeLeft);
    ctx.stroke();

    // Arrow pointing down into the spot
    ctx.fillStyle = urgency > 0.5 ? `rgba(255,200,80,${pulse})` : `rgba(180,255,180,${pulse})`;
    ctx.beginPath();
    ctx.moveTo(cx2,      cy2 + 5);
    ctx.lineTo(cx2 - 7,  cy2 - 8);
    ctx.lineTo(cx2 + 7,  cy2 - 8);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // ── Berserk aura ─────────────────────────────────────────────────────────
  if (b.berserk) {
    const pulse = 0.5 + Math.sin(t * 0.3) * 0.5;
    ctx.save();
    ctx.shadowColor = '#ff0000';
    ctx.shadowBlur  = 40 + pulse * 20;
    ctx.strokeStyle = `rgba(255,40,0,${0.45 + pulse * 0.4})`;
    ctx.lineWidth   = 5;
    ctx.beginPath();
    ctx.ellipse(bx + b.w / 2, by + b.h / 2, b.w / 2 + 16, b.h / 2 + 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ── Boss body ─────────────────────────────────────────────────────────────
  if (b.stageIdx === 2) {
    drawDragonBoss(ctx, bx, by, b.w, b.h, flashing, b, t);
  } else if (b.stageIdx >= 1) {
    drawWizardBoss(ctx, bx, by, b.w, b.h, flashing, b, t);
  } else {
    // Stage 1 — Shadow Lord (demon)
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(bx + b.w / 2, BOSS_GROUND_Y + 6, b.w / 2 - 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (b.hp <= 2) {
      const pulse = 0.3 + Math.sin(t * 0.15) * 0.2;
      ctx.save();
      ctx.shadowColor = '#ff2200'; ctx.shadowBlur = 40;
      ctx.fillStyle   = `rgba(255,30,0,${pulse * 0.25})`;
      drawRound(ctx, bx - 12, by - 12, b.w + 24, b.h + 24, 20);
      ctx.restore();
    }

    ctx.fillStyle = flashing ? '#ffffff' : '#2a0040';
    drawRound(ctx, bx, by, b.w, b.h, 14);
    ctx.fillStyle = flashing ? '#eeeeee' : '#44006a';
    drawRound(ctx, bx + 22, by + 28, b.w - 44, b.h - 42, 10);

    ctx.fillStyle = flashing ? '#cccccc' : '#150022';
    ctx.beginPath(); ctx.moveTo(bx + 28, by + 10); ctx.lineTo(bx + 8, by - 34); ctx.lineTo(bx + 50, by + 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(bx + b.w - 28, by + 10); ctx.lineTo(bx + b.w - 8, by - 34); ctx.lineTo(bx + b.w - 50, by + 6); ctx.fill();

    ctx.save();
    ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 18;
    ctx.fillStyle = flashing ? '#ffaaaa' : '#ff2200';
    ctx.beginPath(); ctx.ellipse(bx + 42, by + 36, 13, 11, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + b.w - 42, by + 36, 13, 11, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flashing ? '#ffffff' : '#ff8800';
    ctx.beginPath(); ctx.arc(bx + 42, by + 36, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(bx + b.w - 42, by + 36, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.strokeStyle = flashing ? '#aaaaaa' : '#110018';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx + 30, by + 24); ctx.lineTo(bx + 55, by + 28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx + b.w - 30, by + 24); ctx.lineTo(bx + b.w - 55, by + 28); ctx.stroke();

    ctx.fillStyle = flashing ? '#330022' : '#0a0010';
    ctx.beginPath(); ctx.arc(bx + b.w / 2, by + 72, 28, 0.15, Math.PI - 0.15); ctx.fill();
    ctx.fillStyle = 'white';
    for (let i = 0; i < 5; i++) {
      const tx = bx + b.w / 2 - 23 + i * 12;
      ctx.beginPath(); ctx.moveTo(tx, by + 72); ctx.lineTo(tx + 5, by + 84); ctx.lineTo(tx + 10, by + 72); ctx.fill();
    }
  }

  // ── Fireballs ─────────────────────────────────────────────────────────────
  for (const fb of b.fireballs) {
    ctx.save();
    ctx.shadowColor = '#ff4400';
    ctx.shadowBlur  = 16;
    // Outer glow
    ctx.fillStyle = '#ff5500';
    ctx.beginPath();
    ctx.arc(fb.x, fb.y, fb.r, 0, Math.PI * 2);
    ctx.fill();
    // Inner core
    ctx.shadowBlur = 0;
    ctx.fillStyle  = '#ffee44';
    ctx.beginPath();
    ctx.arc(fb.x, fb.y, fb.r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawBossHUD(ctx, gs) {
  const b = gs.boss;
  if (!b) return;

  const barW = 280;
  const bx   = W / 2 - barW / 2;
  const by   = 9;
  const barH = 20;

  // Bar background
  ctx.fillStyle = '#330000';
  drawRound(ctx, bx - 1, by - 1, barW + 2, barH + 2, 4);

  // Filled portion
  const hpW = Math.max(0, (b.hp / b.maxHp) * barW);
  ctx.fillStyle = b.berserk ? '#ff2200' : (b.hp > Math.ceil(b.maxHp * 0.25) ? '#dd2200' : '#ff8800');
  if (hpW > 0) drawRound(ctx, bx, by, hpW, barH, 3);

  // Berserk flash overlay on bar
  if (b.berserk && hpW > 0) {
    const flash = 0.25 + Math.sin(gs.timer * 0.28) * 0.25;
    ctx.fillStyle = `rgba(255,100,0,${flash})`;
    drawRound(ctx, bx, by, hpW, barH, 3);
  }

  // Label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillStyle = 'white';
  ctx.fillText(`BOSS  ♥ ${b.hp} / ${b.maxHp}`, W / 2, by + barH / 2 + 1);

  // Berserk warning text
  if (b.berserk && Math.floor(gs.timer / 20) % 2 === 0) {
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.fillStyle = '#ff4400';
    ctx.fillText('⚡  BERSERK  ⚡', W / 2, by + barH + 15);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawLevelIntro(ctx, gs) {
  const stageIdx = Math.floor(gs.levelIdx / 4);
  const levelPos = gs.levelIdx % 4;
  const isBoss   = levelPos === 3;
  const stageNum = stageIdx + 1;
  const levelNum = levelPos + 1;
  const t = gs.timer;

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';

  if (isBoss) {
    // ── Boss countdown screen ─────────────────────────────────────────────
    const bgProgress = Math.min(1, t / 200);
    const bgR = Math.floor(6 + bgProgress * 55);
    ctx.fillStyle = `rgb(${bgR},2,4)`;
    ctx.fillRect(0, 0, W, H);

    // Stage / name strip
    const nameAlpha = Math.min(1, t / 20);
    ctx.globalAlpha = nameAlpha;
    ctx.font      = 'bold 14px "Courier New", monospace';
    ctx.fillStyle = '#993333';
    ctx.fillText(`— STAGE ${stageNum} BOSS —`, W / 2, 46);
    ctx.font      = '13px "Courier New", monospace';
    ctx.fillStyle = '#772222';
    ctx.fillText(gs.name, W / 2, 65);
    ctx.globalAlpha = 1;

    // Helper: draw one countdown digit for its 60-frame window
    const drawDigit = (text, localT) => {
      if (localT < 0 || localT >= 60) return;
      const popIn   = localT < 10 ? localT / 10 : 1;
      const fadeOut = localT > 48 ? (60 - localT) / 12 : 1;
      const scale   = localT < 10 ? (1.5 - 0.05 * localT) : 1;
      ctx.save();
      ctx.globalAlpha = popIn * fadeOut;
      ctx.translate(W / 2, H / 2 + 30);
      ctx.scale(scale, scale);
      ctx.shadowColor = '#ff5500';
      ctx.shadowBlur  = 30 + Math.sin(localT * 0.3) * 12;
      ctx.font = 'bold 170px "Courier New", monospace';
      ctx.fillStyle = localT < 10 ? '#ffaa44' : '#ff4400';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    drawDigit('3', t);
    drawDigit('2', t - 60);
    drawDigit('1', t - 120);

    // FIGHT! (frames 180-250)
    if (t >= 180) {
      const ft = t - 180;
      // Brief warm flash
      if (ft < 10) {
        ctx.fillStyle = `rgba(255,160,80,${(10 - ft) / 10 * 0.65})`;
        ctx.fillRect(0, 0, W, H);
      }
      const alpha = Math.min(1, ft / 12);
      const pulse = 1 + Math.sin(ft * 0.2) * 0.06;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(W / 2, H / 2 + 10);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur  = 55 + Math.sin(ft * 0.22) * 20;
      ctx.font = 'bold 96px "Courier New", monospace';
      ctx.fillStyle = '#ff2200';
      ctx.fillText('FIGHT!', 0, 0);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,100,40,0.35)';
      ctx.fillText('FIGHT!', 0, 0);
      ctx.restore();
    }

    // Lives strip
    ctx.globalAlpha = Math.min(1, t / 20) * 0.55;
    ctx.font      = 'bold 14px "Courier New", monospace';
    ctx.fillStyle = '#ff4466';
    const livesStrB = gs.lives <= 8 ? '♥'.repeat(gs.lives) : `♥ x${gs.lives}`;
    ctx.fillText(livesStrB, W / 2, H - 28);
    ctx.globalAlpha = 1;

  } else {
    // ── Normal level intro ────────────────────────────────────────────────
    ctx.fillStyle = '#06060f';
    ctx.fillRect(0, 0, W, H);

    ctx.font      = 'bold 16px "Courier New", monospace';
    ctx.fillStyle = '#6688aa';
    ctx.fillText(`— STAGE ${stageNum} —`, W / 2, H / 2 - 80);

    ctx.font      = 'bold 40px "Courier New", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Level ${levelNum}`, W / 2, H / 2 - 20);

    ctx.font      = '18px "Courier New", monospace';
    ctx.fillStyle = '#aabbcc';
    ctx.fillText(gs.name, W / 2, H / 2 + 32);

    ctx.font      = 'bold 18px "Courier New", monospace';
    ctx.fillStyle = '#ff4466';
    const livesStr = gs.lives <= 8 ? '♥'.repeat(gs.lives) : `♥ x${gs.lives}`;
    ctx.fillText(livesStr, W / 2, H / 2 + 74);

    const pulse = 0.55 + Math.abs(Math.sin(t * 0.06)) * 0.45;
    ctx.font      = '14px "Courier New", monospace';
    ctx.fillStyle = `rgba(180,200,220,${pulse})`;
    ctx.fillText('Press SPACE to begin', W / 2, H / 2 + 110);
  }

  ctx.textAlign    = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawHUD(ctx, gs) {
  const theme = THEMES[gs.levelIdx];

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, W, 38);

  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.textBaseline = 'middle';

  // Difficulty badge (top-left, before lives)
  const diff = DIFFICULTIES.find(d => d.mult === gs.diffMult) ?? DIFFICULTIES[2];
  ctx.font = 'bold 10px "Courier New", monospace';
  ctx.fillStyle = diff.color;
  ctx.fillText(diff.label.toUpperCase(), 12, 10);
  ctx.font = 'bold 15px "Courier New", monospace';

  // Lives
  ctx.fillStyle = '#ff4466';
  const livesStr = gs.lives <= 5 ? '♥'.repeat(gs.lives) : `♥ x${gs.lives}`;
  ctx.fillText(livesStr, 12, 26);

  // 1UP flash when a life is restored
  if (gs.lifeRestoreFlash > 0) {
    const alpha = Math.min(1, gs.lifeRestoreFlash / 30);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ff4466';
    ctx.font = 'bold 22px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('1UP ♥', 12, 68);
    ctx.restore();
    ctx.font = 'bold 15px "Courier New", monospace';
  }

  if (gs.boss) {
    // Boss HP bar replaces level name in the center
    drawBossHUD(ctx, gs);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    const levelLabel = `Level ${gs.levelIdx + 1}: ${gs.name}`;
    ctx.fillText(levelLabel, W / 2, 19);
    // Subtle underline to hint it's clickable
    const labelW = ctx.measureText(levelLabel).width;
    ctx.strokeStyle = 'rgba(120,180,255,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2 - labelW / 2, 27);
    ctx.lineTo(W / 2 + labelW / 2, 27);
    ctx.stroke();
  }

  // Score & coins
  ctx.textAlign = 'right';
  ctx.fillStyle = theme.coin;
  const total = gs.coins.length;
  ctx.fillText(`⬡ ${gs.coinsCollected}/${total}  ★ ${gs.score}`, W - 12, 19);

  // Shield status bar (stage 2 shield powerup)
  const p2 = gs.player;
  if (p2.hasPowerup && p2.powerupType === 'shield') {
    const barW = 120;
    const bx2  = W / 2 - barW / 2;
    const by2  = 40;
    const barH = 7;
    // background
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(bx2 - 1, by2 - 1, barW + 2, barH + 2);
    if (p2.shieldTimer > 0) {
      // active — cyan fill
      const frac = p2.shieldTimer / SHIELD_DURATION;
      ctx.fillStyle = '#44ccff';
      ctx.fillRect(bx2, by2, barW * frac, barH);
      ctx.font = '10px "Courier New", monospace';
      ctx.fillStyle = '#aaeeff';
      ctx.textAlign = 'center';
      ctx.fillText(`SHIELD ${Math.ceil(p2.shieldTimer / 60)}s`, W / 2, by2 + barH + 11);
    } else if (p2.shieldCooldown > 0) {
      // cooldown — orange fill growing back
      const frac = 1 - p2.shieldCooldown / SHIELD_COOLDOWN;
      ctx.fillStyle = '#886688';
      ctx.fillRect(bx2, by2, barW * frac, barH);
      ctx.font = '10px "Courier New", monospace';
      ctx.fillStyle = '#aa88aa';
      ctx.textAlign = 'center';
      ctx.fillText(`CD ${Math.ceil(p2.shieldCooldown / 60)}s`, W / 2, by2 + barH + 11);
    } else {
      // ready
      ctx.fillStyle = '#2288aa';
      ctx.fillRect(bx2, by2, barW, barH);
      ctx.font = '10px "Courier New", monospace';
      ctx.fillStyle = '#44aacc';
      ctx.textAlign = 'center';
      ctx.fillText('SHIELD READY [Z]', W / 2, by2 + barH + 11);
    }
    ctx.textAlign = 'left';
  }

  // Mirror-spell warning banner
  if (gs.boss?.mirrorActive) {
    const frac  = gs.boss.mirrorDuration / 600;
    const pulse = 0.7 + Math.sin(gs.timer * 0.2) * 0.3;
    ctx.save();
    ctx.fillStyle = `rgba(140,60,220,${0.18 * pulse})`;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.font         = 'bold 16px "Courier New", monospace';
    ctx.fillStyle    = `rgba(200,140,255,${pulse})`;
    ctx.shadowColor  = '#aa44ff';
    ctx.shadowBlur   = 12;
    ctx.fillText(`⟺ CONTROLS MIRRORED  ${Math.ceil(frac * 10)}s`, W / 2, 56);
    ctx.restore();
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawOverlay(ctx, title, titleColor, lines) {
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 52px "Courier New", monospace';
  ctx.fillStyle = titleColor;
  ctx.fillText(title, W / 2, H / 2 - 60);

  ctx.font = '20px "Courier New", monospace';
  ctx.fillStyle = '#dddddd';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 + i * 34));

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawCuteLogo(ctx, cx, cy, t) {
  const bounce = Math.sin(t * 0.06) * 6;
  const squish = 1 + Math.sin(t * 0.06) * 0.08;
  const bx = cx;
  const by = cy + bounce;

  ctx.save();
  ctx.translate(bx, by);

  // Shadow on ground
  const shadowAlpha = 0.18 + 0.12 * Math.sin(t * 0.06 + Math.PI);
  ctx.fillStyle = `rgba(0,0,0,${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(0, 52, 28 / squish, 6 * squish, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stars / sparkles around character
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + t * 0.04;
    const dist = 46 + Math.sin(t * 0.08 + i) * 4;
    const sx = Math.cos(angle) * dist;
    const sy = Math.sin(angle) * dist * 0.65;
    const ss = 0.6 + Math.abs(Math.sin(t * 0.07 + i * 1.3)) * 0.5;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(ss, ss);
    ctx.fillStyle = ['#ffee44', '#ff88cc', '#88ffee', '#aaaaff'][i];
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 6;
    drawStar(ctx, 0, 0, 6, 3, 4);
    ctx.fill();
    ctx.restore();
  }

  // Body (round, blue, squished on bounce)
  ctx.scale(1 / squish, squish);
  const bodyGrad = ctx.createRadialGradient(-10, -12, 2, 0, 0, 38);
  bodyGrad.addColorStop(0, '#66bbff');
  bodyGrad.addColorStop(1, '#1155cc');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();

  // Cheek blush
  ctx.fillStyle = 'rgba(255,120,160,0.35)';
  ctx.beginPath();
  ctx.ellipse(-18, 8, 10, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(18, 8, 10, 7, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.ellipse(-12, -6, 10, 12, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(12, -6, 10, 12, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Pupils (looking up slightly)
  ctx.fillStyle = '#112244';
  ctx.beginPath();
  ctx.arc(-11, -9, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(13, -9, 5, 0, Math.PI * 2);
  ctx.fill();

  // Eye shine
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.arc(-9, -12, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(15, -12, 2, 0, Math.PI * 2);
  ctx.fill();

  // Happy smile
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 4, 14, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Arms raised (jumping pose)
  ctx.strokeStyle = '#3399ee';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  // Left arm
  ctx.beginPath();
  ctx.moveTo(-28, 2);
  ctx.quadraticCurveTo(-48, -14, -38, -30);
  ctx.stroke();
  // Right arm
  ctx.beginPath();
  ctx.moveTo(28, 2);
  ctx.quadraticCurveTo(48, -14, 38, -30);
  ctx.stroke();

  // Little feet
  ctx.fillStyle = '#1155cc';
  ctx.beginPath();
  ctx.ellipse(-12, 34, 10, 7, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(12, 34, 10, 7, 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDifficultyScreen(ctx, selected, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#080c18');
  grad.addColorStop(1, '#06030f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Stars
  for (let i = 0; i < 50; i++) {
    const x = (i * 137 + 7) % W;
    const y = (i * 71 + 13) % (H * 0.9);
    const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.03 + i * 0.7));
    ctx.fillStyle = `rgba(255,255,255,${twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, (i % 4 === 0) ? 1.8 : 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 28px "Courier New", monospace';
  ctx.fillStyle = '#aaccff';
  ctx.shadowColor = '#4488ff';
  ctx.shadowBlur = 8;
  ctx.fillText('Choose Difficulty', W / 2, H / 2 - 105);
  ctx.shadowBlur = 0;

  const cardW  = 180;
  const cardH  = 130;
  const gap    = 24;
  const totalW = DIFFICULTIES.length * cardW + (DIFFICULTIES.length - 1) * gap;
  const startX = W / 2 - totalW / 2;

  DIFFICULTIES.forEach((d, i) => {
    const cx  = startX + i * (cardW + gap);
    const cy  = H / 2 - 30;
    const sel = i === selected;
    const pulse = sel ? 0.8 + Math.sin(t * 0.1) * 0.2 : 1;

    // Card background
    ctx.fillStyle = sel ? `rgba(255,255,255,0.12)` : `rgba(255,255,255,0.04)`;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 8);
    ctx.fill();

    // Border
    ctx.strokeStyle = sel ? d.color : 'rgba(255,255,255,0.15)';
    ctx.lineWidth   = sel ? 2.5 : 1;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 8);
    ctx.stroke();

    // Label
    ctx.save();
    if (sel) { ctx.shadowColor = d.color; ctx.shadowBlur = 16; }
    ctx.font      = `bold 26px "Courier New", monospace`;
    ctx.fillStyle = sel ? d.color : 'rgba(255,255,255,0.5)';
    ctx.globalAlpha = pulse;
    ctx.fillText(d.label, cx + cardW / 2, cy + 42);
    ctx.globalAlpha = 1;
    ctx.restore();

    // Speed description
    ctx.font      = '12px "Courier New", monospace';
    ctx.fillStyle = sel ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.3)';
    ctx.fillText(d.desc, cx + cardW / 2, cy + 78);

    // Selected indicator
    if (sel) {
      ctx.fillStyle = d.color;
      ctx.font      = '18px "Courier New", monospace';
      ctx.fillText('▲', cx + cardW / 2, cy + cardH + 16);
    }
  });

  const pulse2 = 0.65 + Math.abs(Math.sin(t * 0.045)) * 0.35;
  ctx.font      = '13px "Courier New", monospace';
  ctx.fillStyle = `rgba(180,200,220,${pulse2})`;
  ctx.fillText('← → to choose  ·  SPACE or ENTER to confirm', W / 2, H / 2 + 115);

  ctx.textAlign    = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawLevelPicker(ctx, currentLevelIdx) {
  const panelW = 320;
  const panelH = H - 60;
  const px = W / 2 - panelW / 2;
  const py = 30;

  // Background panel
  ctx.fillStyle = 'rgba(0,0,0,0.88)';
  ctx.beginPath();
  ctx.roundRect(px, py, panelW, panelH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(100,180,255,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign    = 'center';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.fillStyle = '#aaccff';
  ctx.fillText('— LEVEL SELECT —', W / 2, py + 12);
  ctx.font = '10px "Courier New", monospace';
  ctx.fillStyle = 'rgba(180,180,180,0.55)';
  ctx.fillText('testing mode · click any level', W / 2, py + 28);

  const stageNames = ['Stage 1 · Shadow', 'Stage 2 · Inferno', 'Stage 3 · Wind'];
  const stageColors = ['#cc6644', '#ff8833', '#44cc88'];

  let rowY = py + 46;
  const rowH = 22;
  const rowPad = 4;

  for (let si = 0; si < 3; si++) {
    // Stage header
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.fillStyle = stageColors[si];
    ctx.textAlign = 'left';
    ctx.fillText(stageNames[si], px + 14, rowY + 4);
    rowY += 18;

    for (let li = 0; li < 4; li++) {
      const idx  = si * 4 + li;
      if (idx >= LEVELS.length) continue;
      const ld   = LEVELS[idx];
      const isCurrent = idx === currentLevelIdx;
      const isBoss = idx % 4 === 3;

      // Row highlight
      if (isCurrent) {
        ctx.fillStyle = 'rgba(100,200,255,0.15)';
        ctx.fillRect(px + 8, rowY, panelW - 16, rowH);
      }

      // Level name
      ctx.font = isBoss
        ? `bold 11px "Courier New", monospace`
        : `11px "Courier New", monospace`;
      ctx.fillStyle = isCurrent
        ? '#ffffff'
        : isBoss
          ? stageColors[si]
          : 'rgba(200,220,240,0.75)';
      ctx.textAlign = 'left';
      const prefix = isBoss ? '⚔ ' : `L${li + 1} `;
      ctx.fillText(`${prefix}${ld.name}`, px + 22, rowY + (rowH - 11) / 2);

      if (isCurrent) {
        ctx.textAlign = 'right';
        ctx.font = '9px "Courier New", monospace';
        ctx.fillStyle = '#88aacc';
        ctx.fillText('◀ here', px + panelW - 10, rowY + (rowH - 9) / 2);
      }

      rowY += rowH + rowPad;
    }
    rowY += 4;
  }

  ctx.textAlign    = 'left';
  ctx.textBaseline = 'alphabetic';
}

function startLevelPicker_hitTest(clickX, clickY) {
  const panelW = 320;
  const panelH = H - 60;
  const px = W / 2 - panelW / 2;
  const py = 30;

  if (clickX < px || clickX > px + panelW || clickY < py || clickY > py + panelH) return -1;

  let rowY = py + 46 + 18; // first level row, after stage header
  const rowH = 22;
  const rowPad = 4;

  for (let si = 0; si < 3; si++) {
    for (let li = 0; li < 4; li++) {
      const idx = si * 4 + li;
      if (idx >= LEVELS.length) continue;

      if (clickY >= rowY && clickY <= rowY + rowH) return idx;
      rowY += rowH + rowPad;
    }
    rowY += 4 + 18; // gap between stages + next stage header
  }
  return -1;
}

function drawStartScreen(ctx) {
  const t = Date.now() / 16.67; // approx frame counter at 60fps

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#080c18');
  grad.addColorStop(1, '#06030f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Twinkling stars
  for (let i = 0; i < 50; i++) {
    const x = (i * 137 + 7) % W;
    const y = (i * 71 + 13) % (H * 0.9);
    const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.03 + i * 0.7));
    ctx.fillStyle = `rgba(255,255,255,${twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, (i % 4 === 0) ? 1.8 : 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute logo character
  drawCuteLogo(ctx, W / 2, H / 2 - 148, t);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Game title — split into styled lines
  ctx.font = 'bold 19px "Courier New", monospace';
  ctx.fillStyle = '#aaccff';
  ctx.shadowColor = '#4488ff';
  ctx.shadowBlur = 8;
  ctx.fillText('all you have', W / 2, H / 2 - 42);
  ctx.shadowBlur = 0;

  ctx.font = 'bold 46px "Courier New", monospace';
  ctx.fillStyle = '#ffe840';
  ctx.shadowColor = '#ffcc00';
  ctx.shadowBlur = 20;
  ctx.fillText('2 DO IS JUMP', W / 2, H / 2 - 8);
  ctx.shadowBlur = 0;

  // Divider
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 160, H / 2 + 22);
  ctx.lineTo(W / 2 + 160, H / 2 + 22);
  ctx.stroke();

  // Instructions
  ctx.font = '14px "Courier New", monospace';
  ctx.fillStyle = '#8899bb';
  ctx.fillText('Arrow Keys / WASD  ·  Space / W / ↑ to jump (double jump!)', W / 2, H / 2 + 42);
  ctx.fillText('Stomp enemies  ·  Collect coins  ·  Reach the flag', W / 2, H / 2 + 62);
  ctx.fillText('Grab the ★ in level 2 to shoot fire with F', W / 2, H / 2 + 80);

  // Pulsing start prompt
  const pulse = 0.65 + Math.abs(Math.sin(t * 0.045)) * 0.35;
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillStyle = `rgba(255,220,60,${pulse})`;
  ctx.shadowColor = '#ffcc00';
  ctx.shadowBlur = pulse * 14;
  ctx.fillText('▶  Press SPACE or ENTER to start  ◀', W / 2, H / 2 + 96);
  ctx.shadowBlur = 0;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// ─── Main update ──────────────────────────────────────────────────────────────
function updateGame(gs, keys, callbacks) {
  gs.timer++;
  if (gs.introTimer > 0) { gs.introTimer--; }
  if (gs.lifeRestoreFlash > 0) { gs.lifeRestoreFlash--; }
  if (gs.powerupMsgTimer > 0) { gs.powerupMsgTimer--; }

  updatePlatforms(gs);
  updateEnemies(gs);
  updatePlayer(gs, keys);

  let scored = false;

  checkPlayerEnemies(
    gs,
    (pts) => { gs.score += pts; scored = true; },
    () => {
      gs.lives--;
      scored = true;
      if (gs.lives <= 0) {
        gs.phase = 'gameover';
        callbacks.sync(gs);
      }
    },
    callbacks.lostLife
  );

  checkCoins(gs, (pts) => {
    gs.score += pts;
    scored = true;
  });

  checkPowerups(gs);
  updatePlayerBullets(gs, (pts) => { gs.score += pts; scored = true; });
  updateWallMobs(gs);
  updateEnemyBullets(gs, callbacks);

  if (gs.boss) {
    // Boss level — win by defeating the boss, not touching a flag
    updateBoss(gs, (pts) => { gs.score += pts; scored = true; }, callbacks);
  } else {
    // Normal level — reach the flag
    const { player: p, goal: g } = gs;
    if (
      p.x + p.w > g.x - 12 && p.x < g.x + g.w + 12 &&
      p.y + p.h > g.y - g.h && p.y < g.y + 10
    ) {
      gs.phase = 'levelcomplete';
      callbacks.sync(gs);
    }
  }

  // Fell off screen (or off the bottom of a vine world)
  const p = gs.player;
  if (p.y > (gs.worldH || H) + 60) {
    gs.lives--;
    callbacks.lostLife?.();
    scored = true;
    if (gs.lives <= 0) {
      gs.phase = 'gameover';
      callbacks.sync(gs);
    } else {
      const ld = LEVELS[gs.levelIdx];
      p.x = ld.start.x;
      p.y = ld.start.y - PH;
      p.vx = 0; p.vy = 0;
      p.invincible = 90;
      p.hasPowerup = false;
      p.shootCooldown = 0;
      p.onVine = null;
      p.vineGrabCooldown = 30;
      if (gs.isVineLevel) {
        gs.camera.y = Math.max(0, (gs.worldH || H) - H);
      } else {
        gs.camera.x = Math.max(0, p.x - W / 3);
      }
      // Reset crumbling platforms so they reappear on respawn
      for (const pl of gs.platforms) {
        if (pl.crumble) { pl.crumbling = false; pl.crumbleTimer = 0; pl.broken = false; }
      }
    }
  }

  updateParticles(gs);
  updateCamera(gs);

  if (scored) callbacks.sync(gs);
}

// ─── Component ────────────────────────────────────────────────────────────────
function SpeakerIcon({ volume }) {
  const muted = volume === 0;
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
      <path d="M3 9v6h4l5 5V4L7 9H3z" />
      {!muted && <path d="M14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02S15.48 8.7 14 7.97z" />}
      {volume > 0.4 && <path d="M19 12c0-3.53-2.04-6.58-5-8.05v16.1C17 18.58 19 15.53 19 12z" />}
      {muted && <line x1="19" y1="5" x2="5" y2="19" stroke="white" strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}

export default function Game() {
  const canvasRef          = useRef(null);
  const gsRef              = useRef(null);
  const keysRef            = useRef(new Set());
  const rafRef             = useRef(null);
  const checkpointRef      = useRef({ levelIdx: 0, score: 0 });
  const menuPhaseRef       = useRef('start');   // 'start' | 'difficulty' | null
  const diffIdxRef         = useRef(1);         // 0=Easy 1=Medium 2=Hard (default Medium)
  const diffMultRef        = useRef(DIFFICULTIES[1].mult);
  const showLevelPickerRef = useRef(false);
  const [uiPhase, setUiPhase] = useState('start');

  // ── Audio ──────────────────────────────────────────────────────────────────
  const mainAudioRef     = useRef(null);
  const bossAudioRef     = useRef(null);
  const lostLifeAudioRef = useRef(null);
  const switchMusicRef   = useRef(null);   // set in audio useEffect
  const playLostLifeRef  = useRef(null);   // set in audio useEffect
  const prevVolumeRef    = useRef(0.7);
  const [volume, setVolume] = useState(0.7);

  const syncUi = useCallback((gs) => {
    setUiPhase(gs.phase);
    if (gs.phase === 'gameover' || gs.phase === 'win') {
      switchMusicRef.current?.('none');
    } else if (gs.phase === 'levelcomplete' && gs.boss) {
      switchMusicRef.current?.('main'); // boss beaten → victory, back to main
    }
  }, []);

  const startGame = useCallback(() => {
    checkpointRef.current = { levelIdx: 0, score: 0 };
    menuPhaseRef.current = null;
    const gs = buildGame(0, 3, 0, false, 'fireball', diffMultRef.current);
    gsRef.current = gs;
    switchMusicRef.current?.('main');
    syncUi(gs);
  }, [syncUi]);

  const startLevel = useCallback(() => {
    const gs = gsRef.current;
    if (!gs) return;
    gs.phase = 'playing';
    switchMusicRef.current?.(gs.boss ? 'boss' : 'main');
    syncUi(gs);
  }, [syncUi]);

  const continueFromCheckpoint = useCallback(() => {
    const cp = checkpointRef.current;
    menuPhaseRef.current = null;
    const gs = buildGame(cp.levelIdx, 3, cp.score, false, 'fireball', diffMultRef.current);
    gsRef.current = gs;
    switchMusicRef.current?.(gs.boss ? 'boss' : 'main');
    syncUi(gs);
  }, [syncUi]);

  const nextLevel = useCallback(() => {
    const gs = gsRef.current;
    if (!gs) return;
    const nextIdx = gs.levelIdx + 1;
    // Save checkpoint when entering a boss fight OR at the start of the next stage after beating one
    if (nextIdx < LEVELS.length && (nextIdx % 4 === 3 || gs.levelIdx % 4 === 3)) {
      checkpointRef.current = { levelIdx: nextIdx, score: gs.score };
    }
    if (nextIdx >= LEVELS.length) {
      gs.phase = 'win';
      syncUi(gs);
    } else {
      const newGs = buildGame(nextIdx, gs.lives, gs.score, gs.player.hasPowerup, gs.player.powerupType, gs.diffMult);
      gsRef.current = newGs;
      switchMusicRef.current?.(newGs.boss ? 'boss' : 'main');
      syncUi(newGs);
    }
  }, [syncUi]);

  // ── Audio setup ──────────────────────────────────────────────────────────
  useEffect(() => {
    const main     = new Audio('/audio/main-theme.mov');
    const boss     = new Audio('/audio/boss-fight2.mov');
    const lostLife = new Audio('/audio/lost-life.mov');
    main.loop  = true;
    boss.loop  = true;
    main.volume = boss.volume = lostLife.volume = volume;
    mainAudioRef.current     = main;
    bossAudioRef.current     = boss;
    lostLifeAudioRef.current = lostLife;

    switchMusicRef.current = (track) => {
      if (track === 'main') {
        if (!main.paused) return;
        boss.pause(); boss.currentTime = 0;
        main.play().catch(() => {});
      } else if (track === 'boss') {
        if (!boss.paused) return;
        main.pause(); main.currentTime = 0;
        boss.play().catch(() => {});
      } else {
        main.pause(); boss.pause();
      }
    };

    playLostLifeRef.current = () => {
      lostLife.currentTime = 0;
      lostLife.play().catch(() => {});
    };

    return () => { main.pause(); boss.pause(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Volume sync
  useEffect(() => {
    const v = volume;
    if (mainAudioRef.current)     mainAudioRef.current.volume     = v;
    if (bossAudioRef.current)     bossAudioRef.current.volume     = v;
    if (lostLifeAudioRef.current) lostLifeAudioRef.current.volume = v;
  }, [volume]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const onKeyDown = (e) => {
      keysRef.current.add(e.key);
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }

      const menuPhase = menuPhaseRef.current;
      const phase     = gsRef.current?.phase;

      // Difficulty screen navigation
      if (menuPhase === 'difficulty') {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          diffIdxRef.current = Math.max(0, diffIdxRef.current - 1);
        }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          diffIdxRef.current = Math.min(DIFFICULTIES.length - 1, diffIdxRef.current + 1);
        }
      }

      if (e.key === 'Escape') {
        showLevelPickerRef.current = false;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        if (menuPhase === 'start') {
          menuPhaseRef.current = 'difficulty';
          setUiPhase('difficulty');
          return;
        }
        if (menuPhase === 'difficulty') {
          diffMultRef.current = DIFFICULTIES[diffIdxRef.current].mult;
          startGame();
          return;
        }
        if (phase === 'levelintro')    startLevel();
        if (phase === 'gameover') {
          if (checkpointRef.current.levelIdx > 0) {
            continueFromCheckpoint();
          } else {
            menuPhaseRef.current = 'difficulty';
            setUiPhase('difficulty');
            gsRef.current = null;
          }
        }
        if (phase === 'win') {
          menuPhaseRef.current = 'difficulty';
          setUiPhase('difficulty');
          gsRef.current = null;
        }
        if (phase === 'levelcomplete') nextLevel();
      }
    };
    const onKeyUp = (e) => keysRef.current.delete(e.key);

    const onCanvasClick = (e) => {
      const rect   = canvas.getBoundingClientRect();
      const scaleX = W / rect.width;
      const scaleY = H / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top)  * scaleY;

      const gs = gsRef.current;
      if (!gs || gs.phase !== 'playing' || gs.boss) return;

      // Level picker open: check if a level row was clicked
      if (showLevelPickerRef.current) {
        const picked = startLevelPicker_hitTest(cx, cy);
        showLevelPickerRef.current = false;
        if (picked >= 0 && picked < LEVELS.length) {
          const stageIdx = Math.floor(picked / 4);
          const newGs = buildGame(
            picked, 3, 0, false,
            STAGE_POWERUP[stageIdx] ?? 'fireball',
            diffMultRef.current
          );
          gsRef.current = newGs;
          newGs.phase = 'playing';
          switchMusicRef.current?.(newGs.boss ? 'boss' : 'main');
        }
        return;
      }

      // Click on level name area in HUD → open picker
      const labelApproxW = 200;
      if (cy < 36 && cx > W / 2 - labelApproxW / 2 && cx < W / 2 + labelApproxW / 2) {
        showLevelPickerRef.current = true;
      }
    };

    canvas.addEventListener('click', onCanvasClick);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const callbacks = {
      sync:     (gs) => setUiPhase(gs.phase),
      lostLife: ()   => playLostLifeRef.current?.(),
    };

    function loop() {
      rafRef.current = requestAnimationFrame(loop);
      const gs = gsRef.current;

      const menuPhase = menuPhaseRef.current;
      if (menuPhase === 'start') {
        drawStartScreen(ctx);
        return;
      }
      if (menuPhase === 'difficulty') {
        drawDifficultyScreen(ctx, diffIdxRef.current, Date.now() / 16.67);
        return;
      }

      if (gs.phase === 'levelintro') {
        gs.timer++;
        drawLevelIntro(ctx, gs);
        // Boss countdown auto-starts when "FIGHT!" has been shown long enough
        if (gs.boss && gs.timer >= 250) startLevel();
        return;
      }

      if (gs.phase === 'playing') {
        updateGame(gs, keysRef.current, callbacks);
      }

      // Render
      drawBackground(ctx, gs);

      // For vine levels: translate vertically so all world-y coords map to screen
      if (gs.isVineLevel) {
        ctx.save();
        ctx.translate(0, -Math.round(gs.camera.y ?? 0));
      }

      drawVines(ctx, gs);
      drawPlatforms(ctx, gs);
      if (!gs.boss) drawGoal(ctx, gs);   // no flag on boss level
      drawCoins(ctx, gs);
      drawPowerups(ctx, gs);
      drawWallMobs(ctx, gs);
      drawEnemies(ctx, gs);
      drawEnemyBullets(ctx, gs);
      drawPlayerBullets(ctx, gs);
      if (gs.boss) { drawBossWalls(ctx, gs); drawBoss(ctx, gs); }
      drawPlayer(ctx, gs);
      drawParticles(ctx, gs);

      if (gs.isVineLevel) ctx.restore();

      drawHUD(ctx, gs);

      // Level picker overlay (testing feature)
      if (showLevelPickerRef.current && gs.phase === 'playing' && !gs.boss) {
        drawLevelPicker(ctx, gs.levelIdx);
      }

      // Powerup pickup notification
      if (gs.powerupMsgTimer > 0 && gs.player.hasPowerup) {
        const pt = gs.powerupMsgTimer;
        const fadeIn  = pt > 210 ? (240 - pt) / 30 : 1;
        const fadeOut = pt < 60  ? pt / 60 : 1;
        const alpha   = fadeIn * fadeOut;
        const isShield = gs.player.powerupType === 'shield';
        const label    = isShield ? 'Shield' : 'Fireball';
        const color    = isShield ? '#44ccff' : '#ffee00';
        ctx.save();
        ctx.globalAlpha  = alpha;
        ctx.textAlign    = 'center';
        ctx.textBaseline = 'middle';
        // Glow backdrop
        ctx.shadowColor = color;
        ctx.shadowBlur  = 40;
        ctx.font = `bold 46px "Courier New", monospace`;
        ctx.fillStyle = color;
        ctx.fillText(`${label} POWERUP`, W / 2, H / 2 - 18);
        ctx.shadowBlur = 0;
        ctx.font = `bold 18px "Courier New", monospace`;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText('Press  F  to activate', W / 2, H / 2 + 26);
        ctx.textAlign    = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.restore();
      }

      // Boss fight start: fade from black so the scene doesn't pop in cold
      if (gs.boss && gs.introTimer > 0) {
        ctx.fillStyle = `rgba(0,0,0,${gs.introTimer / 60})`;
        ctx.fillRect(0, 0, W, H);
      }

      if (gs.phase === 'levelcomplete') {
        const isBoss = !!gs.boss;
        drawOverlay(
          ctx,
          isBoss ? 'BOSS DEFEATED!' : 'LEVEL CLEAR!',
          isBoss ? '#ff8833' : '#ffdd00',
          [
            `Score: ${gs.score}`,
            isBoss ? '★  Stage complete — checkpoint saved!  ★' : `Coins: ${gs.coinsCollected} / ${gs.coins.length}`,
            '',
            'Press SPACE to continue',
          ]
        );
      }
      if (gs.phase === 'gameover') {
        const cp = checkpointRef.current;
        const hasCheckpoint = cp.levelIdx > 0;
        const stageNum = Math.floor(cp.levelIdx / 4) + 1;
        drawOverlay(ctx, 'GAME OVER', '#ff3333', [
          `Score: ${gs.score}`,
          hasCheckpoint ? `Checkpoint: Stage ${stageNum}` : '',
          '',
          hasCheckpoint
            ? `Press SPACE to continue from Stage ${stageNum}`
            : 'Press SPACE to try again',
        ]);
      }
      if (gs.phase === 'win') {
        drawOverlay(ctx, 'YOU WIN!', '#44ff88', [
          `Final Score: ${gs.score}`,
          `All levels complete!`,
          '',
          'Press SPACE to play again',
        ]);
      }
    }

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('click', onCanvasClick);
    };
  }, [startGame, startLevel, nextLevel, continueFromCheckpoint]);

  return (
    <div style={{ position: 'relative', lineHeight: 0 }}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        style={{
          display: 'block',
          borderRadius: 8,
          boxShadow: '0 0 40px rgba(0,150,255,0.3), 0 0 80px rgba(0,0,0,0.8)',
        }}
      />
      <div style={{
        position: 'absolute', top: 8, right: 8,
        display: 'flex', alignItems: 'center', gap: 6,
        zIndex: 10,
      }}>
        <input
          type="range"
          min="0" max="1" step="0.05"
          value={volume}
          onChange={e => setVolume(parseFloat(e.target.value))}
          style={{ width: 72, accentColor: '#4488ff', cursor: 'pointer' }}
        />
        <button
          onClick={() => {
            if (volume > 0) { prevVolumeRef.current = volume; setVolume(0); }
            else            { setVolume(prevVolumeRef.current || 0.7); }
          }}
          style={{
            background: 'rgba(0,0,0,0.5)',
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: '50%',
            width: 28, height: 28,
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 0,
          }}
        >
          <SpeakerIcon volume={volume} />
        </button>
      </div>
    </div>
  );
}
