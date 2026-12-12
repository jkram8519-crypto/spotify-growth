// Spotlift FM : l'émission hebdomadaire des sorties indé francophones.
// Les artistes proposent un titre (extrait + pochette), Kevin choisit les titres de la semaine,
// enregistre la présentation avec sa voix, et chaque artiste retenu reçoit sa vidéo à partager.

// Le jeu de J.K. RAM, dont la radio SPOTLIFT FM diffuse les titres retenus (ajoutés à la main par Kevin).
export const PIX_BIT_URL = 'https://jkram.itch.io/pix-bit-neon-bay';

export const FM_BUCKET = 'fm';
// Compilations de la semaine (plus lourdes que la limite du bucket des candidatures).
export const FM_COMPIL_BUCKET = 'fm-compilations';

export const FM_LIMITS = {
  descriptionMin: 20,
  descriptionMax: 300,
  // On accepte un titre sorti il y a 30 jours au plus, ou qui sort dans les 60 jours.
  pastDays: 30,
  futureDays: 60,
  activeMax: 2, // candidatures en attente ou retenues en même temps
  excerptMaxBytes: 10 * 1024 * 1024,
  coverMaxBytes: 8 * 1024 * 1024,
  excerptMinSeconds: 10,
  excerptMaxSeconds: 45,
  coverMinPx: 640,
};

export const FM_EXCERPT_TYPES: Record<string, string> = {
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav',
  'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac',
};
export const FM_COVER_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export type FmStatus = 'pending' | 'selected' | 'published' | 'declined';

export const FM_STATUS_LABELS: Record<FmStatus, string> = {
  pending: 'En attente de sélection',
  selected: 'Retenu pour l\'émission',
  published: 'Retenu, ta vidéo est prête',
  declined: 'Pas retenu cette fois',
};

export const SPOTIFY_URL_RE = /^https:\/\/open\.spotify\.com\/(intl-[a-z]{2}\/)?(track|album)\/[A-Za-z0-9]{10,30}(\?.*)?$/;

export const FM_VOICE_TYPES: Record<string, string> = {
  'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac',
};

// Vendredi de l'émission : aujourd'hui si on est vendredi, sinon le prochain vendredi (dates AAAA-MM-JJ).
export function nextFriday(todayIso: string): string {
  const d = new Date(todayIso + 'T12:00:00Z');
  const delta = (5 - d.getUTCDay() + 7) % 7;
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

// « vendredi 4 décembre » : libellé d'une émission, pour la vidéo, l'email et la page de l'artiste.
export function fmShowLabel(week: string): string {
  return new Date(week + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

// Durée de chaque titre dans la compilation de la semaine : l'ensemble tient en moins de 2 minutes.
export function fmClipSeconds(count: number): number {
  return Math.max(10, Math.min(20, Math.floor(96 / Math.max(1, count))));
}

export function fmScriptPrompt(s: { artist: string; track: string; genre: string | null; city: string | null; description: string; releaseDate: string; showDate: string }): string {
  const when = s.releaseDate > s.showDate ? `Le titre sort le ${s.releaseDate} (après l'émission du ${s.showDate}).`
    : s.releaseDate === s.showDate ? `Le titre sort le jour même de l'émission (${s.showDate}).`
    : `Le titre est sorti le ${s.releaseDate}, l'émission est le ${s.showDate}.`;
  return `Tu écris la présentation radio que J.K. RAM, animateur de l'émission Spotlift FM, va lire à voix haute avant de diffuser un extrait.

Artiste : ${s.artist}
Titre : « ${s.track} »
Genre : ${s.genre || 'non précisé'}
Ville ou région : ${s.city || 'non précisée'}
${when}
Ce que l'artiste dit de son titre : « ${s.description} »

Écris UNE présentation de 25 à 40 mots (8 à 12 secondes à l'oral) :
- Elle commence par « Ici J.K. RAM sur Spotlift FM. » (ou une variante très proche).
- Elle nomme l'artiste et le titre, donne l'ambiance en quelques mots, et la ville seulement si elle est connue.
- Elle finit par une phrase qui lance l'extrait (ex. « Écoute ça. »), en tenant compte de la date de sortie.
- Ton chaleureux et énergique, phrases courtes, faciles à dire à voix haute, tutoiement de l'auditeur.
- N'invente aucun fait (pas de chiffres, de collaborations, de récompenses). Pas d'emoji, pas de guillemets autour du texte, pas d'anglicismes inutiles.
Réponds uniquement avec le texte à lire.`;
}

// Légende du clip publié sur les comptes Spotlift / J.K. RAM (un clip par jour), avec le lien vers la page Écouter.
const GENRE_TAGS: Record<string, string> = {
  'Électro / EDM': '#electro', 'Rap / Hip-hop': '#rapfr', 'Pop': '#popfrancaise', 'R&B / Soul': '#rnbfr', 'Rock': '#rockfr',
  'Afro': '#afro', 'Lo-fi / Chill': '#lofi', 'Chanson française': '#chansonfrancaise', 'Reggae / Dancehall': '#reggae',
  'Métal': '#metal', 'Jazz': '#jazz',
};

export function fmSocialCaption(s: { artist: string; track: string; genre: string | null; week: string }): string {
  const tags = ['#SpotliftFM', '#musiqueindependante', '#nouveautemusicale', GENRE_TAGS[s.genre || ''] || ''].filter(Boolean).join(' ');
  return [
    `📻 Spotlift FM · sélection du ${fmShowLabel(s.week)}`,
    `« ${s.track} » de ${s.artist}`,
    'Choisi à la main, sans algorithme. Tous les styles sont les bienvenus.',
    '🎧 Toute la sélection à écouter : getspotlift.com/ecouter (lien en bio)',
    tags,
  ].join('\n');
}
