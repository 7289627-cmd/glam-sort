// Tapping a tile does not give a framed page the keyboard, so Z, M, S and Esc need this on itch.io.
window.addEventListener('pointerdown', () => window.focus());
