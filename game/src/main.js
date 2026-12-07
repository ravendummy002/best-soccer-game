// Stadium Strikers — match controller and game loop.
// States: menu -> kickoff -> play -> goal -> (halftime) -> play -> fulltime.
// The player controls one Crimson Comet at a time (auto-switches to the
// Comet nearest the ball); the Azure Arrows and the other Comets are AI.
// ?scene=kickoff|play|goal|fulltime renders a fixed demo state for screenshots.

import { PITCH, MATCH, TEAMS, FORMATION, PLAYER } from './config.js';
import { clamp, distance, stepPlayer, stepBall, checkGoal, keepBallInPlay, playerBallContact, kickBall } from './physics.js';
import { homeSpot, decideMove, decideKeeperMove, decideWithBall, nearestToBall } from './ai.js';
import { unlockAudio, playKick, playWhistle, playGoalCheer, playClick, setCrowdLevel } from './audio.js';
import {
  drawCrowd, drawPitch, drawGoals, drawBall, drawPlayers,
  drawScoreboard, drawBottomBar, drawBanner, drawGoalFlash, drawConfetti,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const scene = params.get('scene');

let rngSeed = 20261207;
function rng() {
  rngSeed = (rngSeed * 1103515245 + 12345) % 2147483648;
  return rngSeed / 2147483648;
}

function makePlayer(teamKey, index) {
  const team = TEAMS[teamKey];
  const spot = homeSpot(team, index);
  return {
    team: teamKey,
    index,
    role: FORMATION[index].role,
    number: teamKey === 'home' ? [1, 4, 5, 8, 9][index] : [1, 2, 3, 7, 10][index],
    x: spot.x, y: spot.y, vx: 0, vy: 0,
    facing: team.attackDir === 1 ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    aiCooldown: 0,
  };
}

function freshState() {
  const players = [];
  for (let i = 0; i < 5; i++) players.push(makePlayer('home', i));
  for (let i = 0; i < 5; i++) players.push(makePlayer('away', i));
  return {
    state: 'menu',           // menu | kickoff | play | goal | halftime | fulltime | paused
    prevState: 'play',
    players,
    ball: { x: PITCH.left + PITCH.width / 2, y: PITCH.top + PITCH.height / 2, z: 0, zv: 0, vx: 0, vy: 0 },
    score: { home: 0, away: 0 },
    secondsLeft: MATCH.durationSeconds,
    stateTimer: 0,
    controlled: players[3],  // start on the midfielder
    lastTouch: null,
    goalScorer: '',
    excitement: 0,
    confetti: [],
    possession: 'COM',
    paused: false,
    kickoffTeam: 'home',
  };
}

let G = freshState();

// ---- input ---------------------------------------------------------------
const keys = {};
let mouse = { x: 0, y: 0, down: false, clicked: false };

window.addEventListener('keydown', (e) => {
  unlockAudio();
  keys[e.key.toLowerCase()] = true;
  if (e.key === ' ') e.preventDefault();
  if (e.key.toLowerCase() === 'p') togglePause();
  if (e.key.toLowerCase() === 'r') restartMatch();
  if (e.key === 'Enter') startFromMenu();
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
  mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
});
canvas.addEventListener('mousedown', (e) => {
  unlockAudio();
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
  mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  mouse.clicked = true;
  if (G.state === 'menu') startFromMenu();
  else if (G.state === 'fulltime') restartMatch();
});

function inputVector() {
  let ix = 0, iy = 0;
  if (keys['a'] || keys['arrowleft']) ix -= 1;
  if (keys['d'] || keys['arrowright']) ix += 1;
  if (keys['w'] || keys['arrowup']) iy -= 1;
  if (keys['s'] || keys['arrowdown']) iy += 1;
  return { ix, iy };
}

function togglePause() {
  if (G.state === 'play' || G.state === 'kickoff') {
    G.prevState = G.state;
    G.state = 'paused';
    playClick();
  } else if (G.state === 'paused') {
    G.state = G.prevState;
    playClick();
  }
}

function startFromMenu() {
  if (G.state !== 'menu') return;
  G.state = 'kickoff';
  G.stateTimer = MATCH.kickoffPauseSeconds;
  playWhistle(1);
  setCrowdLevel(0.02);
}

function restartMatch() {
  const keepScore = G.state === 'fulltime';
  G = freshState();
  if (keepScore) { /* fresh match, fresh score */ }
  G.state = 'kickoff';
  G.stateTimer = MATCH.kickoffPauseSeconds;
  playWhistle(1);
}

function resetPositions(kickoffTeam) {
  for (const p of G.players) {
    const spot = homeSpot(TEAMS[p.team], p.index);
    p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
    p.facing = TEAMS[p.team].attackDir === 1 ? 0 : Math.PI;
  }
  G.ball.x = PITCH.left + PITCH.width / 2;
  G.ball.y = PITCH.top + PITCH.height / 2;
  G.ball.vx = 0; G.ball.vy = 0; G.ball.z = 0; G.ball.zv = 0;
  G.kickoffTeam = kickoffTeam;
  G.controlled = nearestToBall(G.players.filter((p) => p.team === 'home'), G.ball);
}

// ---- actions -------------------------------------------------------------
function shoot(p, angleOverride) {
  const goalX = TEAMS[p.team].attackDir === 1 ? PITCH.left + PITCH.width : PITCH.left;
  const goalY = PITCH.top + PITCH.height / 2;
  const angle = angleOverride !== undefined
    ? angleOverride
    : Math.atan2(goalY - p.y, goalX - p.x) + (rng() - 0.5) * 0.16;
  kickBall(G.ball, p.x, p.y, angle, PLAYER.kickPower);
  playKick(true);
  G.lastTouch = p;
}

function pass(p) {
  const mates = G.players.filter((m) => m.team === p.team && m !== p);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = (m.x - p.x) * TEAMS[p.team].attackDir;
    const score = forward + 160 - distance(m.x, m.y, G.ball.x, G.ball.y) * 0.3;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return;
  const angle = Math.atan2(best.y - p.y, best.x - p.x);
  kickBall(G.ball, p.x, p.y, angle, PLAYER.passPower);
  playKick(false);
  G.lastTouch = p;
}

function tryPlayerAction(p) {
  const d = distance(p.x, p.y, G.ball.x, G.ball.y);
  if (d > PLAYER.trapRadius + 8) return;
  if (keys[' ']) { shoot(p); keys[' '] = false; }
  else if (keys['x']) { pass(p); keys['x'] = false; }
  else if (mouse.clicked) {
    const angle = Math.atan2(mouse.y - p.y, mouse.x - p.x);
    shoot(p, angle);
    mouse.clicked = false;
  }
}

// ---- per-frame update ----------------------------------------------------
function update(dt) {
  const time = performance.now() / 1000;
  if (G.state === 'menu' || G.state === 'paused') return;
  if (G.state === 'fulltime') {
    updateConfetti(dt);
    return;
  }
  if (G.state === 'kickoff') {
    G.stateTimer -= dt;
    if (G.stateTimer <= 0) { G.state = 'play'; }
    return;
  }
  if (G.state === 'goal' || G.state === 'halftime') {
    G.stateTimer -= dt;
    updateConfetti(dt);
    G.excitement = Math.max(0, G.excitement - dt * 0.5);
    if (G.stateTimer <= 0) {
      if (G.state === 'goal') {
        resetPositions(G.kickoffTeam === 'home' ? 'away' : 'home');
        G.state = 'kickoff';
        G.stateTimer = MATCH.kickoffPauseSeconds;
      } else {
        resetPositions('away');
        G.state = 'kickoff';
        G.stateTimer = MATCH.kickoffPauseSeconds;
      }
    }
    return;
  }

  // state === 'play'
  G.secondsLeft -= dt;
  if (G.secondsLeft <= 0) {
    endMatch();
    return;
  }
  if (G.score.home >= MATCH.winGoals || G.score.away >= MATCH.winGoals) {
    endMatch();
    return;
  }

  // Ball height (shots rise, then fall back).
  if (G.ball.z > 0 || G.ball.zv > 0) {
    G.ball.zv -= 520 * dt;
    G.ball.z += G.ball.zv * dt;
    if (G.ball.z <= 0) { G.ball.z = 0; G.ball.zv = 0; }
  }

  stepBall(G.ball, dt);
  const scorer = checkGoal(G.ball);
  if (scorer) { onGoal(scorer); return; }
  keepBallInPlay(G.ball);

  // Auto-switch control to the Comet nearest the ball.
  const homePlayers = G.players.filter((p) => p.team === 'home');
  const nearestHome = nearestToBall(homePlayers, G.ball);
  if (nearestHome !== G.controlled && distance(nearestHome.x, nearestHome.y, G.ball.x, G.ball.y) < 260) {
    G.controlled = nearestHome;
  }

  // Controlled player.
  const { ix, iy } = inputVector();
  const sprinting = (keys['shift']) && G.controlled.stamina > 1 && (ix !== 0 || iy !== 0);
  stepPlayer(G.controlled, ix, iy, dt, sprinting);
  if (sprinting) G.controlled.stamina = Math.max(0, G.controlled.stamina - PLAYER.staminaDrainPerSecond * dt);
  else G.controlled.stamina = Math.min(PLAYER.staminaMax, G.controlled.stamina + PLAYER.staminaRegenPerSecond * dt);
  tryPlayerAction(G.controlled);

  // Everyone else is AI.
  for (const p of G.players) {
    if (p === G.controlled) continue;
    p.aiCooldown -= dt;
    const mates = G.players.filter((m) => m.team === p.team);
    const foes = G.players.filter((m) => m.team !== p.team);
    let target;
    if (p.role === 'GK') target = decideKeeperMove(p, G.ball, TEAMS[p.team]);
    else target = decideMove(p, mates, foes, G.ball, TEAMS[p.team]);
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dist = Math.hypot(dx, dy);
    const want = dist > 8 ? { ix: dx / dist, iy: dy / dist } : { ix: 0, iy: 0 };
    const runFast = target.urgency > 0.9;
    stepPlayer(p, want.ix * target.urgency, want.iy * target.urgency, dt, runFast);
    // AI with the ball: shoot or pass.
    const ballD = distance(p.x, p.y, G.ball.x, G.ball.y);
    if (ballD < PLAYER.trapRadius + 6 && p.aiCooldown <= 0) {
      const act = decideWithBall(p, mates, G.ball, TEAMS[p.team], rng);
      if (act) {
        if (act.kind === 'shoot') shoot(p, act.angle);
        else {
          const m = mates.find((mm) => mm !== p);
          if (m) kickBall(G.ball, p.x, p.y, act.angle, act.power);
          playKick(false);
        }
        G.lastTouch = p;
        p.aiCooldown = 1.1;
      }
    }
  }

  // Contacts: players nudge the ball.
  for (const p of G.players) playerBallContact(p, G.ball);

  // Possession: which team touched the ball last.
  if (G.lastTouch) G.possession = G.lastTouch.team === 'home' ? 'COM' : 'ARR';

  // Crowd excitement rises near a goal chance.
  const goalX = G.ball.vx > 0 ? PITCH.left + PITCH.width : PITCH.left;
  const nearGoal = Math.abs(G.ball.x - goalX) < 320;
  G.excitement = Math.max(nearGoal ? 0.35 : 0, G.excitement - dt * 0.3);
  setCrowdLevel(nearGoal ? 0.03 : 0.012);
}

function onGoal(scorerTeam) {
  G.score[scorerTeam] += 1;
  const scorer = G.lastTouch && G.lastTouch.team === scorerTeam
    ? `#${G.lastTouch.number}`
    : 'Team';
  G.goalScorer = `${TEAMS[scorerTeam].name} ${scorer}`;
  G.state = 'goal';
  G.stateTimer = MATCH.goalCelebrationSeconds;
  G.excitement = 1;
  playGoalCheer();
  playWhistle(2);
  spawnConfetti();
  G.kickoffTeam = scorerTeam === 'home' ? 'away' : 'home';
}

function endMatch() {
  G.state = 'fulltime';
  G.secondsLeft = 0;
  playWhistle(3);
  spawnConfetti();
  setCrowdLevel(0.04);
}

function spawnConfetti() {
  const colors = ['#e23b3b', '#2b6fe3', '#ffd166', '#7bc96f', '#ffffff', '#f2a0a0'];
  G.confetti = [];
  for (let i = 0; i < 160; i++) {
    G.confetti.push({
      x: rng() * 1280, y: -20 - rng() * 200,
      vy: 60 + rng() * 120, vx: (rng() - 0.5) * 40,
      rot: rng() * Math.PI * 2, vr: (rng() - 0.5) * 6,
      color: colors[Math.floor(rng() * colors.length)],
    });
  }
}

function updateConfetti(dt) {
  for (const pc of G.confetti) {
    pc.y += pc.vy * dt;
    pc.x += pc.vx * dt + Math.sin(pc.y * 0.05) * 0.6;
    pc.rot += pc.vr * dt;
    if (pc.y > 820) { pc.y = -10; pc.x = rng() * 1280; }
  }
}

// ---- rendering -----------------------------------------------------------
function draw() {
  const time = performance.now() / 1000;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawCrowd(ctx, time, G.excitement);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, G.players, G.state === 'play' ? G.controlled : null, time);
  drawBall(ctx, G.ball, time);
  drawScoreboard(ctx, G.score, G.secondsLeft, G.state);
  if (G.state === 'play' || G.state === 'kickoff') {
    drawBottomBar(ctx, G.controlled, G.possession);
  }
  if (G.state === 'goal') {
    drawConfetti(ctx, G.confetti);
    drawGoalFlash(ctx, G.goalScorer, G.score, time);
  }
  if (G.state === 'halftime') {
    drawBanner(ctx, 'HALF TIME', `COM ${G.score.home} : ${G.score.away} ARR — second half coming up`);
  }
  if (G.state === 'menu') {
    ctx.fillStyle = 'rgba(4,12,7,0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 72px Verdana, sans-serif';
    ctx.shadowColor = '#000000';
    ctx.shadowBlur = 16;
    ctx.fillText('STADIUM STRIKERS', canvas.width / 2, 300);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Verdana, sans-serif';
    ctx.fillText('Pocket Cup Final — Crimson Comets vs Azure Arrows', canvas.width / 2, 370);
    ctx.font = '20px Verdana, sans-serif';
    ctx.fillStyle = '#bfe6c8';
    ctx.fillText('2-minute match · first to 3 goals wins · WASD to move, SPACE to shoot, X to pass', canvas.width / 2, 420);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 24px Verdana, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', canvas.width / 2, 480);
  }
  if (G.state === 'paused') {
    drawBanner(ctx, 'PAUSED', 'Press P to resume · R to restart');
  }
  if (G.state === 'fulltime') {
    drawConfetti(ctx, G.confetti);
    const winner = G.score.home > G.score.away
      ? 'CRIMSON COMETS WIN!'
      : G.score.away > G.score.home ? 'AZURE ARROWS WIN!' : 'IT IS A DRAW!';
    ctx.fillStyle = 'rgba(4,12,7,0.6)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 58px Verdana, sans-serif';
    ctx.fillText('FULL TIME', canvas.width / 2, 260);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px Verdana, sans-serif';
    ctx.fillText(winner, canvas.width / 2, 340);
    ctx.font = 'bold 64px Verdana, sans-serif';
    ctx.fillText(`COM ${G.score.home}  :  ${G.score.away} ARR`, canvas.width / 2, 430);
    ctx.fillStyle = '#bfe6c8';
    ctx.font = '22px Verdana, sans-serif';
    ctx.fillText('Press R to play again', canvas.width / 2, 510);
  }
  if (G.state === 'kickoff') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.fillText('KICK OFF', canvas.width / 2, PITCH.top + PITCH.height / 2 - 110);
  }
}

// ---- screenshot scenes ---------------------------------------------------
// ?scene= renders a fixed, attractive match moment (still the game's own
// code, same draw path). Used only for the maker's screenshots.
function applyScene() {
  if (!scene) return;
  if (scene === 'kickoff') {
    G.state = 'kickoff';
    G.stateTimer = 99;
    resetPositions('home');
    G.score = { home: 0, away: 0 };
    G.secondsLeft = 120;
  } else if (scene === 'play') {
    G.state = 'play';
    G.score = { home: 1, away: 0 };
    G.secondsLeft = 74;
    resetPositions('home');
    // A midfield tussle: ball at the feet of the controlled midfielder.
    G.ball.x = PITCH.left + PITCH.width * 0.55;
    G.ball.y = PITCH.top + PITCH.height * 0.46;
    G.ball.vx = 120; G.ball.vy = -40;
    const c = G.controlled;
    c.x = G.ball.x - 24; c.y = G.ball.y + 10;
    const foe = G.players.find((p) => p.team === 'away' && p.role === 'MF');
    foe.x = G.ball.x + 30; foe.y = G.ball.y - 26;
    const fw = G.players.find((p) => p.team === 'home' && p.role === 'FW');
    fw.x = PITCH.left + PITCH.width * 0.78; fw.y = PITCH.top + PITCH.height * 0.3;
    G.excitement = 0.35;
  } else if (scene === 'goal') {
    G.state = 'goal';
    G.stateTimer = 99;
    G.score = { home: 2, away: 1 };
    G.secondsLeft = 41;
    G.goalScorer = 'Crimson Comets #9';
    G.excitement = 1;
    resetPositions('home');
    G.ball.x = PITCH.left + PITCH.width - 6;
    G.ball.y = PITCH.top + PITCH.height / 2 + 12;
    G.ball.vx = 0; G.ball.vy = 0;
    spawnConfetti();
    for (const pc of G.confetti) { pc.y = 60 + rng() * 500; }
  } else if (scene === 'fulltime') {
    G.state = 'fulltime';
    G.score = { home: 3, away: 1 };
    G.secondsLeft = 0;
    resetPositions('home');
    spawnConfetti();
    for (const pc of G.confetti) { pc.y = 40 + rng() * 500; }
  }
}

// ---- main loop -----------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

applyScene();
if (!scene) G.state = 'menu';
requestAnimationFrame(frame);

// Test hooks used by the play-test (not by players): window.__strikers
window.__strikers = {
  state: () => G,
  start: () => { G.state = 'kickoff'; G.stateTimer = 0.1; },
  shoot: () => { shoot(G.controlled); },
  forceGoal: (team) => onGoal(team),
  endMatch: () => endMatch(),
};
