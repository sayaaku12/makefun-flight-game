// SKYRING RUN — entry point. Boots the game on the #scene canvas and
// hands the ?shot= query to the deterministic screenshot mode when present.
import { Game } from './game.js';
import { applyShotMode } from './shots.js';

const canvas = document.getElementById('scene');
const game = new Game(canvas);
const params = new URLSearchParams(window.location.search);
if (!applyShotMode(game, params)) {
  game.start();
}
window.__skyring = game;
