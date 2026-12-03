import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import AudioGuida from '@/components/AudioGuida';
import {
  audioSrc,
  getPannelli,
  getPannello,
  LINGUE,
  nomePannello,
  type Lingua,
} from '@/lib/audioguida';

/**
 * Audioguida dei pannelli del museo: /panel-1 … /panel-N, una pagina per
 * pannello, aperta dal QR code accanto al pannello. Testi da
 * `content/audioguida.csv`, audio in `public/audio/`.
 *
 * Fuori dal menu e fuori da Sanity per scelta: i testi si cambiano nel CSV.
 * Ogni altro indirizzo a questo livello risponde 404 (`dynamicParams = false`).
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return getPannelli().map((p) => ({ pannello: p.slug }));
}

type Props = { params: Promise<{ pannello: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pannello = getPannello((await params).pannello);
  if (!pannello) return {};
  return {
    title: `${pannello.titolo?.it ?? nomePannello(pannello.n, 'it')} — Audioguida — Museo Palmento Margarita`,
    // Pagine pensate per chi è nel museo davanti al pannello.
    robots: { index: false },
  };
}

const LEGGI: Record<Lingua, string> = { it: 'Leggi il testo', en: 'Read the text' };

export default async function PannelloPage({ params }: Props) {
  const pannello = getPannello((await params).pannello);
  if (!pannello) notFound();

  const totale = getPannelli().length;

  return (
    <>
      <section className="pannello-hero">
        <div className="container">
          {/* I pannelli con più oggetti non hanno titolo d'area: lì il titolo
              della pagina è semplicemente «Audioguida». */}
          <p className="pannello-label">
            Pannello {pannello.n} di {totale}
            {pannello.titolo && ' · Audioguida'}
          </p>
          <h1>{pannello.titolo?.it ?? 'Audioguida'}</h1>
          <p className="pannello-en" lang="en">
            {pannello.titolo?.en ?? 'Audio guide'}
          </p>
        </div>
      </section>

      <div className="pannello-body">
        <div className="container pannello-grid">
          {LINGUE.map((lingua) => {
            const sezioni = pannello.sezioni[lingua];
            // Con una sola sezione il titoletto ripete il titolo della pagina.
            const conTitoletti = sezioni.length > 1;
            const titoloId = `audioguida-${lingua}`;

            return (
              <section
                key={lingua}
                className="pannello-lingua"
                lang={lingua}
                aria-labelledby={titoloId}
              >
                <AudioGuida
                  lingua={lingua}
                  src={audioSrc(pannello.n, lingua)}
                  titolo={pannello.titolo?.[lingua] ?? nomePannello(pannello.n, lingua)}
                  titoloId={titoloId}
                />

                <details className="pannello-testo">
                  <summary>
                    <span className="pannello-testo__segno" aria-hidden="true" />
                    {LEGGI[lingua]}
                  </summary>
                  <div className="pannello-testo__corpo">
                    {sezioni.map((s) => (
                      <div key={s.titolo}>
                        {conTitoletti && <h3>{s.titolo}</h3>}
                        <p>{s.testo}</p>
                      </div>
                    ))}
                  </div>
                </details>
              </section>
            );
          })}
        </div>
      </div>

      <style>{`
        .pannello-hero {
          padding: clamp(48px, 8vw, 104px) 0 clamp(28px, 4vw, 48px);
        }
        .pannello-label {
          font-family: var(--font-mono);
          font-size: 0.9rem;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--ink-soft);
          margin: 0 0 16px;
        }
        .pannello-hero h1 {
          font-family: var(--font-display);
          font-weight: 700;
          font-size: clamp(2.4rem, 6vw, 4.4rem);
          line-height: 1.05;
          letter-spacing: 0.01em;
          color: var(--ink);
          margin: 0 0 10px;
          text-wrap: balance;
        }
        .pannello-en {
          font-family: var(--font-display);
          font-style: italic;
          font-size: clamp(1.4rem, 3vw, 1.9rem);
          line-height: 1.2;
          color: var(--ink-soft);
          margin: 0;
        }

        .pannello-body { padding-bottom: clamp(56px, 8vw, 104px); }
        .pannello-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: clamp(28px, 4vw, 48px);
          align-items: start;
        }
        .pannello-lingua { display: flex; flex-direction: column; gap: 12px; }

        /* ── Testo apribile ── */
        .pannello-testo { background: var(--crema-2); }
        .pannello-testo summary {
          display: flex;
          align-items: center;
          gap: 14px;
          min-height: 4rem;
          padding: 12px clamp(20px, 3vw, 28px);
          cursor: pointer;
          list-style: none;
          font-family: var(--font-display);
          font-weight: 700;
          font-size: 1.35rem;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: var(--ink);
        }
        .pannello-testo summary::-webkit-details-marker { display: none; }
        .pannello-testo summary::marker { content: ''; }
        .pannello-testo summary:hover { text-decoration: underline; text-underline-offset: 5px; }
        .pannello-testo summary:focus-visible {
          outline: 4px solid var(--ink);
          outline-offset: 2px;
          border-radius: 0;
        }

        /* Croce che diventa meno da aperto. */
        .pannello-testo__segno { position: relative; flex: 0 0 auto; width: 20px; height: 20px; }
        .pannello-testo__segno::before,
        .pannello-testo__segno::after {
          content: '';
          position: absolute;
          background: currentColor;
          transition: transform .2s ease;
        }
        .pannello-testo__segno::before { inset: 8.5px 0; height: 3px; }
        .pannello-testo__segno::after { inset: 0 8.5px; width: 3px; }
        .pannello-testo[open] .pannello-testo__segno::after { transform: scaleY(0); }

        .pannello-testo__corpo {
          padding: 4px clamp(20px, 3vw, 28px) clamp(24px, 3vw, 32px);
          max-width: 68ch;
        }
        .pannello-testo__corpo h3 {
          font-family: var(--font-display);
          font-weight: 700;
          font-size: 1.5rem;
          line-height: 1.2;
          color: var(--ink);
          margin: 28px 0 8px;
        }
        .pannello-testo__corpo > div:first-child h3 { margin-top: 12px; }
        .pannello-testo__corpo p {
          font-size: 1.3rem;
          line-height: 1.7;
          color: var(--ink);
          margin: 0;
        }

        @media (max-width: 860px) {
          .pannello-grid { grid-template-columns: 1fr; }
        }
        /* Al telefono si arriva dal QR code, davanti al pannello: i player
           devono stare nella prima schermata, quindi intestazione compatta. */
        @media (max-width: 560px) {
          .pannello-hero { padding: 28px 0 22px; }
          .pannello-label { font-size: 0.8rem; margin-bottom: 10px; }
          .pannello-hero h1 { font-size: clamp(2rem, 9vw, 2.6rem); margin-bottom: 6px; }
          .pannello-en { font-size: 1.3rem; }
          .pannello-grid { gap: 24px; }
          .pannello-lingua { gap: 8px; }
          .pannello-testo summary { min-height: 3.5rem; font-size: 1.2rem; }
          .pannello-testo__corpo p { font-size: 1.2rem; }
          .pannello-testo__corpo h3 { font-size: 1.35rem; }
          .pannello-body { padding-bottom: 48px; }
        }
        .pannello-testo summary { -webkit-tap-highlight-color: transparent; }
        @media (hover: none) {
          .pannello-testo summary:hover { text-decoration: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .pannello-testo__segno::before, .pannello-testo__segno::after { transition: none; }
        }
      `}</style>
    </>
  );
}
