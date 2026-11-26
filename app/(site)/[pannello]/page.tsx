import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

/**
 * I 13 pannelli del percorso: /panel-1 … /panel-13.
 * Una sola pagina modello per tutti; per ora cambia solo il titolo.
 * Ogni altro indirizzo a questo livello risponde 404 (`dynamicParams = false`).
 */
const TOTALE = 13;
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

  const precedente = n > 1 ? n - 1 : null;
  const successivo = n < TOTALE ? n + 1 : null;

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

      <section className="pannello-body">
        <div className="container pannello-grid">
          <div className="pannello-testo">
            <p>
              Il palmento era il cuore della vendemmia: qui l&apos;uva veniva pigiata e il mosto
              raccolto nelle vasche, prima di prendere la strada della cantina. Ogni pannello
              del percorso racconta un momento di questa storia.
            </p>
            <p>
              Il testo definitivo di questo pannello sarà pubblicato a breve.
            </p>
          </div>
          <aside className="pannello-nota">
            <h2>Durante la visita</h2>
            <p>
              Inquadra il codice accanto a ciascun pannello per leggerne la scheda dal tuo
              telefono.
            </p>
          </aside>
        </div>
      </section>

      <nav className="pannello-nav" aria-label="Altri pannelli">
        <div className="container pannello-nav__inner">
          {precedente ? (
            <Link href={`/panel-${precedente}`} className="pannello-nav__link">
              <span className="pannello-nav__dir">← Precedente</span>
              <span className="pannello-nav__titolo">Pannello {precedente}</span>
            </Link>
          ) : (
            <span />
          )}
          {successivo ? (
            <Link
              href={`/panel-${successivo}`}
              className="pannello-nav__link pannello-nav__link--next"
            >
              <span className="pannello-nav__dir">Successivo →</span>
              <span className="pannello-nav__titolo">Pannello {successivo}</span>
            </Link>
          ) : (
            <span />
          )}
        </div>
      </nav>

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

        .pannello-body { padding-block: clamp(48px, 7vw, 96px); }
        .pannello-grid {
          display: grid;
          grid-template-columns: 2fr 1fr;
          gap: clamp(32px, 5vw, 64px);
          align-items: start;
        }
        .pannello-testo { max-width: 70ch; }
        .pannello-testo p {
          font-size: 1.08rem;
          line-height: 1.75;
          color: var(--ink-soft);
          margin: 0 0 14px;
        }
        .pannello-testo p:last-child { margin-bottom: 0; }

        .pannello-nota {
          background: var(--crema-2);
          padding: clamp(28px, 4vw, 44px);
          border-radius: 2px;
        }
        .pannello-nota h2 {
          font-family: var(--font-mono);
          font-size: 0.72rem;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--ink-mute);
          font-weight: 400;
          margin: 0 0 20px;
        }
        .pannello-nota p {
          font-size: 1.05rem;
          line-height: 1.7;
          color: var(--ink-soft);
          margin: 0;
        }

        /* ── Precedente / successivo ── */
        .pannello-nav { border-top: 1px solid var(--rule-soft); }
        .pannello-nav__inner {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: clamp(20px, 4vw, 48px);
          padding-block: clamp(32px, 5vw, 56px);
        }
        .pannello-nav__link {
          display: flex;
          flex-direction: column;
          gap: 8px;
          color: var(--ink);
          text-decoration: none;
        }
        .pannello-nav__link--next { text-align: right; align-items: flex-end; }
        .pannello-nav__dir {
          font-family: var(--font-mono);
          font-size: 0.72rem;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--ink-mute);
        }
        .pannello-nav__titolo {
          font-family: var(--font-display);
          font-weight: 600;
          font-size: clamp(1.4rem, 2.4vw, 2rem);
          line-height: 1.1;
          transition: color 160ms ease;
        }
        .pannello-nav__link:hover .pannello-nav__titolo { color: var(--accent); }

        @media (max-width: 860px) {
          .pannello-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 560px) {
          .pannello-hero h1 { font-size: clamp(1.8rem, 7vw, 2.4rem); }
        }
      `}</style>
    </>
  );
}
