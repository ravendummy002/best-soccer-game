// Stadium Strikers — team AI.
// Every outfield player has a home position from the formation; the AI
// decides, each frame, where that player wants to be: chase the ball,
// support the carrier, mark an opponent, or hold shape. Goalkeepers
// track the ball along their line and dive at shots.

import { PITCH, FORMATION, PLAYER } from './config.js';
import { clamp, distance } from './physics.js';

/** Formation home spot for a player, in canvas coordinates. */
export function homeSpot(team, index) {
  const slot = FORMATION[index];
  const dir = team.attackDir;
  const fx = dir === 1 ? slot.x : 1 - slot.x;
  return {
    x: PITCH.left + fx * PITCH.width,
    y: PITCH.top + slot.y * PITCH.height,
    role: slot.role,
  };
}

/**
 * Decide a movement target for one AI-controlled outfield player.
 * Returns {x, y, urgency} — urgency scales how hard the player runs.
 */
export function decideMove(player, mates, foes, ball, team) {
  const spot = homeSpot(team, player.index);
  const ballDist = distance(player.x, player.y, ball.x, ball.y);
  const teamHasBall = nearestToBall(mates, ball) === player && ballDist < 200;
  const foeHasBall = distance(nearestToBall(foes, ball).x, nearestToBall(foes, ball).y, ball.x, ball.y) < PLAYER.trapRadius + 6;

  // I am the closest mate to the ball and nobody on my team has it: press.
  const closestMate = nearestToBall(mates, ball);
  if (closestMate === player && !teamHasBall) {
    const lead = 0.25; // run slightly ahead of the ball's motion
    return { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead, urgency: 1 };
  }

  // My team has the ball and I am not the carrier: spread out for a pass.
  if (teamHasBall && closestMate !== player) {
    const spread = {
      x: spot.x + team.attackDir * 90,
      y: clamp(spot.y + (player.index % 2 === 0 ? -70 : 70), PITCH.top + 40, PITCH.top + PITCH.height - 40),
    };
    return { x: spread.x, y: spread.y, urgency: 0.55 };
  }

  // Opponent has the ball: the second-closest mate marks the nearest foe.
  if (foeHasBall && closestMate !== player) {
    const markTarget = nearestToBall(foes, ball);
    if (player.index === secondClosestIndex(mates, ball)) {
      return { x: markTarget.x, y: markTarget.y, urgency: 0.8 };
    }
  }

  // Otherwise hold formation shape, drifting with the ball a little.
  const drift = clamp((ball.x - (PITCH.left + PITCH.width / 2)) * 0.18, -90, 90) * team.attackDir;
  return { x: spot.x + drift, y: spot.y, urgency: 0.6 };
}

export function nearestToBall(players, ball) {
  let best = players[0];
  let bestD = Infinity;
  for (const p of players) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function secondClosestIndex(players, ball) {
  const sorted = [...players].sort((a, b) =>
    distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
  return sorted[1] ? sorted[1].index : -1;
}

/** Goalkeeper: shuffle along the line tracking the ball, dive at fast shots. */
export function decideKeeperMove(keeper, ball, team) {
  const lineX = team.attackDir === 1
    ? PITCH.left + 26
    : PITCH.left + PITCH.width - 26;
  const goalCenterY = PITCH.top + PITCH.height / 2;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const incoming = team.attackDir === 1 ? ball.vx < -260 : ball.vx > 260;
  if (incoming && ballSpeed > 260) {
    // Dive: sprint toward the ball's line.
    return { x: ball.x, y: ball.y, urgency: 1.35 };
  }
  const trackY = clamp(
    goalCenterY + (ball.y - goalCenterY) * 0.45,
    goalCenterY - PITCH.goalWidth / 2 + 10,
    goalCenterY + PITCH.goalWidth / 2 - 10,
  );
  const out = clamp(Math.abs(ball.x - lineX) < 260 ? 26 : 10, 10, 30);
  return {
    x: team.attackDir === 1 ? PITCH.left + out : PITCH.left + PITCH.width - out,
    y: trackY,
    urgency: 0.9,
  };
}

/**
 * AI shooting / passing: when an AI player is close to the ball and it is
 * their team's turn on it, pick a shot (near the box) or a pass (elsewhere).
 * Returns {kind: 'shoot'|'pass', angle, power} or null.
 */
export function decideWithBall(player, mates, ball, team, rng) {
  const goalX = team.attackDir === 1 ? PITCH.left + PITCH.width : PITCH.left;
  const goalY = PITCH.top + PITCH.height / 2;
  const distToGoal = distance(player.x, player.y, goalX, goalY);
  const inShootingRange = distToGoal < 380;
  if (inShootingRange && rng() < 0.55) {
    const aimY = goalY + (rng() - 0.5) * (PITCH.goalWidth * 0.7);
    const angle = Math.atan2(aimY - player.y, goalX - player.x);
    return { kind: 'shoot', angle, power: PLAYER.kickPower * (0.9 + rng() * 0.25) };
  }
  // Pass to the most open mate ahead of the ball.
  let bestMate = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === player) continue;
    const forward = (m.x - player.x) * team.attackDir;
    const openness = 220 - distance(m.x, m.y, ball.x, ball.y) * 0.2;
    const score = forward * 0.8 + openness + rng() * 40;
    if (score > bestScore) { bestScore = score; bestMate = m; }
  }
  if (bestMate) {
    const angle = Math.atan2(bestMate.y - player.y, bestMate.x - player.x);
    return { kind: 'pass', angle, power: PLAYER.passPower };
  }
  return null;
}
