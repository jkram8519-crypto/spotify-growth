import type { Metadata } from 'next';
import './globals.css';
import Script from 'next/dist/client/script';
import TrackSource from './components/TrackSource';

export const metadata: Metadata = {
  verification: { google: ['w17B4UcOtxx0p-Ii0l56PIKEtxE1zQB9m0V-_lKToD8', 'jZLMRXvHcvLK1wqAvtYJdf-Q4O0P3-b7X_3a5s8dO3E', 'zV9gBgseiPFnk20Gu70XCFt0CsGQ5W7PA-u0vFS2Dp8'] },
  title: 'Spotlift — L\'outil IA pour artistes indépendants',
  manifest: '/manifest.json',
  description: 'Ton plan de sortie daté, des rappels par email et le contenu prêt à chaque étape : pitch Spotify, posts, idées de vidéos. Pour les artistes indépendants, en français.',
  keywords: 'Spotify, artiste indépendant, pitch generator, playlist, music marketing, IA, croissance Spotify, curateur playlist, promotion musicale, pitch Spotify gratuit, outil musique IA, manager musical IA, analytics Spotify, growth score Spotify, viral TikTok musique, beatmaker, producteur indépendant, sortie musicale, streaming musique',
  authors: [{ name: 'Spotlift' }],
  openGraph: {
    title: 'Spotlift — L\'outil IA pour artistes indépendants',
    description: 'Génère des pitches Spotify pro en 10 secondes, suis ton plan de sortie personnalisé et analyse tes performances.',
    url: 'https://getspotlift.com',
    siteName: 'Spotlift',
    images: [
      {
        url: 'https://getspotlift.com/spotlift-icon.svg',
        width: 400,
        height: 400,
        alt: 'Spotlift Logo',
      },
    ],
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Spotlift — L\'outil IA pour artistes indépendants',
    description: 'Génère des pitches Spotify pro en 10 secondes grâce à l\'IA.',
    images: ['https://getspotlift.com/spotlift-icon.svg'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport = {
  themeColor: '#9B59B6',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <Script
        async
        src="https://www.googletagmanager.com/gtag/js?id=AW-18217088729"
        strategy="afterInteractive"
      />
      <Script id="google-ads" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'AW-18217088729');
          gtag('config', 'G-QJ3R4P3EWZ');
        `}
      </Script>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              const theme = localStorage.getItem('theme');
              if (theme) {
                document.body.classList.add(theme);
              } else {
                document.body.classList.add('light-theme');
              }
            `,
          }}
        />
        <TrackSource />
        {children}
      </body>
    </html>
  );
}
