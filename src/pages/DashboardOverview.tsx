import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichAufenthalte } from '@/lib/enrich';
import type { EnrichedAufenthalte } from '@/types/enriched';
import type { Zimmer, Aufenthalte } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate, formatCurrency } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { IconAlertCircle, IconTool, IconRefresh, IconCheck, IconPlus, IconPencil, IconTrash, IconBed, IconDog, IconCalendar, IconUsers, IconBuildingHospital, IconCurrencyEuro, IconLogout, IconLogin, IconChevronRight, IconClipboardCheck } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { AufenthalteDialog } from '@/components/dialogs/AufenthalteDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';

const APPGROUP_ID = '6a05a829ab601e24d7399635';
const REPAIR_ENDPOINT = '/claude/build/repair';

type DialogMode = 'create' | 'edit' | null;

export default function DashboardOverview() {
  const {
    zimmer, leistungenMedikamente, kunden, tiere, aufenthalte,
    zimmerMap, leistungenMedikamenteMap, kundenMap, tiereMap,
    loading, error, fetchAll,
  } = useDashboardData();

  // ALL hooks before early returns!
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [editAufenthalt, setEditAufenthalt] = useState<Aufenthalte | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedAufenthalte | null>(null);
  const [preselectedZimmerId, setPreselectedZimmerId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'alle' | 'belegt' | 'frei'>('alle');

  const today = new Date().toISOString().slice(0, 16);

  const enrichedAufenthalte = useMemo(
    () => enrichAufenthalte(aufenthalte, { tiereMap, zimmerMap, leistungenMedikamenteMap }),
    [aufenthalte, tiereMap, zimmerMap, leistungenMedikamenteMap]
  );

  // Active stays: no departure or departure in future
  const activeAufenthalte = useMemo(() => {
    return enrichedAufenthalte.filter(a => {
      if (!a.fields.aufenthalt_abreise) return true;
      return a.fields.aufenthalt_abreise >= today;
    });
  }, [enrichedAufenthalte, today]);

  // Map zimmer_id -> active stays
  const zimmerBelegung = useMemo(() => {
    const map = new Map<string, EnrichedAufenthalte[]>();
    activeAufenthalte.forEach(a => {
      const zid = extractRecordId(a.fields.aufenthalt_zimmer);
      if (!zid) return;
      if (!map.has(zid)) map.set(zid, []);
      map.get(zid)!.push(a);
    });
    return map;
  }, [activeAufenthalte]);

  const belegteZimmer = useMemo(() => zimmer.filter(z => zimmerBelegung.has(z.record_id)), [zimmer, zimmerBelegung]);
  const freieZimmer = useMemo(() => zimmer.filter(z => !zimmerBelegung.has(z.record_id)), [zimmer, zimmerBelegung]);

  const gesamtumsatz = useMemo(() => {
    return aufenthalte.reduce((sum, a) => sum + (a.fields.aufenthalt_gesamtkosten ?? 0), 0);
  }, [aufenthalte]);

  const filteredZimmer = useMemo(() => {
    if (filterStatus === 'belegt') return belegteZimmer;
    if (filterStatus === 'frei') return freieZimmer;
    return zimmer;
  }, [filterStatus, zimmer, belegteZimmer, freieZimmer]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const handleCreateForZimmer = (zimmerId: string) => {
    setPreselectedZimmerId(zimmerId);
    setEditAufenthalt(null);
    setDialogMode('create');
  };

  const handleEdit = (a: Aufenthalte) => {
    setEditAufenthalt(a);
    setPreselectedZimmerId(null);
    setDialogMode('edit');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteAufenthalteEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  };

  const getDefaultValuesForCreate = () => {
    if (!preselectedZimmerId) return undefined;
    return {
      aufenthalt_zimmer: createRecordUrl(APP_IDS.ZIMMER, preselectedZimmerId),
    };
  };

  return (
    <div className="space-y-6">
      {/* Workflow-Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a href="#/intents/tier-aufnahme" className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 min-w-0 overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <IconDog size={18} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground truncate">Tier aufnehmen</p>
            <p className="text-xs text-muted-foreground truncate">Kunden, Tier, Zimmer & Leistungen in einem Schritt</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
        <a href="#/intents/aufenthalt-abschluss" className="bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 min-w-0 overflow-hidden">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <IconClipboardCheck size={18} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground truncate">Aufenthalt abschließen</p>
            <p className="text-xs text-muted-foreground truncate">Behandlung ergänzen, Kosten bestätigen & Abreise setzen</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Zimmer gesamt"
          value={String(zimmer.length)}
          description={`${freieZimmer.length} frei · ${belegteZimmer.length} belegt`}
          icon={<IconBed size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Aktuelle Gäste"
          value={String(activeAufenthalte.length)}
          description="Tiere im Haus"
          icon={<IconDog size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Kunden"
          value={String(kunden.length)}
          description="Registrierte Besitzer"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Gesamtumsatz"
          value={gesamtumsatz > 0 ? formatCurrency(gesamtumsatz) : '—'}
          description="Alle Aufenthalte"
          icon={<IconCurrencyEuro size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Zimmer-Belegungsübersicht */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <IconBuildingHospital size={18} className="text-primary shrink-0" />
            <h2 className="font-semibold text-foreground truncate">Zimmerbelegung</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-border overflow-hidden">
              {(['alle', 'belegt', 'frei'] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setFilterStatus(s)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${filterStatus === s ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'}`}
                >
                  {s === 'alle' ? 'Alle' : s === 'belegt' ? 'Belegt' : 'Frei'}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={() => { setPreselectedZimmerId(null); setEditAufenthalt(null); setDialogMode('create'); }}>
              <IconPlus size={14} className="shrink-0 mr-1" />
              <span className="hidden sm:inline">Neuer Aufenthalt</span>
              <span className="sm:hidden">Neu</span>
            </Button>
          </div>
        </div>

        {filteredZimmer.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <IconBed size={48} stroke={1.5} className="text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Keine Zimmer gefunden</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-0 divide-y sm:divide-y-0">
            {filteredZimmer.map(zimmerItem => {
              const stays = zimmerBelegung.get(zimmerItem.record_id) ?? [];
              const isBelegt = stays.length > 0;
              return (
                <ZimmerCard
                  key={zimmerItem.record_id}
                  zimmer={zimmerItem}
                  stays={stays}
                  isBelegt={isBelegt}
                  onCreateStay={() => handleCreateForZimmer(zimmerItem.record_id)}
                  onEditStay={handleEdit}
                  onDeleteStay={setDeleteTarget}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Aktuelle Aufenthalte Liste */}
      {activeAufenthalte.length > 0 && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
            <IconCalendar size={18} className="text-primary shrink-0" />
            <h2 className="font-semibold text-foreground">Aktuelle Aufenthalte</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Tier</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden sm:table-cell">Zimmer</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden md:table-cell">Ankunft</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden md:table-cell">Abreise</th>
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground hidden lg:table-cell">Kosten</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {activeAufenthalte.map(a => (
                  <tr key={a.record_id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-medium text-foreground truncate block max-w-[120px]">
                        {a.aufenthalt_tierName || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-muted-foreground">{a.aufenthalt_zimmerName || '—'}</span>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-muted-foreground">{a.fields.aufenthalt_ankunft ? formatDate(a.fields.aufenthalt_ankunft) : '—'}</span>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-muted-foreground">{a.fields.aufenthalt_abreise ? formatDate(a.fields.aufenthalt_abreise) : '—'}</span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className="text-muted-foreground">{formatCurrency(a.fields.aufenthalt_gesamtkosten)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => handleEdit(a)}
                          className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                          title="Bearbeiten"
                        >
                          <IconPencil size={14} className="shrink-0" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(a)}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                          title="Löschen"
                        >
                          <IconTrash size={14} className="shrink-0" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <AufenthalteDialog
        open={dialogMode !== null}
        onClose={() => { setDialogMode(null); setEditAufenthalt(null); setPreselectedZimmerId(null); }}
        onSubmit={async (fields) => {
          if (dialogMode === 'edit' && editAufenthalt) {
            await LivingAppsService.updateAufenthalteEntry(editAufenthalt.record_id, fields);
          } else {
            await LivingAppsService.createAufenthalteEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={dialogMode === 'edit' ? editAufenthalt?.fields : getDefaultValuesForCreate()}
        tiereList={tiere}
        zimmerList={zimmer}
        leistungenMedikamenteList={leistungenMedikamente}
        enablePhotoScan={AI_PHOTO_SCAN['Aufenthalte']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Aufenthalte']}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Aufenthalt löschen"
        description={`Aufenthalt von „${deleteTarget?.aufenthalt_tierName || 'diesem Tier'}" wirklich löschen?`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function ZimmerCard({
  zimmer,
  stays,
  isBelegt,
  onCreateStay,
  onEditStay,
  onDeleteStay,
}: {
  zimmer: Zimmer;
  stays: EnrichedAufenthalte[];
  isBelegt: boolean;
  onCreateStay: () => void;
  onEditStay: (a: Aufenthalte) => void;
  onDeleteStay: (a: EnrichedAufenthalte) => void;
}) {
  return (
    <div className={`p-4 border-b sm:border-b-0 sm:border-r border-border last:border-r-0 min-h-[140px] flex flex-col gap-3 transition-colors ${isBelegt ? 'bg-orange-50/40' : 'bg-green-50/30'}`}>
      {/* Zimmer Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <IconBed size={14} className={`shrink-0 ${isBelegt ? 'text-orange-500' : 'text-green-600'}`} />
            <span className="font-semibold text-sm text-foreground truncate">
              {zimmer.fields.zimmer_nummer ? `Zi. ${zimmer.fields.zimmer_nummer}` : zimmer.fields.zimmer_bezeichnung || 'Zimmer'}
            </span>
          </div>
          {zimmer.fields.zimmer_bezeichnung && zimmer.fields.zimmer_nummer && (
            <p className="text-xs text-muted-foreground truncate mt-0.5">{zimmer.fields.zimmer_bezeichnung}</p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Badge
            variant="outline"
            className={`text-xs px-2 py-0.5 ${isBelegt ? 'border-orange-300 text-orange-700 bg-orange-50' : 'border-green-300 text-green-700 bg-green-50'}`}
          >
            {isBelegt ? 'Belegt' : 'Frei'}
          </Badge>
        </div>
      </div>

      {/* Zimmer Typ & Kapazität */}
      {(zimmer.fields.zimmer_typ || zimmer.fields.zimmer_kapazitaet) && (
        <div className="flex flex-wrap gap-1">
          {zimmer.fields.zimmer_typ && (
            <span className="text-xs text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
              {zimmer.fields.zimmer_typ.label}
            </span>
          )}
          {zimmer.fields.zimmer_kapazitaet && (
            <span className="text-xs text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
              max. {zimmer.fields.zimmer_kapazitaet} Tier{zimmer.fields.zimmer_kapazitaet !== 1 ? 'e' : ''}
            </span>
          )}
        </div>
      )}

      {/* Current Stays */}
      <div className="flex-1 space-y-2">
        {stays.map(stay => (
          <div key={stay.record_id} className="rounded-lg bg-white/80 border border-border/60 p-2.5 flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <IconDog size={12} className="text-muted-foreground shrink-0" />
                <span className="text-xs font-medium text-foreground truncate">{stay.aufenthalt_tierName || '—'}</span>
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {stay.fields.aufenthalt_ankunft && (
                  <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                    <IconLogin size={10} className="shrink-0" />
                    {formatDate(stay.fields.aufenthalt_ankunft)}
                  </span>
                )}
                {stay.fields.aufenthalt_abreise && (
                  <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                    <IconLogout size={10} className="shrink-0" />
                    {formatDate(stay.fields.aufenthalt_abreise)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => onEditStay(stay)}
                className="p-1 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
                title="Bearbeiten"
              >
                <IconPencil size={12} className="shrink-0" />
              </button>
              <button
                onClick={() => onDeleteStay(stay)}
                className="p-1 rounded hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                title="Löschen"
              >
                <IconTrash size={12} className="shrink-0" />
              </button>
            </div>
          </div>
        ))}

        {!isBelegt && (
          <button
            onClick={onCreateStay}
            className="w-full rounded-lg border-2 border-dashed border-green-200 hover:border-green-400 hover:bg-green-50/50 transition-colors py-2 px-3 flex items-center justify-center gap-1.5 text-xs text-green-600 hover:text-green-700"
          >
            <IconPlus size={12} className="shrink-0" />
            Tier einbuchen
          </button>
        )}

        {isBelegt && stays.length < (zimmer.fields.zimmer_kapazitaet ?? 1) && (
          <button
            onClick={onCreateStay}
            className="w-full rounded-lg border-2 border-dashed border-orange-200 hover:border-orange-400 hover:bg-orange-50/50 transition-colors py-2 px-3 flex items-center justify-center gap-1.5 text-xs text-orange-600 hover:text-orange-700"
          >
            <IconPlus size={12} className="shrink-0" />
            Weiteres Tier
          </button>
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
