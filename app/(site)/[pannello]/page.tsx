import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

/**
 * I 12 pannelli del percorso: /panel-1 … /panel-12.
 * Una sola pagina modello per tutti; per ora cambia solo il titolo.
 * Ogni altro indirizzo a questo livello risponde 404 (`dynamicParams = false`).
 */
const TOTALE = 12;
const numeri = Array.from({ length: TOTALE }, (_, i) => i + 1);

export const dynamicParams = false;

export function generateStaticParams() {
  return numeri.map((n) => ({ pannello: `panel-${n}` }));
}

/** «panel-7» → 7; null se l'indirizzo non è un pannello valido. */
function numeroPannello(slug: string): number | null {
  const match = /^panel-(\d+)$/.exec(slug);
  if (!match) return null;
  const n = Number(match[1]);
  return n >= 1 && n <= TOTALE ? n : null;
}

type Props = { params: Promise<{ pannello: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = numeroPannello((await params).pannello);
  return { title: n ? `Pannello ${n} — Museo Palmento Margarita` : undefined };
}

export default async function PannelloPage({ params }: Props) {
  const n = numeroPannello((await params).pannello);
  if (!n) notFound();

  return (
    <>
      <section className="pannello-hero">
        <div className="container">
          <p className="pannello-label">
            Pannello {n} di {TOTALE}
          </p>
          <h1>Pannello {n}</h1>
          <p className="pannello-lead">
            Contenuto in preparazione. Questa pagina accompagnerà il pannello esposto nel
            museo con testi, immagini e approfondimenti.
          </p>
        </div>
      </section>

      <style>{`
        .pannello-hero {
          padding: clamp(64px, 10vw, 120px) 0 clamp(32px, 4vw, 56px);
          border-bottom: 1px solid var(--rule-soft);
        }
        .pannello-label {
          font-family: var(--font-mono);
          font-size: 0.72rem;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--ink-mute);
          margin: 0 0 16px;
        }
        .pannello-hero h1 {
          font-family: var(--font-display);
          font-weight: 600;
          font-size: clamp(2.2rem, 4.5vw, 4rem);
          line-height: 1.05;
          letter-spacing: 0.01em;
          color: var(--ink);
          margin: 0 0 18px;
          text-wrap: balance;
        }
        .pannello-lead {
          max-width: 70ch;
          font-size: 1.1rem;
          line-height: 1.7;
          color: var(--ink-soft);
          margin: 0;
        }

        @media (max-width: 560px) {
          .pannello-hero h1 { font-size: clamp(1.8rem, 7vw, 2.4rem); }
        }
      `}</style>
    </>
  );
}
