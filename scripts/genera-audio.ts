/**
 * Genera gli audio dell'audioguida con la sintesi vocale di xAI.
 *
 *   npm run audio:genera                     tutti gli audio mancanti
 *   npm run audio:genera -- 4                solo il pannello 4 (entrambe le lingue)
 *   npm run audio:genera -- 4 en --forza     rigenera il pannello 4 in inglese
 *   npm run audio:genera -- --mostra 1 it    stampa il testo che verrebbe letto, senza chiamare xAI
 *   npm run audio:genera -- --prova          brano breve letto da più voci, per sceglierle
 *   npm run audio:genera -- --prova --voci=eve,ara,leo
 *
 * Testi da `content/audioguida.csv` (via `lib/audioguida.ts`), audio in
 * `public/audio/panel-N-<lingua>.mp3`. La chiave sta in `.env.local` come
 * `XAI_API_KEY`.
 *
 * Documentazione: https://docs.x.ai/developers/model-capabilities/audio/text-to-speech
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { getPannelli, LINGUE, nomePannello, type Lingua, type Pannello } from '../lib/audioguida';
import { PRONUNCIA } from '../lib/audioguida-pronuncia';

// ── Impostazioni ─────────────────────────────────────────────────────────────

/** Voce per lingua. Da scegliere ascoltando le prove (`--prova`). */
const VOCE: Record<Lingua, string> = { it: 'celeste', en: 'ara' };

/** Poco sotto il normale (1.0): chi ascolta con difficoltà segue meglio. */
const VELOCITA = 0.95;

/** 64 kbps bastano per il parlato e dimezzano il peso rispetto ai 128 predefiniti. */
const FORMATO = { codec: 'mp3', sample_rate: 24000, bit_rate: 64000 } as const;

/** Voci provate con `--prova` se non se ne indicano altre con `--voci=`. */
const VOCI_DA_PROVARE = ['eve', 'ara', 'sal', 'leo', 'rex', 'luna', 'celeste', 'orion'];

const CARTELLA_AUDIO = path.join(process.cwd(), 'public', 'audio');
const CARTELLA_PROVE = path.join(process.cwd(), 'audio-prove');

const ENDPOINT = 'https://api.x.ai/v1/tts';

// ── Testo da leggere ─────────────────────────────────────────────────────────

/** Nome del museo detto negli audio: in inglese «Museo» diventa «Museum». */
const MUSEO: Record<Lingua, string> = {
  it: 'Museo Palmento Margarita',
  en: 'Palmento Margarita Museum',
};

/**
 * «Museo Palmento Margarita. Pannello 2: Pompa manuale.» Nei pannelli senza
 * titolo d'area si dice solo il numero, poi si parte dal primo titoletto.
 */
function apertura(p: Pannello, lingua: Lingua): string {
  const nome = nomePannello(p.n, lingua);
  const titolo = p.titolo?.[lingua];
  return `${MUSEO[lingua]}. ${titolo ? `${nome}: ${titolo}` : nome}.`;
}

/**
 * Adatta un testo scritto alla lettura:
 * - via le virgolette «», che la documentazione non dice come vengano lette;
 * - apostrofo tipografico → dritto, l'unico ammesso nelle chiavi di `replace`;
 * - in inglese «Museo Palmento Margarita» → «Palmento Margarita Museum»;
 * - trattini e accenti tolti dalle parole che in `PRONUNCIA` sono scritte
 *   senza, perché le chiavi non ammettono trattini.
 */
function testoParlato(testo: string, lingua: Lingua): string {
  let t = testo.replace(/[«»]/g, '').replace(/[’‘]/g, "'");
  t = t.replace(/\b(dame|porte)-(jeanne|enfant)\b/gi, '$1 $2');
  if (lingua === 'en') {
    t = t.replace(/Stricatùru/g, 'Stricaturu').replace(/Lavatùru/g, 'Lavaturu');
    // Il testo scritto tiene il nome italiano; a voce si dice in inglese.
    t = t.replace(/Museo Palmento Margarita/g, MUSEO.en);
  }
  return t;
}

/** Chiude con un punto i titoletti che non hanno punteggiatura finale. */
const conPunto = (s: string) => (/[.!?…)]$/.test(s) ? s : `${s}.`);

/**
 * Struttura della lettura, con i tag di xAI usati con parsimonia: la
 * documentazione consiglia la punteggiatura e pochi tag ben piazzati.
 *
 *   apertura                                [long-pause]
 *   titoletto.  [pause]  paragrafo          [long-pause]
 *   titoletto.  [pause]  paragrafo …
 *
 * I titoletti che nominano un termine dialettale («Fisculi», «Lu limmu»…)
 * sono detti con `<emphasis>`. Con una sola sezione il titoletto ripete il
 * titolo del pannello e viene omesso.
 */
export function componiLettura(p: Pannello, lingua: Lingua): string {
  const sezioni = p.sezioni[lingua];
  const conTitoletti = sezioni.length > 1;

  const corpo = sezioni.map((s) => {
    const paragrafo = testoParlato(s.testo, lingua);
    if (!conTitoletti) return paragrafo;

    const titoletto = conPunto(testoParlato(s.titolo, lingua));
    const detto = s.titolo.includes('«') ? `<emphasis>${titoletto}</emphasis>` : titoletto;
    return `${detto} [pause]\n${paragrafo}`;
  });

  return [apertura(p, lingua), ...corpo].join('\n\n[long-pause]\n\n');
}

// ── Chiamata a xAI ───────────────────────────────────────────────────────────

const attendi = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sintetizza(testo: string, lingua: Lingua, voce: string): Promise<Buffer> {
  const corpo = JSON.stringify({
    text: testo,
    voice_id: voce,
    language: lingua,
    output_format: FORMATO,
    speed: VELOCITA,
    replace: PRONUNCIA[lingua],
  });

  for (let tentativo = 1; ; tentativo++) {
    const risposta = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.XAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: corpo,
    });

    if (risposta.ok) return Buffer.from(await risposta.arrayBuffer());

    // Limite di frequenza o errore temporaneo: si riprova con attesa crescente.
    const temporaneo = [429, 500, 502, 503].includes(risposta.status);
    if (temporaneo && tentativo < 5) {
      const ms = 2 ** tentativo * 1000;
      console.log(`  xAI ha risposto ${risposta.status}, riprovo fra ${ms / 1000} s…`);
      await attendi(ms);
      continue;
    }

    throw new Error(`xAI ha risposto ${risposta.status}: ${await risposta.text()}`);
  }
}

// ── Comandi ──────────────────────────────────────────────────────────────────

function caricaChiave() {
  const env = path.join(process.cwd(), '.env.local');
  if (existsSync(env)) process.loadEnvFile(env);
  if (!process.env.XAI_API_KEY) {
    throw new Error('Manca XAI_API_KEY in .env.local (vedi .env.local.example).');
  }
}

const kb = (b: Buffer) => `${Math.round(b.length / 1024)} KB`;

async function genera(pannelli: Pannello[], lingue: Lingua[], forza: boolean) {
  mkdirSync(CARTELLA_AUDIO, { recursive: true });

  for (const p of pannelli) {
    for (const lingua of lingue) {
      const file = path.join(CARTELLA_AUDIO, `panel-${p.n}-${lingua}.mp3`);
      const nome = path.relative(process.cwd(), file);
      if (existsSync(file) && !forza) {
        console.log(`= ${nome} esiste già (usa --forza per rigenerarlo)`);
        continue;
      }
      const testo = componiLettura(p, lingua);
      const audio = await sintetizza(testo, lingua, VOCE[lingua]);
      writeFileSync(file, audio);
      console.log(`✓ ${nome} — ${testo.length} caratteri, ${kb(audio)}`);
    }
  }
}

/** Lo stesso brano breve (pannello 2) letto da più voci, in entrambe le lingue. */
async function prova(voci: string[]) {
  mkdirSync(CARTELLA_PROVE, { recursive: true });
  const brano = getPannelli().find((p) => p.n === 2) ?? getPannelli()[0];

  for (const voce of voci) {
    for (const lingua of LINGUE) {
      const file = path.join(CARTELLA_PROVE, `${voce}-${lingua}.mp3`);
      const audio = await sintetizza(componiLettura(brano, lingua), lingua, voce);
      writeFileSync(file, audio);
      console.log(`✓ ${path.relative(process.cwd(), file)} — ${kb(audio)}`);
    }
  }
  console.log(`\nAscolta i file in ${path.relative(process.cwd(), CARTELLA_PROVE)}/ e scegli una voce per lingua.`);
}

async function main() {
  const argomenti = process.argv.slice(2);
  const opzioni = new Set(argomenti.filter((a) => a.startsWith('--')));
  const numeri = argomenti.filter((a) => /^\d+$/.test(a)).map(Number);
  const lingueScelte = argomenti.filter((a): a is Lingua => (LINGUE as string[]).includes(a));

  const tutti = getPannelli();
  const pannelli = numeri.length ? tutti.filter((p) => numeri.includes(p.n)) : tutti;
  const lingue = lingueScelte.length ? lingueScelte : LINGUE;

  if (numeri.some((n) => !tutti.some((p) => p.n === n))) {
    throw new Error(`Pannelli esistenti: da 1 a ${tutti.length}.`);
  }

  if (opzioni.has('--mostra')) {
    for (const p of pannelli) {
      for (const lingua of lingue) {
        const testo = componiLettura(p, lingua);
        console.log(`\n── Pannello ${p.n} · ${lingua} · ${testo.length} caratteri ──\n\n${testo}`);
      }
    }
    return;
  }

  caricaChiave();

  if (opzioni.has('--prova')) {
    const voci = argomenti.find((a) => a.startsWith('--voci='))?.slice('--voci='.length);
    await prova(voci ? voci.split(',').map((v) => v.trim()).filter(Boolean) : VOCI_DA_PROVARE);
    return;
  }

  await genera(pannelli, lingue, opzioni.has('--forza'));
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
