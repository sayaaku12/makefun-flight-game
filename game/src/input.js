// Keyboard and mouse input for SKYRING RUN.
// Arrow keys / WASD fly the plane: pitch on Up/Down, roll on Left/Right,
// throttle on W/S (Shift/Ctrl work too), A/D add a little rudder yaw.
// Mouse: drag anywhere to look around and trim the nose; click the menu
// buttons; P pauses, R restarts, M mutes, 1/2/3 pick a mission on the menu.
export class Input {
  constructor() {
    this.keys = new Set();
    this.pitch = 0;    // -1..1, + = nose up
    this.roll = 0;     // -1..1, + = bank right
    this.throttleDelta = 0;
    this.look = { x: 0, y: 0 };
    this.dragging = false;
    this.lastX = 0; this.lastY = 0;
    this.onKey = null; // callback(code) for menu shortcuts
    this.onFirstGesture = null;
    this._gestured = false;
    window.addEventListener('keydown', (e) => this._down(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('mousedown', (e) => this._mouseDown(e));
    window.addEventListener('mousemove', (e) => this._mouseMove(e));
    window.addEventListener('mouseup', () => { this.dragging = false; });
    window.addEventListener('blur', () => { this.keys.clear(); this.dragging = false; });
  }

  _gesture() {
    if (!this._gestured) {
      this._gestured = true;
      if (this.onFirstGesture) this.onFirstGesture();
    }
  }

  _down(e) {
    this._gesture();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(e.code);
    if (this.onKey) this.onKey(e.code);
  }

  _mouseDown(e) {
    this._gesture();
    if (e.target.closest('button')) return;
    this.dragging = true;
    this.lastX = e.clientX; this.lastY = e.clientY;
  }

  _mouseMove(e) {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX, dy = e.clientY - this.lastY;
    this.lastX = e.clientX; this.lastY = e.clientY;
    this.look.x = Math.max(-0.6, Math.min(0.6, this.look.x - dx * 0.004));
    this.look.y = Math.max(-0.35, Math.min(0.35, this.look.y + dy * 0.004));
  }

  // Recompute the analog stick values from the held keys. Call each frame.
  poll() {
    const k = this.keys;
    const up = k.has('ArrowUp') ? 1 : 0;
    const down = k.has('ArrowDown') ? 1 : 0;
    const left = k.has('ArrowLeft') ? 1 : 0;
    const right = k.has('ArrowRight') ? 1 : 0;
    this.pitch = up - down;
    this.roll = right - left;
    let thr = 0;
    if (k.has('KeyW') || k.has('ShiftLeft') || k.has('ShiftRight')) thr += 1;
    if (k.has('KeyS') || k.has('ControlLeft') || k.has('ControlRight')) thr -= 1;
    this.throttleDelta = thr;
    // A/D rudder: a gentle heading nudge, bank-free.
    this.rudder = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    // Look eases back to centre when the mouse is released.
    if (!this.dragging) {
      this.look.x *= 0.92;
      this.look.y *= 0.92;
    }
  }
}
