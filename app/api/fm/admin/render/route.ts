import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireFmAdmin } from '@/lib/fm-admin';
import { FM_BUCKET } from '@/lib/fm';
import { renderFmVideo } from '@/lib/fm-video';

// Fabrique la vidéo d'un titre retenu et l'enregistre dans le stockage (réservé à l'admin).
// Le rendu prend de 30 s à 1 min 30 selon la longueur de la voix.
export const maxDuration = 300;

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const extOf = (p: string) => (p.split('.').pop() || 'bin').toLowerCase();

async function download(p: string) {
  const { data, error } = await admin.storage.from(FM_BUCKET).download(p);
  if (error || !data) throw new Error('Un fichier de la candidature est introuvable.');
  return { data: Buffer.from(await data.arrayBuffer()), ext: extOf(p) };
}

export async function POST(req: NextRequest) {
  const auth = await requireFmAdmin(req);
  if (auth instanceof NextResponse) return auth;

  let body: { id?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Requête invalide' }, { status: 400 }); }
  const id = String(body.id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Candidature inconnue.' }, { status: 400 });

  const { data: s } = await admin.from('fm_submissions')
    .select('artist_name, track_name, week, status, excerpt_path, cover_path, voice_path, video_path').eq('id', id).maybeSingle();
  if (!s) return NextResponse.json({ error: 'Candidature introuvable.' }, { status: 404 });
  if (!s.week || !['selected', 'published'].includes(s.status)) {
    return NextResponse.json({ error: 'Retiens d\'abord ce titre pour une émission.' }, { status: 400 });
  }

  const started = Date.now();
  try {
    const [excerpt, cover, voice] = await Promise.all([
      download(s.excerpt_path),
      download(s.cover_path),
      s.voice_path ? download(s.voice_path) : Promise.resolve(null),
    ]);
    const { video, seconds } = await renderFmVideo({ artist: s.artist_name, track: s.track_name, week: s.week, voice, excerpt, cover });

    // Nouveau nom à chaque rendu : l'ancien lien en cache ne montre jamais l'ancienne version.
    const path = `videos/${id}-${Date.now()}.mp4`;
    const { error: upErr } = await admin.storage.from(FM_BUCKET).upload(path, video, { contentType: 'video/mp4' });
    if (upErr) throw new Error(`Enregistrement de la vidéo impossible (${upErr.message}).`);
    await admin.from('fm_submissions').update({ video_path: path, updated_at: new Date().toISOString() }).eq('id', id);
    if (s.video_path && s.video_path !== path) await admin.storage.from(FM_BUCKET).remove([s.video_path]);

    const { data: signed } = await admin.storage.from(FM_BUCKET).createSignedUrl(path, 3600);
    console.log(`[fm-render] ${id} : ${seconds}s de vidéo, ${(video.length / 1e6).toFixed(1)} Mo, rendu en ${((Date.now() - started) / 1000).toFixed(1)}s`);
    return NextResponse.json({ success: true, video_url: signed?.signedUrl || null, seconds, withVoice: !!voice });
  } catch (e) {
    console.error('[fm-render] échec', id, e);
    const msg = e instanceof Error && !/ffmpeg|Command failed/i.test(e.message) ? e.message : 'La fabrication de la vidéo a échoué. Réessaie.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
