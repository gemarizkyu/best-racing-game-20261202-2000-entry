// Keyboard and mouse input: arrows/WASD to drive, Enter or click to start and
// restart. The game never needs the pointer while racing, but the title and
// finish screens are clickable.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    clicked: false,
    clickX: 0,
    clickY: 0,
    attach() {
      window.addEventListener('keydown', (event) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
          event.preventDefault();
        }
        keys.add(event.key.toLowerCase());
      });
      window.addEventListener('keyup', (event) => {
        keys.delete(event.key.toLowerCase());
      });
      canvas.addEventListener('pointerdown', (event) => {
        const rect = canvas.getBoundingClientRect();
        input.clicked = true;
        input.clickX = (event.clientX - rect.left) * (canvas.width / rect.width);
        input.clickY = (event.clientY - rect.top) * (canvas.height / rect.height);
      });
      window.addEventListener('blur', () => keys.clear());
    },
    /** The player's drive input for this step. */
    drive() {
      const up = keys.has('arrowup') || keys.has('w');
      const down = keys.has('arrowdown') || keys.has('s');
      const left = keys.has('arrowleft') || keys.has('a');
      const right = keys.has('arrowright') || keys.has('d');
      return {
        steer: (left ? -1 : 0) + (right ? 1 : 0),
        throttle: up,
        brake: down,
        reverse: false,
      };
    },
    /** True once when Enter/Space was pressed or the canvas was clicked. */
    consumeConfirm() {
      const pressed = keys.has('enter') || keys.has(' ') || input.clicked;
      if (pressed) {
        keys.delete('enter');
        keys.delete(' ');
        input.clicked = false;
      }
      return pressed;
    },
    consumeClick() {
      const was = input.clicked;
      input.clicked = false;
      return was;
    },
  };
  return input;
}
