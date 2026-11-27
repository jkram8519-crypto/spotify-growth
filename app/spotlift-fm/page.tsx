import type { Metadata } from 'next';
import Link from 'next/link';
import FmCta from './FmCta';

export const metadata: Metadata = {
  title: 'Spotlift FM : l\'émission des sorties indé francophones | Spotlift',
  description: 'Chaque semaine, J.K. RAM présente 5 à 8 nouveaux titres d\'artistes indépendants francophones. Propose ton titre gratuitement et reçois ta vidéo à partager.',
  alternates: { canonical: 'https://getspotlift.com/spotlift-fm' },
  openGraph: {
    title: 'Spotlift FM : l\'émission des sorties indé francophones',
    description: 'Propose ton titre gratuitement. Si tu es retenu, tu es présenté dans l\'émission et tu reçois ta vidéo à partager.',
    url: 'https://getspotlift.com/spotlift-fm',
    locale: 'fr_FR',
    siteName: 'Spotlift',
    type: 'website',
  },
};

const STEPS = [
  ['1', 'Tu proposes ton titre', 'Ton extrait de 30 secondes, ta pochette et deux phrases sur ton morceau. Ça prend 3 minutes, depuis ton compte Spotlift gratuit.'],
  ['2', 'J\'écoute toutes les candidatures', 'Chaque semaine, je choisis 5 à 8 titres sortis récemment ou qui sortent bientôt. J\'écoute tout moi-même, sans algorithme.'],
  ['3', 'Je te présente avec ma voix', 'Une présentation de quelques secondes, ton extrait et ta pochette : ton passage dans l\'émission devient une vidéo verticale de 30 secondes.'],
  ['4', 'Tu reçois ta vidéo à partager', 'Tu la reçois par email, prête pour TikTok, Instagram et YouTube Shorts. Ton titre passe aussi sur la radio SPOTLIFT FM du jeu PIX & BIT.'],
];

const FAQ = [
  ['C\'est vraiment gratuit ?', 'Oui. Proposer un titre et être présenté dans l\'émission ne coûte rien, et il n\'y a rien à acheter pour être retenu. Il faut juste un compte Spotlift, gratuit lui aussi.'],
  ['Quels titres peuvent être proposés ?', 'Les titres d\'artistes indépendants francophones, tous styles confondus, sortis il y a moins de 30 jours ou qui sortent dans les 2 prochains mois. Tu dois être l\'auteur du titre ou en détenir les droits.'],
  ['Est-ce que ça me garantit des écoutes ?', 'Non, et personne d\'honnête ne peut te le garantir. Spotlift FM te donne une vitrine et une vidéo à partager avec ton public. Nous ne vendons ni écoutes ni places en playlist.'],
  ['Comment se fait la sélection ?', 'J\'écoute chaque candidature. Je cherche des titres soignés et une variété de styles chaque semaine. Ne pas être retenu n\'est pas un avis sur ta musique : la place est limitée, et tu peux proposer ton titre suivant.'],
  ['Qui est derrière Spotlift FM ?', 'Moi, J.K. RAM, artiste électro indépendant et créateur de Spotlift, l\'outil qui aide les artistes à préparer leurs sorties.'],
];

export default function SpotliftFmPage() {
  return (
    <main style={{ background: '#000', color: '#fff', fontFamily: 'sans-serif', minHeight: '100vh', padding: '50px 20px' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <Link href="/" style={{ color: '#9B59B6', textDecoration: 'none', fontSize: '14px' }}>← Spotlift</Link>

        <p style={{ color: '#c38be0', fontWeight: 'bold', fontSize: '13px', letterSpacing: '1px', margin: '28px 0 8px 0' }}>📻 SPOTLIFT FM</p>
        <h1 style={{ fontSize: '36px', fontWeight: 'bold', margin: '0 0 14px 0', lineHeight: 1.2 }}>L&apos;émission des sorties indé francophones</h1>
        <p style={{ color: '#bbb', fontSize: '18px', lineHeight: 1.6, margin: '0 0 30px 0' }}>
          Chaque semaine, je présente 5 à 8 nouveaux titres d&apos;artistes indépendants. Si le tien est retenu, tu reçois une vidéo de ton passage, prête à partager sur tes réseaux. C&apos;est gratuit.
        </p>
        <FmCta />

        <h2 style={{ fontSize: '24px', margin: '56px 0 20px 0' }}>Comment ça marche</h2>
        <div style={{ display: 'grid', gap: '14px' }}>
          {STEPS.map(([n, title, text]) => (
            <div key={n} style={{ display: 'flex', gap: '16px', background: '#0d0020', border: '1px solid #2d1040', borderRadius: '16px', padding: '18px' }}>
              <span style={{ flexShrink: 0, width: '34px', height: '34px', borderRadius: '50%', background: '#9B59B6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>{n}</span>
              <div>
                <p style={{ margin: '0 0 6px 0', fontWeight: 'bold', fontSize: '16px' }}>{title}</p>
                <p style={{ margin: 0, color: '#bbb', lineHeight: 1.6, fontSize: '15px' }}>{text}</p>
              </div>
            </div>
          ))}
        </div>

        <h2 style={{ fontSize: '24px', margin: '56px 0 16px 0' }}>Ce que tu prépares</h2>
        <ul style={{ color: '#ccc', lineHeight: 1.9, fontSize: '15px', paddingLeft: '20px', margin: 0 }}>
          <li>Ton morceau : tu choisis directement sur le site le passage de 30 secondes (le refrain ou le drop). Seul cet extrait est envoyé.</li>
          <li>Ta pochette, carrée.</li>
          <li>Une ou deux phrases sur ton titre : je m&apos;en sers pour te présenter.</li>
        </ul>

        <h2 style={{ fontSize: '24px', margin: '56px 0 16px 0' }}>Questions fréquentes</h2>
        {FAQ.map(([q, a]) => (
          <div key={q} style={{ borderBottom: '1px solid #2d1040', padding: '16px 0' }}>
            <p style={{ margin: '0 0 6px 0', fontWeight: 'bold' }}>{q}</p>
            <p style={{ margin: 0, color: '#bbb', lineHeight: 1.6, fontSize: '15px' }}>{a}</p>
          </div>
        ))}

        <div style={{ margin: '50px 0 20px 0' }}>
          <FmCta />
        </div>
      </div>
    </main>
  );
}
