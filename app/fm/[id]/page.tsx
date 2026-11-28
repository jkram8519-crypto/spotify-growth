import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { FM_BUCKET, PIX_BIT_URL, fmShowLabel } from '@/lib/fm';
import CopyCaption from '@/app/components/CopyCaption';

// Page de l'artiste retenu dans Spotlift FM : sa vidéo à regarder, télécharger et publier.
// Non indexée ; le lien n'est envoyé qu'à l'artiste, par email.

export const metadata: Metadata = {
  title: 'Ta vidéo Spotlift FM | Spotlift',
  robots: { index: false, follow: false },
};

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'titre';

export default async function FmVideoPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: s } = await admin.from('fm_submissions')
    .select('artist_name, track_name, week, spotify_url, video_path, status').eq('id', id).maybeSingle();
  if (!s || s.status !== 'published' || !s.video_path || !s.week) notFound();

  const file = `spotlift-fm-${slug(s.artist_name)}-${slug(s.track_name)}.mp4`;
  const [watch, dl] = await Promise.all([
    admin.storage.from(FM_BUCKET).createSignedUrl(s.video_path, 6 * 3600),
    admin.storage.from(FM_BUCKET).createSignedUrl(s.video_path, 6 * 3600, { download: file }),
  ]);
  if (!watch.data?.signedUrl) notFound();

  const show = fmShowLabel(s.week);
  const caption = [
    `📻 « ${s.track_name} » est dans la sélection Spotlift FM du ${show} !`,
    'Présenté par J.K. RAM.',
    s.spotify_url ? `🎧 ${s.spotify_url}` : '🎧 Dispo sur Spotify',
    '#SpotliftFM #musiqueindependante #nouveautemusicale',
  ].join('\n');

  const card = { background: '#0d0020', border: '1px solid #2d1040', borderRadius: '18px', padding: '20px', marginBottom: '18px' };

  return (
    <main style={{ background: '#000', color: '#fff', fontFamily: 'sans-serif', minHeight: '100vh', padding: '36px 18px 70px' }}>
      <div style={{ maxWidth: '560px', margin: '0 auto' }}>
        <Link href="/" style={{ color: '#9B59B6', textDecoration: 'none', fontWeight: 'bold', fontSize: '14px' }}>Spotlift</Link>

        <p style={{ color: '#ff4fd8', fontWeight: 'bold', fontSize: '13px', letterSpacing: '0.08em', margin: '26px 0 8px 0' }}>📻 SPOTLIFT FM · {show.toUpperCase()}</p>
        <h1 style={{ fontSize: '30px', margin: '0 0 6px 0', lineHeight: 1.2 }}>« {s.track_name} » est dans la sélection</h1>
        <p style={{ color: '#ccc', margin: '0 0 22px 0', lineHeight: 1.6 }}>
          Bravo {s.artist_name}. Voici ta vidéo : ma présentation, ton extrait et ta pochette, au format vertical.
        </p>

        <video controls playsInline preload="metadata" src={watch.data.signedUrl}
          style={{ width: '100%', maxWidth: '360px', aspectRatio: '9 / 16', display: 'block', margin: '0 auto 16px', borderRadius: '16px', background: '#12001f' }} />
        <div style={{ textAlign: 'center', marginBottom: '26px' }}>
          <a href={dl.data?.signedUrl || watch.data.signedUrl} download={file}
            style={{ background: '#1DB954', color: '#000', padding: '14px 28px', borderRadius: '30px', textDecoration: 'none', fontWeight: 'bold', display: 'inline-block' }}>
            ⬇️ Télécharger la vidéo
          </a>
        </div>

        <div style={card}>
          <p style={{ margin: '0 0 10px 0', fontWeight: 'bold' }}>Texte de publication</p>
          <CopyCaption text={caption} />
        </div>

        <div style={card}>
          <p style={{ margin: '0 0 10px 0', fontWeight: 'bold' }}>Pour qu&apos;elle tourne</p>
          <ul style={{ margin: 0, paddingLeft: '20px', color: '#ccc', lineHeight: 1.7 }}>
            <li>Poste-la en Reel, sur TikTok ou en Short : elle est déjà au bon format, avec le son.</li>
            <li>Le bon jour : le {show}, jour de la sélection.</li>
            <li>Mets le lien Spotify dans ta bio, ou en story avec un sticker lien.</li>
          </ul>
        </div>

        <div style={card}>
          <p style={{ margin: '0 0 10px 0', fontWeight: 'bold' }}>🎮 Bonus : la radio du jeu PIX &amp; BIT</p>
          <p style={{ margin: '0 0 12px 0', color: '#ccc', lineHeight: 1.6 }}>
            Ton titre peut passer sur la radio SPOTLIFT FM de mon jeu PIX &amp; BIT : Neon Bay. Si ça te dit, réponds à l&apos;email de ta sélection
            (ou écris à contact.spotlift@gmail.com) avec ton morceau complet en MP3 ou WAV : je l&apos;ajoute à la prochaine mise à jour du jeu.
          </p>
          <a href={PIX_BIT_URL} target="_blank" rel="noopener noreferrer"
            style={{ color: '#fff', border: '1px solid #9B59B6', borderRadius: '20px', padding: '8px 16px', textDecoration: 'none', fontSize: '14px', display: 'inline-block' }}>
            Voir le jeu →
          </a>
        </div>

        <p style={{ color: '#888', fontSize: '13px', lineHeight: 1.6, margin: '0 0 26px 0' }}>
          Tu veux retirer cette vidéo ou ton extrait ? Écris à contact.spotlift@gmail.com, je m&apos;en occupe.
        </p>

        <div style={{ background: 'linear-gradient(135deg,#6C3483,#9B59B6)', padding: '24px', borderRadius: '20px', textAlign: 'center' }}>
          <h2 style={{ fontSize: '20px', margin: '0 0 10px 0' }}>Ton prochain titre ?</h2>
          <p style={{ margin: '0 0 16px 0', lineHeight: 1.6, opacity: 0.95 }}>Tu pourras le proposer à Spotlift FM dès sa sortie.</p>
          <Link href="/spotlift-fm" style={{ background: '#fff', color: '#6C3483', padding: '12px 26px', borderRadius: '30px', textDecoration: 'none', fontWeight: 'bold', display: 'inline-block' }}>
            Voir Spotlift FM →
          </Link>
        </div>
      </div>
    </main>
  );
}
