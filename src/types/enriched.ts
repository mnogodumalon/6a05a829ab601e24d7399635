import type { Aufenthalte, Tiere } from './app';

export type EnrichedTiere = Tiere & {
  tier_besitzerName: string;
};

export type EnrichedAufenthalte = Aufenthalte & {
  aufenthalt_tierName: string;
  aufenthalt_zimmerName: string;
  aufenthalt_leistungenName: string;
};
