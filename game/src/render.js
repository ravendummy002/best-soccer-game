// Stadium Strikers — all drawing.
// Canvas 2D, everything painted by this code at run time: striped grass,
// pitch markings, goals with nets, stands with a living crowd, players,
// the ball with its shadow, the HUD scoreboard, and the overlay screens.

import { PITCH, TEAMS, CROWD } from './config.js';

const W = 1280;
const H = 800;

/** Deterministic pseudo-random from an index, so the crowd is stable. */
function hashRand(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function drawCrowd(ctx, time, excitement) {
  // Stands: a dark band above the pitch and a smaller one below it.
  ctx.fillStyle = '#14301f';
  ctx.fillRect(0, 0, W, PITCH.top - 14);
  ctx.fillStyle = '#10271a';
  ctx.fillRect(0, PITCH.top + PITCH.height + 14, W, H - (PITCH.top + PITCH.height + 14));
  const palette = ['#f2d7a0', '#e8b4b8', '#a0c4f2', '#b8e6a0', '#f2a0a0', '#ffffff', '#ffd166', '#9b8cf2'];
  for (let row = 0; row < CROWD.rows; row++) {
    const y = 18 + row * 26;
    for (let i = 0; i < CROWD.dotsPerRow; i++) {
      const x = 14 + (i / CROWD.dotsPerRow) * (W - 28) + hashRand(i * 7 + row) * 8;
      const jump = excitement > 0.4 && hashRand(i * 13 + row * 3) < excitement * 0.55
        ? -Math.abs(Math.sin(time * 6 + i)) * 7
        : 0;
      ctx.fillStyle = palette[Math.floor(hashRand(i + row * 101) * palette.length)];
      ctx.beginPath();
      ctx.arc(x, y + jump, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // A lower stand strip, same crowd, smaller.
  for (let i = 0; i < 90; i++) {
    const x = 16 + (i / 90) * (W - 32) + hashRand(i * 5) * 9;
    const y = PITCH.top + PITCH.height + 34 + hashRand(i * 11) * 14;
    const jump = excitement > 0.5 && hashRand(i * 17) < excitement * 0.4
      ? -Math.abs(Math.sin(time * 6 + i * 2)) * 6
      : 0;
    ctx.fillStyle = palette[Math.floor(hashRand(i + 55) * palette.length)];
    ctx.beginPath();
    ctx.arc(x, y + jump, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the stands and the grass.
  const ads = [
    ['#e23b3b', 'CRIMSON COLA'],
    ['#2b6fe3', 'AZURE AIRLINES'],
    ['#f2b705', 'POCKET CUP 2026'],
    ['#7bc96f', 'GREEN BOOT SPORTS'],
  ];
  ads.forEach(([color, text], k) => {
    const bw = W / ads.length;
    ctx.fillStyle = color;
    ctx.fillRect(k * bw, PITCH.top - 14, bw, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, k * bw + bw / 2, PITCH.top - 7);
  });
}

export function drawPitch(ctx) {
  const { left, top, width, height } = PITCH;
  // Mowed stripes.
  const stripeW = width / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2a9e46' : '#238a3c';
    ctx.fillRect(left + i * stripeW, top, stripeW + 1, height);
  }
  // Outer boundary.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(left, top, width, height);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(left + width / 2, top);
  ctx.lineTo(left + width / 2, top + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left + width / 2, top + height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(left + width / 2, top + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? left : left + width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? left : left + width - 150,
      top + (height - 300) / 2, 150, 300,
    );
    ctx.strokeRect(
      side === 0 ? left : left + width - 62,
      top + (height - 170) / 2, 62, 170,
    );
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, top + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, top + height / 2, 68, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [left, top, 0], [left + width, top, Math.PI / 2],
    [left, top + height, -Math.PI / 2], [left + width, top + height, Math.PI],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

export function drawGoals(ctx) {
  const { left, top, width, height, goalWidth, goalDepth } = PITCH;
  const goalTop = top + (height - goalWidth) / 2;
  const goalBottom = goalTop + goalWidth;
  for (const side of [0, 1]) {
    const gx = side === 0 ? left : left + width;
    const dir = side === 0 ? -1 : 1;
    // Net: a pale mesh box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + dir * goalDepth), goalTop, goalDepth, goalWidth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const y = goalTop + (goalWidth / 6) * i;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + dir * goalDepth, y);
      ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      const x = gx + dir * (goalDepth / 2) * i;
      ctx.beginPath();
      ctx.moveTo(x, goalTop);
      ctx.lineTo(x, goalBottom);
      ctx.stroke();
    }
    // Frame: white posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, goalTop);
    ctx.lineTo(gx + dir * goalDepth, goalTop);
    ctx.lineTo(gx + dir * goalDepth, goalBottom);
    ctx.lineTo(gx, goalBottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, goalTop, 5, 0, Math.PI * 2);
    ctx.arc(gx, goalBottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, team, isControlled, time) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: kit circle with shorts, head, and a running bob.
  const bob = Math.hypot(p.vx, p.vy) > 40 ? Math.sin(time * 14 + p.index * 2) * 1.6 : 0;
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.fillRect(p.x - 8, p.y + 6 + bob, 16, 6);
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 13 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + bob);
  // Direction tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob);
  ctx.lineTo(p.x + Math.cos(p.facing) * 17, p.y + bob + Math.sin(p.facing) * 17);
  ctx.stroke();
  // Stamina ring for the controlled player.
  if (isControlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100));
    ctx.stroke();
    // Selection ring, pulsing gently.
    ctx.strokeStyle = `rgba(255,209,102,${0.65 + 0.3 * Math.sin(time * 5)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 22, 0, Math.PI * 2);
    ctx.stroke();
    // Arrow above the controlled player.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 34 + Math.sin(time * 5) * 2);
    ctx.lineTo(p.x - 7, p.y - 44 + Math.sin(time * 5) * 2);
    ctx.lineTo(p.x + 7, p.y - 44 + Math.sin(time * 5) * 2);
    ctx.closePath();
    ctx.fill();
  }
  // Role tag for goalkeepers.
  if (p.role === 'GK') {
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 9px Verdana, sans-serif';
    ctx.fillText('GK', p.x, p.y + 26);
  }
}

export function drawBall(ctx, ball, time) {
  const lift = ball.z || 0;
  const scale = 1 + lift / 400;
  // Shadow shrinks as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 10, 10 * (1 - lift / 500), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 9 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Spinning pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#222222';
  const rot = time * 2 + ball.x * 0.01;
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 4.5 * scale, by + Math.sin(a) * 4.5 * scale, 2.4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // Motion trail when the ball is fast.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
    ctx.stroke();
  }
}

export function drawPlayers(ctx, players, controlled, time) {
  // Draw far players first so nearer ones overlap correctly (sort by y).
  const sorted = [...players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    drawPlayer(ctx, p, TEAMS[p.team], p === controlled, time);
  }
}

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, score, secondsLeft, state) {
  const cx = W / 2;
  const top = 22;
  const w = 460;
  const h = 62;
  ctx.fillStyle = 'rgba(8,20,12,0.88)';
  roundRect(ctx, cx - w / 2, top, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - w / 2, top, w, h, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(cx - w / 2 + 12, top + 14, 26, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText('COM', cx - w / 2 + 68, top + 28);
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(String(score.home), cx - 62, top + 30);
  // Clock in the middle.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText(formatClock(secondsLeft), cx, top + 22);
  ctx.fillStyle = '#bfe6c8';
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillText(state === 'fulltime' ? 'FULL TIME' : state === 'halftime' ? 'HALF TIME' : 'POCKET CUP FINAL', cx, top + 48);
  // Away side.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(String(score.away), cx + 62, top + 30);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(cx + w / 2 - 38, top + 14, 26, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText('ARR', cx + w / 2 - 68, top + 28);
}

export function drawBottomBar(ctx, controlled, possession) {
  const y = H - 26;
  ctx.fillStyle = 'rgba(8,20,12,0.85)';
  ctx.fillRect(0, H - 44, W, 44);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#bfe6c8';
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText('You: #' + controlled.number + '  ' + TEAMS.home.name, 20, y);
  // Stamina bar.
  ctx.fillStyle = '#333333';
  ctx.fillRect(300, y - 7, 150, 12);
  ctx.fillStyle = controlled.stamina > 30 ? '#7bc96f' : '#e23b3b';
  ctx.fillRect(300, y - 7, 150 * (controlled.stamina / 100), 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillText('STAMINA', 306, y - 1);
  // Possession.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText('Possession: ' + possession, W - 20, y);
}

export function drawBanner(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px Verdana, sans-serif';
  ctx.fillText(title, W / 2, H / 2 - 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px Verdana, sans-serif';
  ctx.fillText(subtitle, W / 2, H / 2 + 30);
}

export function drawGoalFlash(ctx, scorerName, score, time) {
  const pulse = 1 + Math.sin(time * 8) * 0.04;
  ctx.save();
  ctx.translate(W / 2, 300);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 84px Verdana, sans-serif';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 18;
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Verdana, sans-serif';
  ctx.shadowColor = '#000000';
  ctx.shadowBlur = 10;
  ctx.fillText(`${scorerName}  —  COM ${score.home} : ${score.away} ARR`, W / 2, 380);
  ctx.shadowBlur = 0;
}

export function drawConfetti(ctx, pieces) {
  for (const pc of pieces) {
    ctx.fillStyle = pc.color;
    ctx.save();
    ctx.translate(pc.x, pc.y);
    ctx.rotate(pc.rot);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
