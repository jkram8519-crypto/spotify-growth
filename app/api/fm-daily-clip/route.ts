import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { FM_BUCKET, fmSocialCaption } from '@/lib/fm';
import { sendFmDailyClip } from '@/lib/emails';
import { addDays, todayParis } from '@/lib/release-plan';

// Cron quotidien : envoie à l'admin UN clip Spotlift FM à poster sur les réseaux, avec sa légende
// (lien vers getspotlift.com/ecouter). Les clips partent du plus ancien au plus récent ; un clip déjà
// envoyé est noté dans `events` (fm_clip_queued) et n'est plus reproposé. Rien n'est envoyé s'il n'y en a pas.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'titre';

export async function GET(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }
  const today = todayParis();

  const { data: done } = await admin.from('events').select('meta, created_at').eq('name', 'fm_clip_queued')
    .gte('created_at', addDays(today, -120)).limit(1000);
  const queued = new Set((done || []).map(e => (e.meta as Record<string, string> | null)?.sub).filter(Boolean));
  if ((done || []).some(e => String(e.created_at).slice(0, 10) === today)) {
    return NextResponse.json({ success: true, sent: 0, reason: 'déjà envoyé aujourd\'hui' });
  }

  const { data: subs, error } = await admin.from('fm_submissions')
    .select('id, artist_name, track_name, genre, week, video_path')
    .eq('status', 'published').not('video_path', 'is', null).not('week', 'is', null)
    .gte('week', addDays(today, -60)).lte('week', today)
    .order('week', { ascending: true }).order('created_at', { ascending: true }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const waiting = (subs || []).filter(s => !queued.has(s.id));
  const next = waiting[0];
  if (!next) return NextResponse.json({ success: true, sent: 0, reason: 'aucun clip en attente' });

  const file = `spotlift-fm-${slug(next.artist_name)}-${slug(next.track_name)}.mp4`;
  const { data: signed } = await admin.storage.from(FM_BUCKET).createSignedUrl(next.video_path!, 7 * 24 * 3600, { download: file });
  if (!signed?.signedUrl) return NextResponse.json({ error: 'Lien de la vidéo impossible à créer.' }, { status: 500 });

  const caption = fmSocialCaption({ artist: next.artist_name, track: next.track_name, genre: next.genre, week: next.week! });
  const ok = await sendFmDailyClip(next.artist_name, next.track_name, caption, signed.signedUrl, waiting.length - 1);
  if (!ok) return NextResponse.json({ error: 'Envoi de l\'email impossible.' }, { status: 500 });

  await admin.from('events').insert({ user_id: null, name: 'fm_clip_queued', meta: { sub: next.id, week: next.week } });
  return NextResponse.json({ success: true, sent: 1, left: waiting.length - 1 });
}
