'use client';
import SpotliftLogo3D from './components/SpotliftLogo3D';
import { useState, useEffect } from 'react';

function EmailCapture() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.includes('@')) return;
    setLoading(true);
    await fetch('/api/capture-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    setSent(true);
    setLoading(false);
  };

  return (
    <section style={{padding:'60px 40px',background:'#0d0020',textAlign:'center'}}>
      <h2 style={{fontSize:'28px',fontWeight:'bold',marginBottom:'10px'}}>
        🎵 3 conseils gratuits pour percer sur Spotify
      </h2>
      <p style={{color:'#aaa',marginBottom:'30px',fontSize:'16px'}}>
        Reçois nos meilleures stratégies directement dans ta boîte mail
      </p>
      {sent ? (
        <div style={{background:'#1a0030',padding:'20px',borderRadius:'15px',border:'1px solid #1DB954',display:'inline-block'}}>
          <p style={{color:'#1DB954',fontWeight:'bold',fontSize:'18px',margin:0}}>
            ✅ Merci ! Vérifie ta boîte mail 🎵
          </p>
        </div>
      ) : (
        <div style={{display:'flex',gap:'10px',justifyContent:'center',flexWrap:'wrap',maxWidth:'500px',margin:'0 auto'}}>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="ton@email.com"
            style={{flex:1,minWidth:'200px',background:'#1a0030',border:'1px solid #2d1040',borderRadius:'10px',padding:'14px',color:'#fff',fontSize:'15px'}}
          />
          <button onClick={submit} disabled={loading}
            style={{background:'#9B59B6',color:'#fff',padding:'14px 25px',borderRadius:'10px',border:'none',cursor:'pointer',fontWeight:'bold',fontSize:'15px',whiteSpace:'nowrap'}}>
            {loading ? '...' : 'Recevoir les conseils →'}
          </button>
        </div>
      )}
      <p style={{color:'#555',fontSize:'12px',marginTop:'15px'}}>
        Pas de spam. Désabonnement en 1 clic.
      </p>
    </section>
  );
}

export default function LandingPage() {
  const [lang, setLang] = useState<'fr'|'en'>('fr');
 useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      localStorage.setItem('signupSource', ref);
    }
  }, []);
  const t = {
    fr: {
      badge: "L'outil IA pour artistes indépendants",
      title1: "Ta croissance",
      title2: "Spotify stagne ?",
      subtitle: "Réponds à six questions et reçois le plan daté de ta prochaine sortie, étape par étape. Gratuit, sauvegardé, avec des rappels par email.",
      cta1: "Essayer Gratuitement",
      cta2: "Voir comment ça marche",
      trust1: "Plan de sortie gratuit",
      trust2: "Sans carte bancaire",
      trust3: "Sans engagement",
    },
    en: {
      badge: "The AI tool for independent artists",
      title1: "Grow your",
      title2: "Spotify presence",
      subtitle: "AI Pitches, Release Manager, Analytics and more. Save time on marketing tasks and focus on your music.",
      cta1: "Try for Free",
      cta2: "See how it works",
      trust1: "Free release plan",
      trust2: "No card required",
      trust3: "No commitment",
    }
  };

  return (
    <main style={{background:'#0a0015',color:'#fff',fontFamily:'sans-serif',margin:0,padding:0,overflowX:'hidden'}}>

      <nav style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'15px 20px',borderBottom:'1px solid #222',position:'sticky',top:0,background:'#000',zIndex:100}}>
        <a href="/" style={{display:'flex',alignItems:'center',gap:'10px',textDecoration:'none'}}>
          <SpotliftLogo3D size={40} parallax={false} className="" style={{}} />
          <span style={{fontSize:'16px',fontWeight:'bold',color:'#9B59B6'}}>Spotlift</span>
        </a>
        <div style={{display:'flex',gap:'10px',alignItems:'center'}}>
          <a className="nav-extra" href="/blog" style={{color:'#aaa',textDecoration:'none'}}>Blog</a>
          <a className="nav-extra" href="/quiz" style={{color:'#aaa',textDecoration:'none'}}>Quiz</a>
          <a href="/faq" style={{color:'#aaa',textDecoration:'none',fontSize:'14px',display:'none'}} className="desktop-nav">FAQ</a>
          <button onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} style={{background:'#1a0030',color:'#9B59B6',border:'1px solid #9B59B6',padding:'6px 12px',borderRadius:'15px',cursor:'pointer',fontSize:'13px',fontWeight:'bold'}}>
            {lang === 'fr' ? 'EN' : 'FR'}
          </button>
          <a href="/login" style={{background:'#9B59B6',color:'#fff',padding:'8px 16px',borderRadius:'20px',textDecoration:'none',fontWeight:'bold',fontSize:'14px'}}>Connexion</a>
        </div>
      </nav>

      <section style={{textAlign:'center',padding:'80px 20px 60px',background:'linear-gradient(135deg,#000,#0d0020)'}}>
        <div style={{display:'inline-block',background:'#1a0030',border:'1px solid #9B59B6',borderRadius:'25px',padding:'8px 20px',marginBottom:'30px'}}>
          <p style={{margin:0,color:'#D7BDE2',fontSize:'14px'}}>{t[lang].badge}</p>
        </div>
        <h2 style={{fontSize:'48px',fontWeight:'bold',marginBottom:'20px',lineHeight:'1.1'}}>
          {t[lang].title1}<br/>
          <span style={{color:'#9B59B6'}}>{t[lang].title2}</span>
        </h2>
        <p style={{color:'#aaa',fontSize:'18px',maxWidth:'600px',margin:'20px auto 40px'}}>
          {t[lang].subtitle}
        </p>
        <div style={{display:'flex',gap:'15px',justifyContent:'center',flexWrap:'wrap',marginBottom:'20px'}}>
          <a href="/inscription" style={{background:'#9B59B6',color:'#fff',padding:'16px 30px',borderRadius:'30px',textDecoration:'none',fontWeight:'bold',fontSize:'16px',boxShadow:'0 0 30px rgba(155,89,182,0.4)'}}>
            {t[lang].cta1}
          </a>
          <a href="#features" style={{border:'1px solid #555',color:'#fff',padding:'16px 30px',borderRadius:'30px',textDecoration:'none',fontSize:'16px'}}>
            {t[lang].cta2}
          </a>
        </div>
        <p style={{margin:'0 0 20px 0'}}>
          <a href="/plan-de-sortie-gratuit" style={{color:'#D7BDE2',fontSize:'15px',textDecoration:'underline'}}>🗓️ Vois ton plan de sortie tout de suite, sans inscription →</a>
        </p>
        <div style={{display:'flex',gap:'20px',justifyContent:'center',flexWrap:'wrap',fontSize:'13px',color:'#aaa'}}>
          <span style={{color:'#1DB954'}}>✓ {t[lang].trust1}</span>
          <span style={{color:'#1DB954'}}>✓ {t[lang].trust2}</span>
          <span style={{color:'#1DB954'}}>✓ {t[lang].trust3}</span>
        </div>

        <div style={{marginTop:'60px',display:'flex',justifyContent:'center'}}>
          <div style={{background:'#0d0020',border:'1px solid #2d1040',borderRadius:'20px',padding:'25px',maxWidth:'600px',width:'100%',boxShadow:'0 0 60px rgba(155,89,182,0.15)'}}>
            <div style={{display:'flex',alignItems:'center',gap:'10px',marginBottom:'20px',borderBottom:'1px solid #2d1040',paddingBottom:'15px'}}>
              <div style={{width:'12px',height:'12px',borderRadius:'50%',background:'#e74c3c'}}/>
              <div style={{width:'12px',height:'12px',borderRadius:'50%',background:'#f39c12'}}/>
              <div style={{width:'12px',height:'12px',borderRadius:'50%',background:'#1DB954'}}/>
              <span style={{color:'#555',fontSize:'13px',marginLeft:'10px'}}>Spotlift Dashboard</span>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'15px',marginBottom:'15px'}}>
              <div style={{background:'#1a0030',padding:'15px',borderRadius:'12px',border:'1px solid #2d1040'}}>
                <p style={{color:'#9B59B6',fontSize:'11px',margin:'0 0 5px 0',fontWeight:'bold'}}>PITCH GÉNÉRÉ</p>
                <p style={{color:'#ccc',fontSize:'11px',margin:0,lineHeight:'1.5'}}>"Midnight Vibes" est un titre Electronic captivant...</p>
              </div>
              <div style={{background:'#1a0030',padding:'15px',borderRadius:'12px',border:'1px solid #2d1040'}}>
                <p style={{color:'#1DB954',fontSize:'11px',margin:'0 0 5px 0',fontWeight:'bold'}}>GROWTH SCORE</p>
                <p style={{color:'#fff',fontSize:'28px',fontWeight:'bold',margin:0}}>78<span style={{color:'#555',fontSize:'14px'}}>/100</span></p>
              </div>
            </div>
            <div style={{background:'#1a0030',padding:'15px',borderRadius:'12px',border:'1px solid #2d1040',marginBottom:'15px'}}>
              <p style={{color:'#f39c12',fontSize:'11px',margin:'0 0 8px 0',fontWeight:'bold'}}>MON PLAN DE SORTIE - PROCHAINE ÉTAPE</p>
              <p style={{color:'#ccc',fontSize:'12px',margin:0}}>J-7 - Soumettre le track à Spotify Editorial Playlist</p>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'10px'}}>
              <div style={{background:'#1a0030',padding:'12px',borderRadius:'10px',textAlign:'center',border:'1px solid #2d1040'}}>
                <p style={{color:'#9B59B6',fontWeight:'bold',fontSize:'18px',margin:0}}>44j</p>
                <p style={{color:'#555',fontSize:'10px',margin:0}}>Plan de sortie</p>
              </div>
              <div style={{background:'#1a0030',padding:'12px',borderRadius:'10px',textAlign:'center',border:'1px solid #2d1040'}}>
                <p style={{color:'#1DB954',fontWeight:'bold',fontSize:'18px',margin:0}}>✉️</p>
                <p style={{color:'#555',fontSize:'10px',margin:0}}>Rappels par email</p>
              </div>
              <div style={{background:'#1a0030',padding:'12px',borderRadius:'10px',textAlign:'center',border:'1px solid #2d1040'}}>
                <p style={{color:'#f39c12',fontWeight:'bold',fontSize:'18px',margin:0}}>10s</p>
                <p style={{color:'#555',fontSize:'10px',margin:0}}>Pitch généré</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section style={{display:'flex',justifyContent:'center',gap:'30px',padding:'40px 40px',background:'#0d0020',flexWrap:'wrap'}}>
        {[
          {value:'Gratuit',label:'Pour commencer',icon:'🎁'},
          {value:'11',label:'Outils pour ta sortie',icon:'🤖'},
          {value:'100 %',label:'En français',icon:'🇫🇷'},
          {value:'44 jours',label:'Plan de sortie guidé',icon:'🗓️'},
        ].map((s,i) => (
          <div key={i} style={{textAlign:'center',minWidth:'120px'}}>
            <p style={{fontSize:'28px',margin:'0 0 5px 0'}}>{s.icon}</p>
            <p style={{fontSize:'28px',fontWeight:'bold',color:'#9B59B6',margin:'0 0 8px 0'}}>{s.value}</p>
            <p style={{color:'#aaa',margin:0,fontSize:'14px'}}>{s.label}</p>
          </div>
        ))}
      </section>

      <section style={{padding:'80px 40px',background:'linear-gradient(135deg,#1a0030,#0d0020)',textAlign:'center'}}>
        <h2 style={{fontSize:'36px',fontWeight:'bold',marginBottom:'15px'}}>Fait par un artiste indé, pour les artistes indés</h2>
        <p style={{color:'#ccc',maxWidth:'700px',margin:'0 auto 20px auto',fontSize:'16px',lineHeight:'1.7'}}>
          Spotlift a été créé par J.K. RAM, artiste électro indépendant, pour organiser ses propres sorties Spotify.
          Chaque outil vient d&apos;un besoin réel : savoir quoi faire, et quand, entre J-44 et la sortie.
        </p>
        <p style={{color:'#aaa',maxWidth:'700px',margin:'0 auto',fontSize:'14px',lineHeight:'1.7'}}>
          Pas de faux streams, pas de placement promis : juste un plan clair et des outils pour bien faire les choses.
        </p>
        <div style={{maxWidth:'560px',margin:'40px auto 0 auto'}}>
          <p style={{color:'#9B59B6',fontWeight:'bold',fontSize:'15px',marginBottom:'12px'}}>🎧 Le dernier titre de J.K. RAM</p>
          <iframe
            title="Dernier titre de J.K. RAM sur Spotify"
            src="https://open.spotify.com/embed/track/6b7Yi4XQ0GLgxiFkkToeiK?utm_source=generator&theme=0"
            width="100%"
            height="152"
            style={{border:0,borderRadius:'12px'}}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
          <a href="/artistes/jk-ram" style={{display:'inline-block',marginTop:'18px',color:'#c38be0',fontWeight:'bold',textDecoration:'none'}}>
            Suivre ses sorties étape par étape, avec les vrais chiffres →
          </a>
        </div>
      </section>
      <section style={{padding:'70px 24px',background:'#0d0020'}}>
        <h2 style={{textAlign:'center',fontSize:'32px',fontWeight:'bold',marginBottom:'10px'}}>Ce que Spotlift t&apos;apporte vraiment</h2>
        <p style={{textAlign:'center',color:'#aaa',maxWidth:'640px',margin:'0 auto 36px',fontSize:'15px',lineHeight:1.6}}>Aucun outil ne peut te rendre viral. Voilà précisément ce que tu y gagnes, et ce que Spotlift ne fait pas.</p>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(260px, 1fr))',gap:'18px',maxWidth:'980px',margin:'0 auto 22px'}}>
          {[
            ['🗓️','Ne rater aucune étape de ta sortie','Un plan daté selon ta date de sortie, et un email les jours où il y a quelque chose à faire : envoi au distributeur, pitch Spotify (au moins 7 jours avant), annonce, jour J, bilan. Gratuit.'],
            ['✨','Gagner du temps sur le contenu','À chaque étape clé, des textes prêts à copier : ton pitch, tes posts, des idées de vidéos de 15 secondes, tes messages aux curateurs. Le pitch est gratuit, le reste est dans Pro.'],
            ['📻','Une vitrine chaque semaine','Avec Spotlift FM, tu peux proposer ton titre gratuitement. S\'il est retenu, je le présente avec ma voix et tu reçois une vidéo de ton passage à poster sur tes réseaux.'],
          ].map(([e,t,d]) => (
            <div key={t} style={{background:'#1a0030',padding:'24px',borderRadius:'16px',border:'1px solid #1DB954'}}>
              <p style={{fontSize:'30px',margin:'0 0 10px 0'}}>{e}</p>
              <p style={{color:'#fff',fontWeight:'bold',fontSize:'16px',margin:'0 0 8px 0'}}>{t}</p>
              <p style={{color:'#bbb',fontSize:'14px',lineHeight:1.6,margin:0}}>{d}</p>
            </div>
          ))}
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(300px, 1fr))',gap:'18px',maxWidth:'980px',margin:'0 auto'}}>
          <div style={{background:'#1a0030',padding:'24px',borderRadius:'16px',border:'1px solid #e74c3c'}}>
            <p style={{color:'#e74c3c',fontWeight:'bold',fontSize:'16px',margin:'0 0 12px 0'}}>❌ Ce que Spotlift ne fait pas</p>
            <ul style={{color:'#bbb',fontSize:'14px',lineHeight:1.8,paddingLeft:'20px',margin:0}}>
              <li>Vendre des écoutes ou des places en playlist (c&apos;est interdit par Spotify et ça peut faire retirer ton titre)</li>
              <li>Contacter les curateurs à ta place</li>
              <li>Te garantir des streams, des abonnés ou un passage en playlist officielle</li>
              <li>Remplacer ta musique ou ta présence sur les réseaux : c&apos;est toi qui publies</li>
            </ul>
          </div>
          <div style={{background:'#1a0030',padding:'24px',borderRadius:'16px',border:'1px solid #9B59B6'}}>
            <p style={{color:'#c38be0',fontWeight:'bold',fontSize:'16px',margin:'0 0 12px 0'}}>🎯 Pour qui c&apos;est utile</p>
            <ul style={{color:'#bbb',fontSize:'14px',lineHeight:1.8,paddingLeft:'20px',margin:0}}>
              <li><b style={{color:'#fff'}}>Utile</b> si tu sors tes premiers titres, seul, et que tu veux une méthode claire en français sans y passer tes soirées.</li>
              <li><b style={{color:'#fff'}}>Moins utile</b> si tu as déjà un label, un manager ou une routine de sortie bien rodée.</li>
              <li>Les bonnes pratiques d&apos;une sortie ne sont pas secrètes : Spotlift les met dans le bon ordre, avec tes dates, et te rappelle quoi faire au bon moment.</li>
            </ul>
          </div>
        </div>
        <div style={{maxWidth:'980px',margin:'18px auto 0',background:'#14002a',padding:'24px',borderRadius:'16px',border:'1px solid #2d1040'}}>
          <p style={{color:'#fff',fontWeight:'bold',fontSize:'16px',margin:'0 0 12px 0'}}>📝 Dans quoi tu t&apos;engages en créant un compte</p>
          <ul style={{color:'#bbb',fontSize:'14px',lineHeight:1.8,paddingLeft:'20px',margin:0}}>
            <li><b style={{color:'#fff'}}>Compte gratuit, sans carte bancaire.</b> Tu as 3 jours d&apos;essai Pro offerts. Ils s&apos;arrêtent tout seuls : tu repasses en gratuit sans rien payer.</li>
            <li><b style={{color:'#fff'}}>Pro, seulement si tu le choisis :</b> 9,99 €/mois, ou 7,99 €/mois en annuel (95,88 € par an). Sans engagement, résiliable en 1 clic depuis ton profil. L&apos;arrêt prend effet à la fin de la période déjà payée.</li>
            <li><b style={{color:'#fff'}}>Des emails utiles :</b> quelques messages pour bien démarrer, et les rappels de ton plan de sortie, que tu peux couper dans ton plan.</li>
            <li><b style={{color:'#fff'}}>Tes données :</b> ton email et ce que tu saisis. Elles ne sont jamais vendues. Tu peux supprimer ton compte quand tu veux, depuis la page « Supprimer mon compte ».</li>
          </ul>
        </div>
      </section>


      <section id="features" style={{padding:'80px 40px'}}>
        <h2 style={{textAlign:'center',fontSize:'36px',fontWeight:'bold',marginBottom:'20px'}}>Un plan, et des outils pour le suivre</h2>
        <p style={{textAlign:'center',color:'#aaa',marginBottom:'40px',fontSize:'16px'}}>Le plan te dit quoi faire. Les outils t&apos;aident à le faire.</p>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(280px, 1fr))',gap:'20px',maxWidth:'1100px',margin:'0 auto'}}>
          {[
            {emoji:'🚀',title:'Pitch Generator IA',desc:'Génère des pitches professionnels en 10 secondes.',badge:''},
            {emoji:'🗓️',title:'Plan de sortie',desc:'Ton plan personnalisé de J-44 à J+14 : sauvegardé, à cocher, avec rappels par email. Gratuit.',badge:'GRATUIT'},
            {emoji:'✨',title:'Contenu prêt à chaque étape',desc:'Posts, idées de vidéos, messages aux curateurs : préparés pour ton titre au bon moment du plan. Pro.',badge:'NOUVEAU'},
            {emoji:'🎯',title:'Playlist Finder',desc:'Trouve de vraies playlists Spotify pour ton genre et ton ambiance.',badge:''},
            {emoji:'📊',title:'Analytics IA',desc:'Saisis tes stats Spotify for Artists, reçois des actions concrètes.',badge:''},
            {emoji:'📱',title:'Contenu Réseaux Sociaux',desc:'Génère du contenu pour Instagram, TikTok.',badge:''},
            {emoji:'🎯',title:'Growth Score',desc:'Calcule ton score de croissance Spotify sur 100 points.',badge:'NOUVEAU'},
            {emoji:'🎨',title:'Optimisation Profil',desc:'Analyse ton profil Spotify et optimise chaque élément.',badge:'NOUVEAU'},
            {emoji:'🤖',title:'IA Assistant Marketing',desc:"Pose tes questions à l'IA manager.",badge:'NOUVEAU'},
            {emoji:'🎬',title:'Script Vidéo IA',desc:'Génère un script complet pour tes vidéos TikTok et Reels.',badge:'NOUVEAU'},
          ].map((f,i) => (
            <div key={i} style={{background:'#0d0020',padding:'30px',borderRadius:'20px',border:f.badge?'2px solid #9B59B6':'1px solid #2d1040'}}>
              {f.badge && <div style={{background:'#9B59B6',color:'white',borderRadius:'10px',padding:'2px 10px',fontSize:'11px',fontWeight:'bold',display:'inline-block',marginBottom:'10px'}}>{f.badge}</div>}
              <p style={{fontSize:'40px',margin:'0 0 15px 0'}}>{f.emoji}</p>
              <h3 style={{fontSize:'18px',fontWeight:'bold',margin:'0 0 10px 0'}}>{f.title}</h3>
              <p style={{color:'#aaa',lineHeight:'1.6',margin:0,fontSize:'14px'}}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={{padding:'80px 40px',textAlign:'center'}}>
        <h2 style={{fontSize:'36px',fontWeight:'bold',marginBottom:'15px'}}>Tarifs simples</h2>
        <p style={{color:'#aaa',marginBottom:'40px',fontSize:'16px'}}>Commence gratuitement, évolue quand tu es prêt</p>
        <div style={{display:'flex',flexDirection:'column',gap:'20px',maxWidth:'400px',margin:'0 auto'}}>
          <div style={{background:'#0d0020',padding:'35px',borderRadius:'24px',border:'1px solid #2d1040',textAlign:'left'}}>
            <h3 style={{fontSize:'24px',marginBottom:'8px'}}>Free</h3>
            <p style={{fontSize:'40px',fontWeight:'bold',marginBottom:'5px'}}>0€</p>
            <p style={{color:'#ccc',marginBottom:'20px'}}>Pitch Generator, plan de sortie personnalisé, rappels par email</p>
            <a href="/inscription" style={{display:'block',border:'1px solid #555',color:'#fff',padding:'14px',borderRadius:'12px',textDecoration:'none',textAlign:'center'}}>Commencer</a>
          </div>
          <div style={{background:'linear-gradient(135deg,#6C3483,#9B59B6)',padding:'35px',borderRadius:'24px',textAlign:'left'}}>
            <p style={{background:'rgba(255,255,255,0.2)',borderRadius:'15px',padding:'4px 12px',display:'inline-block',marginBottom:'10px',fontSize:'12px',fontWeight:'bold'}}>POPULAIRE</p>
            <h3 style={{fontSize:'24px',marginBottom:'8px'}}>Pro</h3>
            <p style={{fontSize:'40px',fontWeight:'bold',marginBottom:'5px'}}>9.99€<span style={{fontSize:'16px'}}>/mois</span></p>
            <p style={{marginBottom:'10px'}}>Tous les outils : Playlist Finder, publications pour les réseaux, scripts vidéo, analyse de tes stats, assistant IA</p>
            <a href="/pro" style={{color:'rgba(255,255,255,0.8)',fontSize:'13px',display:'block',marginBottom:'15px'}}>Voir ce qui est inclus →</a>
            <a href="/inscription" style={{display:'block',background:'#fff',color:'#6C3483',padding:'14px',borderRadius:'12px',textDecoration:'none',textAlign:'center',fontWeight:'bold'}}>Commencer Pro</a>
          </div>
        </div>
      </section>  

      <EmailCapture />

      <section style={{padding:'80px 40px',textAlign:'center',background:'linear-gradient(135deg,#6C3483,#9B59B6)'}}>
        <h2 style={{fontSize:'36px',fontWeight:'bold',marginBottom:'20px'}}>Prêt à développer ta présence sur Spotify ?</h2>
        <p style={{fontSize:'18px',marginBottom:'30px',opacity:0.9}}>Lance ta prochaine sortie avec un plan clair, jour après jour</p>
        <a href="/inscription" style={{background:'#000',color:'#9B59B6',padding:'16px 40px',borderRadius:'30px',textDecoration:'none',fontWeight:'bold',fontSize:'16px',display:'inline-block'}}>Essayer Gratuitement →</a>
      </section>

      <footer style={{background:'#000',borderTop:'1px solid #222',padding:'40px 40px',textAlign:'center',color:'#aaa',fontSize:'14px'}}>
        <div style={{display:'flex',gap:'20px',justifyContent:'center',flexWrap:'wrap',marginBottom:'20px'}}>
          <a href="/blog" style={{color:'#aaa',textDecoration:'none'}}>Blog</a>
          <a href="/quiz" style={{color:'#aaa',textDecoration:'none'}}>Quiz</a>
          <a href="/faq" style={{color:'#aaa',textDecoration:'none'}}>FAQ</a>
          <a href="/cgv" style={{color:'#aaa',textDecoration:'none'}}>CGV</a>
          <a href="/mentions-legales" style={{color:'#aaa',textDecoration:'none'}}>Mentions légales</a>
          <a href="/confidentialite" style={{color:'#aaa',textDecoration:'none'}}>Confidentialité</a>
          <a href="/charte" style={{color:'#aaa',textDecoration:'none'}}>Charte Éthique</a>
        </div>
        <div style={{display:'flex',gap:'15px',justifyContent:'center',marginBottom:'20px'}}>
          <a href="https://www.tiktok.com/@j.k.ra" target="_blank" rel="noopener noreferrer" style={{color:'#9B59B6',textDecoration:'none'}}>TikTok</a>
          <a href="https://instagram.com/getspotlift" target="_blank" rel="noopener noreferrer" style={{color:'#9B59B6',textDecoration:'none'}}>Instagram</a>
        </div>
        <p style={{margin:0}}>© 2026 Spotlift · getspotlift.com. Tous droits réservés.</p>
        <p style={{margin:'10px 0 0 0',fontSize:'11px',opacity:0.5}}>
          <a href="https://www.aitoolzdir.com" target="_blank" rel="noopener noreferrer" style={{color:'#666',textDecoration:'none'}}>AI Toolz Dir</a>
        </p>
      </footer>

    </main>
  );
}
