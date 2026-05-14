import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Zimmer, LeistungenMedikamente, Kunden, Tiere, Aufenthalte } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [zimmer, setZimmer] = useState<Zimmer[]>([]);
  const [leistungenMedikamente, setLeistungenMedikamente] = useState<LeistungenMedikamente[]>([]);
  const [kunden, setKunden] = useState<Kunden[]>([]);
  const [tiere, setTiere] = useState<Tiere[]>([]);
  const [aufenthalte, setAufenthalte] = useState<Aufenthalte[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [zimmerData, leistungenMedikamenteData, kundenData, tiereData, aufenthalteData] = await Promise.all([
        LivingAppsService.getZimmer(),
        LivingAppsService.getLeistungenMedikamente(),
        LivingAppsService.getKunden(),
        LivingAppsService.getTiere(),
        LivingAppsService.getAufenthalte(),
      ]);
      setZimmer(zimmerData);
      setLeistungenMedikamente(leistungenMedikamenteData);
      setKunden(kundenData);
      setTiere(tiereData);
      setAufenthalte(aufenthalteData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [zimmerData, leistungenMedikamenteData, kundenData, tiereData, aufenthalteData] = await Promise.all([
          LivingAppsService.getZimmer(),
          LivingAppsService.getLeistungenMedikamente(),
          LivingAppsService.getKunden(),
          LivingAppsService.getTiere(),
          LivingAppsService.getAufenthalte(),
        ]);
        setZimmer(zimmerData);
        setLeistungenMedikamente(leistungenMedikamenteData);
        setKunden(kundenData);
        setTiere(tiereData);
        setAufenthalte(aufenthalteData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const zimmerMap = useMemo(() => {
    const m = new Map<string, Zimmer>();
    zimmer.forEach(r => m.set(r.record_id, r));
    return m;
  }, [zimmer]);

  const leistungenMedikamenteMap = useMemo(() => {
    const m = new Map<string, LeistungenMedikamente>();
    leistungenMedikamente.forEach(r => m.set(r.record_id, r));
    return m;
  }, [leistungenMedikamente]);

  const kundenMap = useMemo(() => {
    const m = new Map<string, Kunden>();
    kunden.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kunden]);

  const tiereMap = useMemo(() => {
    const m = new Map<string, Tiere>();
    tiere.forEach(r => m.set(r.record_id, r));
    return m;
  }, [tiere]);

  return { zimmer, setZimmer, leistungenMedikamente, setLeistungenMedikamente, kunden, setKunden, tiere, setTiere, aufenthalte, setAufenthalte, loading, error, fetchAll, zimmerMap, leistungenMedikamenteMap, kundenMap, tiereMap };
}