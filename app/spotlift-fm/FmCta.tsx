'use client';
import Link from 'next/link';

// Garde l'intention « Spotlift FM » pendant l'inscription : le tableau de bord s'ouvre ensuite sur la rubrique.
function remember() {
  try { localStorage.setItem('spotlift_next_section', 'fm'); } catch {}
}

export default function FmCta() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
      <Link href="/inscription?utm_source=spotlift-fm" onClick={remember}
        style={{ background: '#9B59B6', color: '#fff', padding: '16px 32px', borderRadius: '30px', fontWeight: 'bold', fontSize: '17px', textDecoration: 'none' }}>
        Proposer mon titre gratuitement
      </Link>
      <Link href="/dashboard?section=fm" onClick={remember} style={{ color: '#c38be0', fontSize: '14px' }}>
        J&apos;ai déjà un compte Spotlift
      </Link>
    </div>
  );
}
