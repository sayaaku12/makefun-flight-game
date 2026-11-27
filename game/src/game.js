// SKYRING RUN — the game itself: state machine, main loop, scoring.
// States: menu → flying → (paused) → landed / crashed / out-of-fuel → menu.
// The loop runs on requestAnimationFrame with a fixed 1/60 s simulation
// step so the game behaves the same at any frame rate, and so the
// deterministic screenshot mode can replay it exactly.
import { WORLD, buildWorld, makeRing, setRingState, groundHeight } from './world.js';
import { buildPlane, freshFlight, stepFlight, posePlane, chaseCamera, PLANE } from './plane.js';
import { MISSIONS, ringScore, judgeLanding, runwayStart } from './missions.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const BEST_KEY = 'skyring-best-score';
const FIXED_DT = 1 / 60;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new window.THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.scene = new window.THREE.Scene();
    this.camera = new window.THREE.PerspectiveCamera(64, 1, 0.1, 9000);
    this.camera.position.set(0, 60, 300);
    this.world = buildWorld(this.scene, 20261126);
    this.planeMesh = buildPlane();
    this.scene.add(this.planeMesh);
    this.hud = new Hud();
    this.input = new Input();
    this.sound = new SoundBank();
    this.input.onFirstGesture = () => this.sound.ensure();
    this.input.onKey = (code) => this.keyAction(code);

    this.state = 'menu';       // menu | flying | paused | landed | crashed | done
    this.missionIndex = 0;
    this.mission = MISSIONS[0];
    this.flight = null;
    this.rings = [];
    this.ringIndex = 0;
    this.score = 0;
    this.elapsed = 0;
    this.best = Number(window.localStorage?.getItem(BEST_KEY) || 0) || 0;
    this.accum = 0;
    this.lastTime = 0;
    this.endTitle = '';
    this.endDetail = '';
    this.shotMode = null;
    this.crashReason = '';
    this._boundLoop = (t) => this.loop(t);

    this.buildMenu();
    this.selectMission(0);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // ---- menu / overlays (DOM, built once) ----
  buildMenu() {
    const menu = document.getElementById('menu');
    menu.querySelectorAll('[data-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectMission(Number(btn.dataset.mission));
        this.startMission();
      });
    });
    document.getElementById('menu-how').addEventListener('click', () => {
      document.getElementById('howto').classList.toggle('hidden');
    });
    document.getElementById('btn-resume').addEventListener('click', () => this.resume());
    document.getElementById('btn-restart').addEventListener('click', () => this.startMission());
    document.getElementById('btn-menu').addEventListener('click', () => this.toMenu());
    document.getElementById('btn-again').addEventListener('click', () => this.startMission());
    document.getElementById('btn-menu2').addEventListener('click', () => this.toMenu());
  }

  selectMission(i) {
    this.missionIndex = i;
    this.mission = MISSIONS[i];
    document.querySelectorAll('[data-mission]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.mission) === i);
    });
    document.getElementById('menu-mission-blurb').textContent = this.mission.blurb;
    document.getElementById('menu-best').textContent =
      this.best > 0 ? 'Best score: ' + this.best : 'No flights logged yet — make the first one count.';
  }

  missionName() { return this.mission.name; }
  ringLabel() {
    if (this.mission.needsLanding && this.ringIndex >= this.mission.rings.length) return 'LAND';
    return (Math.min(this.ringIndex + 1, this.mission.rings.length)) + '/' + this.mission.rings.length;
  }

  // ---- state changes ----
  startMission() {
    this.clearRings();
    this.mission = MISSIONS[this.missionIndex];
    const start = runwayStart();
    this.flight = freshFlight(start);
    this.flight.pos.y = groundHeight(start.x, start.z) + 0.6;
    this.score = 0;
    this.elapsed = 0;
    this.ringIndex = 0;
    this.crashReason = '';
    this.spawnRings();
    this.state = 'flying';
    this.showOnly('hud');
    this.hud.show();
    this.hud.message(this.mission.name + ' — throttle up with W!', 3);
    this.sound.ensure();
    // Camera snaps behind the plane so the first frame already reads.
    this.camera.position.set(
      start.x - Math.sin(start.heading * Math.PI / 180) * 26,
      14,
      start.z + Math.cos(start.heading * Math.PI / 180) * 26,
    );
  }

  spawnRings() {
    for (const def of this.mission.rings) {
      const ring = makeRing(def.r * 1.0);
      ring.position.set(def.x, def.y, def.z);
      // Face the ring toward the runway approach so it reads as a gate.
      ring.lookAt(this.planeMesh.position.x, def.y, this.planeMesh.position.z);
      this.scene.add(ring);
      this.rings.push(ring);
    }
    this.refreshRingColours();
  }

  clearRings() {
    for (const r of this.rings) this.scene.remove(r);
    this.rings = [];
  }

  refreshRingColours() {
    this.rings.forEach((r, i) => {
      setRingState(r, i < this.ringIndex ? 'done' : i === this.ringIndex ? 'next' : 'idle');
      const pulse = i === this.ringIndex ? 1 + Math.sin(this.elapsed * 4) * 0.08 : 1;
      r.scale.setScalar(pulse);
    });
  }

  pause() {
    if (this.state !== 'flying') return;
    this.state = 'paused';
    this.showOnly('pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'flying';
    this.showOnly('hud');
  }

  toMenu() {
    this.state = 'menu';
    this.clearRings();
    this.flight = freshFlight(runwayStart());
    this.flight.pos.y = 60;
    this.flight.pos.x = -260; this.flight.pos.z = 900;
    this.flight.heading = 10; this.flight.speed = 90; this.flight.throttle = 0.55;
    this.flight.airborne = true; this.flight.onGround = false;
    this.selectMission(this.missionIndex);
    this.showOnly('menu');
    this.hud.hide();
  }

  keyAction(code) {
    if (code === 'KeyP' || code === 'Escape') {
      if (this.state === 'flying') this.pause();
      else if (this.state === 'paused') this.resume();
    }
    if (code === 'KeyR' && (this.state === 'crashed' || this.state === 'landed' || this.state === 'done')) {
      this.startMission();
    }
    if (code === 'KeyM') {
      const muted = this.sound.toggleMute();
      this.hud.message(muted ? 'Sound off' : 'Sound on', 1.5);
    }
    if (this.state === 'menu') {
      if (code === 'Digit1') { this.selectMission(0); this.startMission(); }
      if (code === 'Digit2') { this.selectMission(1); this.startMission(); }
      if (code === 'Digit3') { this.selectMission(2); this.startMission(); }
    }
    if (code === 'Enter' && this.state === 'menu') this.startMission();
  }

  showOnly(which) {
    const ids = { menu: 'menu', pause: 'pause', end: 'end', hud: null };
    for (const [key, id] of Object.entries(ids)) {
      if (!id) continue;
      document.getElementById(id).classList.toggle('hidden', key !== which);
    }
    if (which !== 'hud') this.hud.hide(); else this.hud.show();
  }

  // ---- endings ----
  finishMission(verdict, bonus) {
    this.score += bonus;
    this.saveBest();
    this.state = 'done';
    this.endTitle = 'MISSION COMPLETE';
    this.endDetail = verdict + ' · +' + bonus + ' pts · Time ' + this.timeString() +
      (this.elapsed <= this.mission.parTime ? ' · Under par!' : '');
    this.showEnd();
  }

  crash(reason) {
    if (this.state !== 'flying') return;
    this.state = 'crashed';
    this.crashReason = reason;
    this.sound.crash();
    this.saveBest();
    this.endTitle = 'CRASHED';
    this.endDetail = reason + ' · Score ' + this.score + ' · Best ' + this.best;
    this.showEnd();
  }

  showEnd() {
    document.getElementById('end-title').textContent = this.endTitle;
    document.getElementById('end-title').classList.toggle('bad', this.state === 'crashed');
    document.getElementById('end-detail').textContent = this.endDetail;
    document.getElementById('end-score').textContent = 'Score ' + this.score + ' · Best ' + this.best;
    this.showOnly('end');
  }

  saveBest() {
    if (this.score > this.best) {
      this.best = this.score;
      try { window.localStorage.setItem(BEST_KEY, String(this.best)); } catch (e) { /* private mode */ }
    }
  }

  timeString() {
    const mm = String(Math.floor(this.elapsed / 60)).padStart(2, '0');
    const ss = String(Math.floor(this.elapsed % 60)).padStart(2, '0');
    return mm + ':' + ss;
  }

  // ---- simulation step ----
  step(dt) {
    if (this.state === 'menu') {
      // The menu flies itself: a gentle autopilot circle over the lagoon so
      // the title screen already shows the plane, the sea and the islands.
      const f = this.flight;
      f.heading += 6 * dt;
      f.roll = -18;
      f.pitch = 0;
      const hRad = f.heading * Math.PI / 180;
      f.pos.x += Math.sin(hRad) * f.speed * 1.68781 * dt / 10;
      f.pos.z += -Math.cos(hRad) * f.speed * 1.68781 * dt / 10;
      f.pos.y = 60 + Math.sin(this.elapsed * 0.3) * 4;
      this.elapsed += dt;
      posePlane(this.planeMesh, f, dt, this.elapsed);
      chaseCamera(this.camera, f, { x: 0, y: 0 }, dt);
      return;
    }
    if (this.state !== 'flying') return;
    this.elapsed += dt;
    this.input.poll();
    const f = this.flight;
    const ground = stepFlight(f, {
      pitch: this.input.pitch,
      roll: this.input.roll,
      throttle: this.input.throttleDelta,
    }, dt, groundHeight);
    if (this.input.rudder) {
      f.heading -= this.input.rudder * 10 * dt * Math.min(1, f.speed / 80 + 0.2);
    }
    posePlane(this.planeMesh, f, dt, this.elapsed);
    chaseCamera(this.camera, f, this.input.look, dt);
    this.sound.setEngine(f.throttle, f.speed, f.airborne);
    this.refreshRingColours();
    this.checkRings();
    this.checkGround(ground);
    this.hud.update(f, this, dt);
    // Cloud drift.
    this.world.clouds.children.forEach((c, i) => {
      c.position.x += dt * (2 + (i % 3));
      if (c.position.x > 1400) c.position.x = -1400;
    });
  }

  checkRings() {
    if (this.ringIndex >= this.rings.length) return;
    const f = this.flight;
    const ring = this.rings[this.ringIndex];
    const rp = ring.position;
    // Distance from the plane to the ring plane: the ring faces the plane at
    // spawn, so its local z is the approach axis.
    const dx = f.pos.x - rp.x, dy = f.pos.y - rp.y, dz = f.pos.z - rp.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const radius = this.mission.rings[this.ringIndex].r;
    if (dist < radius * 0.85 && Math.abs(dy) < radius) {
      // Passed through: offset from centre decides the accuracy bonus.
      const offset = Math.sqrt(dx * dx + dz * dz);
      const pts = ringScore(Math.min(offset, radius), radius, f.speed);
      this.score += pts;
      this.ringIndex += 1;
      this.sound.chime(Math.max(0, 1 - offset / radius));
      const left = this.mission.rings.length - this.ringIndex;
      this.hud.message('RING ' + this.ringIndex + '! +' + pts + (left ? ' · ' + left + ' to go' : ''), 2.5);
      this.refreshRingColours();
      if (this.ringIndex >= this.mission.rings.length && !this.mission.needsLanding) {
        const timeBonus = this.elapsed <= this.mission.parTime
          ? Math.round((this.mission.parTime - this.elapsed) * 4) : 0;
        this.finishMission('ALL RINGS FLOWN', 200 + timeBonus);
      } else if (this.mission.needsLanding && this.ringIndex >= this.mission.rings.length) {
        this.hud.message('NOW LAND ON THE RUNWAY — gear down, nice and slow', 4);
      }
    }
  }

  checkGround(ground) {
    const f = this.flight;
    const altAboveGround = f.pos.y - ground;
    // Flying into the sea or a hillside.
    if (f.airborne && altAboveGround <= 0.4) {
      const vsFpm = Math.abs(f.verticalSpeed * 60);
      const inWater = ground < 1;
      if (inWater) {
        if (f.speed > 60 || vsFpm > 400) return this.crash('DITCHED IN THE SEA AT ' + Math.round(f.speed) + ' KTS');
        // A gentle ditching counts as a forced landing, not a crash.
        f.onGround = true; f.airborne = false; f.speed *= 0.5;
        this.hud.message('DITCHED — you are floating. Mission over.', 3);
        this.state = 'landed';
        this.endTitle = 'DITCHED IN THE SEA';
        this.endDetail = 'Gentle ditching, nobody hurt · Score ' + this.score;
        this.saveBest();
        this.showEnd();
        return;
      }
      if (f.speed > 70 || vsFpm > 500) return this.crash('TERRAIN IMPACT AT ' + Math.round(f.speed) + ' KTS');
      // Slow, soft contact with a hillside: a rough landing.
      f.onGround = true; f.airborne = false;
      f.damage += 30;
      this.sound.thud(true);
      this.hud.message('ROUGH LANDING — ' + Math.round(f.damage) + '% damage', 3);
      if (f.damage >= 100) return this.crash('AIRFRAME WRITTEN OFF');
      this.endSortieOnGround();
      return;
    }
    // Touchdown on the runway (or anywhere flat) while flying.
    if (f.airborne && f.onGround === false && altAboveGround <= 0.7 && f.verticalSpeed <= 0) {
      const vsFpm = Math.abs(f.verticalSpeed * 60);
      if (vsFpm > 900 || f.speed > 120) {
        f.damage += 45;
        this.sound.thud(true);
        if (f.damage >= 100) return this.crash('HARD LANDING — GEAR COLLAPSED');
        this.hud.message('HARD LANDING — ' + Math.round(f.damage) + '% damage', 3);
      } else {
        this.sound.thud(false);
      }
      f.onGround = true; f.airborne = false;
      f.pos.y = ground + 0.6;
      this.endSortieOnGround();
      return;
    }
    // Fuel starvation over land with nowhere to go.
    if (f.fuel <= 0 && f.airborne && f.speed < 30 && altAboveGround < 25) {
      this.hud.message('OUT OF FUEL — gliding down', 2);
    }
  }

  // The wheels are on the ground: either the mission is complete (landing
  // mission) or the sortie ends here with whatever score stands.
  endSortieOnGround() {
    const f = this.flight;
    if (this.mission.needsLanding && this.ringIndex >= this.mission.rings.length) {
      const verdict = judgeLanding(f, Math.abs(f.verticalSpeed * 60), WORLD.runway);
      if (verdict.ok) {
        this.finishMission(verdict.verdict, verdict.bonus);
      } else {
        this.state = 'landed';
        this.endTitle = 'LANDED — ' + verdict.verdict;
        this.endDetail = 'You stopped, but the landing did not count · Score ' + this.score;
        this.saveBest();
        this.showEnd();
      }
      return;
    }
    if (this.mission.needsLanding && this.ringIndex < this.mission.rings.length) {
      this.state = 'landed';
      this.endTitle = 'LANDED EARLY';
      this.endDetail = 'You landed before flying all the rings · Score ' + this.score;
      this.saveBest();
      this.showEnd();
      return;
    }
    // Ring missions: landing anywhere ends the sortie (score stands).
    this.state = 'landed';
    this.endTitle = 'SORTIE OVER';
    this.endDetail = 'Wheels down with ' + this.ringIndex + '/' + this.mission.rings.length +
      ' rings · Score ' + this.score;
    this.saveBest();
    this.showEnd();
  }

  // ---- frame loop ----
  loop(t) {
    requestAnimationFrame(this._boundLoop);
    if (!this.lastTime) this.lastTime = t;
    let dt = (t - this.lastTime) / 1000;
    this.lastTime = t;
    if (dt > 0.25) dt = 0.25; // tab was in the background: don't leap
    if (this.state === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.accum += dt;
    let steps = 0;
    while (this.accum >= FIXED_DT && steps < 5) {
      this.step(FIXED_DT);
      this.accum -= FIXED_DT;
      steps++;
    }
    if (steps === 5) this.accum = 0;
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const ic = document.getElementById('instruments');
    ic.width = Math.min(860, Math.floor(w * 0.62));
    ic.height = 150;
  }

  start() {
    this.toMenu();
    requestAnimationFrame(this._boundLoop);
  }
}
