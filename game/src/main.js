// main.js — SWERVE, a curve-shot soccer game. Boots the game, runs the
// loop, and owns the state machine: title -> play -> goal -> fulltime.
// The twist: after you shoot, hold LEFT or RIGHT and the ball bends
// in the air, around the keeper, into the corner.

import { VIEW_W, VIEW_H, PITCH, LEFT_GOAL_X, RIGHT_GOAL_X, goalCentreY, clampToPitch } from './pitch.js';
import { makeBall, stepBall, ballSpeed, BALL_R, BEND_MAX } from './ball.js';
import {
  makeTeams,
  controlledPlayer,
  aiThink,
  tryTackle,
  keeperSave,
  choosePassTarget,
  shootAim,
  releaseBall,
  giveBall,
  separatePlayers,
  updateStamina,
  PLAYER_R,
} from './players.js';
import { makeMatch, kickoff, registerGoal, stepClock, clockText, teamShort, MATCH_SECONDS } from './match.js';
import { makeCrowd, erupt, stepCrowd } from './crowd.js';
import { drawFrame } from './render.js';
import * as input from './input.js';
import * as sound from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---- DOM scoreboard and overlays ----
const elScore = document.getElementById('score');
const elClock = document.getElementById('clock');
const elPhase = document.getElementById('phase-label');
const elBendFill = document.getElementById('bend-fill');
const elBendWrap = document.getElementById('bend-wrap');
const elBanner = document.getElementById('banner');
const elTitle = document.getElementById('title-overlay');
const elEnd = document.getElementById('end-overlay');
const elEndTitle = document.getElementById('end-title');
const elEndScore = document.getElementById('end-score');
const elDebug = document.getElementById('debug-state');
const elMute = document.getElementById('mute-btn');

const params = new URLSearchParams(location.search);
const DEMO = params.get('demo') === '1' || params.get('shot') === 'play' || params.get('shot') === 'goal' || params.get('shot') === 'end';
const SHOT = params.get('shot') || 'title';

// ---- world ----
const players = makeTeams();
const ball = makeBall();
const match = makeMatch();
const crowd = makeCrowd();
let controlled = players[1];
let time = 0;
let lastShooter = null;
let scripted = false; // for ?shot=goal / ?shot=end demo hooks
let outRestart = null; // { x, y, team } pending after an out ball
const errors = [];

window.addEventListener('error', (e) => {
  errors.push(String(e.message || e.error));
});

input.installInput(canvas);

document.getElementById('play-btn').addEventListener('click', () => startMatch());
document.getElementById('again-btn').addEventListener('click', () => restartMatch());
elMute.addEventListener('click', () => {
  elMute.textContent = sound.toggleMute() ? 'SOUND: OFF' : 'SOUND: ON';
});

function startMatch() {
  sound.playClick();
  elTitle.style.display = 'none';
  elEnd.style.display = 'none';
  resetMatchState();
  kickoff(match, players, ball, 'ember');
}

function restartMatch() {
  sound.playClick();
  elEnd.style.display = 'none';
  resetMatchState();
  kickoff(match, players, ball, 'ember');
}

function resetMatchState() {
  match.scoreEmber = 0;
  match.scoreAzure = 0;
  match.clock = MATCH_SECONDS;
  match.overtime = false;
  match.otClock = 0;
  match.winner = null;
  match.lastScorer = null;
  match.outTimer = 0;
  match.shots = { ember: 0, azure: 0 };
  match.saves = { ember: 0, azure: 0 };
  outRestart = null;
}

/** Show the full-time panel. */
function showFullTime() {
  const w = match.winner;
  elEndTitle.textContent =
    w === 'draw' ? 'DRAW!' : w === 'ember' ? 'EMBER WIN!' : 'AZURE WIN!';
  elEndScore.textContent = `Ember FC ${match.scoreEmber} — ${match.scoreAzure} Azure FC`;
  elEnd.style.display = 'flex';
  sound.playWhistle(true);
}

/** A goal happened: banner, crowd, confetti, celebration phase. */
function onGoal(scoringTeam, scorerName) {
  registerGoal(match, scoringTeam, scorerName);
  const goalX = scoringTeam === 'ember' ? RIGHT_GOAL_X : LEFT_GOAL_X;
  erupt(crowd, goalX, goalCentreY());
  sound.playCheer();
  elBanner.textContent = `GOAL! ${teamShort(scoringTeam)} — ${scorerName || ''}`;
  elBanner.style.display = 'block';
  setTimeout(() => {
    elBanner.style.display = 'none';
  }, 1800);
}

/** Shoot from a player toward a point. `bendable` marks the player's own shots. */
function doShoot(shooter, tx, ty, bendable) {
  releaseBall(shooter, ball, tx, ty, 640, { shot: true, bendable, shotBy: shooter.team.id });
  lastShooter = shooter;
  match.shots[shooter.team.id] += 1;
  sound.playKick(true);
}

/** Pass from a player to their best-placed teammate. */
function doPass(passer) {
  const target = choosePassTarget(passer, players, ball);
  if (!target) return;
  const tx = target.x + target.vx * 0.25;
  const ty = target.y + target.vy * 0.25;
  releaseBall(passer, ball, tx, ty, 390, { shot: false, shotBy: passer.team.id });
  sound.playKick(false);
}

/** Human shooting aim: goal centre, nudged to a corner with UP/DOWN. */
function humanShootAim() {
  const aimY = goalCentreY() + input.moveY() * 58 + (Math.random() - 0.5) * 14;
  return { x: RIGHT_GOAL_X, y: aimY };
}

/** Step the human-controlled player. */
function stepHuman(p, dt) {
  const mx = input.moveX();
  const my = input.moveY();
  const len = Math.hypot(mx, my) || 1;
  updateStamina(p, input.isDown('sprint'), dt);
  const speed = p.sprinting ? 295 : 205;
  const run = p.hasBall ? speed * 0.92 : speed * (p.stamina < 15 ? 0.8 : 1);
  p.vx = (mx / len) * run;
  p.vy = (my / len) * run;
  if (mx !== 0 || my !== 0) p.face = Math.atan2(my, mx);
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Edge-triggered actions: a tap shoots or passes exactly once.
  if (p.hasBall && ball.owner === p) {
    if (input.takePressed('shoot')) {
      const aim = humanShootAim();
      doShoot(p, aim.x, aim.y, true);
    } else if (input.takePressed('pass')) {
      doPass(p);
    }
  }

  // Mouse click: shoot toward the clicked spot.
  const click = input.takeClick();
  if (click && p.hasBall && ball.owner === p && match.phase === 'play') {
    doShoot(p, click.x, click.y, true);
  }
}

/** Let a carrier trap a loose ball, and let defenders intercept passes. */
function trapChecks() {
  if (ball.owner || ballSpeed(ball) > 560) return;
  for (const p of players) {
    if (p.stagger > 0) continue;
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < 19) {
      giveBall(p, ball);
      return;
    }
  }
}

/** The keeper smothers a shot that arrives where he dived. */
function keeperSaveCheck(event) {
  const defending = event === 'goal-right' ? 'azure' : 'ember';
  const keeper = players.find((p) => p.team.id === defending && p.role === 'keeper');
  if (!keeper) return false;
  if (Math.abs(ball.y - keeper.y) < 28) {
    keeperSave(keeper, ball);
    match.saves[defending] += 1;
    // Pop the ball just inside the line so it does not re-trigger.
    ball.x = defending === 'azure' ? RIGHT_GOAL_X - BALL_R - 2 : LEFT_GOAL_X + BALL_R + 2;
    sound.playKick(false);
    return true;
  }
  return false;
}

/** Handle the ball going out: brief pause, then a restart. */
function handleOut() {
  match.outTimer = 1.0;
  const c = clampToPitch(ball.x, ball.y, 26);
  const restartTeam = ball.lastTouch === 'ember' ? 'azure' : 'ember';
  outRestart = { x: c.x, y: c.y, team: restartTeam };
  ball.vx = 0;
  ball.vy = 0;
  sound.playWhistle(false);
}

function finishOutRestart() {
  if (!outRestart) return;
  const taker = players.find((p) => p.team.id === outRestart.team && p.role === 'field');
  if (taker) {
    taker.x = outRestart.x;
    taker.y = outRestart.y;
    giveBall(taker, ball);
  } else {
    placeBallFallback();
  }
  outRestart = null;
}

function placeBallFallback() {
  const c = clampToPitch(ball.x, ball.y, 26);
  ball.x = c.x;
  ball.y = c.y;
  ball.vx = 0;
  ball.vy = 0;
}

function stepPlay(dt) {
  // Clock.
  const clockEvent = stepClock(match, dt);
  if (clockEvent === 'overtime') {
    elBanner.textContent = 'GOLDEN GOAL — NEXT GOAL WINS!';
    elBanner.style.display = 'block';
    setTimeout(() => {
      elBanner.style.display = 'none';
    }, 1800);
    sound.playWhistle(false);
  } else if (clockEvent === 'fulltime') {
    showFullTime();
    return;
  }

  // Out-ball pause.
  if (match.outTimer > 0) {
    match.outTimer -= dt;
    if (match.outTimer <= 0) finishOutRestart();
    return;
  }

  controlled = controlledPlayer(players, ball);

  // Move everyone.
  for (const p of players) {
    p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    if (!DEMO && p === controlled && p.role === 'field') {
      stepHuman(p, dt);
      continue;
    }
    const want = aiThink(p, players, ball, dt);
    if (want === 'pass' && ball.owner === p) doPass(p);
    else if (want === 'shoot' && ball.owner === p) {
      const aim = shootAim(p);
      doShoot(p, aim.x, aim.y, false);
    }
  }

  // Tackles from the defending team.
  if (ball.owner && ball.owner.role === 'field') {
    for (const p of players) {
      if (p.team.id !== ball.owner.team.id && p.role === 'field') {
        if (tryTackle(p, ball, dt)) break;
      }
    }
  }

  separatePlayers(players);
  separatePlayers(players); // second pass: keeps a goalmouth scramble readable
  trapChecks();

  // The ball, with the player's bend while a shot flies.
  const bend = ball.shot && ball.bendable ? input.bendDir() : 0;
  const event = stepBall(ball, dt, bend);
  if (event === 'goal-left' || event === 'goal-right') {
    if (keeperSaveCheck(event)) {
      // Saved: play on.
    } else {
      const scoringTeam = event === 'goal-right' ? 'ember' : 'azure';
      const scorer = lastShooter && lastShooter.team.id === scoringTeam ? lastShooter.name : '—';
      onGoal(scoringTeam, scorer);
    }
  } else if (event === 'out') {
    handleOut();
  }
}

function stepGoalPhase(dt) {
  match.phaseTimer -= dt;
  if (match.phaseTimer <= 0) {
    if (match.winner) {
      match.phase = 'fulltime';
      showFullTime();
      return;
    }
    // The team that conceded kicks off.
    const conceded = match.lastScorer.team === 'ember' ? 'azure' : 'ember';
    kickoff(match, players, ball, conceded);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 30, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  time += dt;

  // Keyboard shortcuts the overlays promise: Enter starts, R restarts,
  // M mutes. takePressed() fires once per physical press, so a quick
  // tap can never fall between two frames.
  if (match.phase === 'title' && input.takePressed('start')) startMatch();
  if (match.phase === 'fulltime' && (input.takePressed('start') || input.takePressed('restart'))) restartMatch();
  if (match.phase === 'play' && input.takePressed('restart')) restartMatch();
  if (input.takePressed('mute')) {
    elMute.textContent = sound.toggleMute() ? 'SOUND: OFF' : 'SOUND: ON';
  }

  if (match.phase === 'play') stepPlay(dt);
  else if (match.phase === 'goal') stepGoalPhase(dt);

  stepCrowd(crowd, dt, time);

  // HUD.
  elScore.textContent = `EMBER ${match.scoreEmber} — ${match.scoreAzure} AZURE`;
  elClock.textContent = clockText(match);
  elPhase.textContent = match.overtime ? 'GOLDEN GOAL' : match.phase === 'play' ? '2:00 MATCH' : '';
  elBendFill.style.width = `${(ball.bendEnergy / BEND_MAX) * 100}%`;
  elBendWrap.classList.toggle(
    'hot',
    !!(ball.shot && ball.bendable && ballSpeed(ball) > 240 && match.phase === 'play'),
  );

  drawFrame(ctx, { players, ball, crowd, controlled, time, phase: match.phase });

  // Validation hook: the full state as text, readable without devtools.
  elDebug.textContent = JSON.stringify({
    phase: match.phase,
    scoreEmber: match.scoreEmber,
    scoreAzure: match.scoreAzure,
    clock: clockText(match),
    overtime: match.overtime,
    ballOwner: ball.owner ? `${ball.owner.team.id}:${ball.owner.name}` : null,
    ballSpeed: Math.round(ballSpeed(ball)),
    errors,
  });
  window.__swerve = {
    phase: match.phase,
    scoreEmber: match.scoreEmber,
    scoreAzure: match.scoreAzure,
    clock: clockText(match),
    overtime: match.overtime,
    shots: match.shots,
    saves: match.saves,
    errors,
  };
}

// ---- demo / screenshot hooks (?shot=...) ----
function armShotHooks() {
  if (SHOT === 'title') return;
  if (SHOT === 'goal') {
    // Auto-start, then stage a real goal celebration for the camera.
    setTimeout(() => {
      startMatch();
      setTimeout(() => {
        ball.x = RIGHT_GOAL_X - 40;
        ball.y = goalCentreY() - 42;
        ball.vx = 0;
        ball.vy = 0;
        lastShooter = players[1];
        onGoal('ember', 'Ash');
      }, 900);
    }, 300);
    return;
  }
  if (SHOT === 'end') {
    setTimeout(() => {
      startMatch();
      match.scoreEmber = 2;
      match.scoreAzure = 1;
      match.clock = 3;
    }, 300);
    return;
  }
  // 'play': just auto-start in attract mode.
  setTimeout(() => startMatch(), 300);
}

if (DEMO || SHOT !== 'title') armShotHooks();
if (DEMO && SHOT === 'title') setTimeout(() => startMatch(), 300);

requestAnimationFrame(frame);
