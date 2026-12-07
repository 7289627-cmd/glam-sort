import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { runFfmpeg } from '../lib/ffmpeg.mjs';

const OUT = 'store-assets';
const TMP = path.join(OUT, '.tmp-promo');
const VERIFY = path.join(OUT, 'verify');
fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(VERIFY, { recursive: true });

const BEATS = [
  {
    id: 'b0',
    q: [0, 0],
    img: 'qa-artifacts/02-coldopen.png',
    cap: '4 SUSPECTS. 1 SPIKED COCOA.',
    sub: 'CAN YOU SPOT THE CLUES?',
  },
  {
    id: 'b1',
    q: [1, 0],
    img: 'qa-artifacts/06-blacklight.png',
    cap: 'CHECK UNDER UV BLACKLIGHT!',
    sub: 'HIDDEN HANDPRINT ON THE SAFE',
  },
  {
    id: 'b2',
    q: [1, 1],
    img: 'qa-artifacts/05-lab.png',
    cap: 'CRUSH EVIDENCE IN THE LAB',
    sub: 'UNLOCK THE CULPRIT PROFILE',
  },
  {
    id: 'b3',
    q: [0, 1],
    img: 'qa-artifacts/08-deduce.png',
    cap: 'VICTOR CRANE — BUSTED!',
    sub: 'PLAY FREE · BUSTED! MIDNIGHT MYSTERIES',
  },
];

async function sliceReactions() {
  const meta = await sharp('art-src/raw/reaction-2x2.jpg').metadata();
  const [hw, hh] = [Math.floor((meta.width ?? 1024) / 2), Math.floor((meta.height ?? 576) / 2)];
  const frame = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="336" height="336"><rect x="4" y="4" width="328" height="328" rx="34" fill="none" stroke="#e8b04a" stroke-width="8"/></svg>`,
  );
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="336" height="336"><rect width="336" height="336" rx="36" fill="#fff"/></svg>`,
  );
  for (const b of BEATS) {
    const raw = await sharp('art-src/raw/reaction-2x2.jpg')
      .extract({ left: b.q[0] * hw, top: b.q[1] * hh, width: hw, height: hh })
      .resize(336, 336, { fit: 'cover', position: 'centre' })
      .ensureAlpha()
      .composite([{ input: mask, blend: 'dest-in' }, { input: frame }])
      .png()
      .toBuffer();
    fs.writeFileSync(path.join(TMP, `react-${b.id}.png`), raw);
  }
}

function captionSvg(cap, sub) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="230">
      <rect x="44" y="18" width="992" height="192" rx="22" fill="rgba(12,9,8,0.88)" stroke="#e8b04a" stroke-width="4"/>
      <text x="540" y="96" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-weight="900" font-size="42" fill="#ffe29a" letter-spacing="2">${cap}</text>
      <text x="540" y="162" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="30" fill="#f4ebd8" letter-spacing="3">${sub}</text>
    </svg>`,
  );
}

async function buildBeatFrame(b) {
  const bg = await sharp(b.img)
    .resize(1080, 1920, { fit: 'cover', position: 'centre' })
    .blur(18)
    .modulate({ brightness: 0.45 })
    .png()
    .toBuffer();
  const fg = await sharp(b.img).resize(1020, 740, { fit: 'cover', position: 'centre' }).png().toBuffer();
  const border = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1028" height="748"><rect x="2" y="2" width="1024" height="744" rx="18" fill="none" stroke="#e8b04a" stroke-width="5"/></svg>`,
  );
  const react = path.join(TMP, `react-${b.id}.png`);
  const out = path.join(TMP, `card-${b.id}.png`);
  await sharp(bg)
    .composite([
      { input: captionSvg(b.cap, b.sub), left: 0, top: 84 },
      { input: fg, left: 30, top: 410 },
      { input: border, left: 26, top: 406 },
      { input: react, left: 690, top: 1460 },
      { input: await sharp(path.join(OUT, 'cover-16x9.png')).resize(580, 326).png().toBuffer(), left: 48, top: 1474 },
    ])
    .png()
    .toFile(out);
  return out;
}

await sliceReactions();
const cards = [];
for (const b of BEATS) cards.push(await buildBeatFrame(b));

const outMp4 = path.join(OUT, 'promo-viral-9x16.mp4');
const zp = "zoompan=z='min(zoom+0.0004,1.04)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=135:s=1080x1920:fps=30";
runFfmpeg([
  '-y',
  '-i',
  cards[0],
  '-i',
  cards[1],
  '-i',
  cards[2],
  '-i',
  cards[3],
  '-stream_loop',
  '-1',
  '-i',
  'public/audio/music/sneaky_tension.mp3',
  '-i',
  'public/audio/sfx/clue_found.mp3',
  '-i',
  'public/audio/sfx/combo_max.mp3',
  '-i',
  'public/audio/sfx/stg_busted.mp3',
  '-filter_complex',
  `[0:v]${zp}[v0];[1:v]${zp}[v1];[2:v]${zp}[v2];[3:v]${zp}[v3];` +
    '[v0][v1][v2][v3]concat=n=4:v=1:a=0,format=yuv420p[v];' +
    '[4:a]volume=0.55,atrim=0:18[m];[5:a]adelay=4800|4800[s1];[6:a]adelay=9400|9400[s2];[7:a]adelay=14000|14000[s3];' +
    '[m][s1][s2][s3]amix=inputs=4:duration=first:dropout_transition=2,afade=t=out:st=16.8:d=1.2[a]',
  '-map',
  '[v]',
  '-map',
  '[a]',
  '-c:v',
  'libx264',
  '-preset',
  'medium',
  '-crf',
  '22',
  '-c:a',
  'aac',
  '-b:a',
  '128k',
  '-movflags',
  '+faststart',
  '-t',
  '18.0',
  outMp4,
]);
process.stdout.write(`[promo] Wrote ${outMp4}\n`);
for (const t of [2, 7, 12, 16]) {
  runFfmpeg(['-y', '-ss', String(t), '-i', outMp4, '-frames:v', '1', path.join(VERIFY, `promo-t${t}.png`)]);
}
