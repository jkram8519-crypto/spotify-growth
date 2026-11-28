import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireFmAdmin } from '@/lib/fm-admin';
import { FM_BUCKET, FM_COMPIL_BUCKET } from '@/lib/fm';
import { renderFmCompilation } from '@/lib/fm-video';

// Fabrique la compilation de la semaine (réservé à l'admin) : tous les titres retenus pour une émission,
// un court passage de chacun, avec une ouverture et une fin Spotlift FM. Le rendu prend 1 à 3 minutes.
export const maxDuration = 300;

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const extOf = (p: string) => (p.split('.').pop() || 'bin').toLowerCase();

async function download(p: string) {
  const { data, error } = await admin.storage.from(FM_BUCKET).download(p);
  if (error || !data) throw new Error('Un fichier d\'une candidature est introuvable.');
  return { data: Buffer.from(await data.arrayBuffer()), ext: extOf(p) };
}

export async function POST(req: NextRequest) {
  const auth = await requireFmAdmin(req);
  if (auth instanceof NextResponse) return auth;

  let body: { week?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Requête invalide' }, { status: 400 }); }
  const week = String(body.week || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) return NextResponse.json({ error: 'Date d\'émission invalide.' }, { status: 400 });

  const { data: subs, error } = await admin.from('fm_submissions')
    .select('artist_name, track_name, excerpt_path, cover_path')
    .eq('week', week).in('status', ['selected', 'published']).order('created_at', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!subs?.length) return NextResponse.json({ error: 'Aucun titre retenu pour cette émission.' }, { status: 400 });

  const started = Date.now();
  try {
    const items = await Promise.all(subs.map(async s => ({
      artist: s.artist_name, track: s.track_name,
      excerpt: await download(s.excerpt_path), cover: await download(s.cover_path),
    })));
    const { video, seconds, clipSeconds } = await renderFmCompilation(week, items);

    // Un nom par rendu (l'ancien lien en cache ne montre jamais l'ancienne version), l'ancien fichier est supprimé.
    const path = `${week}-${Date.now()}.mp4`;
    const { error: upErr } = await admin.storage.from(FM_COMPIL_BUCKET).upload(path, video, { contentType: 'video/mp4' });
    if (upErr) throw new Error(`Enregistrement de la compilation impossible (${upErr.message}).`);
    const { data: old } = await admin.storage.from(FM_COMPIL_BUCKET).list('', { search: week, limit: 50 });
    const stale = (old || []).map(o => o.name).filter(n => n.startsWith(`${week}-`) && n !== path);
    if (stale.length) await admin.storage.from(FM_COMPIL_BUCKET).remove(stale);

    const { data: signed } = await admin.storage.from(FM_COMPIL_BUCKET).createSignedUrl(path, 3600);
    console.log(`[fm-compile] ${week} : ${items.length} titres, ${seconds}s, ${(video.length / 1e6).toFixed(1)} Mo, rendu en ${((Date.now() - started) / 1000).toFixed(1)}s`);
    return NextResponse.json({ success: true, url: signed?.signedUrl || null, seconds, clipSeconds, count: items.length });
  } catch (e) {
    console.error('[fm-compile] échec', week, e);
    const msg = e instanceof Error && !/ffmpeg|Command failed/i.test(e.message) ? e.message : 'La fabrication de la compilation a échoué. Réessaie.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
