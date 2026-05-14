import type { Aufenthalte, Tiere, Zimmer, LeistungenMedikamente } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { IconPencil } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function formatDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

interface AufenthalteViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Aufenthalte | null;
  onEdit: (record: Aufenthalte) => void;
  tiereList: Tiere[];
  zimmerList: Zimmer[];
  leistungenMedikamenteList: LeistungenMedikamente[];
}

export function AufenthalteViewDialog({ open, onClose, record, onEdit, tiereList, zimmerList, leistungenMedikamenteList }: AufenthalteViewDialogProps) {
  function getTiereDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return tiereList.find(r => r.record_id === id)?.fields.tier_name ?? '—';
  }

  function getZimmerDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return zimmerList.find(r => r.record_id === id)?.fields.zimmer_nummer ?? '—';
  }

  function getLeistungenMedikamenteDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return leistungenMedikamenteList.find(r => r.record_id === id)?.fields.leistung_bezeichnung ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Aufenthalte anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Tier</Label>
            <p className="text-sm">{getTiereDisplayName(record.fields.aufenthalt_tier)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Ankunftsdatum und -uhrzeit</Label>
            <p className="text-sm">{formatDate(record.fields.aufenthalt_ankunft)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Abreisedatum und -uhrzeit</Label>
            <p className="text-sm">{formatDate(record.fields.aufenthalt_abreise)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zugewiesenes Zimmer</Label>
            <p className="text-sm">{getZimmerDisplayName(record.fields.aufenthalt_zimmer)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Erhaltene Leistungen & Medikamente</Label>
            <p className="text-sm">{getLeistungenMedikamenteDisplayName(record.fields.aufenthalt_leistungen)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Behandlungsnotizen</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.aufenthalt_behandlung ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Gesamtkosten (€)</Label>
            <p className="text-sm">{record.fields.aufenthalt_gesamtkosten ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Sonstige Notizen</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.aufenthalt_notizen ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}