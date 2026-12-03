/**
 * Testi dell'audioguida dei pannelli, letti da `content/audioguida.csv`.
 *
 * Il CSV è l'unica fonte: lo usano sia le pagine /panel-N sia lo script che
 * genera gli audio (`scripts/genera-audio.ts`). Per cambiare un testo si
 * aggiorna il file e si rigenera l'audio di quel pannello.
 *
 * Nel CSV ogni testo è diviso in blocchi da una riga vuota; la prima riga di
 * ogni blocco è il titoletto, il resto è il paragrafo.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

export type Lingua = 'it' | 'en';

export type Sezione = { titolo: string; testo: string };

export type Pannello = {
  n: number;
  /** «panel-1»: l'indirizzo della pagina. */
  slug: string;
  /**
   * Titolo della pagina, solo per i pannelli dedicati a un oggetto. I pannelli
   * con più oggetti non hanno titolo d'area: il testo parte dal primo titoletto.
   */
  titolo: Record<Lingua, string> | null;
  /** Nome dei file del QR code, senza estensione. */
  qr: string;
  sezioni: Record<Lingua, Sezione[]>;
};

export const LINGUE: Lingua[] = ['it', 'en'];

/**
 * Titoli delle pagine dei pannelli dedicati a un solo oggetto, scritti a mano:
 * nel CSV non c'è una colonna apposita. Gli altri pannelli (1, 5, 6, 11, 12,
 * 13…) per scelta non hanno titolo d'area.
 */
const TITOLI: Record<number, Record<Lingua, string>> = {
  2: { it: 'Pompa manuale', en: 'Hand pump' },
  3: { it: 'Capasone', en: 'Capasone' },
  4: { it: 'La Cantina Carissimo', en: 'The Cantina Carissimo' },
  7: { it: 'Trinciaforaggio', en: 'Chaff cutter' },
  8: { it: 'Pompa trasportabile per acqua sorgiva', en: 'Portable spring-water pump' },
  9: { it: 'Damigiane', en: 'Demijohns' },
  10: { it: 'La botte', en: 'The barrel' },
};

const FILE_CSV = path.join(process.cwd(), 'content', 'audioguida.csv');

/**
 * CSV con virgolette doppie (RFC 4180): i campi tra virgolette possono
 * contenere virgole, a-capo e virgolette raddoppiate.
 */
function leggiCsv(testo: string): string[][] {
  const righe: string[][] = [];
  let riga: string[] = [];
  let campo = '';
  let traVirgolette = false;

  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];

    if (traVirgolette) {
      if (c === '"' && testo[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') {
        traVirgolette = false;
      } else {
        campo += c;
      }
      continue;
    }

    if (c === '"') traVirgolette = true;
    else if (c === ',') {
      riga.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && testo[i + 1] === '\n') i++;
      riga.push(campo);
      righe.push(riga);
      riga = [];
      campo = '';
    } else campo += c;
  }

  if (campo || riga.length) {
    riga.push(campo);
    righe.push(riga);
  }
  return righe.filter((r) => r.some((c) => c.trim()));
}

function dividiSezioni(testo: string): Sezione[] {
  return testo
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((blocco) => {
      const [titolo, ...resto] = blocco.trim().split('\n');
      return { titolo: titolo.trim(), testo: resto.join(' ').trim() };
    })
    .filter((s) => s.titolo);
}

let cache: Pannello[] | null = null;

export function getPannelli(): Pannello[] {
  if (cache) return cache;

  // La prima riga è l'intestazione delle colonne.
  const [, ...righe] = leggiCsv(readFileSync(FILE_CSV, 'utf8'));

  cache = righe.map(([pagina, qr, it, en]) => {
    const match = /^panel-(\d+)$/.exec(pagina.trim());
    if (!match) throw new Error(`audioguida.csv: pagina non valida «${pagina}»`);
    const n = Number(match[1]);
    return {
      n,
      slug: `panel-${n}`,
      titolo: TITOLI[n] ?? null,
      qr: qr.trim(),
      sezioni: { it: dividiSezioni(it), en: dividiSezioni(en) },
    };
  });

  return cache;
}

/** «Pannello 3» / «Panel 3»: in testa alla pagina quando manca un titolo. */
export function nomePannello(n: number, lingua: Lingua): string {
  return lingua === 'it' ? `Pannello ${n}` : `Panel ${n}`;
}

export function getPannello(slug: string): Pannello | undefined {
  return getPannelli().find((p) => p.slug === slug);
}

/** Percorso pubblico dell'audio di un pannello in una lingua. */
export function audioSrc(n: number, lingua: Lingua): string {
  return `/audio/panel-${n}-${lingua}.mp3`;
}
