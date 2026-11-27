// The HUD and cockpit instruments of SKYRING RUN.
// A top bar carries altitude, speed, heading, fuel, ring count, score and
// timer in big readable digits; a canvas strip along the bottom draws the
// "lit" instruments: an artificial horizon, an airspeed dial and an
// altimeter, plus a fuel gauge. All of it is DOM + 2D canvas, no images.
export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.els = {};
    for (const id of ['alt', 'spd', 'hdg', 'fuel', 'ring', 'score', 'time', 'mission', 'msg']) {
      this.els[id] = document.getElementById('hud-' + id);
    }
    this.canvas = document.getElementById('instruments');
    this.ctx = this.canvas.getContext('2d');
    this.fuelBar = document.getElementById('hud-fuelbar');
    this.messageTimer = 0;
  }

  show() { this.root.classList.remove('hidden'); }
  hide() { this.root.classList.add('hidden'); }

  // Flash a centre-screen message for a few seconds ("RING 3! +120").
  message(text, seconds) {
    this.els.msg.textContent = text;
    this.els.msg.classList.remove('hidden');
    this.messageTimer = seconds || 2.5;
  }

  // Update every frame from the live flight state.
  update(f, game, dt) {
    const altFt = Math.max(0, Math.round((f.pos.y - 3.5) * 10));
    this.els.alt.textContent = altFt.toLocaleString('en-US') + ' ft';
    this.els.spd.textContent = Math.round(f.speed) + ' kts';
    this.els.hdg.textContent = String(Math.round(f.heading)).padStart(3, '0') + '°';
    this.els.fuel.textContent = Math.round(f.fuel) + '%';
    this.els.ring.textContent = game.ringLabel();
    this.els.score.textContent = String(game.score);
    const t = game.elapsed;
    const mm = String(Math.floor(t / 60)).padStart(2, '0');
    const ss = String(Math.floor(t % 60)).padStart(2, '0');
    this.els.time.textContent = mm + ':' + ss;
    this.els.mission.textContent = game.missionName();
    this.fuelBar.style.width = Math.max(0, f.fuel) + '%';
    this.fuelBar.classList.toggle('low', f.fuel < 25);
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) this.els.msg.classList.add('hidden');
    }
    this.drawInstruments(f);
  }

  drawInstruments(f) {
    const c = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    c.clearRect(0, 0, W, H);
    c.save();
    c.fillStyle = 'rgba(8, 14, 24, 0.72)';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(160, 200, 235, 0.35)';
    c.lineWidth = 1;
    c.strokeRect(0.5, 0.5, W - 1, H - 1);

    // --- Artificial horizon (left) ---
    const cx = 92, cy = H / 2 + 6, r = 62;
    c.save();
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
    c.translate(cx, cy);
    c.rotate(-f.roll * Math.PI / 180);
    c.translate(0, f.pitch * 1.6);
    c.fillStyle = '#3f8fd2'; c.fillRect(-r - 4, -r - 90, r * 2 + 8, r + 90);
    c.fillStyle = '#7a5a34'; c.fillRect(-r - 4, 0, r * 2 + 8, r + 90);
    c.strokeStyle = '#ffffff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke();
    c.lineWidth = 1;
    for (const d of [-30, -20, -10, 10, 20, 30]) {
      const y = -d * 1.6, w = d % 20 === 0 ? 26 : 14;
      c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke();
    }
    c.restore();
    c.strokeStyle = '#cfe6ff'; c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#ffc233'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx - 26, cy); c.lineTo(cx - 8, cy); c.stroke();
    c.beginPath(); c.moveTo(cx + 8, cy); c.lineTo(cx + 26, cy); c.stroke();
    c.beginPath(); c.arc(cx, cy, 3, 0, Math.PI * 2); c.fillStyle = '#ffc233'; c.fill();
    this.label(c, 'ATTITUDE', cx, cy - r - 12);

    // --- Airspeed dial (centre-left) ---
    this.dial(c, 268, cy, 58, f.speed, 200, 'kts', 'AIRSPEED', '#7ee2a8');
    // --- Altimeter dial (centre-right) ---
    this.dial(c, 428, cy, 58, Math.max(0, (f.pos.y - 3.5) * 10), 5000, 'ft', 'ALTITUDE', '#8ec9ff');
    // --- Fuel gauge (right) ---
    const fx = 560, fy = cy - 46, fw = 26, fh = 92;
    c.strokeStyle = '#cfe6ff'; c.lineWidth = 2;
    c.strokeRect(fx, fy, fw, fh);
    const fillH = fh * Math.max(0, f.fuel) / 100;
    c.fillStyle = f.fuel < 25 ? '#ff5a4e' : '#ffd23e';
    c.fillRect(fx + 2, fy + fh - fillH, fw - 4, fillH);
    c.fillStyle = '#cfe6ff'; c.font = 'bold 12px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('FUEL', fx + fw / 2, fy - 10);
    c.fillText(Math.round(f.fuel) + '%', fx + fw / 2, fy + fh + 18);
    // Vertical speed needle text
    c.fillStyle = f.verticalSpeed >= 0 ? '#7ee2a8' : '#ffb37e';
    c.font = 'bold 15px system-ui, sans-serif';
    c.textAlign = 'left';
    const vs = Math.round(f.verticalSpeed * 60);
    c.fillText((vs >= 0 ? '+' : '') + vs + ' ft/min', 640, cy - 4);
    c.fillStyle = '#9fb8cc'; c.font = '12px system-ui, sans-serif';
    c.fillText('VERT SPEED', 640, cy + 16);
    c.restore();
  }

  dial(c, cx, cy, r, value, max, unit, title, accent) {
    const frac = Math.max(0, Math.min(1, value / max));
    c.save();
    c.strokeStyle = '#cfe6ff'; c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(160,200,235,0.4)'; c.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
      c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      c.stroke();
    }
    const a = -Math.PI * 0.75 + frac * Math.PI * 1.5;
    c.strokeStyle = accent; c.lineWidth = 4;
    c.beginPath(); c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12)); c.stroke();
    c.fillStyle = '#ffffff'; c.font = 'bold 17px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(String(Math.round(value)), cx, cy + 6);
    c.fillStyle = '#9fb8cc'; c.font = '11px system-ui, sans-serif';
    c.fillText(unit, cx, cy + 22);
    this.label(c, title, cx, cy - r - 12);
    c.restore();
  }

  label(c, text, x, y) {
    c.fillStyle = '#9fb8cc'; c.font = 'bold 11px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(text, x, y);
  }
}
