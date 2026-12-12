import { createClient } from '@supabase/supabase-js';

// Page publique « Écouter » : les titres présentés dans Spotlift FM, à écouter directement sur le site.
// On n'affiche que ce que l'artiste a autorisé à la candidature (nom, titre, genre) et le lecteur Spotify officiel.

export type ListenTrack = {
  id: string;
  artist: string;
  track: string;
  genre: string;
  week: string;
  kind: 'track' | 'album';
  spotifyId: string;
  spotifyUrl: string;
};

// Playlists Spotify publiques tenues par Spotlift, par genre (lien open.spotify.com/playlist/…).
// Vide tant qu'elles n'existent pas : la page n'affiche alors aucun lien de playlist.
export const SPOTLIFT_PLAYLISTS: Record<string, string> = {};

const SPOTIFY_ID_RE = /open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(track|album)\/([A-Za-z0-9]{10,30})/;

export function parseSpotify(url: string): { kind: 'track' | 'album'; id: string } | null {
  const m = url.match(SPOTIFY_ID_RE);
  return m ? { kind: m[1] as 'track' | 'album', id: m[2] } : null;
}

export async function getListenTracks(): Promise<ListenTrack[]> {
  try {
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
    const { data, error } = await admin.from('fm_submissions')
      .select('id, artist_name, track_name, genre, week, spotify_url')
      .eq('status', 'published').not('spotify_url', 'is', null).not('week', 'is', null)
      .order('week', { ascending: false }).limit(300);
    if (error || !data) return [];
    const out: ListenTrack[] = [];
    for (const s of data) {
      const sp = parseSpotify(s.spotify_url || '');
      if (!sp) continue;
      out.push({
        id: s.id, artist: s.artist_name, track: s.track_name, genre: s.genre || 'Autre', week: s.week,
        kind: sp.kind, spotifyId: sp.id, spotifyUrl: `https://open.spotify.com/${sp.kind}/${sp.id}`,
      });
    }
    return out;
  } catch {
    return [];
  }
}
