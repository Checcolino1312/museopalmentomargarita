'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * Player dell'audioguida di un pannello, in una lingua.
 *
 * Pensato per chi vede poco: comandi grandi e scritti per esteso, colori a
 * contrasto alto (oltre 7:1, livello AAA), contorno di focus ben visibile,
 * tutto usabile da tastiera e con nomi chiari per i lettori di schermo.
 *
 * Pensato anche per il telefono, che è da dove si arriva (QR code):
 * - quando si scorre il testo, una barra fissa in basso tiene pausa e tempo a
 *   portata di pollice;
 * - l'audio compare nella schermata di blocco e nelle cuffie con titolo e
 *   comandi (Media Session), così si può mettere il telefono in tasca;
 * - niente effetti hover sui touch screen, dove resterebbero «accesi» dopo il tocco.
 *
 * Sotto c'è un `<audio>` nativo: i comandi sono propri solo perché quelli del
 * browser sono minuscoli e cambiano aspetto da un telefono all'altro.
 * Si ascolta una lingua alla volta: quando parte un player, gli altri si fermano.
 */

type Lingua = 'it' | 'en';

const TESTI = {
  it: {
    lingua: 'Italiano',
    /** Come si nomina la lingua dentro una frase. */
    nome: 'italiano',
    invito: 'Ascolta l’audioguida in italiano',
    ascolta: 'Ascolta',
    pausa: 'Pausa',
    riprendi: 'Riprendi',
    indietro: 'Indietro di 10 secondi',
    avanti: 'Avanti di 10 secondi',
    posizione: 'Posizione nell’audio',
    torna: 'Torna ai comandi dell’audio',
    barra: 'Audioguida in ascolto',
    nonDisponibile: 'Audio non ancora disponibile.',
    durata: (t: number, d: number) => `${durataParlata(t, 'it')} su ${durataParlata(d, 'it')}`,
  },
  en: {
    lingua: 'English',
    nome: 'English',
    invito: 'Listen to the audio guide in English',
    ascolta: 'Listen',
    pausa: 'Pause',
    riprendi: 'Resume',
    indietro: 'Back 10 seconds',
    avanti: 'Forward 10 seconds',
    posizione: 'Position in the audio',
    torna: 'Back to the audio controls',
    barra: 'Audio guide playing',
    nonDisponibile: 'Audio not available yet.',
    durata: (t: number, d: number) => `${durataParlata(t, 'en')} of ${durataParlata(d, 'en')}`,
  },
} as const;

const EVENTO = 'audioguida:play';
const SALTO = 10;

/** 75 → «1:15». */
function orologio(secondi: number): string {
  if (!Number.isFinite(secondi)) return '–:––';
  const s = Math.max(0, Math.floor(secondi));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 75 → «1 minuto e 15 secondi»: è ciò che legge il lettore di schermo sulla barra. */
function durataParlata(secondi: number, lingua: Lingua): string {
  const s = Math.max(0, Math.floor(Number.isFinite(secondi) ? secondi : 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const parole =
    lingua === 'it'
      ? { min: ['minuto', 'minuti'], sec: ['secondo', 'secondi'], e: ' e ' }
      : { min: ['minute', 'minutes'], sec: ['second', 'seconds'], e: ' ' };
  const parti: string[] = [];
  if (m) parti.push(`${m} ${parole.min[m === 1 ? 0 : 1]}`);
  if (r || !m) parti.push(`${r} ${parole.sec[r === 1 ? 0 : 1]}`);
  return parti.join(parole.e);
}

export default function AudioGuida({
  lingua,
  src,
  titolo,
  titoloId,
}: {
  lingua: Lingua;
  src: string;
  /** Titolo del pannello nella lingua del player: va sulla schermata di blocco. */
  titolo: string;
  /** Id del titolo «Italiano»/«English», a cui la pagina aggancia la sezione. */
  titoloId: string;
}) {
  const t = TESTI[lingua];
  const id = useId();
  const audioRef = useRef<HTMLAudioElement>(null);
  const schedaRef = useRef<HTMLDivElement>(null);

  const [inCorso, setInCorso] = useState(false);
  const [tempo, setTempo] = useState(0);
  const [durata, setDurata] = useState(NaN);
  const [errore, setErrore] = useState(false);
  /** È l'ultimo player avviato: solo lui può mostrare la barra in basso. */
  const [attivo, setAttivo] = useState(false);
  const [inVista, setInVista] = useState(true);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    // Metadati ed errore possono arrivare prima che React sia pronto ad
    // ascoltarli: si legge lo stato già raggiunto dall'elemento.
    if (audio.error) setErrore(true);
    if (audio.readyState >= 1) setDurata(audio.duration);

    // Quando parte un altro player, questo si ferma e cede la barra.
    const fermaSeAltro = (e: Event) => {
      if ((e as CustomEvent<string>).detail === id) return;
      audio.pause();
      setAttivo(false);
    };
    window.addEventListener(EVENTO, fermaSeAltro);
    return () => window.removeEventListener(EVENTO, fermaSeAltro);
  }, [id]);

  // La barra in basso serve solo quando i comandi grandi sono fuori schermo.
  useEffect(() => {
    const scheda = schedaRef.current;
    if (!scheda) return;
    const osservatore = new IntersectionObserver(([voce]) => setInVista(voce.isIntersecting));
    osservatore.observe(scheda);
    return () => osservatore.disconnect();
  }, []);

  const conBarra = attivo && !errore && !inVista && (inCorso || tempo > 0);

  // Spazio in fondo alla pagina, perché la barra non copra le ultime righe.
  useEffect(() => {
    if (!conBarra) return;
    document.body.classList.add('con-barra-audio');
    return () => document.body.classList.remove('con-barra-audio');
  }, [conBarra]);

  const audio = () => audioRef.current;

  const salta = (delta: number) => {
    const a = audio();
    if (!a) return;
    const fine = Number.isFinite(a.duration) ? a.duration : Infinity;
    a.currentTime = Math.min(Math.max(0, a.currentTime + delta), fine);
    setTempo(a.currentTime);
  };

  /** Titolo e comandi sulla schermata di blocco, nelle cuffie e nell'auto. */
  const registraMediaSession = () => {
    if (!('mediaSession' in navigator)) return;
    const a = audio();
    if (!a) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: titolo,
      artist: 'Museo Palmento Margarita',
      album: lingua === 'it' ? 'Audioguida' : 'Audio guide',
      artwork: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }],
    });
    const azioni: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => a.play()],
      ['pause', () => a.pause()],
      ['seekbackward', () => salta(-SALTO)],
      ['seekforward', () => salta(SALTO)],
    ];
    for (const [azione, gestore] of azioni) {
      try {
        navigator.mediaSession.setActionHandler(azione, gestore);
      } catch {
        // Azione non supportata da questo browser: si fa senza.
      }
    }
  };

  const alterna = () => {
    const a = audio();
    if (!a) return;
    if (a.paused) {
      window.dispatchEvent(new CustomEvent(EVENTO, { detail: id }));
      setAttivo(true);
      registraMediaSession();
      a.play().catch(() => {
        // Se il file non c'è, l'errore arriva dall'evento `error`.
      });
    } else {
      a.pause();
    }
  };

  const etichettaPlay = inCorso ? t.pausa : tempo > 0 ? t.riprendi : t.ascolta;
  const percentuale = Number.isFinite(durata) && durata > 0 ? (tempo / durata) * 100 : 0;

  return (
    <div ref={schedaRef} className={`audioguida audioguida--${lingua}`}>
      <div className="audioguida__testa">
        <Bandiera lingua={lingua} />
        <div>
          <h2 className="audioguida__lingua" id={titoloId}>
            {t.lingua}
          </h2>
          <p className="audioguida__invito">{t.invito}</p>
        </div>
      </div>

      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        controlsList="nodownload"
        onLoadedMetadata={(e) => setDurata(e.currentTarget.duration)}
        onDurationChange={(e) => setDurata(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTempo(e.currentTarget.currentTime)}
        onPlay={() => setInCorso(true)}
        onPause={() => setInCorso(false)}
        onEnded={(e) => {
          setInCorso(false);
          setAttivo(false);
          e.currentTarget.currentTime = 0;
          setTempo(0);
        }}
        onError={() => {
          setErrore(true);
          setInCorso(false);
        }}
      />

      {errore ? (
        <p className="audioguida__assente" role="status">
          {t.nonDisponibile}
        </p>
      ) : (
        <>
          <button
            type="button"
            className="audioguida__play"
            onClick={alterna}
            aria-label={`${etichettaPlay} – ${t.nome}`}
          >
            <span className="audioguida__icona" aria-hidden="true">
              {inCorso ? <IconaPausa /> : <IconaPlay />}
            </span>
            {etichettaPlay}
          </button>

          <div className="audioguida__barra">
            <button
              type="button"
              className="audioguida__salto"
              onClick={() => salta(-SALTO)}
              aria-label={t.indietro}
              title={t.indietro}
            >
              <span aria-hidden="true">−10</span>
            </button>

            <input
              type="range"
              className="audioguida__posizione"
              style={{ '--avanzamento': `${percentuale}%` } as React.CSSProperties}
              min={0}
              max={Number.isFinite(durata) ? Math.floor(durata) : 0}
              step={1}
              value={Math.floor(tempo)}
              disabled={!Number.isFinite(durata)}
              aria-label={t.posizione}
              aria-valuetext={t.durata(tempo, durata)}
              onChange={(e) => {
                const a = audio();
                if (!a) return;
                a.currentTime = Number(e.currentTarget.value);
                setTempo(a.currentTime);
              }}
            />

            <button
              type="button"
              className="audioguida__salto"
              onClick={() => salta(SALTO)}
              aria-label={t.avanti}
              title={t.avanti}
            >
              <span aria-hidden="true">+10</span>
            </button>
          </div>

          {/* Il lettore di schermo ha già i tempi sulla barra: qui sono per l'occhio. */}
          <p className="audioguida__tempi" aria-hidden="true">
            <span>{orologio(tempo)}</span>
            <span>{orologio(durata)}</span>
          </p>
        </>
      )}

      {conBarra && (
        <div className={`audioguida-mini audioguida--${lingua}`} role="region" aria-label={t.barra}>
          <span
            className="audioguida-mini__avanzamento"
            style={{ width: `${percentuale}%` }}
            aria-hidden="true"
          />
          <button
            type="button"
            className="audioguida-mini__play"
            onClick={alterna}
            aria-label={`${etichettaPlay} – ${t.nome}`}
          >
            <span className="audioguida__icona" aria-hidden="true">
              {inCorso ? <IconaPausa /> : <IconaPlay />}
            </span>
          </button>
          <button
            type="button"
            className="audioguida-mini__info"
            onClick={() =>
              schedaRef.current?.scrollIntoView({
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                block: 'center',
              })
            }
            aria-label={t.torna}
          >
            <span className="audioguida-mini__lingua">{t.lingua}</span>
            <span className="audioguida-mini__tempo">
              {orologio(tempo)} / {orologio(durata)}
            </span>
          </button>
          <button
            type="button"
            className="audioguida-mini__salto"
            onClick={() => salta(-SALTO)}
            aria-label={t.indietro}
          >
            <span aria-hidden="true">−10</span>
          </button>
        </div>
      )}

      <style>{STILI}</style>
    </div>
  );
}

function IconaPlay() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" focusable="false">
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" fill="currentColor" />
    </svg>
  );
}

function IconaPausa() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" focusable="false">
      <rect x="5" y="4" width="5" height="16" rx="1" fill="currentColor" />
      <rect x="14" y="4" width="5" height="16" rx="1" fill="currentColor" />
    </svg>
  );
}

/** Bandiera decorativa: la lingua è sempre scritta accanto. */
function Bandiera({ lingua }: { lingua: Lingua }) {
  const id = useId();

  if (lingua === 'it') {
    return (
      <svg className="audioguida__bandiera" viewBox="0 0 3 2" aria-hidden="true" focusable="false">
        <rect width="1" height="2" fill="#009246" />
        <rect x="1" width="1" height="2" fill="#FFFFFF" />
        <rect x="2" width="1" height="2" fill="#CE2B37" />
      </svg>
    );
  }

  // Union Jack, proporzioni 2:1, con le diagonali rosse sfalsate come nell'originale.
  return (
    <svg className="audioguida__bandiera" viewBox="0 0 60 30" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}-s`}>
          <path d="M0,0 v30 h60 v-30 z" />
        </clipPath>
        <clipPath id={`${id}-t`}>
          <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-s)`}>
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}-t)`} stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#FFFFFF" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
}

const STILI = `
  .audioguida,
  .audioguida-mini {
    --fondo: var(--verdes);
    --testo: var(--crema);
  }
  .audioguida--en { --fondo: var(--viola); }

  .audioguida {
    background: var(--fondo);
    color: var(--testo);
    padding: clamp(20px, 4vw, 40px);
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  /* Sui telefoni: niente lampeggio grigio al tocco, niente zoom col doppio tocco. */
  .audioguida button,
  .audioguida input,
  .audioguida-mini button {
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }

  /* Su fondo scuro il focus del sito (bordeaux) sparirebbe: qui è giallo e spesso. */
  .audioguida :focus-visible,
  .audioguida-mini :focus-visible {
    outline: 4px solid var(--giallo);
    outline-offset: 4px;
    border-radius: 0;
  }

  .audioguida__testa {
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .audioguida__bandiera {
    flex: 0 0 auto;
    width: 4.5rem;
    height: auto;
    aspect-ratio: 3 / 2;
    box-shadow: 0 0 0 2px var(--testo);
  }
  .audioguida--en .audioguida__bandiera { aspect-ratio: 2 / 1; }
  .audioguida__lingua {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: clamp(1.9rem, 5vw, 2.4rem);
    line-height: 1;
    margin: 0;
    color: inherit;
  }
  .audioguida__invito {
    font-size: 1.15rem;
    line-height: 1.35;
    margin: 6px 0 0;
    color: inherit;
  }

  .audioguida__play {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    width: 100%;
    min-height: 5rem;
    padding: 12px 24px;
    background: var(--testo);
    color: var(--fondo);
    border: 3px solid var(--testo);
    cursor: pointer;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 1.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    transition: background .18s ease, color .18s ease, transform .1s ease;
  }
  .audioguida__play:active { transform: scale(0.98); }
  .audioguida__icona { width: 2.2rem; height: 2.2rem; display: inline-flex; }

  .audioguida__barra {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 14px;
  }
  .audioguida__salto {
    min-width: 3.5rem;
    min-height: 3.5rem;
    padding: 0 10px;
    background: transparent;
    color: var(--testo);
    border: 2px solid var(--testo);
    cursor: pointer;
    font-family: var(--font-mono);
    font-size: 1.05rem;
    font-weight: 600;
    transition: background .18s ease, color .18s ease;
  }
  .audioguida__salto:active { background: var(--testo); color: var(--fondo); }

  /* Barra di avanzamento disegnata a mano: quella del browser ha un cursore
     troppo piccolo da prendere col dito. Il riempimento segue --avanzamento. */
  .audioguida__posizione {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 3rem;
    margin: 0;
    background: transparent;
    cursor: pointer;
  }
  .audioguida__posizione:disabled { cursor: default; opacity: .6; }
  .audioguida__posizione::-webkit-slider-runnable-track {
    height: 8px;
    border-radius: 4px;
    background: linear-gradient(to right,
      var(--giallo) var(--avanzamento, 0%),
      color-mix(in srgb, var(--testo) 35%, transparent) var(--avanzamento, 0%));
  }
  .audioguida__posizione::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 30px;
    height: 30px;
    margin-top: -11px;
    border-radius: 50%;
    background: var(--giallo);
    border: 3px solid var(--testo);
  }
  .audioguida__posizione::-moz-range-track {
    height: 8px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--testo) 35%, transparent);
  }
  .audioguida__posizione::-moz-range-progress {
    height: 8px;
    border-radius: 4px;
    background: var(--giallo);
  }
  .audioguida__posizione::-moz-range-thumb {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--giallo);
    border: 3px solid var(--testo);
  }

  .audioguida__tempi {
    display: flex;
    justify-content: space-between;
    margin: -10px 0 0;
    font-family: var(--font-mono);
    font-size: 1.15rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: inherit;
  }

  .audioguida__assente {
    margin: 0;
    font-size: 1.3rem;
    font-weight: 600;
    color: inherit;
  }

  /* Gli effetti al passaggio del mouse solo dove c'è un mouse: sui touch
     screen resterebbero attivi dopo il tocco, e il pulsante sembrerebbe premuto. */
  @media (hover: hover) {
    .audioguida__play:hover { background: transparent; color: var(--testo); }
    .audioguida__salto:hover { background: var(--testo); color: var(--fondo); }
    .audioguida-mini__salto:hover { background: var(--testo); color: var(--fondo); }
  }

  /* ── Barra fissa in basso, mentre si legge il testo ── */
  .audioguida-mini {
    position: fixed;
    z-index: 50;
    left: 0;
    right: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px max(16px, env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
    background: var(--fondo);
    color: var(--testo);
    box-shadow: 0 -6px 24px rgba(28, 20, 16, 0.25);
  }
  .audioguida-mini__avanzamento {
    position: absolute;
    top: 0;
    left: 0;
    height: 4px;
    background: var(--giallo);
  }
  .audioguida-mini__play {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 3.75rem;
    height: 3.75rem;
    background: var(--testo);
    color: var(--fondo);
    border: 0;
    border-radius: 50%;
    cursor: pointer;
  }
  .audioguida-mini__play .audioguida__icona { width: 1.75rem; height: 1.75rem; }
  .audioguida-mini__info {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 3.5rem;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 2px;
    padding: 0;
    background: none;
    border: 0;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .audioguida-mini__lingua {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 1.3rem;
    line-height: 1.1;
  }
  .audioguida-mini__tempo {
    font-family: var(--font-mono);
    font-size: 1.05rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .audioguida-mini__salto {
    flex: 0 0 auto;
    min-width: 3.5rem;
    min-height: 3.5rem;
    background: transparent;
    color: var(--testo);
    border: 2px solid var(--testo);
    cursor: pointer;
    font-family: var(--font-mono);
    font-size: 1.05rem;
    font-weight: 600;
  }
  body.con-barra-audio { padding-bottom: calc(5.5rem + env(safe-area-inset-bottom)); }

  /* ── Telefono ── */
  @media (max-width: 560px) {
    .audioguida { gap: 16px; }
    .audioguida__testa { gap: 14px; }
    .audioguida__bandiera { width: 3.4rem; }
    .audioguida__lingua { font-size: 1.9rem; }
    /* Il titolo «Italiano»/«English» e il pulsante dicono già tutto: si
       risparmia spazio perché anche il secondo player stia nella prima schermata. */
    .audioguida__invito { display: none; }
    .audioguida__play { min-height: 4.5rem; font-size: 1.55rem; }
    .audioguida__barra { gap: 10px; }
  }

  @media (prefers-reduced-motion: reduce) {
    .audioguida__play, .audioguida__salto { transition: none; }
    .audioguida__play:active { transform: none; }
  }
`;
