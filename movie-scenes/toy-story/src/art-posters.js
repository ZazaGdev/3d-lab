// The new wall posters, our own art with invented titles: a planet chart, a dinosaur
// skeleton, a racing car and a lighthouse at night.
import { makeCanvas, toTexture, seeded } from './textures.js';

function title(ctx, text, x, y, size, fill, stroke) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold ${size}px "Arial Black", Arial, sans-serif`;
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = size * 0.12;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// Landscape 1024 x 732: the sun on the left edge and the planets in a row with their orbits.
export function makePlanetChartTexture() {
  const W = 1024;
  const H = 732;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(5);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0f1a3c');
  bg.addColorStop(1, '#1e1446');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(255,255,240,${0.2 + rand() * 0.5})`;
    ctx.fillRect(rand() * W, rand() * H, 1.5, 1.5);
  }
  const cy = 420;
  const glow = ctx.createRadialGradient(-40, cy, 40, -40, cy, 300);
  glow.addColorStop(0, '#fff3b0');
  glow.addColorStop(0.55, '#ffb43a');
  glow.addColorStop(0.7, 'rgba(255,140,40,0.35)');
  glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 300, H);
  ctx.fillStyle = '#ffc94a';
  ctx.beginPath();
  ctx.arc(-40, cy, 170, 0, Math.PI * 2);
  ctx.fill();
  const planets = [
    ['MERCURY', 9, '#b7aa98'], ['VENUS', 15, '#e8c27a'], ['EARTH', 16, '#3f84c8'], ['MARS', 12, '#cf5a3a'],
    ['JUPITER', 44, '#d9a878'], ['SATURN', 36, '#e6cf92'], ['URANUS', 24, '#9fd6dc'], ['NEPTUNE', 23, '#4a6fd0'],
  ];
  let x = 190;
  ctx.textAlign = 'center';
  planets.forEach(([name, r, col], i) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-40, cy, x + 40, (x + 40) * 0.9, 0, -0.5, 0.5);
    ctx.stroke();
    const g = ctx.createRadialGradient(x - r * 0.4, cy - r * 0.4, r * 0.1, x, cy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, col);
    g.addColorStop(1, '#1b1b2a');
    if (name === 'SATURN') {
      ctx.strokeStyle = '#d8c08a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(x, cy, r * 1.9, r * 0.45, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, Math.PI * 2);
    ctx.fill();
    if (name === 'JUPITER') {
      ctx.strokeStyle = 'rgba(150,90,50,0.5)';
      ctx.lineWidth = 4;
      for (const dy of [-14, 2, 16]) {
        ctx.beginPath();
        ctx.moveTo(x - Math.sqrt(r * r - dy * dy), cy + dy);
        ctx.lineTo(x + Math.sqrt(r * r - dy * dy), cy + dy);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#e8ecff';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText(name, x, cy + (i % 2 ? -1 : 1) * (Math.max(r, 30) + 34) + 5);
    x += r + (planets[i + 1] ? planets[i + 1][1] : 0) + 46;
  });
  title(ctx, 'PLANETS OF OUR SUN', W / 2 + 60, 110, 62, '#ffd34d', '#7a3b1d');
  ctx.fillStyle = '#b9c4ff';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText('A CHART FOR YOUNG EXPLORERS', W / 2 + 60, 152);
  return toTexture(c);
}

// Portrait 512 x 708: a long-necked dinosaur skeleton drawn like a museum chart.
export function makeDinoTexture() {
  const W = 512;
  const H = 708;
  const [c, ctx] = makeCanvas(W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#efe0bd');
  bg.addColorStop(1, '#d8c193');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#7a5a33';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, W - 36, H - 36);
  title(ctx, 'FOSSIL HALL', W / 2, 96, 56, '#5a3a1e');
  ctx.fillStyle = '#7a5a33';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE LONG-NECKED GIANT', W / 2, 132);
  // The spine: neck up to the left, back, and the tail sweeping down to the right.
  const spine = [[90, 210], [120, 260], [150, 320], [190, 372], [250, 396], [310, 394], [360, 410], [410, 450], [450, 510], [478, 575]];
  const bone = '#4a3420';
  ctx.strokeStyle = bone;
  ctx.fillStyle = '#f7efd9';
  ctx.lineCap = 'round';
  // Ribs hanging from the back.
  for (let i = 0; i < 9; i++) {
    const x = 205 + i * 15;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, 390);
    ctx.quadraticCurveTo(x - 18, 440, x - 4, 480 - Math.abs(i - 4) * 6);
    ctx.stroke();
  }
  // Legs: thigh, shin, foot.
  for (const [hx, hy, dx] of [[225, 400, -10], [255, 402, 8], [330, 405, -6], [358, 410, 10]]) {
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + dx, hy + 85);
    ctx.lineTo(hx + dx * 0.5, hy + 170);
    ctx.stroke();
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(hx + dx * 0.5 - 14, hy + 176);
    ctx.lineTo(hx + dx * 0.5 + 18, hy + 176);
    ctx.stroke();
  }
  // Vertebrae along the spine, shrinking towards the head and tail tip.
  for (let i = 0; i < spine.length - 1; i++) {
    const [x0, y0] = spine[i];
    const [x1, y1] = spine[i + 1];
    for (let t = 0; t < 1; t += 0.25) {
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const k = i + t;
      const r = 4 + 6 * Math.sin(Math.PI * Math.min(1, k / 7));
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.2, r, Math.atan2(y1 - y0, x1 - x0), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  // Small skull with an eye socket.
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(76, 196, 26, 14, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(80, 190, 4, 0, Math.PI * 2);
  ctx.stroke();
  // Ground line and a scale bar.
  ctx.strokeStyle = '#7a5a33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(60, 592);
  ctx.lineTo(W - 60, 592);
  ctx.stroke();
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(70, 630, 120, 10);
  ctx.font = '18px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('5 metres', 200, 641);
  return toTexture(c);
}

// Landscape 1024 x 716: a blue and white racing car at speed against an evening sky.
export function makeRaceCarTexture() {
  const W = 1024;
  const H = 716;
  const [c, ctx] = makeCanvas(W, H);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#5b2a7a');
  sky.addColorStop(0.5, '#e8673a');
  sky.addColorStop(0.8, '#ffc04a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#3a3440';
  ctx.fillRect(0, 520, W, H - 520);
  // Speed lines.
  ctx.strokeStyle = 'rgba(255,240,210,0.55)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    ctx.lineWidth = 3 + (i % 3) * 2;
    const y = 300 + i * 20;
    ctx.beginPath();
    ctx.moveTo(30 + (i % 4) * 30, y);
    ctx.lineTo(260 + (i % 5) * 25, y);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(560, 470);
  // Body: long low nose, cockpit, engine cover and the rear wing.
  ctx.fillStyle = '#2b5fc4';
  ctx.beginPath();
  ctx.moveTo(-330, 10);
  ctx.lineTo(-300, -20);
  ctx.lineTo(-60, -40);
  ctx.quadraticCurveTo(0, -95, 90, -80);
  ctx.lineTo(240, -60);
  ctx.lineTo(260, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f1ea';
  ctx.beginPath();
  ctx.moveTo(-320, 2);
  ctx.lineTo(-300, -12);
  ctx.lineTo(240, -30);
  ctx.lineTo(250, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1f1f24';
  ctx.fillRect(230, -150, 26, 140);
  ctx.fillStyle = '#2b5fc4';
  ctx.fillRect(190, -170, 110, 26);
  ctx.fillRect(-360, -6, 90, 18);
  // Driver's helmet.
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.arc(10, -78, 28, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#1f2a3a';
  ctx.fillRect(4, -84, 30, 10);
  // Number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(130, -40, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8243c';
  ctx.font = 'bold 42px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('7', 130, -25);
  // Wheels.
  for (const x of [-220, 200]) {
    ctx.fillStyle = '#18181c';
    ctx.beginPath();
    ctx.arc(x, 20, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9a9aa4';
    ctx.beginPath();
    ctx.arc(x, 20, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Chequered strip.
  for (let k = 0; k < W / 32; k++) {
    for (let r = 0; r < 2; r++) {
      ctx.fillStyle = (k + r) % 2 ? '#ffffff' : '#111111';
      ctx.fillRect(k * 32, 620 + r * 32, 32, 32);
    }
  }
  title(ctx, 'TRACK DAY', W / 2, 140, 110, '#fff4d8', '#3a1e4a');
  return toTexture(c);
}

// Portrait 512 x 704: a striped lighthouse on the rocks sweeping its beam over a night sea.
export function makeLighthouseTexture() {
  const W = 512;
  const H = 704;
  const [c, ctx] = makeCanvas(W, H);
  const rand = seeded(71);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b1230');
  sky.addColorStop(0.65, '#27406e');
  sky.addColorStop(1, '#1a2a4a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(255,255,230,${0.3 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * 380, rand() < 0.1 ? 2.2 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f6ecc4';
  ctx.beginPath();
  ctx.arc(400, 150, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b1230';
  ctx.beginPath();
  ctx.arc(386, 140, 34, 0, Math.PI * 2);
  ctx.fill();
  // Beam.
  const beam = ctx.createLinearGradient(170, 300, 0, 250);
  beam.addColorStop(0, 'rgba(255,236,160,0.8)');
  beam.addColorStop(1, 'rgba(255,236,160,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(180, 296);
  ctx.lineTo(0, 210);
  ctx.lineTo(0, 330);
  ctx.closePath();
  ctx.fill();
  // Sea and waves.
  ctx.fillStyle = '#15305a';
  ctx.fillRect(0, 520, W, H - 520);
  ctx.strokeStyle = 'rgba(160,200,240,0.5)';
  ctx.lineWidth = 3;
  for (let y = 540; y < H; y += 28) {
    ctx.beginPath();
    for (let x = -20; x < W; x += 40) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 10, y - 8, x + 20, y);
    }
    ctx.stroke();
  }
  // Rocks and the tower.
  ctx.fillStyle = '#2a2a30';
  ctx.beginPath();
  ctx.moveTo(80, 560);
  ctx.quadraticCurveTo(140, 470, 200, 490);
  ctx.quadraticCurveTo(260, 470, 320, 560);
  ctx.closePath();
  ctx.fill();
  const tower = new Path2D();
  tower.moveTo(170, 500);
  tower.lineTo(186, 316);
  tower.lineTo(214, 316);
  tower.lineTo(230, 500);
  tower.closePath();
  ctx.fillStyle = '#f2ede0';
  ctx.fill(tower);
  ctx.save();
  ctx.clip(tower);
  ctx.fillStyle = '#c8392f';
  for (let y = 330; y < 500; y += 60) ctx.fillRect(160, y, 80, 30);
  ctx.restore();
  ctx.fillStyle = '#1f1f24';
  ctx.fillRect(178, 296, 44, 22);
  ctx.fillStyle = '#ffe58a';
  ctx.fillRect(184, 274, 32, 22);
  ctx.fillStyle = '#c8392f';
  ctx.beginPath();
  ctx.moveTo(176, 274);
  ctx.lineTo(200, 250);
  ctx.lineTo(224, 274);
  ctx.closePath();
  ctx.fill();
  title(ctx, 'HARBOUR', W / 2, 600, 64, '#ffe58a', '#0b1230');
  title(ctx, 'LIGHT', W / 2, 668, 64, '#ffe58a', '#0b1230');
  return toTexture(c);
}
