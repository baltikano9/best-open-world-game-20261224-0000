// Entry point: builds the world, then either renders one staged screenshot (?shot=...) or runs the game loop.

import { buildWorld } from './world-builder.js';
import { createGame, stepGame, seaProximity, addToast } from './game-state.js';
import { createInput } from './input.js';
import { createAudio } from './audio-synth.js';
import { renderPlayFrame } from './render-frame.js';
import { renderTitleScreen } from './title-screen.js';
import { stageShot, SHOT_NAMES } from './shot-scenes.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10) || 1;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/** Paints a readable failure on the canvas, so a broken build is obvious instead of a blank screen. */
function showFailure(error) {
  console.error(error);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2b1420';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = '#fff4d6';
  ctx.textAlign = 'center';
  ctx.font = '700 36px Georgia, serif';
  ctx.fillText('The Lantern Coast could not be drawn', 640, 360);
  ctx.font = '600 18px "Trebuchet MS", sans-serif';
  ctx.fillText(String(error && error.message ? error.message : error).slice(0, 110), 640, 410);
}

function runShot(world) {
  const game = createGame(world, seed);
  stageShot(game, SHOT_NAMES.includes(shotName) ? shotName : 'coast');
  renderPlayFrame(ctx, game);
  window.__shotReady = true;
}

function runGame(world) {
  let game = createGame(world, seed);
  const audio = createAudio();
  const input = createInput(canvas, () => audio.unlock());
  let last = performance.now();
  let frameCount = 0;

  // leaving the tab pauses the adventure rather than letting the day run on without you
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === 'play' && !game.atlasOpen) game.paused = true;
  });

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const controls = input.read();

    if (game.mode === 'title' && (controls.startPressed || controls.clickPressed)) {
      game.mode = 'play';
      audio.unlock();
      game.events.push({ type: 'click' });
    }
    if (controls.mutePressed) {
      game.muted = audio.toggleMute();
      if (game.mode === 'play') addToast(game, game.muted ? 'Sound off' : 'Sound on', 'info', 1.6);
    }
    if (controls.restartPressed && game.mode === 'play') {
      game = createGame(world, seed);
      game.mode = 'play';
      game.muted = audio.isMuted();
    }

    stepGame(game, controls, dt);

    audio.handleEvents(game.events);
    game.events.length = 0;
    audio.setScooterLevel(game.audioLevel.scooter);
    if (frameCount++ % 30 === 0) audio.setEnvironment({ sea: seaProximity(game.player.x, game.player.y), wind: game.rider ? 0.7 : 0.3 });

    if (game.mode === 'title') renderTitleScreen(ctx, game);
    else renderPlayFrame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// let the browser paint once before the (few hundred ms) world build starts
ctx.fillStyle = '#1f6aa5';
ctx.fillRect(0, 0, 1280, 800);
ctx.fillStyle = '#fff4d6';
ctx.font = 'italic 700 34px Georgia, serif';
ctx.textAlign = 'center';
ctx.fillText('Painting the Lantern Coast…', 640, 400);
setTimeout(() => {
  try {
    const world = buildWorld();
    if (shotName) runShot(world);
    else runGame(world);
  } catch (error) {
    showFailure(error);
    if (shotName) window.__shotReady = true; // never leave a screenshot run waiting forever
  }
}, 30);
