import { NextRequest, NextResponse } from 'next/server';
import { requirePlan } from '@/lib/require-plan';

// Comptes autorisés à gérer Spotlift FM (sélection des titres). Côté serveur uniquement.
const FM_ADMIN_IDS = (process.env.FM_ADMIN_IDS || 'a2b49326-e253-4e8e-b4f5-293e47d469c3')
  .split(',').map(s => s.trim()).filter(Boolean);

export async function requireFmAdmin(req: NextRequest): Promise<{ userId: string } | NextResponse> {
  const auth = await requirePlan(req, 'free');
  if (auth instanceof NextResponse) return auth;
  if (!FM_ADMIN_IDS.includes(auth.userId)) return NextResponse.json({ error: 'Accès réservé.' }, { status: 403 });
  return { userId: auth.userId };
}
