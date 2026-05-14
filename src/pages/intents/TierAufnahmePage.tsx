import { useState, useMemo } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import type { Kunden, Tiere, Zimmer, LeistungenMedikamente } from '@/types/app';
import { KundenDialog } from '@/components/dialogs/KundenDialog';
import { TiereDialog } from '@/components/dialogs/TiereDialog';
import { ZimmerDialog } from '@/components/dialogs/ZimmerDialog';
import { LeistungenMedikamenteDialog } from '@/components/dialogs/LeistungenMedikamenteDialog';
import { Button } from '@/components/ui/button';
import {
  IconUser,
  IconPaw,
  IconBuildingCottage,
  IconCheck,
  IconArrowRight,
  IconArrowLeft,
  IconCalendar,
  IconMoon,
  IconCurrencyEuro,
  IconPlus,
  IconMinus,
  IconCircleCheck,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Kunde' },
  { label: 'Tier' },
  { label: 'Zimmer & Zeitraum' },
  { label: 'Leistungen & Abschluss' },
];

function formatDateTime(dt: string): string {
  if (!dt) return '—';
  const d = new Date(dt);
  if (isNaN(d.getTime())) return dt;
  return d.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function calcNights(ankunft: string, abreise: string): number {
  if (!ankunft || !abreise) return 0;
  const a = new Date(ankunft);
  const b = new Date(abreise);
  if (isNaN(a.getTime()) || isNaN(b.getTime()) || b <= a) return 0;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export default function TierAufnahmePage() {
  const { kunden, tiere, zimmer, leistungenMedikamente, loading, error, fetchAll } = useDashboardData();

  const [step, setStep] = useState(1);

  // Step 1: Kunde
  const [selectedKundeId, setSelectedKundeId] = useState<string | null>(null);
  const [kundenDialogOpen, setKundenDialogOpen] = useState(false);

  // Step 2: Tier
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [tiereDialogOpen, setTiereDialogOpen] = useState(false);

  // Step 3: Zimmer & Zeitraum
  const [selectedZimmerId, setSelectedZimmerId] = useState<string | null>(null);
  const [zimmerDialogOpen, setZimmerDialogOpen] = useState(false);
  const [ankunft, setAnkunft] = useState('');
  const [abreise, setAbreise] = useState('');

  // Step 4: Leistungen
  const [selectedLeistungIds, setSelectedLeistungIds] = useState<string[]>([]);
  const [leistungDialogOpen, setLeistungDialogOpen] = useState(false);
  const [notizen, setNotizen] = useState('');
  const [behandlung, setBehandlung] = useState('');

  // Submission
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Derived data
  const selectedKunde = useMemo(
    () => (selectedKundeId ? kunden.find(k => k.record_id === selectedKundeId) ?? null : null),
    [kunden, selectedKundeId]
  );

  const selectedTier = useMemo(
    () => (selectedTierId ? tiere.find(t => t.record_id === selectedTierId) ?? null : null),
    [tiere, selectedTierId]
  );

  const selectedZimmer = useMemo(
    () => (selectedZimmerId ? zimmer.find(z => z.record_id === selectedZimmerId) ?? null : null),
    [zimmer, selectedZimmerId]
  );

  // Filter animals by selected customer
  const tiereForKunde = useMemo(() => {
    if (!selectedKundeId) return [];
    const expectedUrl = createRecordUrl(APP_IDS.KUNDEN, selectedKundeId);
    return tiere.filter(t => t.fields.tier_besitzer === expectedUrl);
  }, [tiere, selectedKundeId]);

  // Nights calculation
  const nights = useMemo(() => calcNights(ankunft, abreise), [ankunft, abreise]);

  // Selected Leistungen details
  const selectedLeistungen = useMemo(
    () => leistungenMedikamente.filter(l => selectedLeistungIds.includes(l.record_id)),
    [leistungenMedikamente, selectedLeistungIds]
  );

  // Running cost total
  const totalKosten = useMemo(
    () => selectedLeistungen.reduce((sum, l) => sum + (l.fields.leistung_preis ?? 0), 0),
    [selectedLeistungen]
  );

  function toggleLeistung(id: string) {
    setSelectedLeistungIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  }

  async function handleSubmit() {
    if (!selectedTierId || !selectedZimmerId || !ankunft || !abreise) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const leistungenUrls = selectedLeistungIds.map(id =>
        createRecordUrl(APP_IDS.LEISTUNGEN_MEDIKAMENTE, id)
      );
      await LivingAppsService.createAufenthalteEntry({
        aufenthalt_tier: createRecordUrl(APP_IDS.TIERE, selectedTierId),
        aufenthalt_ankunft: ankunft,
        aufenthalt_abreise: abreise,
        aufenthalt_zimmer: createRecordUrl(APP_IDS.ZIMMER, selectedZimmerId),
        aufenthalt_leistungen: leistungenUrls.length > 0 ? leistungenUrls.join(',') : undefined,
        aufenthalt_gesamtkosten: totalKosten,
        aufenthalt_behandlung: behandlung || undefined,
        aufenthalt_notizen: notizen || undefined,
      });
      await fetchAll();
      setSuccess(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Fehler beim Speichern');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setSelectedKundeId(null);
    setSelectedTierId(null);
    setSelectedZimmerId(null);
    setAnkunft('');
    setAbreise('');
    setSelectedLeistungIds([]);
    setNotizen('');
    setBehandlung('');
    setSuccess(false);
    setSubmitError(null);
    setStep(1);
  }

  return (
    <IntentWizardShell
      title="Tier-Aufnahme"
      subtitle="Neuen Aufenthalt in der Tierpension anlegen"
      steps={WIZARD_STEPS}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── STEP 1: Kunde wählen ── */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Schritt 1: Kunden wählen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wähle den Besitzer des Tieres aus oder lege einen neuen Kunden an.
            </p>
          </div>

          <EntitySelectStep
            items={kunden.map((k: Kunden) => ({
              id: k.record_id,
              title: [k.fields.kunde_vorname, k.fields.kunde_nachname].filter(Boolean).join(' ') || '(Kein Name)',
              subtitle: [k.fields.kunde_telefon, k.fields.kunde_email].filter(Boolean).join(' · ') || undefined,
              icon: <IconUser size={20} className="text-primary" />,
            }))}
            onSelect={(id) => {
              setSelectedKundeId(id);
              setSelectedTierId(null);
              setStep(2);
            }}
            searchPlaceholder="Kunde suchen..."
            emptyText="Noch kein Kunde gefunden."
            emptyIcon={<IconUser size={32} />}
            createLabel="Neuen Kunden anlegen"
            onCreateNew={() => setKundenDialogOpen(true)}
            createDialog={
              <KundenDialog
                open={kundenDialogOpen}
                onClose={() => setKundenDialogOpen(false)}
                onSubmit={async (fields) => {
                  await LivingAppsService.createKundenEntry(fields);
                  await fetchAll();
                }}
                enablePhotoScan={AI_PHOTO_SCAN['Kunden']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Kunden']}
              />
            }
          />
        </div>
      )}

      {/* ── STEP 2: Tier wählen ── */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setStep(1)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft size={16} />
              Zurück
            </button>
          </div>

          <div>
            <h2 className="text-lg font-semibold">Schritt 2: Tier wählen</h2>
            {selectedKunde && (
              <p className="text-sm text-muted-foreground mt-1">
                Tiere von{' '}
                <span className="font-medium text-foreground">
                  {[selectedKunde.fields.kunde_vorname, selectedKunde.fields.kunde_nachname]
                    .filter(Boolean)
                    .join(' ')}
                </span>
              </p>
            )}
          </div>

          <EntitySelectStep
            items={tiereForKunde.map((t: Tiere) => ({
              id: t.record_id,
              title: t.fields.tier_name ?? '(Kein Name)',
              subtitle: [
                t.fields.tier_art?.label,
                t.fields.tier_rasse,
                t.fields.tier_besonderheiten,
              ]
                .filter(Boolean)
                .join(' · ') || undefined,
              icon: <IconPaw size={20} className="text-primary" />,
            }))}
            onSelect={(id) => {
              setSelectedTierId(id);
              setStep(3);
            }}
            searchPlaceholder="Tier suchen..."
            emptyText="Kein Tier für diesen Kunden gefunden."
            emptyIcon={<IconPaw size={32} />}
            createLabel="Neues Tier anlegen"
            onCreateNew={() => setTiereDialogOpen(true)}
            createDialog={
              <TiereDialog
                open={tiereDialogOpen}
                onClose={() => setTiereDialogOpen(false)}
                onSubmit={async (fields) => {
                  await LivingAppsService.createTiereEntry(fields);
                  await fetchAll();
                }}
                defaultValues={
                  selectedKundeId
                    ? { tier_besitzer: createRecordUrl(APP_IDS.KUNDEN, selectedKundeId) }
                    : undefined
                }
                kundenList={kunden}
                enablePhotoScan={AI_PHOTO_SCAN['Tiere']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Tiere']}
              />
            }
          />
        </div>
      )}

      {/* ── STEP 3: Zimmer & Zeitraum ── */}
      {step === 3 && (
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setStep(2)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft size={16} />
              Zurück
            </button>
          </div>

          <div>
            <h2 className="text-lg font-semibold">Schritt 3: Zimmer & Zeitraum</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wähle den Aufenthaltszeitraum und das Zimmer.
            </p>
          </div>

          {/* Datetime pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="ankunft" className="text-sm font-medium flex items-center gap-1.5">
                <IconCalendar size={16} className="text-muted-foreground" />
                Ankunft
              </label>
              <input
                id="ankunft"
                type="datetime-local"
                value={ankunft}
                onChange={e => setAnkunft(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="abreise" className="text-sm font-medium flex items-center gap-1.5">
                <IconCalendar size={16} className="text-muted-foreground" />
                Abreise
              </label>
              <input
                id="abreise"
                type="datetime-local"
                value={abreise}
                onChange={e => setAbreise(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* Nights counter */}
          {nights > 0 && (
            <div className="flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-3 w-fit">
              <IconMoon size={18} className="text-primary" />
              <span className="text-sm font-semibold text-primary">
                {nights} {nights === 1 ? 'Nacht' : 'Nächte'}
              </span>
            </div>
          )}

          {/* Room selection */}
          <div className="space-y-3">
            <p className="text-sm font-medium">Zimmer wählen</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {zimmer.map((z: Zimmer) => (
                <button
                  key={z.record_id}
                  onClick={() => setSelectedZimmerId(z.record_id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors overflow-hidden ${
                    selectedZimmerId === z.record_id
                      ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                      : 'border-border bg-card hover:border-primary/40 hover:bg-accent'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        selectedZimmerId === z.record_id ? 'bg-primary' : 'bg-muted'
                      }`}
                    >
                      {selectedZimmerId === z.record_id ? (
                        <IconCheck size={16} stroke={2.5} className="text-primary-foreground" />
                      ) : (
                        <IconBuildingCottage size={16} className="text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        Zimmer {z.fields.zimmer_nummer ?? z.record_id}
                        {z.fields.zimmer_bezeichnung ? ` – ${z.fields.zimmer_bezeichnung}` : ''}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {[
                          z.fields.zimmer_typ?.label,
                          z.fields.zimmer_kapazitaet != null
                            ? `Kapazität: ${z.fields.zimmer_kapazitaet}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* New room button */}
            <Button
              variant="outline"
              onClick={() => setZimmerDialogOpen(true)}
              className="gap-1.5 w-full sm:w-auto"
            >
              <IconPlus size={16} />
              Neues Zimmer anlegen
            </Button>
            <ZimmerDialog
              open={zimmerDialogOpen}
              onClose={() => setZimmerDialogOpen(false)}
              onSubmit={async (fields) => {
                await LivingAppsService.createZimmerEntry(fields);
                await fetchAll();
              }}
              enablePhotoScan={AI_PHOTO_SCAN['Zimmer']}
              enablePhotoLocation={AI_PHOTO_LOCATION['Zimmer']}
            />
          </div>

          {/* Next button */}
          <div className="flex justify-end pt-2">
            <Button
              onClick={() => setStep(4)}
              disabled={!selectedZimmerId || !ankunft || !abreise || nights <= 0}
              className="gap-2"
            >
              Weiter zu Leistungen
              <IconArrowRight size={16} />
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 4: Leistungen & Abschluss ── */}
      {step === 4 && !success && (
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setStep(3)}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <IconArrowLeft size={16} />
              Zurück
            </button>
          </div>

          <div>
            <h2 className="text-lg font-semibold">Schritt 4: Leistungen & Abschluss</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wähle zusätzliche Leistungen und schließe den Aufenthalt ab.
            </p>
          </div>

          {/* Leistungen list */}
          <div className="space-y-3">
            <p className="text-sm font-medium">Zusatzleistungen & Medikamente</p>
            {leistungenMedikamente.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                Noch keine Leistungen vorhanden.
              </p>
            ) : (
              <div className="space-y-2">
                {leistungenMedikamente.map((l: LeistungenMedikamente) => {
                  const selected = selectedLeistungIds.includes(l.record_id);
                  return (
                    <button
                      key={l.record_id}
                      onClick={() => toggleLeistung(l.record_id)}
                      className={`w-full text-left flex items-center gap-3 p-4 rounded-xl border transition-colors overflow-hidden ${
                        selected
                          ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                          : 'border-border bg-card hover:border-primary/40 hover:bg-accent'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          selected ? 'bg-primary' : 'bg-muted'
                        }`}
                      >
                        {selected ? (
                          <IconMinus size={14} stroke={2.5} className="text-primary-foreground" />
                        ) : (
                          <IconPlus size={14} className="text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">
                          {l.fields.leistung_bezeichnung ?? '(Keine Bezeichnung)'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {[
                            l.fields.leistung_kategorie?.label,
                            l.fields.leistung_beschreibung,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      {l.fields.leistung_preis != null && (
                        <span className="text-sm font-semibold shrink-0 text-foreground">
                          {l.fields.leistung_preis.toFixed(2)} €
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <Button
              variant="outline"
              onClick={() => setLeistungDialogOpen(true)}
              className="gap-1.5 w-full sm:w-auto"
            >
              <IconPlus size={16} />
              Neue Leistung anlegen
            </Button>
            <LeistungenMedikamenteDialog
              open={leistungDialogOpen}
              onClose={() => setLeistungDialogOpen(false)}
              onSubmit={async (fields) => {
                await LivingAppsService.createLeistungenMedikamenteEntry(fields);
                await fetchAll();
              }}
              enablePhotoScan={AI_PHOTO_SCAN['LeistungenMedikamente']}
              enablePhotoLocation={AI_PHOTO_LOCATION['LeistungenMedikamente']}
            />
          </div>

          {/* Running cost total */}
          {selectedLeistungen.length > 0 && (
            <div className="flex items-center justify-between rounded-xl bg-primary/10 px-4 py-3">
              <span className="text-sm font-medium text-primary">
                {selectedLeistungen.length} Leistung{selectedLeistungen.length !== 1 ? 'en' : ''} ausgewählt
              </span>
              <span className="text-base font-bold text-primary flex items-center gap-1">
                <IconCurrencyEuro size={18} />
                {totalKosten.toFixed(2)}
              </span>
            </div>
          )}

          {/* Optional fields */}
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="behandlung" className="text-sm font-medium">
                Behandlung / Besondere Hinweise
              </label>
              <textarea
                id="behandlung"
                value={behandlung}
                onChange={e => setBehandlung(e.target.value)}
                rows={2}
                placeholder="z.B. Medikamentengabe, besondere Pflege..."
                className="w-full rounded-md border bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="notizen" className="text-sm font-medium">
                Notizen
              </label>
              <textarea
                id="notizen"
                value={notizen}
                onChange={e => setNotizen(e.target.value)}
                rows={2}
                placeholder="Interne Notizen zum Aufenthalt..."
                className="w-full rounded-md border bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* Summary panel */}
          <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
            <div className="bg-muted/50 px-4 py-3 border-b">
              <h3 className="font-semibold text-sm">Zusammenfassung</h3>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex items-start gap-3">
                <IconUser size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Kunde</p>
                  <p className="text-sm font-medium truncate">
                    {selectedKunde
                      ? [selectedKunde.fields.kunde_vorname, selectedKunde.fields.kunde_nachname]
                          .filter(Boolean)
                          .join(' ')
                      : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <IconPaw size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Tier</p>
                  <p className="text-sm font-medium truncate">
                    {selectedTier
                      ? `${selectedTier.fields.tier_name ?? '—'}${selectedTier.fields.tier_art?.label ? ` (${selectedTier.fields.tier_art.label})` : ''}`
                      : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <IconBuildingCottage size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Zimmer</p>
                  <p className="text-sm font-medium truncate">
                    {selectedZimmer
                      ? `Zimmer ${selectedZimmer.fields.zimmer_nummer ?? ''}${selectedZimmer.fields.zimmer_bezeichnung ? ` – ${selectedZimmer.fields.zimmer_bezeichnung}` : ''}`
                      : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <IconCalendar size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Zeitraum</p>
                  <p className="text-sm font-medium">
                    {formatDateTime(ankunft)} → {formatDateTime(abreise)}
                    {nights > 0 && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({nights} {nights === 1 ? 'Nacht' : 'Nächte'})
                      </span>
                    )}
                  </p>
                </div>
              </div>
              {selectedLeistungen.length > 0 && (
                <div className="flex items-start gap-3">
                  <IconCurrencyEuro size={16} className="text-muted-foreground mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">Leistungen</p>
                    <ul className="space-y-0.5 mt-0.5">
                      {selectedLeistungen.map(l => (
                        <li key={l.record_id} className="flex items-center justify-between gap-2 text-sm">
                          <span className="truncate min-w-0">{l.fields.leistung_bezeichnung}</span>
                          <span className="shrink-0 font-medium">
                            {l.fields.leistung_preis != null
                              ? `${l.fields.leistung_preis.toFixed(2)} €`
                              : '—'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
              <div className="border-t pt-3 flex items-center justify-between">
                <span className="text-sm font-semibold">Gesamtkosten</span>
                <span className="text-base font-bold text-primary flex items-center gap-1">
                  <IconCurrencyEuro size={16} />
                  {totalKosten.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Submit error */}
          {submitError && (
            <p className="text-sm text-destructive rounded-lg bg-destructive/10 px-4 py-3">
              {submitError}
            </p>
          )}

          {/* Submit button */}
          <div className="flex justify-end pt-2">
            <Button
              onClick={handleSubmit}
              disabled={submitting || !selectedTierId || !selectedZimmerId || !ankunft || !abreise || nights <= 0}
              className="gap-2 min-w-[180px]"
            >
              {submitting ? (
                'Wird gespeichert...'
              ) : (
                <>
                  <IconCheck size={16} />
                  Aufenthalt anlegen
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* ── SUCCESS ── */}
      {step === 4 && success && (
        <div className="flex flex-col items-center justify-center py-16 gap-6 text-center">
          <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
            <IconCircleCheck size={32} className="text-green-600 dark:text-green-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Aufenthalt erfolgreich angelegt!</h2>
            <p className="text-sm text-muted-foreground mt-2 max-w-sm">
              {selectedTier?.fields.tier_name ?? 'Das Tier'} wurde für{' '}
              {nights} {nights === 1 ? 'Nacht' : 'Nächte'} eingecheckt.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={handleReset} variant="outline" className="gap-2">
              <IconPlus size={16} />
              Neuen Aufenthalt anlegen
            </Button>
            <Button asChild>
              <a href="#/aufenthalte" className="gap-2 inline-flex items-center">
                Alle Aufenthalte anzeigen
                <IconArrowRight size={16} />
              </a>
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
