'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { ListenTrack } from '@/lib/listen';
import { fmShowLabel } from '@/lib/fm';

const PAGE = 12;

function track(name: string, meta: Record<string, string>) {
  fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, meta }) }).catch(() => {});
}

export default function TrackList({ tracks, genres }: { tracks: ListenTrack[]; genres: string[] }) {
  const [genre, setGenre] = useState<string>('Tous');
  const [shown, setShown] = useState(PAGE);
  const list = useMemo(() => (genre === 'Tous' ? tracks : tracks.filter(t => t.genre === genre)), [tracks, genre]);

  // Un clic dans un lecteur Spotify (iframe) fait perdre le focus à la page : on compte alors une écoute lancée,
  // une fois par titre et par visite. C'est l'indicateur « au moins un titre écouté depuis la page ».
  useEffect(() => {
    const seen = new Set<string>();
    const onBlur = () => {
      setTimeout(() => {
        const el = document.activeElement as HTMLElement | null;
        const id = el?.tagName === 'IFRAME' ? el.dataset.track : undefined;
        if (id && !seen.has(id)) {
          seen.add(id);
          track('listen_play', { track: id, genre: el?.dataset.genre || '' });
        }
      }, 0);
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, []);

  if (tracks.length === 0) {
    return (
      <div style={{ background: '#0d0020', border: '1px solid #2d1040', borderRadius: '16px', padding: '22px', color: '#bbb', lineHeight: 1.6 }}>
        La première sélection arrive bientôt. En attendant, découvre <Link href="/spotlift-fm" style={{ color: '#c38be0' }}>l&apos;émission Spotlift FM</Link>.
      </div>
    );
  }

  const chip = (active: boolean) => ({
    background: active ? '#9B59B6' : 'transparent', color: '#fff', border: `1px solid ${active ? '#9B59B6' : '#3d1a55'}`,
    borderRadius: '20px', padding: '8px 14px', fontSize: '14px', cursor: 'pointer',
  });

  return (
    <div>
      {genres.length > 1 && (
        <div role="group" aria-label="Filtrer par style" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '22px' }}>
          {['Tous', ...genres].map(g => (
            <button key={g} type="button" aria-pressed={genre === g} onClick={() => { setGenre(g); setShown(PAGE); }} style={chip(genre === g)}>
              {g}
            </button>
          ))}
        </div>
      )}

      <p style={{ color: '#888', fontSize: '14px', margin: '0 0 14px 0' }}>
        {list.length} titre{list.length > 1 ? 's' : ''}{genre !== 'Tous' ? ` · ${genre}` : ''}
      </p>

      <div style={{ display: 'grid', gap: '18px' }}>
        {list.slice(0, shown).map(t => (
          <div key={t.id} style={{ background: '#0d0020', border: '1px solid #2d1040', borderRadius: '16px', padding: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'baseline', flexWrap: 'wrap', marginBottom: '10px' }}>
              <p style={{ margin: 0, fontWeight: 'bold', fontSize: '16px' }}>{t.artist} · <span style={{ fontWeight: 'normal' }}>« {t.track} »</span></p>
              <span style={{ color: '#c38be0', fontSize: '12px' }}>{t.genre} · Spotlift FM du {fmShowLabel(t.week)}</span>
            </div>
            <iframe
              title={`${t.artist} – ${t.track} sur Spotify`}
              data-track={t.id} data-genre={t.genre}
              src={`https://open.spotify.com/embed/${t.kind}/${t.spotifyId}?utm_source=spotlift&theme=0`}
              width="100%" height={t.kind === 'album' ? 352 : 152} loading="lazy"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              style={{ border: 0, borderRadius: '12px', display: 'block' }}
            />
            <a href={t.spotifyUrl} target="_blank" rel="noopener noreferrer" onClick={() => track('listen_open_spotify', { track: t.id, genre: t.genre })}
              style={{ color: '#1DB954', fontSize: '13px', textDecoration: 'none', display: 'inline-block', marginTop: '10px' }}>
              Ouvrir dans Spotify et suivre l&apos;artiste ↗
            </a>
          </div>
        ))}
      </div>

      {shown < list.length && (
        <div style={{ textAlign: 'center', marginTop: '22px' }}>
          <button type="button" onClick={() => setShown(n => n + PAGE)} style={{ ...chip(false), padding: '10px 22px' }}>Voir plus de titres</button>
        </div>
      )}
    </div>
  );
}
