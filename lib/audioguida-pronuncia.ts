/**
 * Pronuncia dei termini difficili per la sintesi vocale di xAI (campo `replace`).
 *
 * Regole di xAI per le chiavi: solo lettere, cifre, apostrofi e spazi, parole
 * intere, senza distinzione fra maiuscole e minuscole; vince la più lunga.
 * I valori fra barre sono IPA, letti simbolo per simbolo: un errore non dà
 * errore, dà una pronuncia sbagliata detta con sicurezza. Ogni voce nuova va
 * quindi ascoltata.
 *
 * Prima dell'invio lo script toglie trattini e accenti dalle parole che qui
 * compaiono senza (vedi `testoParlato` in `scripts/genera-audio.ts`).
 */
import type { Lingua } from './audioguida';

/** Parole francesi presenti in entrambe le lingue. */
const FRANCESE: Record<string, string> = {
  'dame jeanne': '/dam ʒan/',
  'porte enfant': '/pɔʁt ɑ̃ˈfɑ̃/',
  barrique: '/baˈʁik/',
  barriques: '/baˈʁik/',
  tonneau: '/tɔˈno/',
  tonneaux: '/tɔˈno/',
};

export const PRONUNCIA: Record<Lingua, Record<string, string>> = {
  // La voce italiana legge bene l'italiano e il dialetto: servono solo le
  // parole francesi.
  it: { ...FRANCESE },

  // La voce inglese leggerebbe all'inglese nomi italiani e termini dialettali.
  en: {
    ...FRANCESE,
    palmento: '/palˈmento/',
    palmentari: '/palmenˈtari/',
    masserie: '/masseˈrie/',
    capasone: '/kapaˈzone/',
    mulazze: '/muˈlattse/',
    fisculi: '/ˈfiskuli/',
    oleificio: '/oleiˈfitʃo/',
    cantina: '/kanˈtina/',
    carissimo: '/kaˈrissimo/',
    margarita: '/marɡaˈrita/',
    museo: '/muˈzɛo/',
    lupo: '/ˈlupo/',
    alessandro: '/alesˈsandro/',
    puglia: '/ˈpuʎʎa/',
    croccoli: '/ˈkrɔkkoli/',
    chiantaturu: '/kjantaˈturu/',
    'lu limmu': '/lu ˈlimmu/',
    "lu 'mmile": '/lu ˈmmile/',
    stricaturu: '/strikaˈturu/',
    lavaturu: '/lavaˈturu/',
    panari: '/paˈnari/',
    cannizzo: '/kanˈnittso/',
  },
};
