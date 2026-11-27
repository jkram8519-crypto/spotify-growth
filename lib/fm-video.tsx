import { ImageResponse } from 'next/og';
import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access, chmod, copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { fmShowLabel } from './fm';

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

function Background({ mode, artist, track, week }: { mode: 'voice' | 'music'; artist: string; track: string; week: string }) {
  const title = `« ${track} »`;
  return (
    <div style={{ width: W, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center', background: 'linear-gradient(180deg,#12001f 0%,#2a0040 45%,#070010 100%)', color: '#fff', fontFamily: 'sans-serif', position: 'relative' }}>
      <div style={{ marginTop: 110, fontSize: 92, letterSpacing: 8, color: '#ff4fd8', textShadow: '0 0 24px #ff4fd8' }}>SPOTLIFT FM</div>
      <div style={{ marginTop: 8, fontSize: 38, color: '#7ee8ff', letterSpacing: 2 }}>{`Sélection du ${fmShowLabel(week)}`}</div>
      <div style={{ marginTop: 40, width: 920, height: 920, borderRadius: 24, border: '6px solid #ff4fd8', boxShadow: '0 0 40px #ff4fd8' }} />
      <div style={{ marginTop: 230, fontSize: 40, color: '#c38be0', letterSpacing: 2 }}>{mode === 'voice' ? 'J.K. RAM PRÉSENTE' : 'À L’ÉCOUTE'}</div>
      <div style={{ marginTop: 10, fontSize: sizeFor(artist, 64), maxWidth: 960, textAlign: 'center' }}>{artist}</div>
      <div style={{ marginTop: 6, fontSize: sizeFor(title, 52), color: '#7ee8ff', maxWidth: 960, textAlign: 'center' }}>{title}</div>
      <div style={{ position: 'absolute', bottom: 70, fontSize: 32, color: '#aaa' }}>getspotlift.com/spotlift-fm</div>
    </div>
  );
}

async function renderBackground(file: string, props: Parameters<typeof Background>[0]) {
  const img = new ImageResponse(<Background {...props} />, { width: W, height: H });
  await writeFile(file, Buffer.from(await img.arrayBuffer()));
}

export async function renderFmVideo(input: FmVideoInput): Promise<{ video: Buffer; seconds: number }> {
  const ffmpeg = await ffmpegPath();
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fm-'));
  const f = (name: string) => path.join(dir, name);
  const ff = (args: string[]) => run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 8 * 1024 * 1024, timeout: 240_000 });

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
      hasVoice ? renderBackground(f('bg-voice.png'), { mode: 'voice', artist, track, week: input.week }) : null,
      renderBackground(f('bg-music.png'), { mode: 'music', artist, track, week: input.week }),
    ]);

    // 2. Son : voix nettoyée (silences du début et de la fin retirés, volume homogène), extrait au même niveau.
    let voiceSeconds = 0;
    if (input.voice) {
      const raw = f(`voice-raw.${input.voice.ext}`);
      await writeFile(raw, input.voice.data);
      await ff(['-i', raw, '-t', String(VOICE_MAX_SECONDS), '-af',
        'highpass=f=80,silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-14:TP=-1.5:LRA=11',
        '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', f('voice.wav')]);
      voiceSeconds = wavSeconds(await readFile(f('voice.wav')));
    }
    await ff(['-i', excerptFile, '-t', String(EXCERPT_MAX_SECONDS), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
      '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', f('excerpt.wav')]);
    const excerptSeconds = wavSeconds(await readFile(f('excerpt.wav')));
    if (excerptSeconds < 5) throw new Error('Extrait audio illisible ou trop court.');
    await backgrounds;

    // La voix est trop courte ou illisible : la vidéo ne garde que l'extrait.
    const withVoice = hasVoice && voiceSeconds >= 1;
    const switchAt = withVoice ? voiceSeconds + GAP_SECONDS : 0;
    const total = Math.round((switchAt + excerptSeconds) * 100) / 100;

    // 3. Montage
    const inputs: string[] = [];
    const add = (...a: string[]) => { inputs.push(...a); return inputs.filter(x => x === '-i').length - 1; };
    const bgMusic = add('-i', f('bg-music.png'));
    const bgVoice = withVoice ? add('-i', f('bg-voice.png')) : -1;
    const cover = add('-i', coverFile);
    const voice = withVoice ? add('-i', f('voice.wav')) : -1;
    const excerpt = add('-i', f('excerpt.wav'));

    const graph = [
      withVoice
        ? `[${voice}:a]apad=pad_dur=${GAP_SECONDS}[vp];[vp][${excerpt}:a]concat=n=2:v=0:a=1,afade=t=out:st=${Math.max(0, total - 1.2)}:d=1.2[aud]`
        : `[${excerpt}:a]afade=t=out:st=${Math.max(0, total - 1.2)}:d=1.2[aud]`,
      '[aud]asplit=2[aout][aw]',
      `[aw]showwaves=s=${WAVE.w}x${WAVE.h}:mode=cline:rate=30:draw=full:colors=0x7EE8FF,format=rgba[wave]`,
      `[${cover}:v]scale=${COVER.size}:${COVER.size}:force_original_aspect_ratio=increase,crop=${COVER.size}:${COVER.size},setsar=1,loop=-1:1:0,fps=30[cov]`,
      `[${bgMusic}:v]loop=-1:1:0,fps=30[bm]`,
      withVoice
        ? `[${bgVoice}:v]loop=-1:1:0,fps=30[bv];[bv][bm]overlay=0:0:enable='gte(t,${switchAt})'[bg]`
        : '[bm]null[bg]',
      `[bg][cov]overlay=${COVER.x}:${COVER.y}[v1]`,
      `[v1][wave]overlay=${WAVE.x}:${WAVE.y}:shortest=1,format=yuv420p[vout]`,
    ].join(';');

    await ff([...inputs, '-filter_complex', graph, '-map', '[vout]', '-map', '[aout]', '-t', String(total),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-maxrate', '1000k', '-bufsize', '2000k', '-r', '30',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', f('out.mp4')]);

    return { video: await readFile(f('out.mp4')), seconds: total };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
