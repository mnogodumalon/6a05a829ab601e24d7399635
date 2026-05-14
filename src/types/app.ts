// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Zimmer {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    zimmer_nummer?: string;
    zimmer_bezeichnung?: string;
    zimmer_typ?: LookupValue;
    zimmer_kapazitaet?: number;
    zimmer_beschreibung?: string;
  };
}

export interface LeistungenMedikamente {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    leistung_bezeichnung?: string;
    leistung_kategorie?: LookupValue;
    leistung_beschreibung?: string;
    leistung_preis?: number;
  };
}

export interface Kunden {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kunde_vorname?: string;
    kunde_nachname?: string;
    kunde_telefon?: string;
    kunde_email?: string;
    kunde_strasse?: string;
    kunde_hausnummer?: string;
    kunde_plz?: string;
    kunde_ort?: string;
    kunde_notizen?: string;
  };
}

export interface Tiere {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    tier_name?: string;
    tier_art?: LookupValue;
    tier_rasse?: string;
    tier_geburtsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    tier_geschlecht?: LookupValue;
    tier_farbe?: string;
    tier_besonderheiten?: string;
    tier_besitzer?: string; // applookup -> URL zu 'Kunden' Record
  };
}

export interface Aufenthalte {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    aufenthalt_tier?: string; // applookup -> URL zu 'Tiere' Record
    aufenthalt_ankunft?: string; // Format: YYYY-MM-DD oder ISO String
    aufenthalt_abreise?: string; // Format: YYYY-MM-DD oder ISO String
    aufenthalt_zimmer?: string; // applookup -> URL zu 'Zimmer' Record
    aufenthalt_leistungen?: string; // applookup -> URL zu 'LeistungenMedikamente' Record
    aufenthalt_behandlung?: string;
    aufenthalt_gesamtkosten?: number;
    aufenthalt_notizen?: string;
  };
}

export const APP_IDS = {
  ZIMMER: '6a05a7fd0d3f7bd9bcf89818',
  LEISTUNGEN_MEDIKAMENTE: '6a05a80763a5a56e92842c14',
  KUNDEN: '6a05a80819f0d1fbba1dc88b',
  TIERE: '6a05a80912cb08f6ed92b8a0',
  AUFENTHALTE: '6a05a809d7bdfe80e0a8eab7',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'zimmer': {
    zimmer_typ: [{ key: "einzelzimmer", label: "Einzelzimmer" }, { key: "doppelzimmer", label: "Doppelzimmer" }, { key: "gruppenraum", label: "Gruppenraum" }, { key: "intensivpflege", label: "Intensivpflege" }, { key: "quarantaenezimmer", label: "Quarantänezimmer" }],
  },
  'leistungen_&_medikamente': {
    leistung_kategorie: [{ key: "zusatzleistung", label: "Zusatzleistung" }, { key: "medikament", label: "Medikament" }],
  },
  'tiere': {
    tier_art: [{ key: "hund", label: "Hund" }, { key: "katze", label: "Katze" }, { key: "vogel", label: "Vogel" }, { key: "kaninchen", label: "Kaninchen" }, { key: "meerschweinchen", label: "Meerschweinchen" }, { key: "hamster", label: "Hamster" }, { key: "reptil", label: "Reptil" }, { key: "sonstige", label: "Sonstige" }],
    tier_geschlecht: [{ key: "maennlich", label: "Männlich" }, { key: "weiblich", label: "Weiblich" }, { key: "kastriert_maennlich", label: "Kastriert (männlich)" }, { key: "kastriert_weiblich", label: "Kastriert (weiblich)" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'zimmer': {
    'zimmer_nummer': 'string/text',
    'zimmer_bezeichnung': 'string/text',
    'zimmer_typ': 'lookup/select',
    'zimmer_kapazitaet': 'number',
    'zimmer_beschreibung': 'string/textarea',
  },
  'leistungen_&_medikamente': {
    'leistung_bezeichnung': 'string/text',
    'leistung_kategorie': 'lookup/radio',
    'leistung_beschreibung': 'string/textarea',
    'leistung_preis': 'number',
  },
  'kunden': {
    'kunde_vorname': 'string/text',
    'kunde_nachname': 'string/text',
    'kunde_telefon': 'string/tel',
    'kunde_email': 'string/email',
    'kunde_strasse': 'string/text',
    'kunde_hausnummer': 'string/text',
    'kunde_plz': 'string/text',
    'kunde_ort': 'string/text',
    'kunde_notizen': 'string/textarea',
  },
  'tiere': {
    'tier_name': 'string/text',
    'tier_art': 'lookup/select',
    'tier_rasse': 'string/text',
    'tier_geburtsdatum': 'date/date',
    'tier_geschlecht': 'lookup/radio',
    'tier_farbe': 'string/text',
    'tier_besonderheiten': 'string/textarea',
    'tier_besitzer': 'applookup/select',
  },
  'aufenthalte': {
    'aufenthalt_tier': 'applookup/select',
    'aufenthalt_ankunft': 'date/datetimeminute',
    'aufenthalt_abreise': 'date/datetimeminute',
    'aufenthalt_zimmer': 'applookup/select',
    'aufenthalt_leistungen': 'applookup/select',
    'aufenthalt_behandlung': 'string/textarea',
    'aufenthalt_gesamtkosten': 'number',
    'aufenthalt_notizen': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateZimmer = StripLookup<Zimmer['fields']>;
export type CreateLeistungenMedikamente = StripLookup<LeistungenMedikamente['fields']>;
export type CreateKunden = StripLookup<Kunden['fields']>;
export type CreateTiere = StripLookup<Tiere['fields']>;
export type CreateAufenthalte = StripLookup<Aufenthalte['fields']>;