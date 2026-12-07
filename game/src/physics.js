// Stadium Strikers — ball and player physics.
// Pure functions over plain objects; no DOM, no audio, no canvas here,
// so the match logic can be tested on its own.

import { PITCH, BALL, PLAYER } from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Move a player by an input vector, with acceleration, sprint and stamina. */
export function stepPlayer(p, ix, iy, dt, sprinting) {
  const len = Math.hypot(ix, iy);
  if (len > 0.01) {
    const nx = ix / len;
    const ny = iy / len;
    const speed = PLAYER.maxSpeed * (sprinting ? PLAYER.sprintMultiplier : 1);
    p.vx += nx * PLAYER.accel * dt;
    p.vy += ny * PLAYER.accel * dt;
    const v = Math.hypot(p.vx, p.vy);
    if (v > speed) {
      p.vx = (p.vx / v) * speed;
      p.vy = (p.vy / v) * speed;
    }
  } else {
    // No input: strong damping so players stop crisply.
    p.vx *= Math.pow(0.0001, dt);
    p.vy *= Math.pow(0.0001, dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.left + PLAYER.radius, PITCH.left + PITCH.width - PLAYER.radius);
  p.y = clamp(p.y, PITCH.top + PLAYER.radius, PITCH.top + PITCH.height - PLAYER.radius);
  p.facing = len > 0.01 ? Math.atan2(iy, ix) : p.facing;
}

/** Advance the ball: friction, wall bounces, goal-post bounces. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const f = Math.pow(BALL.friction, dt * 60);
  ball.vx *= f;
  ball.vy *= f;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  const top = PITCH.top + BALL.radius;
  const bottom = PITCH.top + PITCH.height - BALL.radius;
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * BALL.bounce; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * BALL.bounce; }
  bounceOffGoalPosts(ball);
}

/** The two goal frames: the ball bounces off the posts, but passes through the mouth. */
export function bounceOffGoalPosts(ball) {
  const goalTop = PITCH.top + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;
  const inMouth = ball.y > goalTop + BALL.radius && ball.y < goalBottom - BALL.radius;
  if (inMouth) return; // the ball may cross the line inside the mouth
  for (const gx of [PITCH.left, PITCH.left + PITCH.width]) {
    for (const gy of [goalTop, goalBottom]) {
      const d = distance(ball.x, ball.y, gx, gy);
      if (d < BALL.radius + 3 && d > 0.001) {
        const nx = (ball.x - gx) / d;
        const ny = (ball.y - gy) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx * BALL.bounce;
          ball.vy -= 2 * dot * ny * BALL.bounce;
          ball.x = gx + nx * (BALL.radius + 3.5);
          ball.y = gy + ny * (BALL.radius + 3.5);
        }
      }
    }
  }
}

/**
 * Goal detection: the ball crossed a goal line inside the mouth.
 * Returns 'home' | 'away' | null — the team that SCORED.
 * Home attacks right, so a ball crossing the right line scores for home.
 */
export function checkGoal(ball) {
  const goalTop = PITCH.top + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;
  const inMouth = ball.y > goalTop && ball.y < goalBottom;
  if (!inMouth) return null;
  if (ball.x < PITCH.left - 2) return 'away';
  if (ball.x > PITCH.left + PITCH.width + 2) return 'home';
  return null;
}

/** Keep the ball inside the pitch when it is not a goal (side walls). */
export function keepBallInPlay(ball) {
  const left = PITCH.left + BALL.radius;
  const right = PITCH.left + PITCH.width - BALL.radius;
  if (ball.x < left) { ball.x = left; ball.vx = Math.abs(ball.vx) * BALL.bounce; }
  if (ball.x > right) { ball.x = right; ball.vx = -Math.abs(ball.vx) * BALL.bounce; }
}

/** A player traps a slow ball, or nudges a fast one: simple soft-body push. */
export function playerBallContact(player, ball) {
  const d = distance(player.x, player.y, ball.x, ball.y);
  const minD = PLAYER.radius + BALL.radius;
  if (d >= minD || d < 0.001) return;
  const nx = (ball.x - player.x) / d;
  const ny = (ball.y - player.y) / d;
  // Push the ball out of the player and inherit some of the player's speed.
  ball.x = player.x + nx * minD;
  ball.y = player.y + ny * minD;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const push = 0.55;
  ball.vx += player.vx * push;
  ball.vy += player.vy * push;
  if (ballSpeed < 60) {
    // A slow ball sticks close to a dribbling player.
    ball.vx = player.vx * 0.92;
    ball.vy = player.vy * 0.92;
  }
}

/** Kick the ball from a player in a direction, with power and a little lift. */
export function kickBall(ball, fromX, fromY, angle, power) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.x = fromX + Math.cos(angle) * (PLAYER.radius + BALL.radius + 2);
  ball.y = fromY + Math.sin(angle) * (PLAYER.radius + BALL.radius + 2);
  ball.z = 0;
  ball.zv = power > 500 ? 130 : 40; // shots rise; passes stay low
}
