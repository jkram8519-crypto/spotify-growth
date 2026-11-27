'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../../supabase';
import { FM_STATUS_LABELS, FmStatus } from '@/lib/fm';

// Page de Kevin : toutes les candidatures Spotlift FM, avec l'extrait et la pochette.
// La sélection de la semaine et l'enregistrement de la voix arrivent dans l'étape suivante.

type Sub = {
  id: string; artist_name: string; track_name: string; release_date: string; genre: string | null;
  description: string; city: string | null; spotify_url: string | null; status: FmStatus;
  created_at: string; excerpt_url: string | null; cover_url: string | null;
};

const frDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

export default function FmAdminPage() {
  const [subs, setSubs] = useState<Sub[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { window.location.href = '/login'; return; }
      const res = await fetch('/api/fm/admin', { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setError(json.error || 'Chargement impossible.'); return; }
      setSubs(json.submissions || []);
    })();
  }, []);

  return (
    <main style={{ background: '#000', color: '#fff', fontFamily: 'sans-serif', minHeight: '100vh', padding: '30px 16px' }}>
      <div style={{ maxWidth: '760px', margin: '0 auto' }}>
        <Link href="/dashboard" style={{ color: '#9B59B6', textDecoration: 'none', fontSize: '14px' }}>← Tableau de bord</Link>
        <h1 style={{ fontSize: '26px', margin: '16px 0 6px 0' }}>📻 Spotlift FM · candidatures</h1>
        {error && <p style={{ color: '#e67e80' }}>{error}</p>}
        {!subs && !error && <p style={{ color: '#aaa' }}>Chargement…</p>}
        {subs && <p style={{ color: '#aaa', margin: '0 0 20px 0' }}>{subs.length} candidature{subs.length > 1 ? 's' : ''} · {subs.filter(s => s.status === 'pending').length} en attente</p>}
        {subs?.length === 0 && <p style={{ color: '#ccc' }}>Aucune candidature pour l&apos;instant.</p>}
        {subs?.map(s => (
          <div key={s.id} style={{ display: 'flex', gap: '16px', background: '#0d0020', border: '1px solid #2d1040', borderRadius: '16px', padding: '16px', marginBottom: '14px', flexWrap: 'wrap' }}>
            {s.cover_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.cover_url} alt={`Pochette de ${s.track_name}`} style={{ width: '110px', height: '110px', objectFit: 'cover', borderRadius: '10px', flexShrink: 0 }} />
            )}
            <div style={{ flex: '1 1 300px', minWidth: 0 }}>
              <p style={{ margin: '0 0 4px 0', fontWeight: 'bold', fontSize: '16px' }}>{s.artist_name} · « {s.track_name} »</p>
              <p style={{ margin: '0 0 8px 0', color: '#aaa', fontSize: '13px' }}>
                Sortie le {frDate(s.release_date)}{s.genre ? ` · ${s.genre}` : ''}{s.city ? ` · ${s.city}` : ''} · <span style={{ color: '#c38be0' }}>{FM_STATUS_LABELS[s.status]}</span>
              </p>
              <p style={{ margin: '0 0 10px 0', color: '#ddd', fontSize: '14px', lineHeight: 1.5 }}>{s.description}</p>
              {s.excerpt_url && <audio controls preload="none" src={s.excerpt_url} style={{ width: '100%' }} />}
              {s.spotify_url && <p style={{ margin: '8px 0 0 0', fontSize: '13px' }}><a href={s.spotify_url} target="_blank" rel="noopener noreferrer" style={{ color: '#1DB954' }}>Écouter sur Spotify</a></p>}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
