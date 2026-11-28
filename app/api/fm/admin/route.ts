import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireFmAdmin } from '@/lib/fm-admin';
import { isClean } from '@/lib/moderation';
import { todayParis } from '@/lib/release-plan';
import { FM_BUCKET, FM_COMPIL_BUCKET, FM_LIMITS, FM_VOICE_TYPES, fmScriptPrompt, fmShowLabel, nextFriday } from '@/lib/fm';
import { sendFmVideo } from '@/lib/emails';

// Page de sélection Spotlift FM (réservée à l'admin) :
// GET  : toutes les candidatures, avec des liens d'écoute valables 1 heure ;
// POST : actions sur une candidature (retenir, refuser, écrire la présentation, enregistrer la voix,
//        envoyer la vidéo à l'artiste). La vidéo elle-même est fabriquée par /api/fm/admin/render.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const SCRIPT_MAX = 400;

export async function GET(req: NextRequest) {
  const auth = await requireFmAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const { data, error } = await admin.from('fm_submissions')
    .select('id, artist_name, track_name, release_date, genre, description, city, spotify_url, excerpt_path, cover_path, voice_path, video_path, script, status, week, sent_at, created_at')
    .order('created_at', { ascending: false }).limit(150);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const paths = (data || []).flatMap(s => [s.excerpt_path, s.cover_path, s.voice_path, s.video_path].filter(Boolean) as string[]);
  const signed = paths.length ? (await admin.storage.from(FM_BUCKET).createSignedUrls(paths, 3600)).data || [] : [];
  const urlOf = new Map(signed.map(s => [s.path, s.signedUrl]));
  const submissions = (data || []).map(({ excerpt_path, cover_path, voice_path, video_path, ...s }) => ({
    ...s,
    excerpt_url: urlOf.get(excerpt_path) || null,
    cover_url: urlOf.get(cover_path) || null,
    voice_url: voice_path ? urlOf.get(voice_path) || null : null,
    video_url: video_path ? urlOf.get(video_path) || null : null,
  }));
  // Dernière compilation fabriquée pour chaque émission (fichiers nommés AAAA-MM-JJ-horodatage.mp4).
  const { data: files } = await admin.storage.from(FM_COMPIL_BUCKET).list('', { limit: 100, sortBy: { column: 'name', order: 'desc' } });
  const latest = new Map<string, string>();
  for (const f of files || []) { const w = f.name.slice(0, 10); if (/^\d{4}-\d{2}-\d{2}$/.test(w) && !latest.has(w)) latest.set(w, f.name); }
  const compSigned = latest.size ? (await admin.storage.from(FM_COMPIL_BUCKET).createSignedUrls([...latest.values()], 3600)).data || [] : [];
  const compilations = Object.fromEntries([...latest.entries()].map(([w, name]) => [w, compSigned.find(c => c.path === name)?.signedUrl || null]));

  return NextResponse.json({ submissions, compilations, nextShow: nextFriday(todayParis()) });
}

async function writeScript(id: string, showDate: string) {
  const { data: s } = await admin.from('fm_submissions')
    .select('artist_name, track_name, genre, city, description, release_date').eq('id', id).maybeSingle();
  if (!s) return { error: 'Candidature introuvable.' };
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-haiku-4-5', max_tokens: 300,
      messages: [{ role: 'user', content: fmScriptPrompt({ artist: s.artist_name, track: s.track_name, genre: s.genre, city: s.city, description: s.description, releaseDate: s.release_date, showDate }) }],
    }),
    signal: AbortSignal.timeout(25000),
  }).catch(() => null);
  if (!res || !res.ok) return { error: 'La rédaction n\'a pas abouti. Réessaie.' };
  const json = await res.json();
  const script = String(json.content?.[0]?.text || '').trim().replace(/^["«»\s]+|["«»\s]+$/g, '').slice(0, SCRIPT_MAX);
  if (!script || !isClean(script)) return { error: 'La rédaction n\'a pas abouti. Réessaie.' };
  await admin.from('fm_submissions').update({ script, updated_at: new Date().toISOString() }).eq('id', id);
  return { script };
}

export async function POST(req: NextRequest) {
  const auth = await requireFmAdmin(req);
  if (auth instanceof NextResponse) return auth;

  let body: { action?: string; id?: string; week?: string; script?: string; type?: string; size?: number; path?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Requête invalide' }, { status: 400 }); }
  const id = String(body.id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Candidature inconnue.' }, { status: 400 });
  const now = new Date().toISOString();

  switch (body.action) {
    case 'select': {
      const week = String(body.week || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) return NextResponse.json({ error: 'Date d\'émission invalide.' }, { status: 400 });
      const { error } = await admin.from('fm_submissions').update({ status: 'selected', week, updated_at: now }).eq('id', id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      // Première sélection : la présentation est rédigée tout de suite, Kevin n'a plus qu'à la relire.
      const { data: s } = await admin.from('fm_submissions').select('script').eq('id', id).maybeSingle();
      const result = s?.script ? { script: s.script } : await writeScript(id, week);
      return NextResponse.json({ success: true, ...result });
    }
    case 'decline':
    case 'unselect': {
      const status = body.action === 'decline' ? 'declined' : 'pending';
      const { error } = await admin.from('fm_submissions').update({ status, week: null, updated_at: now }).eq('id', id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }
    case 'script': {
      const { data: s } = await admin.from('fm_submissions').select('week').eq('id', id).maybeSingle();
      const result = await writeScript(id, s?.week || nextFriday(todayParis()));
      if ('error' in result) return NextResponse.json(result, { status: 502 });
      return NextResponse.json(result);
    }
    case 'saveScript': {
      const script = String(body.script || '').trim().slice(0, SCRIPT_MAX);
      if (!script) return NextResponse.json({ error: 'Le texte est vide.' }, { status: 400 });
      const { error } = await admin.from('fm_submissions').update({ script, updated_at: now }).eq('id', id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }
    case 'voiceUploadUrl': {
      const type = String(body.type || '').split(';')[0];
      const ext = FM_VOICE_TYPES[type];
      if (!ext) return NextResponse.json({ error: `Format d'enregistrement non pris en charge (${type || 'inconnu'}).` }, { status: 400 });
      if (typeof body.size !== 'number' || body.size <= 0 || body.size > FM_LIMITS.excerptMaxBytes) {
        return NextResponse.json({ error: 'Enregistrement trop long.' }, { status: 400 });
      }
      const path = `voices/${id}-${crypto.randomUUID()}.${ext}`;
      const { data, error } = await admin.storage.from(FM_BUCKET).createSignedUploadUrl(path);
      if (error || !data) return NextResponse.json({ error: 'Envoi impossible. Réessaie.' }, { status: 500 });
      return NextResponse.json({ path: data.path, token: data.token });
    }
    case 'saveVoice': {
      const path = String(body.path || '');
      if (!path.startsWith(`voices/${id}-`)) return NextResponse.json({ error: 'Fichier invalide.' }, { status: 400 });
      const { data: old } = await admin.from('fm_submissions').select('voice_path').eq('id', id).maybeSingle();
      const { error } = await admin.from('fm_submissions').update({ voice_path: path, updated_at: now }).eq('id', id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (old?.voice_path && old.voice_path !== path) await admin.storage.from(FM_BUCKET).remove([old.voice_path]);
      const { data: signed } = await admin.storage.from(FM_BUCKET).createSignedUrl(path, 3600);
      return NextResponse.json({ success: true, voice_url: signed?.signedUrl || null });
    }
    case 'deleteVoice': {
      const { data: cur } = await admin.from('fm_submissions').select('voice_path').eq('id', id).maybeSingle();
      const { error } = await admin.from('fm_submissions').update({ voice_path: null, updated_at: now }).eq('id', id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (cur?.voice_path) await admin.storage.from(FM_BUCKET).remove([cur.voice_path]);
      return NextResponse.json({ success: true });
    }
    case 'send': {
      const { data: s } = await admin.from('fm_submissions').select('user_id, track_name, week, video_path, status').eq('id', id).maybeSingle();
      if (!s?.video_path || !s.week || !['selected', 'published'].includes(s.status)) {
        return NextResponse.json({ error: 'Fabrique d\'abord la vidéo.' }, { status: 400 });
      }
      const { data: u } = await admin.auth.admin.getUserById(s.user_id);
      const email = u?.user?.email;
      if (!email) return NextResponse.json({ error: 'Cet artiste n\'a pas d\'adresse email.' }, { status: 400 });
      const name = (u?.user?.user_metadata?.full_name || u?.user?.user_metadata?.name || '') as string;
      // En préversion, le lien pointe vers la préversion (la page n'existe pas encore en ligne).
      const site = process.env.VERCEL_ENV === 'production' ? 'https://getspotlift.com' : req.nextUrl.origin;
      const ok = await sendFmVideo(email, name, s.track_name, fmShowLabel(s.week), `${site}/fm/${id}`);
      if (!ok) return NextResponse.json({ error: 'L\'email n\'est pas parti. Réessaie.' }, { status: 502 });
      const { error } = await admin.from('fm_submissions').update({ status: 'published', sent_at: now, updated_at: now }).eq('id', id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, sent_at: now });
    }
    default:
      return NextResponse.json({ error: 'Action inconnue.' }, { status: 400 });
  }
}
