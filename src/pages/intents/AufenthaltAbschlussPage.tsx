import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import type { Aufenthalte, LeistungenMedikamente } from '@/types/app';
import { AufenthalteDialog } from '@/components/dialogs/AufenthalteDialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  IconPaw,
  IconBuildingCastle,
  IconCalendar,
  IconCurrencyEuro,
  IconCheck,
  IconArrowRight,
  IconArrowLeft,
  IconClipboard,
  IconMedicineSyrup,
  IconPlus,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Aufenthalt wählen' },
  { label: 'Behandlung & Leistungen' },
  { label: 'Abrechnung & Abschluss' },
];

function formatDateTime(val: string | undefined): string {
  if (!val) return '—';
  const d = new Date(val);
  if (isNaN(d.getTime())) return val;
  return d.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function calcNights(ankunft: string | undefined, abreise: string | undefined): number {
  if (!ankunft || !abreise) return 0;
  const a = new Date(ankunft).getTime();
  const b = new Date(abreise).getTime();
  if (isNaN(a) || isNaN(b) || b <= a) return 0;
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

// Parse multi-value applookup field (may be stored as string URL or JSON array string)
function parseLeistungenIds(val: string | undefined): string[] {
  if (!val) return [];
  // Try JSON array
  try {
    const parsed = JSON.parse(val);
    if (Array.isArray(parsed)) {
      return parsed.map((u: unknown) => {
        const id = extractRecordId(u);
        return id ?? String(u);
      }).filter(Boolean);
    }
  } catch { /* not JSON */ }
  // Single URL
  const id = extractRecordId(val);
  if (id) return [id];
  return [];
}

export default function AufenthaltAbschlussPage() {
  const { aufenthalte, tiere, zimmer, leistungenMedikamente, loading, error, fetchAll } = useDashboardData();
  const [searchParams, setSearchParams] = useSearchParams();

  // Step state — initialise from URL
  const initialStep = (() => {
    const s = parseInt(searchParams.get('step') ?? '', 10);
    return s >= 1 && s <= 3 ? s : 1;
  })();
  const [currentStep, setCurrentStep] = useState(initialStep);

  // Selected aufenthalt
  const [selectedAufenthaltId, setSelectedAufenthaltId] = useState<string | null>(
    searchParams.get('aufenthaltId') ?? null
  );

  // Step 2 fields
  const [behandlung, setBehandlung] = useState('');
  const [notizen, setNotizen] = useState('');
  const [selectedLeistungIds, setSelectedLeistungIds] = useState<Set<string>>(new Set());
  const [savingStep2, setSavingStep2] = useState(false);
  const [step2Error, setStep2Error] = useState<string | null>(null);

  // Step 3 fields
  const [gesamtkosten, setGesamtkosten] = useState<string>('');
  const [savingStep3, setSavingStep3] = useState(false);
  const [step3Error, setStep3Error] = useState<string | null>(null);
  const [abgeschlossen, setAbgeschlossen] = useState(false);
  const [finalBetrag, setFinalBetrag] = useState<number>(0);

  // Dialog
  const [dialogOpen, setDialogOpen] = useState(false);

  // Sync step to URL
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (currentStep > 1) {
      params.set('step', String(currentStep));
    } else {
      params.delete('step');
    }
    if (selectedAufenthaltId) {
      params.set('aufenthaltId', selectedAufenthaltId);
    } else {
      params.delete('aufenthaltId');
    }
    setSearchParams(params, { replace: true });
  }, [currentStep, selectedAufenthaltId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Deep-link: if aufenthaltId in URL, jump to step 2
  useEffect(() => {
    const urlId = searchParams.get('aufenthaltId');
    if (urlId && !selectedAufenthaltId) {
      setSelectedAufenthaltId(urlId);
      const urlStep = parseInt(searchParams.get('step') ?? '', 10);
      if (urlStep >= 2) {
        setCurrentStep(urlStep);
      } else {
        setCurrentStep(2);
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Derived: selected aufenthalt record
  const selectedAufenthalt = useMemo(
    () => aufenthalte.find(a => a.record_id === selectedAufenthaltId) ?? null,
    [aufenthalte, selectedAufenthaltId]
  );

  // Derived: tier and zimmer for selected aufenthalt
  const aufenthaltTier = useMemo(() => {
    if (!selectedAufenthalt) return null;
    const id = extractRecordId(selectedAufenthalt.fields.aufenthalt_tier);
    return tiere.find(t => t.record_id === id) ?? null;
  }, [selectedAufenthalt, tiere]);

  const aufenthaltZimmer = useMemo(() => {
    if (!selectedAufenthalt) return null;
    const id = extractRecordId(selectedAufenthalt.fields.aufenthalt_zimmer);
    return zimmer.find(z => z.record_id === id) ?? null;
  }, [selectedAufenthalt, zimmer]);

  // Derived: currently assigned leistungen IDs
  const assignedLeistungIds = useMemo(() => {
    if (!selectedAufenthalt) return new Set<string>();
    return new Set(parseLeistungenIds(selectedAufenthalt.fields.aufenthalt_leistungen));
  }, [selectedAufenthalt]);

  // When aufenthalt changes, sync step 2 state
  useEffect(() => {
    if (!selectedAufenthalt) return;
    setBehandlung(selectedAufenthalt.fields.aufenthalt_behandlung ?? '');
    setNotizen(selectedAufenthalt.fields.aufenthalt_notizen ?? '');
    setSelectedLeistungIds(new Set(parseLeistungenIds(selectedAufenthalt.fields.aufenthalt_leistungen)));
  }, [selectedAufenthalt]);

  // Running total of selected leistungen
  const leistungenTotal = useMemo(() => {
    let sum = 0;
    for (const id of selectedLeistungIds) {
      const lm = leistungenMedikamente.find(l => l.record_id === id);
      if (lm?.fields.leistung_preis) sum += lm.fields.leistung_preis;
    }
    return sum;
  }, [selectedLeistungIds, leistungenMedikamente]);

  // Sync gesamtkosten from leistungenTotal when entering step 3
  useEffect(() => {
    if (currentStep === 3) {
      setGesamtkosten(leistungenTotal > 0 ? String(leistungenTotal) : '');
    }
  }, [currentStep]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Handlers ----

  function handleSelectAufenthalt(id: string) {
    setSelectedAufenthaltId(id);
    setAbgeschlossen(false);
    setStep2Error(null);
    setStep3Error(null);
    setCurrentStep(2);
  }

  function handleToggleLeistung(id: string, checked: boolean) {
    setSelectedLeistungIds(prev => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function handleSaveStep2() {
    if (!selectedAufenthaltId) return;
    setSavingStep2(true);
    setStep2Error(null);
    try {
      const leistungenUrls = Array.from(selectedLeistungIds).map(id =>
        createRecordUrl(APP_IDS.LEISTUNGEN_MEDIKAMENTE, id)
      );
      await LivingAppsService.updateAufenthalteEntry(selectedAufenthaltId, {
        aufenthalt_behandlung: behandlung,
        aufenthalt_notizen: notizen,
        // Cast needed: field typed as string but API accepts array for multi applookup
        aufenthalt_leistungen: leistungenUrls.length > 0 ? (leistungenUrls as unknown as string) : undefined,
      });
      await fetchAll();
      setCurrentStep(3);
    } catch (e) {
      setStep2Error(e instanceof Error ? e.message : 'Fehler beim Speichern');
    } finally {
      setSavingStep2(false);
    }
  }

  async function handleAbschliessen() {
    if (!selectedAufenthaltId || !selectedAufenthalt) return;
    setSavingStep3(true);
    setStep3Error(null);
    try {
      const betrag = parseFloat(gesamtkosten) || 0;

      // Only update abreise if it's not already set to a past date
      const existingAbreise = selectedAufenthalt.fields.aufenthalt_abreise;
      const now = new Date();
      const abreiseIsPast = existingAbreise && new Date(existingAbreise) < now;

      const updateFields: Partial<Aufenthalte['fields']> = {
        aufenthalt_gesamtkosten: betrag,
      };

      if (!abreiseIsPast) {
        updateFields.aufenthalt_abreise = now.toISOString().slice(0, 16);
      }

      await LivingAppsService.updateAufenthalteEntry(selectedAufenthaltId, updateFields);
      await fetchAll();
      setFinalBetrag(betrag);
      setAbgeschlossen(true);
    } catch (e) {
      setStep3Error(e instanceof Error ? e.message : 'Fehler beim Abschließen');
    } finally {
      setSavingStep3(false);
    }
  }

  // ---- Items for EntitySelectStep ----
  const aufenthalteItems = useMemo(() => {
    return aufenthalte.map(a => {
      const tierId = extractRecordId(a.fields.aufenthalt_tier);
      const tier = tiere.find(t => t.record_id === tierId);
      const zimmerId = extractRecordId(a.fields.aufenthalt_zimmer);
      const zimmerRecord = zimmer.find(z => z.record_id === zimmerId);
      const tierName = tier?.fields.tier_name ?? 'Unbekanntes Tier';
      const zimmerNr = zimmerRecord?.fields.zimmer_nummer
        ? `Zimmer ${zimmerRecord.fields.zimmer_nummer}`
        : 'Kein Zimmer';
      const ankunft = formatDateTime(a.fields.aufenthalt_ankunft);
      const abreise = a.fields.aufenthalt_abreise ? formatDateTime(a.fields.aufenthalt_abreise) : 'offen';
      return {
        id: a.record_id,
        title: tierName,
        subtitle: `${zimmerNr} · ${ankunft} – ${abreise}`,
        icon: <IconPaw size={18} className="text-primary" stroke={1.5} />,
        stats: [
          { label: 'Ankunft', value: ankunft },
          { label: 'Abreise', value: abreise },
        ],
      };
    });
  }, [aufenthalte, tiere, zimmer]);

  // Nights for step 3
  const nights = useMemo(() => {
    if (!selectedAufenthalt) return 0;
    return calcNights(
      selectedAufenthalt.fields.aufenthalt_ankunft,
      selectedAufenthalt.fields.aufenthalt_abreise
    );
  }, [selectedAufenthalt]);

  // Selected leistungen objects
  const selectedLeistungenList = useMemo(
    () => leistungenMedikamente.filter(l => selectedLeistungIds.has(l.record_id)),
    [leistungenMedikamente, selectedLeistungIds]
  );

  return (
    <IntentWizardShell
      title="Aufenthalt abschließen"
      subtitle="Behandlung dokumentieren, Leistungen erfassen und Abrechnung erstellen"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ---- STEP 1: Aufenthalt wählen ---- */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold mb-1">Welchen Aufenthalt möchtest du abschließen?</h2>
            <p className="text-sm text-muted-foreground">Wähle den Aufenthalt aus der Liste aus.</p>
          </div>
          <EntitySelectStep
            items={aufenthalteItems}
            onSelect={handleSelectAufenthalt}
            searchPlaceholder="Tier oder Zimmer suchen…"
            emptyIcon={<IconPaw size={32} stroke={1.5} />}
            emptyText="Keine Aufenthalte gefunden."
            createLabel="Neuen Aufenthalt anlegen"
            onCreateNew={() => setDialogOpen(true)}
            createDialog={
              <AufenthalteDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                onSubmit={async (fields) => {
                  await LivingAppsService.createAufenthalteEntry(fields);
                  await fetchAll();
                }}
                tiereList={tiere}
                zimmerList={zimmer}
                leistungenMedikamenteList={leistungenMedikamente}
                enablePhotoScan={AI_PHOTO_SCAN['Aufenthalte']}
                enablePhotoLocation={AI_PHOTO_LOCATION['Aufenthalte']}
              />
            }
          />
        </div>
      )}

      {/* ---- STEP 2: Behandlung & Leistungen ---- */}
      {currentStep === 2 && selectedAufenthalt && (
        <div className="space-y-6">
          {/* Context bar */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <IconPaw size={18} className="text-primary" stroke={1.5} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">
                {aufenthaltTier?.fields.tier_name ?? 'Tier'}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {aufenthaltZimmer?.fields.zimmer_nummer
                  ? `Zimmer ${aufenthaltZimmer.fields.zimmer_nummer}`
                  : 'Kein Zimmer'}
                {' · '}
                {formatDateTime(selectedAufenthalt.fields.aufenthalt_ankunft)}
              </p>
            </div>
            <button
              className="text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
              onClick={() => setCurrentStep(1)}
            >
              Ändern
            </button>
          </div>

          {/* Behandlungsnotizen */}
          <div className="space-y-2">
            <Label htmlFor="behandlung" className="flex items-center gap-2">
              <IconClipboard size={15} stroke={1.5} />
              Behandlungsnotizen
            </Label>
            <Textarea
              id="behandlung"
              value={behandlung}
              onChange={e => setBehandlung(e.target.value)}
              placeholder="Behandlungen, Beobachtungen, Besonderheiten…"
              rows={4}
              className="w-full"
            />
          </div>

          {/* Leistungen & Medikamente */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2">
                <IconMedicineSyrup size={15} stroke={1.5} />
                Leistungen & Medikamente
              </Label>
              <span className="text-sm font-semibold text-primary">
                Gesamt: {leistungenTotal.toFixed(2)} €
              </span>
            </div>

            {leistungenMedikamente.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Keine Leistungen verfügbar.
              </p>
            ) : (
              <div className="space-y-2">
                {leistungenMedikamente.map((lm: LeistungenMedikamente) => {
                  const checked = selectedLeistungIds.has(lm.record_id);
                  return (
                    <label
                      key={lm.record_id}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors overflow-hidden ${
                        checked
                          ? 'bg-primary/5 border-primary/30'
                          : 'bg-card hover:bg-accent'
                      }`}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(val) => handleToggleLeistung(lm.record_id, !!val)}
                        className="shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {lm.fields.leistung_bezeichnung ?? '—'}
                        </p>
                        {lm.fields.leistung_beschreibung && (
                          <p className="text-xs text-muted-foreground truncate">
                            {lm.fields.leistung_beschreibung}
                          </p>
                        )}
                      </div>
                      <span className="text-sm font-semibold shrink-0 tabular-nums">
                        {lm.fields.leistung_preis != null
                          ? `${lm.fields.leistung_preis.toFixed(2)} €`
                          : '—'}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Live total badge */}
            {selectedLeistungIds.size > 0 && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-primary/10 border border-primary/20">
                <span className="text-sm font-medium text-primary">
                  {selectedLeistungIds.size} Leistung{selectedLeistungIds.size !== 1 ? 'en' : ''} ausgewählt
                </span>
                <span className="text-sm font-bold text-primary tabular-nums">
                  {leistungenTotal.toFixed(2)} €
                </span>
              </div>
            )}
          </div>

          {/* Notizen */}
          <div className="space-y-2">
            <Label htmlFor="notizen">Interne Notizen</Label>
            <Textarea
              id="notizen"
              value={notizen}
              onChange={e => setNotizen(e.target.value)}
              placeholder="Weitere Hinweise für die interne Dokumentation…"
              rows={3}
              className="w-full"
            />
          </div>

          {step2Error && (
            <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
              {step2Error}
            </p>
          )}

          {/* Navigation */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(1)}
              className="gap-2"
            >
              <IconArrowLeft size={16} stroke={1.5} />
              Zurück
            </Button>
            <Button
              onClick={handleSaveStep2}
              disabled={savingStep2}
              className="flex-1 gap-2"
            >
              {savingStep2 ? 'Speichern…' : (
                <>
                  Weiter
                  <IconArrowRight size={16} stroke={1.5} />
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* ---- STEP 3: Abrechnung & Abschluss ---- */}
      {currentStep === 3 && selectedAufenthalt && !abgeschlossen && (
        <div className="space-y-6">
          {/* Summary card */}
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/30">
              <h3 className="font-semibold text-sm">Zusammenfassung</h3>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Tier */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <IconPaw size={16} className="text-primary" stroke={1.5} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Tier</p>
                  <p className="font-medium text-sm truncate">
                    {aufenthaltTier?.fields.tier_name ?? '—'}
                  </p>
                  {aufenthaltTier?.fields.tier_art && typeof aufenthaltTier.fields.tier_art === 'object' && (
                    <p className="text-xs text-muted-foreground">
                      {(aufenthaltTier.fields.tier_art as { label: string }).label}
                      {aufenthaltTier.fields.tier_rasse ? ` · ${aufenthaltTier.fields.tier_rasse}` : ''}
                    </p>
                  )}
                </div>
              </div>

              {/* Zimmer */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <IconBuildingCastle size={16} className="text-primary" stroke={1.5} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Zimmer</p>
                  <p className="font-medium text-sm truncate">
                    {aufenthaltZimmer?.fields.zimmer_nummer
                      ? `Zimmer ${aufenthaltZimmer.fields.zimmer_nummer}`
                      : '—'}
                  </p>
                  {aufenthaltZimmer?.fields.zimmer_bezeichnung && (
                    <p className="text-xs text-muted-foreground truncate">
                      {aufenthaltZimmer.fields.zimmer_bezeichnung}
                    </p>
                  )}
                </div>
              </div>

              {/* Zeitraum */}
              <div className="flex items-start gap-3 sm:col-span-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                  <IconCalendar size={16} className="text-primary" stroke={1.5} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Zeitraum</p>
                  <p className="font-medium text-sm">
                    {formatDateTime(selectedAufenthalt.fields.aufenthalt_ankunft)}
                    {' – '}
                    {selectedAufenthalt.fields.aufenthalt_abreise
                      ? formatDateTime(selectedAufenthalt.fields.aufenthalt_abreise)
                      : 'jetzt'}
                  </p>
                  {nights > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {nights} Nacht{nights !== 1 ? 'nächte' : ''}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Leistungen Aufschlüsselung */}
          {selectedLeistungenList.length > 0 && (
            <div className="rounded-2xl border bg-card overflow-hidden">
              <div className="p-4 border-b bg-muted/30">
                <h3 className="font-semibold text-sm">Leistungen & Medikamente</h3>
              </div>
              <div className="divide-y">
                {selectedLeistungenList.map(lm => (
                  <div key={lm.record_id} className="flex items-center justify-between p-3 gap-3 overflow-hidden">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {lm.fields.leistung_bezeichnung ?? '—'}
                      </p>
                      {lm.fields.leistung_kategorie && typeof lm.fields.leistung_kategorie === 'object' && (
                        <p className="text-xs text-muted-foreground">
                          {(lm.fields.leistung_kategorie as { label: string }).label}
                        </p>
                      )}
                    </div>
                    <span className="text-sm font-semibold shrink-0 tabular-nums">
                      {lm.fields.leistung_preis != null
                        ? `${lm.fields.leistung_preis.toFixed(2)} €`
                        : '—'}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between p-3 bg-muted/20 gap-3">
                  <span className="text-sm font-semibold">Summe Leistungen</span>
                  <span className="text-sm font-bold tabular-nums">{leistungenTotal.toFixed(2)} €</span>
                </div>
              </div>
            </div>
          )}

          {/* Gesamtkosten */}
          <div className="space-y-2">
            <Label htmlFor="gesamtkosten" className="flex items-center gap-2">
              <IconCurrencyEuro size={15} stroke={1.5} />
              Gesamtkosten (€)
            </Label>
            <Input
              id="gesamtkosten"
              type="number"
              min="0"
              step="0.01"
              value={gesamtkosten}
              onChange={e => setGesamtkosten(e.target.value)}
              placeholder="0.00"
              className="w-full max-w-xs"
            />
            <p className="text-xs text-muted-foreground">
              Vorausgefüllt mit der Summe der Leistungen. Du kannst den Betrag anpassen.
            </p>
          </div>

          {step3Error && (
            <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
              {step3Error}
            </p>
          )}

          {/* Navigation */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(2)}
              className="gap-2"
            >
              <IconArrowLeft size={16} stroke={1.5} />
              Zurück
            </Button>
            <Button
              onClick={handleAbschliessen}
              disabled={savingStep3}
              className="flex-1 gap-2"
            >
              {savingStep3 ? 'Abschließen…' : (
                <>
                  <IconCheck size={16} stroke={2} />
                  Aufenthalt abschließen
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* ---- Step 2 guard: no aufenthalt selected ---- */}
      {currentStep === 2 && !selectedAufenthalt && (
        <div className="text-center py-12 text-muted-foreground space-y-3">
          <IconPaw size={36} stroke={1} className="mx-auto opacity-30" />
          <p className="text-sm">Kein Aufenthalt ausgewählt.</p>
          <Button variant="outline" size="sm" onClick={() => setCurrentStep(1)}>
            <IconArrowLeft size={14} stroke={1.5} className="mr-1.5" />
            Zurück zu Schritt 1
          </Button>
        </div>
      )}

      {/* ---- Step 3 guard: no aufenthalt selected ---- */}
      {currentStep === 3 && !selectedAufenthalt && (
        <div className="text-center py-12 text-muted-foreground space-y-3">
          <IconPaw size={36} stroke={1} className="mx-auto opacity-30" />
          <p className="text-sm">Kein Aufenthalt ausgewählt.</p>
          <Button variant="outline" size="sm" onClick={() => setCurrentStep(1)}>
            <IconArrowLeft size={14} stroke={1.5} className="mr-1.5" />
            Zurück zu Schritt 1
          </Button>
        </div>
      )}

      {/* ---- SUCCESS STATE ---- */}
      {currentStep === 3 && abgeschlossen && (
        <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
          <div className="w-16 h-16 rounded-2xl bg-green-100 flex items-center justify-center">
            <IconCheck size={28} className="text-green-600" stroke={2.5} />
          </div>
          <div>
            <h2 className="text-xl font-bold mb-1">Aufenthalt abgeschlossen!</h2>
            <p className="text-muted-foreground text-sm max-w-xs">
              Der Aufenthalt von{' '}
              <span className="font-medium text-foreground">
                {aufenthaltTier?.fields.tier_name ?? 'dem Tier'}
              </span>{' '}
              wurde erfolgreich abgeschlossen.
            </p>
          </div>
          <div className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary/10 border border-primary/20">
            <IconCurrencyEuro size={20} className="text-primary" stroke={1.5} />
            <span className="text-2xl font-bold text-primary tabular-nums">
              {finalBetrag.toFixed(2)} €
            </span>
          </div>
          <div className="flex gap-3 mt-2">
            <Button
              variant="outline"
              onClick={() => {
                setSelectedAufenthaltId(null);
                setAbgeschlossen(false);
                setSelectedLeistungIds(new Set());
                setBehandlung('');
                setNotizen('');
                setGesamtkosten('');
                setCurrentStep(1);
              }}
              className="gap-2"
            >
              <IconPlus size={16} stroke={1.5} />
              Weiteren Aufenthalt abschließen
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
