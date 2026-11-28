'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../../supabase';
import { FM_BUCKET, FM_STATUS_LABELS, FmStatus, fmClipSeconds } from '@/lib/fm';
import CopyCaption from '@/app/components/CopyCaption';

// Page de Kevin pour préparer l'émission du vendredi :
// 1. retenir les titres de la semaine, 2. relire la présentation écrite par l'IA,
// 3. l'enregistrer avec sa voix, directement dans le navigateur,
// 4. fabriquer la vidéo et l'envoyer à l'artiste,
// 5. fabriquer la compilation de la semaine à poster sur les comptes de Spotlift.

type Sub = {
  id: string; artist_name: string; track_name: string; release_date: string; genre: string | null;
  description: string; city: string | null; spotify_url: string | null; status: FmStatus; week: string | null;
  script: string | null; created_at: string; excerpt_url: string | null; cover_url: string | null; voice_url: string | null;
  video_url: string | null; sent_at: string | null;
};

const MAX_RECORD_SECONDS = 25;
const frDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

async function api(method: 'GET' | 'POST', body?: Record<string, unknown>, url = '/api/fm/admin') {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) { window.location.href = '/login'; throw new Error('Connexion requise'); }
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Erreur, réessaie.');
  return json;
}

function pickMime(): string {
  for (const t of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) return t;
  }
  return '';
}

function Recorder({ sub, onSaved }: { sub: Sub; onSaved: (url: string) => void }) {
  const [state, setState] = useState<'idle' | 'recording' | 'review' | 'saving'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const recRef = useRef<MediaRecorder | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); recRef.current?.stream.getTracks().forEach(t => t.stop()); }, []);

  async function start() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        const blob = new Blob(chunks, { type: (rec.mimeType || mime || 'audio/webm').split(';')[0] });
        blobRef.current = blob;
        setPreview(URL.createObjectURL(blob));
        setState('review');
      };
      recRef.current = rec;
      rec.start();
      setSeconds(0);
      setState('recording');
      timerRef.current = setInterval(() => {
        setSeconds(s => {
          if (s + 1 >= MAX_RECORD_SECONDS && rec.state === 'recording') rec.stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError('Micro inaccessible. Dans l\'application Claude, le micro n\'est pas disponible : ouvre cette page dans Chrome, Edge ou Safari, ou utilise « Importer un enregistrement » avec un fichier du Dictaphone.');
    }
  }

  function stop() { if (recRef.current?.state === 'recording') recRef.current.stop(); }

  // Solution de secours : un fichier enregistré ailleurs (Dictaphone du téléphone, autre logiciel).
  function importFile(file: File | undefined) {
    setError('');
    if (!file) return;
    const type = file.type || (file.name.endsWith('.m4a') ? 'audio/mp4' : '');
    if (!/^audio\/(webm|ogg|mp4|mpeg|wav|x-wav|x-m4a|aac)$/.test(type)) { setError('Format non pris en charge : utilise un fichier M4A, MP3, WAV ou WebM.'); return; }
    if (file.size > 10 * 1024 * 1024) { setError('Fichier trop lourd (10 Mo maximum).'); return; }
    const normalized = type === 'audio/x-m4a' || type === 'audio/aac' ? 'audio/mp4' : type;
    blobRef.current = new Blob([file], { type: normalized });
    setPreview(URL.createObjectURL(file));
    setState('review');
  }

  async function save() {
    const blob = blobRef.current;
    if (!blob) return;
    setState('saving');
    setError('');
    try {
      const up = await api('POST', { action: 'voiceUploadUrl', id: sub.id, type: blob.type, size: blob.size });
      const { error: e } = await supabase.storage.from(FM_BUCKET).uploadToSignedUrl(up.path, up.token, blob, { contentType: blob.type });
      if (e) throw new Error('Envoi de l\'enregistrement impossible. Réessaie.');
      const saved = await api('POST', { action: 'saveVoice', id: sub.id, path: up.path });
      onSaved(saved.voice_url || preview);
      setState('idle');
      setPreview('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur, réessaie.');
      setState('review');
    }
  }

  const btn = (bg: string) => ({ background: bg, color: '#fff', border: 'none', borderRadius: '20px', padding: '9px 16px', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold' as const });

  return (
    <div style={{ marginTop: '10px' }}>
      {state === 'idle' && (
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={start} disabled={!sub.script} style={{ ...btn('#c0392b'), opacity: sub.script ? 1 : 0.5 }}>
            🎙️ {sub.voice_url ? 'Réenregistrer' : 'Enregistrer ma voix'}
          </button>
          <label style={{ ...btn('#444'), display: 'inline-block', opacity: sub.script ? 1 : 0.5 }}>
            📁 Importer un enregistrement
            <input type="file" accept="audio/*,.m4a,.mp3,.wav,.webm" disabled={!sub.script} onChange={e => { importFile(e.target.files?.[0]); e.target.value = ''; }} style={{ display: 'none' }} />
          </label>
        </div>
      )}
      {state === 'recording' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button onClick={stop} style={btn('#c0392b')}>■ Arrêter</button>
          <span style={{ color: '#e67e80', fontWeight: 'bold' }}>● {seconds}s</span>
          <span style={{ color: '#888', fontSize: '12px' }}>arrêt automatique à {MAX_RECORD_SECONDS}s</span>
        </div>
      )}
      {(state === 'review' || state === 'saving') && preview && (
        <div>
          <audio controls src={preview} style={{ width: '100%', marginBottom: '8px' }} />
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button onClick={save} disabled={state === 'saving'} style={btn('#1DB954')}>{state === 'saving' ? 'Envoi…' : '✓ Garder cet enregistrement'}</button>
            <button onClick={() => { setPreview(''); setState('idle'); }} disabled={state === 'saving'} style={btn('#444')}>Recommencer</button>
          </div>
        </div>
      )}
      {error && <p role="alert" style={{ color: '#e67e80', fontSize: '13px', margin: '8px 0 0 0' }}>{error}</p>}
    </div>
  );
}

export default function FmAdminPage() {
  const [subs, setSubs] = useState<Sub[] | null>(null);
  const [show, setShow] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [savedNote, setSavedNote] = useState('');
  const [compilations, setCompilations] = useState<Record<string, string | null>>({});

  useEffect(() => {
    api('GET').then(d => { setSubs(d.submissions || []); setCompilations(d.compilations || {}); setShow(d.nextShow); }).catch(e => setError(e.message));
  }, []);

  const patch = (id: string, p: Partial<Sub>) => setSubs(list => (list || []).map(s => (s.id === id ? { ...s, ...p } : s)));

  async function act(id: string, action: string, extra: Record<string, unknown> = {}) {
    setBusy(id + action);
    setError('');
    try {
      const r = await api('POST', { action, id, ...extra });
      if (action === 'select') patch(id, { status: 'selected', week: String(extra.week), ...(r.script ? { script: r.script } : {}) });
      if (action === 'decline') patch(id, { status: 'declined', week: null });
      if (action === 'unselect') patch(id, { status: 'pending', week: null });
      if (action === 'script' && r.script) patch(id, { script: r.script });
      if (action === 'deleteVoice') patch(id, { voice_url: null });
      if (action === 'send') patch(id, { status: 'published', sent_at: r.sent_at });
      if (r.error) setError(r.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur, réessaie.');
    }
    setBusy('');
  }

  async function renderVideo(s: Sub) {
    setBusy(s.id + 'render');
    setError('');
    try {
      const r = await api('POST', { id: s.id }, '/api/fm/admin/render');
      patch(s.id, { video_url: r.video_url });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur, réessaie.');
    }
    setBusy('');
  }

  async function compile() {
    setBusy('compile');
    setError('');
    try {
      const r = await api('POST', { week: show }, '/api/fm/admin/compile');
      setCompilations(c => ({ ...c, [show]: r.url }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur, réessaie.');
    }
    setBusy('');
  }

  async function saveScript(s: Sub, script: string) {
    if (script.trim() === (s.script || '').trim()) return;
    try {
      await api('POST', { action: 'saveScript', id: s.id, script });
      patch(s.id, { script });
      setSavedNote(s.id);
      setTimeout(() => setSavedNote(''), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur, réessaie.');
    }
  }

  const fridays = show ? [0, 7, 14, 21].map(n => addDays(show, n)) : [];
  const thisShow = (subs || []).filter(s => (s.status === 'selected' || s.status === 'published') && s.week === show);
  const pending = (subs || []).filter(s => s.status === 'pending');
  const others = (subs || []).filter(s => !thisShow.includes(s) && !pending.includes(s));
  const voices = thisShow.filter(s => s.voice_url).length;
  const videos = thisShow.filter(s => s.video_url).length;
  const sentCount = thisShow.filter(s => s.status === 'published').length;
  const compilation = compilations[show] || null;
  const clip = fmClipSeconds(thisShow.length);
  const compCaption = [
    `📻 Spotlift FM · la sélection du ${show ? frDate(show) : ''}`,
    ...thisShow.map((s, i) => `${i + 1}. ${s.artist_name} · « ${s.track_name} »`),
    'Des sorties indé francophones, choisies et présentées par J.K. RAM.',
    'Propose ton titre : getspotlift.com/spotlift-fm',
    '#SpotliftFM #musiqueindependante #nouveautemusicale',
  ].join('\n');

  const card = { background: '#0d0020', border: '1px solid #2d1040', borderRadius: '16px', padding: '16px', marginBottom: '14px' };
  const small = (bg: string, outline = false) => ({ background: outline ? 'transparent' : bg, color: '#fff', border: `1px solid ${bg}`, borderRadius: '20px', padding: '7px 14px', cursor: 'pointer', fontSize: '13px' });

  const head = (s: Sub) => (
    <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
      {s.cover_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.cover_url} alt={`Pochette de ${s.track_name}`} style={{ width: '84px', height: '84px', objectFit: 'cover', borderRadius: '10px', flexShrink: 0 }} />
      )}
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ margin: '0 0 4px 0', fontWeight: 'bold' }}>{s.artist_name} · « {s.track_name} »</p>
        <p style={{ margin: '0 0 6px 0', color: '#aaa', fontSize: '13px' }}>
          Sortie le {frDate(s.release_date)}{s.genre ? ` · ${s.genre}` : ''}{s.city ? ` · ${s.city}` : ''}
        </p>
        <p style={{ margin: '0 0 8px 0', color: '#ddd', fontSize: '14px', lineHeight: 1.5 }}>{s.description}</p>
        {s.excerpt_url && <audio controls preload="none" src={s.excerpt_url} style={{ width: '100%' }} />}
      </div>
    </div>
  );

  return (
    <main style={{ background: '#000', color: '#fff', fontFamily: 'sans-serif', minHeight: '100vh', padding: '30px 16px' }}>
      <div style={{ maxWidth: '760px', margin: '0 auto' }}>
        <Link href="/dashboard" style={{ color: '#9B59B6', textDecoration: 'none', fontSize: '14px' }}>← Tableau de bord</Link>
        <h1 style={{ fontSize: '26px', margin: '16px 0 14px 0' }}>📻 Spotlift FM</h1>
        {error && <p role="alert" style={{ color: '#fff', background: '#7a1f2b', borderRadius: '10px', padding: '10px 14px' }}>⚠️ {error}</p>}
        {!subs && !error && <p style={{ color: '#aaa' }}>Chargement…</p>}

        {subs && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '18px' }}>
              <label htmlFor="fm-show" style={{ color: '#ccc', fontSize: '14px' }}>Émission du</label>
              <select id="fm-show" value={show} onChange={e => setShow(e.target.value)}
                style={{ background: '#1a0030', color: '#fff', border: '1px solid #2d1040', borderRadius: '10px', padding: '8px 10px', fontSize: '15px' }}>
                {fridays.map(f => <option key={f} value={f}>{frDate(f)}</option>)}
              </select>
            </div>

            <h2 style={{ fontSize: '19px', margin: '0 0 6px 0' }}>🎧 Au programme · {thisShow.length} titre{thisShow.length > 1 ? 's' : ''}</h2>
            <p style={{ color: '#aaa', fontSize: '14px', margin: '0 0 14px 0' }}>
              {thisShow.length === 0 ? 'Retiens des titres dans la liste « En attente » ci-dessous (5 à 8 idéalement).' : `${voices}/${thisShow.length} voix · ${videos}/${thisShow.length} vidéos · ${sentCount}/${thisShow.length} envoyées. Relis chaque texte, enregistre-le, puis fabrique la vidéo et envoie-la à l'artiste.`}
            </p>
            {thisShow.map(s => (
              <div key={s.id} style={{ ...card, border: s.status === 'published' ? '1px solid #1DB954' : '1px solid #9B59B6' }}>
                {head(s)}
                <p style={{ margin: '14px 0 6px 0', fontWeight: 'bold', fontSize: '14px' }}>Ton texte à lire</p>
                <textarea key={s.script || 'vide'} defaultValue={s.script || ''} onBlur={e => saveScript(s, e.target.value)} maxLength={400}
                  placeholder={busy === s.id + 'select' ? 'Rédaction en cours…' : 'Clique sur « Écrire avec l\'IA » ou écris ton texte.'}
                  style={{ width: '100%', minHeight: '86px', background: '#1a0030', color: '#fff', border: '1px solid #2d1040', borderRadius: '10px', padding: '10px', fontSize: '16px', lineHeight: 1.5, boxSizing: 'border-box', fontFamily: 'inherit' }} />
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginTop: '6px' }}>
                  <button onClick={() => act(s.id, 'script')} disabled={!!busy} style={small('#9B59B6', true)}>
                    {busy === s.id + 'script' ? 'Rédaction…' : s.script ? '✨ Réécrire avec l\'IA' : '✨ Écrire avec l\'IA'}
                  </button>
                  <button onClick={() => act(s.id, 'unselect')} disabled={!!busy} style={small('#555', true)}>Retirer du programme</button>
                  {savedNote === s.id && <span style={{ color: '#1DB954', fontSize: '13px' }}>✓ Texte enregistré</span>}
                </div>
                {s.voice_url && (
                  <div style={{ marginTop: '12px' }}>
                    <p style={{ margin: '0 0 4px 0', color: '#1DB954', fontSize: '13px', fontWeight: 'bold' }}>✓ Ta voix est enregistrée</p>
                    <audio controls preload="none" src={s.voice_url} style={{ width: '100%' }} />
                    <button onClick={() => { if (window.confirm('Supprimer cet enregistrement ? Tu pourras en refaire un.')) act(s.id, 'deleteVoice'); }} disabled={!!busy}
                      style={{ ...small('#c0392b', true), marginTop: '6px' }}>
                      {busy === s.id + 'deleteVoice' ? 'Suppression…' : '🗑️ Supprimer cette voix'}
                    </button>
                  </div>
                )}
                <Recorder sub={s} onSaved={url => patch(s.id, { voice_url: url })} />

                <div style={{ marginTop: '16px', borderTop: '1px solid #2d1040', paddingTop: '12px' }}>
                  <p style={{ margin: '0 0 8px 0', fontWeight: 'bold', fontSize: '14px' }}>La vidéo</p>
                  {s.video_url && (
                    <video key={s.video_url} controls playsInline preload="metadata" src={s.video_url}
                      style={{ width: '220px', aspectRatio: '9 / 16', borderRadius: '12px', display: 'block', marginBottom: '10px', background: '#12001f' }} />
                  )}
                  {!s.video_url && !s.voice_url && (
                    <p style={{ margin: '0 0 8px 0', color: '#aaa', fontSize: '13px' }}>Sans ta voix, la vidéo ne contiendra que l&apos;extrait.</p>
                  )}
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button onClick={() => renderVideo(s)} disabled={!!busy} style={small('#9B59B6', !!s.video_url)}>
                      {busy === s.id + 'render' ? 'Fabrication… (1 à 2 min)' : s.video_url ? '🔁 Refaire la vidéo' : '🎬 Fabriquer la vidéo'}
                    </button>
                    {s.video_url && (
                      <a href={`${s.video_url}&download=spotlift-fm-${s.id.slice(0, 8)}.mp4`} style={{ ...small('#555', true), textDecoration: 'none' }}>⬇️ Télécharger</a>
                    )}
                    {s.video_url && s.status !== 'published' && (
                      <button onClick={() => { if (window.confirm(`Envoyer la vidéo à ${s.artist_name} par email ?`)) act(s.id, 'send'); }} disabled={!!busy} style={small('#1DB954')}>
                        {busy === s.id + 'send' ? 'Envoi…' : '✉️ Envoyer à l\'artiste'}
                      </button>
                    )}
                  </div>
                  {s.status === 'published' && (
                    <p style={{ margin: '10px 0 0 0', color: '#1DB954', fontSize: '13px' }}>
                      ✓ Envoyée à l&apos;artiste{s.sent_at ? ` le ${new Date(s.sent_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : ''} ·{' '}
                      <a href={`/fm/${s.id}`} target="_blank" rel="noreferrer" style={{ color: '#7ee8ff' }}>voir sa page</a>
                    </p>
                  )}
                </div>
              </div>
            ))}

            {thisShow.length > 0 && (
              <div style={{ ...card, border: compilation ? '1px solid #1DB954' : '1px solid #2d1040' }}>
                <p style={{ margin: '0 0 6px 0', fontWeight: 'bold' }}>🎞️ Compilation de la semaine</p>
                <p style={{ margin: '0 0 12px 0', color: '#aaa', fontSize: '13px', lineHeight: 1.5 }}>
                  Les {thisShow.length} titres à la suite ({clip} s chacun, sans ta voix), avec une ouverture et une fin Spotlift FM.
                  Environ {Math.round(thisShow.length * clip + 5.5)} s : ça passe en Reel, sur TikTok et en Short. À refaire si tu ajoutes ou retires un titre.
                </p>
                {compilation && (
                  <video key={compilation} controls playsInline preload="metadata" src={compilation}
                    style={{ width: '220px', aspectRatio: '9 / 16', borderRadius: '12px', display: 'block', marginBottom: '10px', background: '#12001f' }} />
                )}
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: compilation ? '14px' : 0 }}>
                  <button onClick={compile} disabled={!!busy} style={small('#9B59B6', !!compilation)}>
                    {busy === 'compile' ? 'Fabrication… (1 à 3 min)' : compilation ? '🔁 Refaire la compilation' : '🎞️ Fabriquer la compilation'}
                  </button>
                  {compilation && (
                    <a href={`${compilation}&download=spotlift-fm-${show}.mp4`} style={{ ...small('#555', true), textDecoration: 'none' }}>⬇️ Télécharger</a>
                  )}
                </div>
                {compilation && <CopyCaption text={compCaption} />}
              </div>
            )}

            <h2 style={{ fontSize: '19px', margin: '30px 0 12px 0' }}>📥 En attente · {pending.length}</h2>
            {pending.length === 0 && <p style={{ color: '#aaa', fontSize: '14px' }}>Aucune candidature en attente.</p>}
            {pending.map(s => (
              <div key={s.id} style={card}>
                {head(s)}
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '12px' }}>
                  <button onClick={() => act(s.id, 'select', { week: show })} disabled={!!busy} style={small('#1DB954')}>
                    {busy === s.id + 'select' ? 'Ajout…' : `✓ Retenir pour le ${frDate(show)}`}
                  </button>
                  <button onClick={() => act(s.id, 'decline')} disabled={!!busy} style={small('#555', true)}>Pas cette fois</button>
                </div>
              </div>
            ))}

            {others.length > 0 && (
              <details style={{ marginTop: '30px' }}>
                <summary style={{ cursor: 'pointer', color: '#aaa', fontSize: '15px' }}>Autres candidatures · {others.length}</summary>
                {others.map(s => (
                  <div key={s.id} style={{ ...card, marginTop: '12px' }}>
                    <p style={{ margin: 0, fontSize: '14px' }}>
                      {s.artist_name} · « {s.track_name} » · <span style={{ color: '#c38be0' }}>{FM_STATUS_LABELS[s.status]}{s.week ? ` (${frDate(s.week)})` : ''}</span>
                    </p>
                    {s.status === 'declined' && (
                      <button onClick={() => act(s.id, 'unselect')} disabled={!!busy} style={{ ...small('#555', true), marginTop: '8px' }}>Remettre en attente</button>
                    )}
                  </div>
                ))}
              </details>
            )}
          </>
        )}
      </div>
    </main>
  );
}
