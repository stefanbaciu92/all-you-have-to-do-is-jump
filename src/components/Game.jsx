import { useRef, useEffect, useState, useCallback } from 'react';
import { LEVELS } from '../game/levels';

// ─── Constants ────────────────────────────────────────────────────────────────
const W = 800, H = 450;
const GRAVITY = 0.56;
const JUMP_FORCE = -12.5;
const MAX_FALL = 14;
const SPD = 4.5;
const PW = 28, PH = 36;
const EW = 26, EH = 30;

// ─── Theme per level ──────────────────────────────────────────────────────────
const THEMES = [
  { ground: '#2d6e1b', top: '#4aaa2a', enemy: '#cc2211', coin: '#ffcc00', flag: '#ff5500', hill: '#1a4010' },
  { ground: '#4a1a7a', top: '#7a38c0', enemy: '#dd0077', coin: '#00ffcc', flag: '#ff00ee', hill: '#2a0a4a' },
  { ground: '#1a4a1a', top: '#38aa38', enemy: '#ff6600', coin: '#aaff22', flag: '#00ffaa', hill: '#0a2a0a' },
];

// ─── Build game state ─────────────────────────────────────────────────────────
function buildGame(levelIdx, lives, score) {
  const ld = LEVELS[levelIdx];
  const rng = (n) => Math.random() * n;

  return {
    phase: 'playing',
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
    })),
    enemies: ld.enemies.map(e => ({
      x: e.x,
      y: e.y - EH,
      w: EW,
      h: EH,
      x1: e.x1,
      x2: e.x2,
      spd: e.spd,
      dir: 1,
      alive: true,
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
      invincible: 0,
      standingOn: null,
    },
    camera: { x: 0 },
    particles: [],
    timer: 0,
    prevJump: false,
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

// ─── Physics ──────────────────────────────────────────────────────────────────
function updatePlatforms(gs) {
  const t = gs.timer;
  for (const p of gs.platforms) {
    const prevX = p.x;
    const prevY = p.y;
    if (p.mx) p.x = p.ox + Math.sin(t * 0.022 * (p.ms ?? 1)) * p.mr;
    if (p.my) p.y = p.oy + Math.sin(t * 0.022 * (p.ms ?? 1)) * p.mr;
    p.pvx = p.x - prevX;
    p.pvy = p.y - prevY;
  }
}

function resolvePlayer(gs) {
  const p = gs.player;

  // Horizontal move + resolve
  p.x += p.vx;
  p.x = clamp(p.x, 0, gs.worldW - p.w);

  for (const pl of gs.platforms) {
    if (!aabb(p, pl)) continue;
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

  // Carry player on moving platform
  if (p.standingOn) {
    p.x += p.standingOn.pvx;
    p.y += Math.max(0, p.standingOn.pvy);
    p.x = clamp(p.x, 0, gs.worldW - p.w);
  }
}

function updatePlayer(gs, keys) {
  const p = gs.player;
  const left  = keys.has('ArrowLeft')  || keys.has('a') || keys.has('A');
  const right  = keys.has('ArrowRight') || keys.has('d') || keys.has('D');
  const jump   = keys.has('ArrowUp')    || keys.has('w') || keys.has('W') || keys.has(' ');

  if (left)       { p.vx = -SPD; p.facingRight = false; }
  else if (right) { p.vx =  SPD; p.facingRight = true;  }
  else            { p.vx *= 0.72; }

  if (jump && !gs.prevJump && p.jumpsLeft > 0) {
    p.vy = JUMP_FORCE;
    p.jumpsLeft--;
    spawnParticles(gs.particles, p.x + p.w / 2, p.y + p.h, 6, '#aaddff');
  }
  gs.prevJump = jump;

  p.vy = Math.min(p.vy + GRAVITY, MAX_FALL);

  resolvePlayer(gs);

  if (p.invincible > 0) p.invincible--;
}

function updateEnemies(gs) {
  for (const e of gs.enemies) {
    if (!e.alive) continue;
    e.x += e.spd * e.dir;
    if (e.x <= e.x1)        { e.x = e.x1;       e.dir =  1; }
    if (e.x + e.w >= e.x2)  { e.x = e.x2 - e.w; e.dir = -1; }
  }
}

function checkPlayerEnemies(gs, addScore, onHit) {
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
      p.vx = p.facingRight ? -5 : 5;
      onHit();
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
  const target = gs.player.x - W / 3;
  gs.camera.x += (target - gs.camera.x) * 0.1;
  gs.camera.x = clamp(gs.camera.x, 0, gs.worldW - W);
}

// ─── Drawing ──────────────────────────────────────────────────────────────────
function drawRound(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawBackground(ctx, gs) {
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

function drawPlatforms(ctx, gs) {
  const theme = THEMES[gs.levelIdx];
  const cx = gs.camera.x;

  for (const p of gs.platforms) {
    const sx = p.x - cx;
    if (sx + p.w < -10 || sx > W + 10) continue;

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

function drawHUD(ctx, gs) {
  const theme = THEMES[gs.levelIdx];

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, W, 38);

  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.textBaseline = 'middle';

  // Lives
  ctx.fillStyle = '#ff4466';
  ctx.fillText('♥'.repeat(gs.lives), 12, 19);

  // Level name
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`Level ${gs.levelIdx + 1}: ${gs.name}`, W / 2, 19);

  // Score & coins
  ctx.textAlign = 'right';
  ctx.fillStyle = theme.coin;
  const total = gs.coins.length;
  ctx.fillText(`⬡ ${gs.coinsCollected}/${total}  ★ ${gs.score}`, W - 12, 19);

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

function drawStartScreen(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a1020');
  grad.addColorStop(1, '#0a0510');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Simple animated stars
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 137 + 7) % W;
    const y = (i * 71 + 13) % (H * 0.75);
    ctx.beginPath();
    ctx.arc(x, y, (i % 3 === 0) ? 1.5 : 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 58px "Courier New", monospace';
  ctx.fillStyle = '#4aaaff';
  ctx.shadowColor = '#4aaaff';
  ctx.shadowBlur = 18;
  ctx.fillText('REACT JUMP', W / 2, H / 2 - 90);
  ctx.shadowBlur = 0;

  ctx.font = '18px "Courier New", monospace';
  ctx.fillStyle = '#aaaaaa';
  ctx.fillText('Arrow Keys / WASD to move', W / 2, H / 2 - 10);
  ctx.fillText('Space / W / ↑ to jump  (double jump!)', W / 2, H / 2 + 24);
  ctx.fillText('Jump on enemies to defeat them', W / 2, H / 2 + 58);
  ctx.fillText('Collect coins  ·  Reach the flag to advance', W / 2, H / 2 + 92);

  const pulse = 0.7 + Math.abs(Math.sin(Date.now() * 0.002)) * 0.3;
  ctx.font = `bold 22px "Courier New", monospace`;
  ctx.fillStyle = `rgba(255,220,0,${pulse})`;
  ctx.fillText('Press SPACE or ENTER to start', W / 2, H / 2 + 148);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// ─── Main update ──────────────────────────────────────────────────────────────
function updateGame(gs, keys, callbacks) {
  gs.timer++;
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
    }
  );

  checkCoins(gs, (pts) => {
    gs.score += pts;
    scored = true;
  });

  // Reached goal
  const { player: p, goal: g } = gs;
  if (
    p.x + p.w > g.x - 12 && p.x < g.x + g.w + 12 &&
    p.y + p.h > g.y - g.h && p.y < g.y + 10
  ) {
    gs.phase = 'levelcomplete';
    callbacks.sync(gs);
  }

  // Fell off screen
  if (p.y > H + 60) {
    gs.lives--;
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
      gs.camera.x = Math.max(0, p.x - W / 3);
    }
  }

  updateParticles(gs);
  updateCamera(gs);

  if (scored) callbacks.sync(gs);
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Game() {
  const canvasRef = useRef(null);
  const gsRef     = useRef(null);
  const keysRef   = useRef(new Set());
  const rafRef    = useRef(null);
  const [uiPhase, setUiPhase] = useState('start');

  const syncUi = useCallback((gs) => {
    setUiPhase(gs.phase);
  }, []);

  const startGame = useCallback(() => {
    const gs = buildGame(0, 3, 0);
    gsRef.current = gs;
    syncUi(gs);
  }, [syncUi]);

  const nextLevel = useCallback(() => {
    const gs = gsRef.current;
    if (!gs) return;
    if (gs.levelIdx + 1 >= LEVELS.length) {
      gs.phase = 'win';
      syncUi(gs);
    } else {
      const newGs = buildGame(gs.levelIdx + 1, gs.lives, gs.score);
      gsRef.current = newGs;
      syncUi(newGs);
    }
  }, [syncUi]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const onKeyDown = (e) => {
      keysRef.current.add(e.key);
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      const phase = gsRef.current?.phase;
      if (e.key === ' ' || e.key === 'Enter') {
        if (!gsRef.current || phase === 'start')   startGame();
        if (phase === 'gameover')                   startGame();
        if (phase === 'win')                        startGame();
        if (phase === 'levelcomplete')              nextLevel();
      }
    };
    const onKeyUp = (e) => keysRef.current.delete(e.key);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const callbacks = { sync: (gs) => setUiPhase(gs.phase) };

    function loop() {
      rafRef.current = requestAnimationFrame(loop);
      const gs = gsRef.current;

      if (!gs || gs.phase === 'start') {
        drawStartScreen(ctx);
        return;
      }

      if (gs.phase === 'playing') {
        updateGame(gs, keysRef.current, callbacks);
      }

      // Render
      drawBackground(ctx, gs);
      drawPlatforms(ctx, gs);
      drawGoal(ctx, gs);
      drawCoins(ctx, gs);
      drawEnemies(ctx, gs);
      drawPlayer(ctx, gs);
      drawParticles(ctx, gs);
      drawHUD(ctx, gs);

      if (gs.phase === 'levelcomplete') {
        drawOverlay(ctx, 'LEVEL CLEAR!', '#ffdd00', [
          `Score: ${gs.score}`,
          `Coins: ${gs.coinsCollected} / ${gs.coins.length}`,
          '',
          'Press SPACE to continue',
        ]);
      }
      if (gs.phase === 'gameover') {
        drawOverlay(ctx, 'GAME OVER', '#ff3333', [
          `Final Score: ${gs.score}`,
          '',
          'Press SPACE to try again',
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
    };
  }, [startGame, nextLevel]);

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
    </div>
  );
}
