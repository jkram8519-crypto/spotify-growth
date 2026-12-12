import { ImageResponse } from 'next/og';
import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access, chmod, copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { ReactElement } from 'react';
import { fmClipSeconds, fmShowLabel } from './fm';

// Fabrication de la vidéo Spotlift FM d'un titre retenu (format vertical 1080x1920) :
// 1. la voix de Kevin sur un fond « J.K. RAM présente »,
// 2. puis l'extrait de 30 s sur un fond « À l'écoute »,
// avec la pochette dans le cadre néon et une forme d'onde qui suit le son.

const run = promisify(execFile);
const W = 1080;
const H = 1920;
// Cadre néon des fonds : 920x920 à partir de (80, 330), bordure de 6 px.
const COVER = { x: 86, y: 336, size: 908 };
const WAVE = { x: 90, y: 1270, w: 900, h: 180 };
const VOICE_MAX_SECONDS = 30;
const EXCERPT_MAX_SECONDS = 30;
const GAP_SECONDS = 0.4;

export type FmVideoInput = {
  artist: string;
  track: string;
  week: string; // date de l'émission, AAAA-MM-JJ
  voice: { data: Buffer; ext: string } | null;
  excerpt: { data: Buffer; ext: string };
  cover: { data: Buffer; ext: string };
};

// Le binaire est livré avec la fonction (outputFileTracingIncludes dans next.config).
// Si le droit d'exécution s'est perdu au déploiement, on le recopie dans /tmp.
async function ffmpegPath(): Promise<string> {
  const bundled = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg');
  try { await access(bundled, constants.X_OK); return bundled; } catch { /* copie ci-dessous */ }
  const copy = path.join(os.tmpdir(), 'spotlift-ffmpeg');
  try { await access(copy, constants.X_OK); return copy; } catch { /* première fois */ }
  await copyFile(bundled, copy);
  await chmod(copy, 0o755);
  return copy;
}

// Durée d'un WAV PCM écrit par ffmpeg (lecture des blocs « fmt » et « data »).
function wavSeconds(buf: Buffer): number {
  let channels = 2, rate = 44100, bits = 16;
  for (let i = 12; i + 8 <= buf.length;) {
    const id = buf.toString('ascii', i, i + 4);
    const size = buf.readUInt32LE(i + 4);
    if (id === 'fmt ') { channels = buf.readUInt16LE(i + 10); rate = buf.readUInt32LE(i + 12); bits = buf.readUInt16LE(i + 22); }
    if (id === 'data') return size / (rate * channels * (bits / 8));
    i += 8 + size + (size % 2);
  }
  return 0;
}

// Les emojis obligeraient le moteur de rendu à télécharger des images : on les retire du texte.
const clean = (s: string, max: number) => s.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);
const sizeFor = (text: string, base: number) => (text.length > 34 ? Math.round(base * 0.62) : text.length > 24 ? Math.round(base * 0.8) : base);

const LABEL_VOICE = 'J.K. RAM PRÉSENTE';
const LABEL_MUSIC = 'À L’ÉCOUTE';
const BG = 'linear-gradient(180deg,#12001f 0%,#2a0040 45%,#070010 100%)';
const NEON = { fontSize: 92, letterSpacing: 8, color: '#ff4fd8', textShadow: '0 0 24px #ff4fd8' };

function Background({ label, artist, track, week }: { label: string; artist: string; track: string; week: string }) {
  const title = `« ${track} »`;
  return (
    <div style={{ width: W, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center', background: BG, color: '#fff', fontFamily: 'sans-serif', position: 'relative' }}>
      <div style={{ marginTop: 110, ...NEON }}>SPOTLIFT FM</div>
      <div style={{ marginTop: 8, fontSize: 38, color: '#7ee8ff', letterSpacing: 2 }}>{`Sélection du ${fmShowLabel(week)}`}</div>
      <div style={{ marginTop: 40, width: 920, height: 920, borderRadius: 24, border: '6px solid #ff4fd8', boxShadow: '0 0 40px #ff4fd8' }} />
      <div style={{ marginTop: 230, fontSize: 40, color: '#c38be0', letterSpacing: 2 }}>{label}</div>
      <div style={{ marginTop: 10, fontSize: sizeFor(artist, 64), maxWidth: 960, textAlign: 'center' }}>{artist}</div>
      <div style={{ marginTop: 6, fontSize: sizeFor(title, 52), color: '#7ee8ff', maxWidth: 960, textAlign: 'center' }}>{title}</div>
      <div style={{ position: 'absolute', bottom: 70, fontSize: 32, color: '#aaa' }}>Toute la sélection sur getspotlift.com/ecouter</div>
    </div>
  );
}

async function png(file: string, element: ReactElement) {
  const img = new ImageResponse(element, { width: W, height: H });
  await writeFile(file, Buffer.from(await img.arrayBuffer()));
}

const ENCODE = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-maxrate', '1000k', '-bufsize', '2000k', '-r', '30', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2'];

async function workspace() {
  const ffmpeg = await ffmpegPath();
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fm-'));
  return {
    dir,
    f: (name: string) => path.join(dir, name),
    ff: (args: string[]) => run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 8 * 1024 * 1024, timeout: 240_000 }),
  };
}

// Fond déjà en boucle ([bg]) + pochette + forme d'onde du son ([aud]) → [vout] et [aout].
// C'est la partie « À l'écoute », commune à la vidéo d'un titre et à la compilation.
function coverAndWave(cover: number) {
  return [
    '[aud]asplit=2[aout][aw]',
    `[aw]showwaves=s=${WAVE.w}x${WAVE.h}:mode=cline:rate=30:draw=full:colors=0x7EE8FF,format=rgba[wave]`,
    `[${cover}:v]scale=${COVER.size}:${COVER.size}:force_original_aspect_ratio=increase,crop=${COVER.size}:${COVER.size},setsar=1,loop=-1:1:0,fps=30[cov]`,
    `[bg][cov]overlay=${COVER.x}:${COVER.y}[v1]`,
    `[v1][wave]overlay=${WAVE.x}:${WAVE.y}:shortest=1,format=yuv420p[vout]`,
  ].join(';');
}

// Extrait ramené au même volume que la voix, en WAV (durée exacte connue).
async function normalizeExcerpt(ff: (a: string[]) => Promise<unknown>, input: string, output: string, seconds: number, fades = false) {
  const af = ['loudnorm=I=-14:TP=-1.5:LRA=11'];
  if (fades) af.push('afade=t=in:d=0.3', `afade=t=out:st=${Math.max(0, seconds - 0.8)}:d=0.8`);
  await ff(['-i', input, '-t', String(seconds), '-af', af.join(','), '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', output]);
  return wavSeconds(await readFile(output));
}

// Traitement « voix radio » de la présentation enregistrée par l'animateur. La voix reste la sienne :
// rien ne change sa hauteur, on corrige seulement ce qu'un micro de téléphone abîme.
// 1. coupe les graves parasites (souffle, vibrations)   2. réduit le bruit de fond
// 3. retire l'effet « carton » (250 Hz) et ajoute un peu de corps (120 Hz), de présence (3 kHz) et de clarté (10 kHz)
// 4. adoucit les « s » trop sifflants   5. compresse pour une voix régulière et proche
// 6. retire les silences du début et de la fin, raccourcit les longues pauses au milieu (plus de rythme)
// 7. volume final aligné sur l'extrait musical.
const VOICE_CHAIN = [
  'highpass=f=90',
  'afftdn=nr=12:nf=-30:tn=1',
  'equalizer=f=250:t=q:w=1.2:g=-3',
  'bass=g=2:f=120:w=0.6',
  'equalizer=f=3000:t=q:w=1.0:g=3',
  'treble=g=2:f=10000:w=0.5',
  'deesser=i=0.4',
  'acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2',
  'silenceremove=start_periods=1:start_threshold=-45dB',
  'areverse',
  'silenceremove=start_periods=1:start_threshold=-45dB',
  'areverse',
  'silenceremove=stop_periods=-1:stop_duration=0.35:stop_threshold=-45dB:stop_silence=0.25',
  'loudnorm=I=-14:TP=-1.5:LRA=7',
].join(',');

export async function renderFmVideo(input: FmVideoInput): Promise<{ video: Buffer; seconds: number }> {
  const { dir, f, ff } = await workspace();
  try {
    const artist = clean(input.artist, 60) || 'Artiste';
    const track = clean(input.track, 80) || 'Sans titre';
    const coverFile = f(`cover.${input.cover.ext}`);
    const excerptFile = f(`excerpt-raw.${input.excerpt.ext}`);
    await writeFile(coverFile, input.cover.data);
    await writeFile(excerptFile, input.excerpt.data);

    // 1. Fonds (en parallèle du traitement du son)
    const hasVoice = !!input.voice;
    const backgrounds = Promise.all([
      hasVoice ? png(f('bg-voice.png'), <Background label={LABEL_VOICE} artist={artist} track={track} week={input.week} />) : null,
      png(f('bg-music.png'), <Background label={LABEL_MUSIC} artist={artist} track={track} week={input.week} />),
    ]);

    // 2. Son : voix nettoyée (silences du début et de la fin retirés, volume homogène), extrait au même niveau.
    let voiceSeconds = 0;
    if (input.voice) {
      const raw = f(`voice-raw.${input.voice.ext}`);
      await writeFile(raw, input.voice.data);
      await ff(['-i', raw, '-t', String(VOICE_MAX_SECONDS), '-af', VOICE_CHAIN,
        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', f('voice.wav')]);
      voiceSeconds = wavSeconds(await readFile(f('voice.wav')));
    }
    const excerptSeconds = await normalizeExcerpt(ff, excerptFile, f('excerpt.wav'), EXCERPT_MAX_SECONDS);
    if (excerptSeconds < 5) throw new Error('Extrait audio illisible ou trop court.');
    await backgrounds;

    // La voix est trop courte ou illisible : la vidéo ne garde que l'extrait.
    const withVoice = hasVoice && voiceSeconds >= 1;
    const switchAt = withVoice ? voiceSeconds + GAP_SECONDS : 0;
    const total = Math.round((switchAt + excerptSeconds) * 100) / 100;

    // 3. Montage
    const inputs: string[] = [];
    const add = (file: string) => { inputs.push('-i', file); return inputs.length / 2 - 1; };
    const bgMusic = add(f('bg-music.png'));
    const bgVoice = withVoice ? add(f('bg-voice.png')) : -1;
    const cover = add(coverFile);
    const voice = withVoice ? add(f('voice.wav')) : -1;
    const excerpt = add(f('excerpt.wav'));

    const graph = [
      withVoice
        ? `[${voice}:a]apad=pad_dur=${GAP_SECONDS}[vp];[vp][${excerpt}:a]concat=n=2:v=0:a=1,afade=t=out:st=${Math.max(0, total - 1.2)}:d=1.2[aud]`
        : `[${excerpt}:a]afade=t=out:st=${Math.max(0, total - 1.2)}:d=1.2[aud]`,
      `[${bgMusic}:v]loop=-1:1:0,fps=30[bm]`,
      withVoice
        ? `[${bgVoice}:v]loop=-1:1:0,fps=30[bv];[bv][bm]overlay=0:0:enable='gte(t,${switchAt})'[bg]`
        : '[bm]null[bg]',
      coverAndWave(cover),
    ].join(';');

    await ff([...inputs, '-filter_complex', graph, '-map', '[vout]', '-map', '[aout]', '-t', String(total), ...ENCODE, '-movflags', '+faststart', f('out.mp4')]);
    return { video: await readFile(f('out.mp4')), seconds: total };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

// ---------- Compilation de la semaine ----------
// Ouverture avec les pochettes, puis un court passage de chaque titre (sans la voix), puis la fin
// « propose ton titre ». Moins de 2 minutes pour passer en Reel, TikTok et Short.

export type FmCompilationItem = { artist: string; track: string; excerpt: { data: Buffer; ext: string }; cover: { data: Buffer; ext: string } };

const INTRO_SECONDS = 2.5;
const OUTRO_SECONDS = 3;

function Intro({ week, count, thumbs }: { week: string; count: number; thumbs: string[] }) {
  const cols = thumbs.length <= 1 ? 1 : thumbs.length <= 4 ? 2 : 3;
  const gap = 14;
  const cell = Math.floor((COVER.size - 40 - gap * (cols - 1)) / cols);
  return (
    <div style={{ width: W, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center', background: BG, color: '#fff', fontFamily: 'sans-serif', position: 'relative' }}>
      <div style={{ marginTop: 110, ...NEON }}>SPOTLIFT FM</div>
      <div style={{ marginTop: 8, fontSize: 38, color: '#7ee8ff', letterSpacing: 2 }}>{`Sélection du ${fmShowLabel(week)}`}</div>
      <div style={{ marginTop: 40, width: 920, height: 920, borderRadius: 24, border: '6px solid #ff4fd8', boxShadow: '0 0 40px #ff4fd8', display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap }}>
        {thumbs.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img key={i} src={src} width={cell} height={cell} style={{ borderRadius: 12 }} />
        ))}
      </div>
      <div style={{ marginTop: 120, fontSize: 56 }}>{`${count} sortie${count > 1 ? 's' : ''} indé francophone${count > 1 ? 's' : ''}`}</div>
      <div style={{ marginTop: 14, fontSize: 40, color: '#c38be0' }}>choisies par J.K. RAM</div>
      <div style={{ position: 'absolute', bottom: 70, fontSize: 32, color: '#aaa' }}>getspotlift.com/spotlift-fm</div>
    </div>
  );
}

function Outro() {
  return (
    <div style={{ width: W, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: BG, color: '#fff', fontFamily: 'sans-serif' }}>
      <div style={{ ...NEON }}>SPOTLIFT FM</div>
      <div style={{ marginTop: 70, fontSize: 60, textAlign: 'center', maxWidth: 900 }}>Tu sors un titre ?</div>
      <div style={{ marginTop: 16, fontSize: 46, color: '#c38be0', textAlign: 'center', maxWidth: 900 }}>Propose-le pour la prochaine sélection</div>
      <div style={{ marginTop: 90, fontSize: 52, color: '#7ee8ff' }}>getspotlift.com/spotlift-fm</div>
      <div style={{ marginTop: 22, fontSize: 36, color: '#aaa' }}>Gratuit · une sélection chaque vendredi</div>
    </div>
  );
}

export async function renderFmCompilation(week: string, items: FmCompilationItem[]): Promise<{ video: Buffer; seconds: number; clipSeconds: number }> {
  if (!items.length) throw new Error('Aucun titre retenu pour cette émission.');
  const clipSeconds = fmClipSeconds(items.length);
  const { dir, f, ff } = await workspace();
  try {
    const segments: string[] = [];
    let total = 0;

    // Pochettes réduites pour l'ouverture (insérées dans l'image en base64).
    const thumbs: string[] = [];
    for (const [i, it] of items.entries()) {
      await writeFile(f(`cover-${i}.${it.cover.ext}`), it.cover.data);
      await writeFile(f(`excerpt-raw-${i}.${it.excerpt.ext}`), it.excerpt.data);
      await ff(['-i', f(`cover-${i}.${it.cover.ext}`), '-vf', 'scale=300:300:force_original_aspect_ratio=increase,crop=300:300', '-frames:v', '1', '-q:v', '4', f(`thumb-${i}.jpg`)]);
      thumbs.push(`data:image/jpeg;base64,${(await readFile(f(`thumb-${i}.jpg`))).toString('base64')}`);
    }

    // Ouverture et fin : image fixe sur un silence.
    const still = async (name: string, element: ReactElement, seconds: number) => {
      await png(f(`${name}.png`), element);
      await ff(['-loop', '1', '-framerate', '30', '-i', f(`${name}.png`), '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
        '-t', String(seconds), ...ENCODE, f(`${name}.mp4`)]);
      total += seconds;
      return f(`${name}.mp4`);
    };
    segments.push(await still('intro', <Intro week={week} count={items.length} thumbs={thumbs.slice(0, 9)} />, INTRO_SECONDS));

    for (const [i, it] of items.entries()) {
      const artist = clean(it.artist, 60) || 'Artiste';
      const track = clean(it.track, 80) || 'Sans titre';
      await png(f(`bg-${i}.png`), <Background label={`${LABEL_MUSIC} · ${i + 1}/${items.length}`} artist={artist} track={track} week={week} />);
      const seconds = await normalizeExcerpt(ff, f(`excerpt-raw-${i}.${it.excerpt.ext}`), f(`clip-${i}.wav`), clipSeconds, true);
      if (seconds < 3) continue; // extrait illisible : on passe au suivant plutôt que de tout bloquer
      const graph = ['[0:v]loop=-1:1:0,fps=30[bg]', '[2:a]anull[aud]', coverAndWave(1)].join(';');
      await ff(['-i', f(`bg-${i}.png`), '-i', f(`cover-${i}.${it.cover.ext}`), '-i', f(`clip-${i}.wav`),
        '-filter_complex', graph, '-map', '[vout]', '-map', '[aout]', '-t', String(seconds), ...ENCODE, f(`seg-${i}.mp4`)]);
      segments.push(f(`seg-${i}.mp4`));
      total += seconds;
    }
    segments.push(await still('outro', <Outro />, OUTRO_SECONDS));

    // Tous les morceaux ont le même encodage : on les met bout à bout sans réencoder.
    await writeFile(f('list.txt'), segments.map(s => `file '${s}'`).join('\n'));
    await ff(['-f', 'concat', '-safe', '0', '-i', f('list.txt'), '-c', 'copy', '-movflags', '+faststart', f('compilation.mp4')]);
    return { video: await readFile(f('compilation.mp4')), seconds: Math.round(total * 10) / 10, clipSeconds };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
