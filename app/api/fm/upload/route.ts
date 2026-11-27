import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requirePlan } from '@/lib/require-plan';
import { FM_BUCKET, FM_COVER_TYPES, FM_EXCERPT_TYPES, FM_LIMITS } from '@/lib/fm';

// Donne une URL d'envoi signée pour l'extrait audio ou la pochette d'une candidature Spotlift FM.
// Le fichier part directement du navigateur vers le stockage privé, rangé sous l'identifiant du compte.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export async function POST(req: NextRequest) {
  const auth = await requirePlan(req, 'free');
  if (auth instanceof NextResponse) return auth;

  let body: { kind?: string; type?: string; size?: number };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Requête invalide' }, { status: 400 }); }

  const kind = body.kind === 'cover' ? 'cover' : body.kind === 'excerpt' ? 'excerpt' : null;
  if (!kind) return NextResponse.json({ error: 'Type de fichier inconnu.' }, { status: 400 });
  const types = kind === 'cover' ? FM_COVER_TYPES : FM_EXCERPT_TYPES;
  const ext = types[String(body.type || '')];
  if (!ext) {
    return NextResponse.json({ error: kind === 'cover' ? 'La pochette doit être un JPG, PNG ou WebP.' : 'L\'extrait doit être un MP3, WAV ou M4A.' }, { status: 400 });
  }
  const max = kind === 'cover' ? FM_LIMITS.coverMaxBytes : FM_LIMITS.excerptMaxBytes;
  if (typeof body.size !== 'number' || body.size <= 0 || body.size > max) {
    return NextResponse.json({ error: `Fichier trop lourd (${Math.round(max / 1024 / 1024)} Mo maximum).` }, { status: 400 });
  }

  const path = `${auth.userId}/${kind}-${crypto.randomUUID()}.${ext}`;
  const { data, error } = await admin.storage.from(FM_BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error('fm upload url', error?.message);
    return NextResponse.json({ error: 'Envoi impossible pour le moment. Réessaie.' }, { status: 500 });
  }
  return NextResponse.json({ path: data.path, token: data.token });
}
