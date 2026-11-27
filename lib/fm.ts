// Spotlift FM : l'émission hebdomadaire des sorties indé francophones.
// Les artistes proposent un titre (extrait + pochette), Kevin choisit les titres de la semaine,
// enregistre la présentation avec sa voix, et chaque artiste retenu reçoit sa vidéo à partager.

export const FM_BUCKET = 'fm';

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
  published: 'Diffusé dans l\'émission',
  declined: 'Pas retenu cette fois',
};

export const SPOTIFY_URL_RE = /^https:\/\/open\.spotify\.com\/(intl-[a-z]{2}\/)?(track|album)\/[A-Za-z0-9]{10,30}(\?.*)?$/;
