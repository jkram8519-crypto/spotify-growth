import type { Metadata } from 'next';
import Link from 'next/link';
import { getListenTracks, SPOTLIFT_PLAYLISTS } from '@/lib/listen';
import { GENRES } from '@/lib/release-plan';
import TrackList from './TrackList';

// Page publique pour les auditeurs : les titres choisis à la main dans Spotlift FM, rangés par style,
// écoutables en un clic avec le lecteur Spotify, sans compte et sans algorithme.

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Écouter : sorties indé francophones choisies à la main | Spotlift',
  description: 'Les titres d\'artistes indépendants francophones présentés dans Spotlift FM, rangés par style. Choisis par une personne, pas par un algorithme. Écoute en un clic.',
  alternates: { canonical: 'https://getspotlift.com/ecouter' },
  openGraph: {
    title: 'Sorties indé francophones, choisies à la main',
    description: 'Rap, pop, électro, chanson, afro… Les titres de Spotlift FM, à écouter en un clic.',
    url: 'https://getspotlift.com/ecouter',
    locale: 'fr_FR',
    siteName: 'Spotlift',
    type: 'website',
  },
};

export default async function EcouterPage() {
  const tracks = await getListenTracks();
  const present = new Set(tracks.map(t => t.genre));
  const genres = GENRES.filter(g => present.has(g));
  const playlists = Object.entries(SPOTLIFT_PLAYLISTS).filter(([, url]) => url);

  return (
    <main style={{ background: '#000', color: '#fff', fontFamily: 'sans-serif', minHeight: '100vh', padding: '44px 16px 70px' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <Link href="/" style={{ color: '#9B59B6', textDecoration: 'none', fontSize: '14px' }}>← Spotlift</Link>

        <p style={{ color: '#c38be0', fontWeight: 'bold', fontSize: '13px', letterSpacing: '1px', margin: '28px 0 8px 0' }}>🎧 ÉCOUTER</p>
        <h1 style={{ fontSize: '34px', fontWeight: 'bold', margin: '0 0 14px 0', lineHeight: 1.2 }}>Des sorties indé francophones, choisies à la main</h1>
        <p style={{ color: '#bbb', fontSize: '17px', lineHeight: 1.6, margin: '0 0 10px 0' }}>
          Chaque titre ici a été écouté et choisi par J.K. RAM pour l&apos;émission Spotlift FM. Pas d&apos;algorithme, pas de place achetée :
          choisis un style et appuie sur lecture.
        </p>
        <p style={{ color: '#888', fontSize: '14px', lineHeight: 1.6, margin: '0 0 26px 0' }}>
          Un titre te plaît ? Le meilleur moyen de soutenir l&apos;artiste, c&apos;est de l&apos;ajouter à ta bibliothèque et de suivre son profil sur Spotify.
        </p>

        {playlists.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '24px' }}>
            {playlists.map(([genre, url]) => (
              <a key={genre} href={url} target="_blank" rel="noopener noreferrer"
                style={{ border: '1px solid #1DB954', color: '#1DB954', borderRadius: '20px', padding: '7px 14px', fontSize: '14px', textDecoration: 'none' }}>
                Playlist {genre} ↗
              </a>
            ))}
          </div>
        )}

        <TrackList tracks={tracks} genres={genres} />

        <div style={{ background: 'linear-gradient(135deg,#6C3483,#9B59B6)', padding: '26px 22px', borderRadius: '20px', textAlign: 'center', marginTop: '44px' }}>
          <h2 style={{ fontSize: '21px', margin: '0 0 10px 0' }}>Tu es artiste ?</h2>
          <p style={{ margin: '0 0 16px 0', lineHeight: 1.6, opacity: 0.95 }}>
            Propose ton titre à Spotlift FM. C&apos;est gratuit, tous les styles sont les bienvenus, et rien ne s&apos;achète.
          </p>
          <Link href="/spotlift-fm?utm_source=ecouter" style={{ background: '#fff', color: '#6C3483', padding: '12px 26px', borderRadius: '30px', textDecoration: 'none', fontWeight: 'bold', display: 'inline-block' }}>
            Proposer mon titre →
          </Link>
        </div>

        <p style={{ color: '#777', fontSize: '13px', lineHeight: 1.6, margin: '26px 0 0 0' }}>
          Tu es l&apos;artiste d&apos;un de ces titres et tu veux le retirer de cette page ? Écris à contact.spotlift@gmail.com.
        </p>
      </div>
    </main>
  );
}
