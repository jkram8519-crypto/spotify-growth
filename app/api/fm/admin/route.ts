import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireFmAdmin } from '@/lib/fm-admin';
import { FM_BUCKET } from '@/lib/fm';

// Liste des candidatures Spotlift FM pour la page de sélection (réservée à l'admin).
// Les fichiers sont privés : on renvoie des liens d'écoute valables 1 heure.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function GET(req: NextRequest) {
  const auth = await requireFmAdmin(req);
  if (auth instanceof NextResponse) return auth;

  const { data, error } = await admin.from('fm_submissions')
    .select('id, artist_name, track_name, release_date, genre, description, city, spotify_url, excerpt_path, cover_path, status, week, created_at')
    .order('created_at', { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const paths = (data || []).flatMap(s => [s.excerpt_path, s.cover_path]);
  const signed = paths.length ? (await admin.storage.from(FM_BUCKET).createSignedUrls(paths, 3600)).data || [] : [];
  const urlOf = new Map(signed.map(s => [s.path, s.signedUrl]));
  const submissions = (data || []).map(({ excerpt_path, cover_path, ...s }) => ({
    ...s,
    excerpt_url: urlOf.get(excerpt_path) || null,
    cover_url: urlOf.get(cover_path) || null,
  }));
  return NextResponse.json({ submissions });
}
