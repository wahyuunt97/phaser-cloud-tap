import type Phaser from 'phaser';

const INK = '#000000', CREAM = '#ffffff', HOT = '#ffffff', SHADE = '#a6e4f8', STORM = '#000000', WOOD = '#ffffff', WOOD_DARK = '#a6e4f8';
const COLORS: Record<string, string> = { k: INK, w: CREAM, b: SHADE, o: HOT, s: STORM };

// Placeholder icons, one character per pixel. The Blender renders replace them later.
const ICONS: Record<string, string[]> = {
  cloud: [
    '......wwww........', '.....wwwwwwww.....', '....wwwwwwwwww....', '..wwwwwwwwwwwww...', '.wwwwwwwwwwwwwwww.',
    'wwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwww', 'wbwwwwwwwwwwwwwwbw', '.wbbbbbbbbbbbbbbw.', '..wwwwwwwwwwwwww..',
  ],
  sun: [
    '......wkkw......',
    '......wkkw......',
    '..www.wwww.www..',
    '..wkwwwkkwwwkw..',
    '..wwwkkkkkkwww..',
    '...wkwkkkkwkw...',
    'wwwwkkwkkwkkwwww',
    'kkwkkkkkkkkkkwkk',
    'kkwkkwkkkkwkkwkk',
    'wwwwkkkkkkkkwwww',
    '...wkkwwwwkkw...',
    '..wwwkkkkkkwww..',
    '..wkwwwkkwwwkw..',
    '..www.wwww.www..',
    '......wkkw......',
    '......wkkw......',
  ],
  storm: [
    '......kkkk........', '.....kssssk.k.....', '....kssssssksk....', '..kksssssssssskk..', '.ksssssssssssssssk',
    'kssssssssssssssssk', '.kkkkkkooookkkkkk.', '......oooo........', '.....ooooooo......', '........ooo.......', '.......ooo........', '.......oo.........', '......o...........',
  ],
};

export function makeTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('puff')) return;
  const draw = (key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => {
    const texture = scene.textures.createCanvas(key, w, h)!;
    paint(texture.getContext());
    texture.refresh();
  };
  const box = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const outlined = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
    box(c, INK, x, y, w, h);
    box(c, color, x + 2, y + 2, w - 4, h - 4);
  };

  for (const [key, rows] of Object.entries(ICONS)) {
    draw(key, 18, rows.length, c => rows.forEach((row, y) => [...row].forEach((p, x) => { if (COLORS[p]) box(c, COLORS[p], x, y, 1, 1); })));
  }
  // The target: the same cloud with wings and a face.
  const flyer = (wing: 'up' | 'down' | 'hit') => (c: CanvasRenderingContext2D) => {
    // Each wing is four feathers, longest at the shoulder. The left one mirrors the right one.
    for (let f = 0; f < 4; f++) {
      const y = wing === 'up' ? 8 - f * 2 : 8 + f;
      const length = 7 - f;
      for (const x of [7 - f * 2, 23 + f * 2]) {
        box(c, INK, x, wing === 'up' ? y - length + 2 : y - 1, 3, length + 1);
        box(c, SHADE, x + (x < 16 ? 1 : 0), wing === 'up' ? y - length + 3 : y, 2, length - 1);
      }
    }
    ICONS.cloud.forEach((row, r) => [...row].forEach((p, x) => {
      if (p === '.') return;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (ICONS.cloud[r + dy]?.[x + dx] === undefined || ICONS.cloud[r + dy][x + dx] === '.') box(c, INK, x + 7 + dx, r + 4 + dy, 1, 1);
      }
    }));
    ICONS.cloud.forEach((row, r) => [...row].forEach((p, x) => { if (COLORS[p]) box(c, COLORS[p], x + 7, r + 4, 1, 1); }));
    for (const x of [12, 18]) {
      if (wing !== 'hit') box(c, INK, x, 8, 2, 3);
      else for (const [dx, dy] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) box(c, INK, x + dx, 8 + dy, 1, 1);
    }
    box(c, INK, 15, 11, 2, 1);
  };
  draw('flyer-up', 32, 18, flyer('up'));
  draw('flyer-down', 32, 18, flyer('down'));
  draw('flyer-hit', 32, 18, flyer('hit'));
  // Placeholder mascot: a frog in a raincoat, waiting for bad weather.
  const frog = (laugh: boolean) => (c: CanvasRenderingContext2D) => {
    outlined(c, CREAM, 3, 22, 30, 22); box(c, INK, 17, 26, 3, 3); box(c, INK, 17, 33, 3, 3);
    outlined(c, CREAM, 0, 5, 36, 22); outlined(c, SHADE, 4, 9, 28, 16);
    for (const x of [5, 21]) { outlined(c, SHADE, x, 0, 10, 12); box(c, INK, x + 3, laugh ? 6 : 4, 4, laugh ? 2 : 5); }
    if (laugh) { box(c, INK, 9, 15, 18, 7); box(c, HOT, 13, 19, 10, 3); }
    else { box(c, INK, 10, 17, 16, 2); box(c, INK, 8, 15, 2, 2); box(c, INK, 26, 15, 2, 2); }
    const arm = laugh ? 28 : 12;
    outlined(c, CREAM, 0, arm, 7, 14); outlined(c, CREAM, 29, arm, 7, 14);
  };
  draw('mascot-cheer', 36, 44, frog(false));
  draw('mascot-laugh', 36, 44, frog(true));
  // A toy cloud launcher seen from behind: glass tank, fat barrel, two hands. Unlike any real or existing game weapon.
  draw('gun', 84, 78, c => {
    outlined(c, INK, 28, 0, 28, 10); box(c, HOT, 39, 0, 6, 6);
    outlined(c, CREAM, 24, 8, 36, 22); box(c, SHADE, 52, 10, 6, 18);
    outlined(c, SHADE, 16, 26, 52, 32); box(c, CREAM, 24, 42, 36, 10); box(c, CREAM, 32, 36, 18, 8);
    outlined(c, INK, 22, 56, 40, 22);
    outlined(c, WOOD, 4, 44, 20, 34); outlined(c, WOOD, 60, 44, 20, 34);
    box(c, WOOD_DARK, 6, 54, 14, 2); box(c, WOOD_DARK, 64, 54, 14, 2);
  });
  draw('ring', 56, 56, c => {
    for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
      const d = Math.hypot(x - 13.5, y - 13.5);
      if (d <= 14 && d > 9) box(c, d > 12.8 || d < 10.2 ? INK : CREAM, x * 2, y * 2, 2, 2);
    }
  });
  draw('dither', 8, 8, c => { box(c, '#2bbcf2', 0, 0, 2, 2); box(c, '#2bbcf2', 4, 4, 2, 2); });
  draw('puff', 30, 30, c => { box(c, CREAM, 6, 0, 18, 30); box(c, CREAM, 0, 6, 30, 18); box(c, SHADE, 10, 10, 10, 10); });
}
