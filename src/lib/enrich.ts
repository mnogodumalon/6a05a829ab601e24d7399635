import type { EnrichedAufenthalte, EnrichedTiere } from '@/types/enriched';
import type { Aufenthalte, Kunden, LeistungenMedikamente, Tiere, Zimmer } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface TiereMaps {
  kundenMap: Map<string, Kunden>;
}

export function enrichTiere(
  tiere: Tiere[],
  maps: TiereMaps
): EnrichedTiere[] {
  return tiere.map(r => ({
    ...r,
    tier_besitzerName: resolveDisplay(r.fields.tier_besitzer, maps.kundenMap, 'kunde_vorname'),
  }));
}

interface AufenthalteMaps {
  tiereMap: Map<string, Tiere>;
  zimmerMap: Map<string, Zimmer>;
  leistungenMedikamenteMap: Map<string, LeistungenMedikamente>;
}

export function enrichAufenthalte(
  aufenthalte: Aufenthalte[],
  maps: AufenthalteMaps
): EnrichedAufenthalte[] {
  return aufenthalte.map(r => ({
    ...r,
    aufenthalt_tierName: resolveDisplay(r.fields.aufenthalt_tier, maps.tiereMap, 'tier_name'),
    aufenthalt_zimmerName: resolveDisplay(r.fields.aufenthalt_zimmer, maps.zimmerMap, 'zimmer_nummer'),
    aufenthalt_leistungenName: resolveDisplay(r.fields.aufenthalt_leistungen, maps.leistungenMedikamenteMap, 'leistung_bezeichnung'),
  }));
}
