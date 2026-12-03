// Sunset GP — keyboard and mouse input.
// Arrow keys / WASD drive, Space handbrake, P pause, R reset, M mute,
// Enter or click confirms on title / results screens.
export class Input {
  constructor() {
    this.up = false;
    this.down = false;
    this.left = false;
    this.right = false;
    this.handbrake = false;
    this.muted = false;
    this.onPause = null;
    this.onReset = null;
    this.onConfirm = null;
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
          this.up = true;
          e.preventDefault();
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.down = true;
          e.preventDefault();
          break;
        case 'ArrowLeft':
        case 'KeyA':
          this.left = true;
          e.preventDefault();
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.right = true;
          e.preventDefault();
          break;
        case 'Space':
          this.handbrake = true;
          e.preventDefault();
          break;
        case 'KeyP':
          if (this.onPause) this.onPause();
          break;
        case 'KeyR':
          if (this.onReset) this.onReset();
          break;
        case 'KeyM':
          this.muted = !this.muted;
          break;
        case 'Enter':
          if (this.onConfirm) this.onConfirm();
          break;
        default:
          break;
      }
    });
    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
          this.up = false;
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.down = false;
          break;
        case 'ArrowLeft':
        case 'KeyA':
          this.left = false;
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.right = false;
          break;
        case 'Space':
          this.handbrake = false;
          break;
        default:
          break;
      }
    });
    window.addEventListener('mousedown', () => {
      if (this.onConfirm) this.onConfirm();
    });
    window.addEventListener('blur', () => {
      this.up = false;
      this.down = false;
      this.left = false;
      this.right = false;
      this.handbrake = false;
    });
  }
}
