import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requirePlan } from '@/lib/require-plan';
import { isClean } from '@/lib/moderation';
import { GENRES, addDays, todayParis } from '@/lib/release-plan';
import { FM_BUCKET, FM_LIMITS, SPOTIFY_URL_RE } from '@/lib/fm';
import { sendFmAdminNotice, sendFmReceived } from '@/lib/emails';

// Candidatures à Spotlift FM : liste des candidatures du compte (GET) et nouvelle candidature (POST).

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

async function fileExists(path: string) {
  const slash = path.lastIndexOf('/');
  const { data } = await admin.storage.from(FM_BUCKET).list(path.slice(0, slash), { search: path.slice(slash + 1), limit: 1 });
  return !!data && data.some(f => f.name === path.slice(slash + 1));
}

export async function GET(req: NextRequest) {
  const auth = await requirePlan(req, 'free');
  if (auth instanceof NextResponse) return auth;
  const { data } = await admin.from('fm_submissions')
    .select('id, artist_name, track_name, release_date, status, week, created_at')
    .eq('user_id', auth.userId).order('created_at', { ascending: false }).limit(20);
  const { data: plan } = await admin.from('release_plans')
    .select('id, track_name, release_date, artist_name, answers')
    .eq('user_id', auth.userId).eq('selected', true).maybeSingle();
  return NextResponse.json({ submissions: data || [], plan: plan || null, today: todayParis() });
}

export async function POST(req: NextRequest) {
  const auth = await requirePlan(req, 'free');
  if (auth instanceof NextResponse) return auth;

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Requête invalide' }, { status: 400 }); }

  const artist = clean(body.artistName, 60);
  const track = clean(body.trackName, 80);
  const description = clean(body.description, FM_LIMITS.descriptionMax);
  const city = clean(body.city, 40);
  const genre = clean(body.genre, 40);
  const spotifyUrl = clean(body.spotifyUrl, 200);
  const releaseDate = clean(body.releaseDate, 10);
  const excerptPath = clean(body.excerptPath, 200);
  const coverPath = clean(body.coverPath, 200);

  if (artist.length < 2) return NextResponse.json({ error: 'Indique ton nom d\'artiste.' }, { status: 400 });
  if (track.length < 2) return NextResponse.json({ error: 'Indique le titre du morceau.' }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) return NextResponse.json({ error: 'Indique la date de sortie.' }, { status: 400 });
  const today = todayParis();
  if (releaseDate < addDays(today, -FM_LIMITS.pastDays) || releaseDate > addDays(today, FM_LIMITS.futureDays)) {
    return NextResponse.json({ error: `Spotlift FM présente les titres sortis il y a moins de ${FM_LIMITS.pastDays} jours ou qui sortent dans les ${FM_LIMITS.futureDays} prochains jours.` }, { status: 400 });
  }
  if (genre && !GENRES.includes(genre)) return NextResponse.json({ error: 'Choisis un genre dans la liste.' }, { status: 400 });
  if (description.length < FM_LIMITS.descriptionMin) {
    return NextResponse.json({ error: 'Décris ton titre en une ou deux phrases (20 caractères minimum).' }, { status: 400 });
  }
  if (spotifyUrl && !SPOTIFY_URL_RE.test(spotifyUrl)) {
    return NextResponse.json({ error: 'Le lien Spotify doit commencer par https://open.spotify.com/track/… (ou laisse vide si le titre n\'est pas encore sorti).' }, { status: 400 });
  }
  if (body.rightsOk !== true) {
    return NextResponse.json({ error: 'Confirme que tu détiens les droits sur ce titre et que tu autorises sa diffusion.' }, { status: 400 });
  }
  for (const t of [artist, track, description, city]) {
    if (t && !isClean(t)) return NextResponse.json({ error: 'Ta candidature contient des propos inappropriés.' }, { status: 400 });
  }
  const prefix = `${auth.userId}/`;
  if (!excerptPath.startsWith(prefix) || !coverPath.startsWith(prefix)) {
    return NextResponse.json({ error: 'Ajoute ton extrait audio et ta pochette.' }, { status: 400 });
  }
  if (!(await fileExists(excerptPath)) || !(await fileExists(coverPath))) {
    return NextResponse.json({ error: 'L\'envoi d\'un fichier n\'a pas abouti. Ajoute-le à nouveau.' }, { status: 400 });
  }

  const { data: existing } = await admin.from('fm_submissions')
    .select('track_name, status').eq('user_id', auth.userId).in('status', ['pending', 'selected', 'published']);
  if ((existing || []).some(s => s.track_name.toLowerCase() === track.toLowerCase())) {
    return NextResponse.json({ error: 'Tu as déjà proposé ce titre à Spotlift FM.' }, { status: 400 });
  }
  if ((existing || []).filter(s => s.status !== 'published').length >= FM_LIMITS.activeMax) {
    return NextResponse.json({ error: `Tu as déjà ${FM_LIMITS.activeMax} titres en attente. Attends la prochaine émission pour en proposer un autre.` }, { status: 400 });
  }

  const { data: plan } = await admin.from('release_plans').select('id')
    .eq('user_id', auth.userId).eq('selected', true).maybeSingle();

  const { error } = await admin.from('fm_submissions').insert({
    user_id: auth.userId,
    plan_id: plan?.id || null,
    artist_name: artist,
    track_name: track,
    release_date: releaseDate,
    genre: genre || null,
    description,
    city: city || null,
    spotify_url: spotifyUrl || null,
    excerpt_path: excerptPath,
    cover_path: coverPath,
    rights_ok: true,
  });
  if (error) {
    console.error('fm insert', error.message);
    return NextResponse.json({ error: 'Enregistrement impossible. Réessaie.' }, { status: 500 });
  }

  try { await admin.from('events').insert({ user_id: auth.userId, name: 'fm_submitted', meta: { genre } }); } catch {}
  const { data: u } = await admin.auth.admin.getUserById(auth.userId);
  const email = u?.user?.email;
  const name = (u?.user?.user_metadata?.full_name || u?.user?.user_metadata?.name || '') as string;
  if (email) await sendFmReceived(email, name, track);
  await sendFmAdminNotice(artist, track, releaseDate, genre, description);

  return NextResponse.json({ success: true });
}
