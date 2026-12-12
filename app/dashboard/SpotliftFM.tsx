'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../supabase';
import { GENRES } from '@/lib/release-plan';
import { FM_BUCKET, FM_LIMITS, FM_STATUS_LABELS, FmStatus } from '@/lib/fm';

// Spotlift FM : l'artiste propose un titre à l'émission. Il dépose son morceau, choisit le passage
// de 30 secondes dans le navigateur (seul l'extrait est envoyé), ajoute sa pochette et deux phrases.

type Submission = { id: string; artist_name: string; track_name: string; release_date: string; status: FmStatus; week: string | null };

const EXCERPT_SECONDS = 30;

async function authFetch(url: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}

// Encode un morceau d'AudioBuffer en WAV 16 bits (stéréo au plus).
function encodeWav(buffer: AudioBuffer, start: number, seconds: number): Blob {
  const rate = buffer.sampleRate;
  const channels = Math.min(2, buffer.numberOfChannels);
  const from = Math.floor(start * rate);
  const length = Math.min(Math.floor(seconds * rate), buffer.length - from);
  const data = new DataView(new ArrayBuffer(44 + length * channels * 2));
  const write = (o: number, s: string) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  write(0, 'RIFF'); data.setUint32(4, 36 + length * channels * 2, true); write(8, 'WAVE');
  write(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, channels, true);
  data.setUint32(24, rate, true); data.setUint32(28, rate * channels * 2, true); data.setUint16(32, channels * 2, true); data.setUint16(34, 16, true);
  write(36, 'data'); data.setUint32(40, length * channels * 2, true);
  const chans = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
  let o = 44;
  // Fondu de 0,5 s au début et à la fin pour éviter un « clic ».
  const fade = Math.floor(0.5 * rate);
  for (let i = 0; i < length; i++) {
    const g = Math.min(1, i / fade, (length - i) / fade);
    for (let c = 0; c < channels; c++) {
      const v = Math.max(-1, Math.min(1, chans[c][from + i] * g));
      data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([data], { type: 'audio/wav' });
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function SpotliftFM() {
  const [loading, setLoading] = useState(true);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [artist, setArtist] = useState('');
  const [track, setTrack] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [rights, setRights] = useState(false);
  const [audio, setAudio] = useState<AudioBuffer | null>(null);
  const [audioName, setAudioName] = useState('');
  const [start, setStart] = useState(0);
  const [decoding, setDecoding] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [cover, setCover] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch('/api/fm');
        const data = await res.json();
        setSubs(data.submissions || []);
        if (data.plan) {
          setTrack(data.plan.track_name || '');
          setReleaseDate(data.plan.release_date || '');
          setArtist(data.plan.artist_name || '');
          if (data.plan.answers?.genre && GENRES.includes(data.plan.answers.genre)) setGenre(data.plan.answers.genre);
        }
      } catch {}
      setLoading(false);
    })();
    return () => { try { srcRef.current?.stop(); ctxRef.current?.close(); } catch {} };
  }, []);

  function stopPreview() {
    try { srcRef.current?.stop(); } catch {}
    srcRef.current = null;
    setPlaying(false);
  }

  async function pickAudio(file: File | undefined) {
    setError('');
    stopPreview();
    if (!file) return;
    if (file.size > 80 * 1024 * 1024) { setError('Ce fichier est trop lourd. Utilise un MP3 ou un WAV de ton morceau.'); return; }
    setDecoding(true);
    try {
      const ctx = ctxRef.current || new AudioContext();
      ctxRef.current = ctx;
      const buf = await ctx.decodeAudioData(await file.arrayBuffer());
      if (buf.duration < FM_LIMITS.excerptMinSeconds) { setError('Ce morceau est trop court.'); setDecoding(false); return; }
      setAudio(buf);
      setAudioName(file.name);
      // Point de départ par défaut : vers le tiers du morceau, souvent proche du refrain ou du drop.
      setStart(Math.max(0, Math.min(Math.floor(buf.duration / 3), Math.floor(buf.duration - EXCERPT_SECONDS))));
    } catch {
      setError('Impossible de lire ce fichier audio. Essaie avec un MP3 ou un WAV.');
    }
    setDecoding(false);
  }

  function togglePreview() {
    if (playing) { stopPreview(); return; }
    if (!audio || !ctxRef.current) return;
    const src = ctxRef.current.createBufferSource();
    src.buffer = audio;
    src.connect(ctxRef.current.destination);
    src.onended = () => setPlaying(false);
    src.start(0, start, Math.min(EXCERPT_SECONDS, audio.duration - start));
    srcRef.current = src;
    setPlaying(true);
  }

  function pickCover(file: File | undefined) {
    setError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('La pochette doit être un JPG, PNG ou WebP.'); return; }
    if (file.size > FM_LIMITS.coverMaxBytes) { setError('La pochette est trop lourde (8 Mo maximum).'); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (img.width < FM_LIMITS.coverMinPx || img.height < FM_LIMITS.coverMinPx) {
        setError(`La pochette est trop petite (${FM_LIMITS.coverMinPx} × ${FM_LIMITS.coverMinPx} px minimum).`);
        URL.revokeObjectURL(url);
        return;
      }
      if (Math.abs(img.width - img.height) / img.width > 0.02) {
        setError('La pochette doit être carrée, comme sur Spotify.');
        URL.revokeObjectURL(url);
        return;
      }
      setCover(file);
      setCoverUrl(url);
    };
    img.onerror = () => setError('Impossible de lire cette image.');
    img.src = url;
  }

  async function upload(kind: 'excerpt' | 'cover', blob: Blob): Promise<string> {
    const res = await authFetch('/api/fm/upload', { method: 'POST', body: JSON.stringify({ kind, type: blob.type, size: blob.size }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Envoi impossible.');
    const { error } = await supabase.storage.from(FM_BUCKET).uploadToSignedUrl(data.path, data.token, blob, { contentType: blob.type });
    if (error) throw new Error('L\'envoi du fichier a échoué. Vérifie ta connexion et réessaie.');
    return data.path as string;
  }

  async function submit() {
    setError('');
    if (!audio) { setError('Ajoute ton morceau pour choisir l\'extrait.'); return; }
    if (!cover) { setError('Ajoute ta pochette.'); return; }
    if (!rights) { setError('Coche la case sur les droits pour envoyer ta candidature.'); return; }
    stopPreview();
    setSending(true);
    try {
      const excerptPath = await upload('excerpt', encodeWav(audio, start, EXCERPT_SECONDS));
      const coverPath = await upload('cover', cover);
      const res = await authFetch('/api/fm', {
        method: 'POST',
        body: JSON.stringify({ artistName: artist, trackName: track, releaseDate, genre, description, city, spotifyUrl, excerptPath, coverPath, rightsOk: rights }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Une erreur est survenue. Réessaie.'); setSending(false); return; }
      setSent(true);
      const list = await (await authFetch('/api/fm')).json();
      setSubs(list.submissions || []);
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Une erreur est survenue. Réessaie.');
    }
    setSending(false);
  }

  const card = { background: '#0d0020', border: '1px solid #2d1040', borderRadius: '16px', padding: '22px', marginBottom: '18px' };
  const label = { display: 'block', color: '#ddd', fontSize: '14px', fontWeight: 'bold' as const, marginBottom: '8px' };
  const field = { width: '100%', background: '#1a0030', border: '1px solid #2d1040', borderRadius: '10px', padding: '12px', color: '#fff', marginBottom: '18px', boxSizing: 'border-box' as const, fontSize: '16px' };

  if (loading) return <p style={{ color: '#aaa' }}>Chargement…</p>;

  return (
    <div style={{ maxWidth: '640px' }}>
      <h1 style={{ fontSize: '28px', fontWeight: 'bold', marginBottom: '8px' }}>📻 Spotlift FM</h1>
      <p style={{ color: '#bbb', lineHeight: 1.6, marginBottom: '20px' }}>
        L&apos;émission des sorties indé francophones. Chaque semaine, je choisis 5 à 8 titres et je les présente avec ma voix. Si ton titre est retenu, tu reçois une vidéo à partager sur tes réseaux, et ton titre peut passer sur la radio du jeu PIX &amp; BIT. C&apos;est gratuit.
      </p>

      {sent && (
        <div style={{ ...card, border: '1px solid #1DB954' }}>
          <p style={{ margin: 0, color: '#1DB954', fontWeight: 'bold' }}>✓ Candidature envoyée !</p>
          <p style={{ margin: '8px 0 0 0', color: '#ccc', lineHeight: 1.6 }}>Tu vas recevoir un email de confirmation. Je t&apos;écris si ton titre est retenu.</p>
        </div>
      )}

      {subs.length > 0 && (
        <div style={card}>
          <p style={{ margin: '0 0 10px 0', fontWeight: 'bold' }}>Mes candidatures</p>
          {subs.map(s => (
            <p key={s.id} style={{ margin: '6px 0', color: '#ccc', fontSize: '14px' }}>
              « {s.track_name} » · <span style={{ color: s.status === 'declined' ? '#999' : '#c38be0' }}>{FM_STATUS_LABELS[s.status]}</span>
              {s.status === 'published' && <> · <a href={`/fm/${s.id}`} style={{ color: '#1DB954', fontWeight: 'bold' }}>▶️ Ma vidéo</a></>}
            </p>
          ))}
        </div>
      )}

      {!sent && (
        <div style={card}>
          <p style={{ margin: '0 0 18px 0', fontWeight: 'bold', fontSize: '17px' }}>Proposer un titre</p>

          <label style={label} htmlFor="fm-artist">Nom d&apos;artiste</label>
          <input id="fm-artist" style={field} value={artist} onChange={e => setArtist(e.target.value)} maxLength={60} placeholder="Ton nom d'artiste" />

          <label style={label} htmlFor="fm-track">Titre du morceau</label>
          <input id="fm-track" style={field} value={track} onChange={e => setTrack(e.target.value)} maxLength={80} placeholder="Titre" />

          <label style={label} htmlFor="fm-date">Date de sortie</label>
          <input id="fm-date" type="date" style={field} value={releaseDate} onChange={e => setReleaseDate(e.target.value)} />

          <label style={label} htmlFor="fm-genre">Genre</label>
          <select id="fm-genre" style={field} value={genre} onChange={e => setGenre(e.target.value)}>
            <option value="">Choisir…</option>
            {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>

          <label style={label} htmlFor="fm-desc">Ton titre en une ou deux phrases</label>
          <textarea id="fm-desc" style={{ ...field, minHeight: '90px', marginBottom: '4px', fontFamily: 'inherit' }} value={description} onChange={e => setDescription(e.target.value)} maxLength={FM_LIMITS.descriptionMax}
            placeholder="L'ambiance, ce qu'il raconte, ce qui le rend différent. Je m'en sers pour te présenter dans l'émission." />
          <p style={{ color: '#777', fontSize: '12px', margin: '0 0 18px 0', textAlign: 'right' }}>{description.length}/{FM_LIMITS.descriptionMax}</p>

          <label style={label} htmlFor="fm-city">Ta ville ou ta région (facultatif)</label>
          <input id="fm-city" style={field} value={city} onChange={e => setCity(e.target.value)} maxLength={40} placeholder="Ex. : Lyon, La Réunion, Bruxelles" />

          <label style={label} htmlFor="fm-spotify">Lien Spotify du titre (facultatif, si déjà sorti)</label>
          <input id="fm-spotify" style={field} value={spotifyUrl} onChange={e => setSpotifyUrl(e.target.value)} placeholder="https://open.spotify.com/track/…" />

          <span style={label}>Ton morceau et l&apos;extrait de 30 secondes</span>
          <p style={{ color: '#999', fontSize: '13px', margin: '-4px 0 10px 0', lineHeight: 1.5 }}>Choisis ton fichier : il reste sur ton appareil. Seul l&apos;extrait que tu choisis est envoyé.</p>
          <input type="file" accept="audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/aac,.mp3,.wav,.m4a" onChange={e => pickAudio(e.target.files?.[0])} style={{ marginBottom: '12px', color: '#ccc' }} />
          {decoding && <p style={{ color: '#aaa', fontSize: '14px' }}>Lecture du morceau…</p>}
          {audio && (
            <div style={{ background: '#14002a', borderRadius: '12px', padding: '14px', marginBottom: '18px' }}>
              <p style={{ margin: '0 0 8px 0', color: '#ddd', fontSize: '13px' }}>{audioName} · {fmtTime(audio.duration)}</p>
              <label htmlFor="fm-start" style={{ color: '#ccc', fontSize: '13px' }}>
                Extrait : de {fmtTime(start)} à {fmtTime(Math.min(audio.duration, start + EXCERPT_SECONDS))}
              </label>
              <input id="fm-start" type="range" min={0} max={Math.max(0, Math.floor(audio.duration - EXCERPT_SECONDS))} value={start}
                onChange={e => { stopPreview(); setStart(Number(e.target.value)); }} style={{ width: '100%', margin: '8px 0' }} />
              <button type="button" onClick={togglePreview} style={{ background: '#9B59B6', color: '#fff', border: 'none', borderRadius: '20px', padding: '8px 16px', cursor: 'pointer', fontSize: '14px' }}>
                {playing ? '■ Arrêter' : '▶ Écouter l\'extrait'}
              </button>
              <p style={{ color: '#888', fontSize: '12px', margin: '8px 0 0 0' }}>Conseil : choisis le refrain ou le drop, le passage qu&apos;on retient.</p>
            </div>
          )}

          <span style={label}>Pochette (carrée, 640 × 640 px minimum)</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => pickCover(e.target.files?.[0])} style={{ marginBottom: '12px', color: '#ccc' }} />
          {coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt="Aperçu de la pochette" style={{ width: '120px', height: '120px', borderRadius: '8px', objectFit: 'cover', display: 'block', marginBottom: '18px' }} />
          )}

          <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', color: '#ccc', fontSize: '14px', lineHeight: 1.5, margin: '6px 0 18px 0', cursor: 'pointer' }}>
            <input type="checkbox" checked={rights} onChange={e => setRights(e.target.checked)} style={{ marginTop: '4px' }} />
            <span>Je suis l&apos;auteur de ce titre ou j&apos;en détiens les droits, ainsi que de la pochette. J&apos;autorise gratuitement et sans exclusivité Spotlift à diffuser l&apos;extrait, la pochette et mon nom d&apos;artiste dans l&apos;émission Spotlift FM, sur la page « Écouter » du site, sur ses réseaux sociaux et dans le jeu PIX &amp; BIT. Je peux demander le retrait à tout moment. <a href="/spotlift-fm#engagement" target="_blank" rel="noopener noreferrer" style={{ color: '#c38be0' }}>Le détail</a></span>
          </label>

          {error && <p role="alert" style={{ color: '#fff', background: '#7a1f2b', border: '1px solid #e67e80', borderRadius: '10px', padding: '12px 14px', margin: '0 0 14px 0', fontSize: '15px' }}>⚠️ {error}</p>}
          <button onClick={submit} disabled={sending}
            style={{ width: '100%', background: '#9B59B6', color: '#fff', border: 'none', borderRadius: '12px', padding: '15px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer', opacity: sending ? 0.7 : 1 }}>
            {sending ? 'Envoi en cours…' : 'Envoyer ma candidature'}
          </button>
          <p style={{ color: '#777', fontSize: '12px', margin: '12px 0 0 0', lineHeight: 1.5 }}>
            Sont présentés les titres sortis il y a moins de 30 jours ou qui sortent dans les 2 prochains mois. 2 candidatures en attente maximum.
          </p>
        </div>
      )}
    </div>
  );
}
