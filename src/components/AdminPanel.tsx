import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { checkIsAdmin, sendSignInLink, signOut } from '../services/auth';
import { MOHAMMEDIA_SPOTS } from '../data/mohammediaSpots';
import { FISH_SPECIES } from '../data/fishSpecies';
import { fishToRow } from '../utils/fishOverrides';
import { clearDebug, debugLog, getDebugEntries, subscribeDebug, type DebugLevel } from '../utils/debug';
import { CloseIcon, RefreshIcon } from './Icons';
import AdminSpotMap from './AdminSpotMap';

type View = 'overview' | 'spots' | 'fish' | 'catches' | 'pins' | 'content' | 'admins' | 'terminal';
type Toast = { text: string; kind: 'ok' | 'err' } | null;

type SpotRow = Record<string, any>;
type FishRow = Record<string, any>;
type CatchRow = Record<string, any>;
type PinRow = Record<string, any>;
type AdminRow = { user_id: string; email: string | null; created_at?: string };

const TIDE_OPTIONS = ['rising', 'falling', 'high', 'low'];
const TIME_OPTIONS = ['dawn', 'day', 'dusk', 'night'];
const BOTTOM_OPTIONS = ['SAND', 'FLAT_ROCK', 'REEF', 'BREAKWATER', 'ESTUARY_MOUTH', 'MIXED'];
const ACCESS_OPTIONS = ['LOW', 'MODERATE', 'HIGH_SURGE_RISK'];
const SECTOR_OPTIONS = ['MED_NORTH', 'STRAIT', 'ATL_NW', 'ATL_CENTRAL', 'ATL_SOUTH'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const emptySpot: SpotRow = {
  id: '', ord: 0, name: '', name_fr: '', name_ar: '', short_name: '', short_fr: '', short_ar: '',
  lat: 33.7, lon: -7.38, type: '', type_fr: '', type_ar: '', terrain: '', rocky: false, max_wave: 2,
  ideal_swell_min: 0.5, ideal_swell_max: 1.5, swell_tolerance: 0.9, best_tide: '', best_times: '',
  ideal_wind_max: 30, preferred_wind_dirs: '', species: '',
  description_en: '', description_fr: '', description_ar: '',
  tip_en: '', tip_fr: '', tip_ar: '', safety_note_en: '', safety_note_fr: '', safety_note_ar: '',
  sector_id: 'ATL_CENTRAL', cell_id: '', shore_face_deg: 320, bottom_type: 'SAND',
  access_risk: 'LOW', best_tide_stage: 'ANY', max_safe_swell_m: 2, max_safe_period_s: 14,
};

const emptyFish: FishRow = {
  id: '', name_en: '', name_fr: '', name_darija: '', name_ar: '', scientific: '', emoji: '🐟',
  category: '', coast: '', habitat: '', depth: '', peak: '', clarity: '', safety: '',
  peak_months: [], best_times: [], preferred_tide: [],
  ideal_swell_min: 0.5, ideal_swell_max: 1.8, water_temp_min: 15, water_temp_max: 22, wind_max: 28,
  baits: [], lures: [], rig: '', tip: '', notes: '', season: '',
};

function splitList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  return String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}
function numOr(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function numOrNull(v: unknown): number | null {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function shortId(id?: string | null): string {
  if (!id) return '—';
  return id.slice(0, 8);
}

/* ------------------------------------------------------------------ */
/* Small form helpers                                                  */
/* ------------------------------------------------------------------ */

function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`adm-field${wide ? ' wide' : ''}`}>
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="adm-check">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function Choice({ options, value, onChange }: { options: string[]; value: unknown; onChange: (v: string) => void }) {
  const set = new Set(splitList(value));
  return (
    <div className="adm-choices">
      {options.map((opt) => {
        const on = set.has(opt);
        return (
          <button
            key={opt}
            type="button"
            className={`adm-choice${on ? ' on' : ''}`}
            aria-pressed={on}
            onClick={() => {
              const next = new Set(set);
              if (on) next.delete(opt); else next.add(opt);
              onChange(Array.from(next).join(','));
            }}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

function SpeciesPicker({ all, value, onChange }: { all: { id: string; label: string }[]; value: unknown; onChange: (v: string) => void }) {
  const [q, setQ] = useState('');
  const selected = useMemo(() => splitList(value), [value]);
  const setSel = new Set(selected);
  const labelOf = useMemo(() => new Map(all.map((f) => [f.id, f.label])), [all]);
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((f) => !needle || f.label.toLowerCase().includes(needle) || f.id.toLowerCase().includes(needle));
  }, [all, q]);
  const toggle = (id: string) => {
    const next = new Set(setSel);
    if (next.has(id)) next.delete(id); else next.add(id);
    onChange(all.filter((f) => next.has(f.id)).map((f) => f.id).join(','));
  };
  return (
    <div className="adm-picker">
      {selected.length > 0 && (
        <div className="adm-picked">
          {selected.map((id) => (
            <button key={id} type="button" className="adm-chip" onClick={() => toggle(id)} title="Remove">
              {labelOf.get(id) ?? id} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Search ${all.length} species…`}
        aria-label="Search species"
      />
      <div className="adm-pick-list" role="listbox" aria-multiselectable="true">
        {results.slice(0, 80).map((f) => (
          <button
            key={f.id}
            type="button"
            role="option"
            aria-selected={setSel.has(f.id)}
            className={`adm-pick-item${setSel.has(f.id) ? ' on' : ''}`}
            onClick={() => toggle(f.id)}
          >
            <span>{f.label}</span>
            <small>{f.id}</small>
          </button>
        ))}
        {results.length === 0 && <p className="adm-muted">No species match.</p>}
      </div>
    </div>
  );
}

function Drawer({
  title, subtitle, dirty, saving, onClose, onSave, onDelete, children,
}: {
  title: string; subtitle?: string; dirty: boolean; saving: boolean; onClose: () => void; onSave: () => void;
  onDelete?: () => void; children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const dirtyRef = useRef(dirty); dirtyRef.current = dirty;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const requestClose = () => {
    if (dirtyRef.current && !confirm('Discard unsaved changes?')) return;
    onClose();
  };

  return (
    <div className="adm-drawer-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) requestClose(); }}>
      <div className="adm-drawer" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={panelRef}>
        <header className="adm-drawer-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button type="button" className="adm-icon-btn" onClick={requestClose} aria-label="Close editor">
            <CloseIcon size={18} />
          </button>
        </header>
        <div className="adm-drawer-body">{children}</div>
        <footer className="adm-drawer-foot">
          {onDelete ? (
            <button type="button" className="adm-btn danger" onClick={onDelete} disabled={saving}>Delete</button>
          ) : <span />}
          <div className="adm-drawer-actions">
            {dirty && <span className="adm-dirty">Unsaved changes</span>}
            <button type="button" className="adm-btn" onClick={requestClose} disabled={saving}>Cancel</button>
            <button type="button" className="adm-btn primary" onClick={onSave} disabled={saving || !dirty}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admin panel                                                         */
/* ------------------------------------------------------------------ */

export default function AdminPanel() {
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [linkSent, setLinkSent] = useState(false);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const [view, setView] = useState<View>('overview');
  const [spots, setSpots] = useState<SpotRow[]>([]);
  const [fish, setFish] = useState<FishRow[]>([]);
  const [pins, setPins] = useState<PinRow[]>([]);
  const [catches, setCatches] = useState<CatchRow[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CatchRow[]>([]);
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [content, setContent] = useState<{ en: string; fr: string; ar: string }>({ en: '', fr: '', ar: '' });
  const [contentDirty, setContentDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [toast, setToast] = useState<Toast>(null);
  const toastTimer = useRef<number | null>(null);
  const [query, setQuery] = useState('');

  // Editors.
  const [spotDraft, setSpotDraft] = useState<SpotRow | null>(null);
  const [spotOrig, setSpotOrig] = useState<SpotRow | null>(null);
  const [fishDraft, setFishDraft] = useState<FishRow | null>(null);
  const [fishOrig, setFishOrig] = useState<FishRow | null>(null);
  const [saving, setSaving] = useState(false);

  // Catch filters + admin form.
  const [catchSpot, setCatchSpot] = useState('all');
  const [catchSpecies, setCatchSpecies] = useState('all');
  const [catchResult, setCatchResult] = useState('all');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);

  // Terminal console state.
  const debugLogs = useSyncExternalStore(subscribeDebug, getDebugEntries, getDebugEntries);
  const [termLevel, setTermLevel] = useState<'all' | DebugLevel>('all');
  const [termSearch, setTermSearch] = useState('');
  const [healthBusy, setHealthBusy] = useState(false);

  const notify = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ text, kind });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), kind === 'err' ? 6000 : 2800);
  }, []);

  const loadAll = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const errs: string[] = [];
    const [s, f, p, c, cp, ad, ct] = await Promise.all([
      supabase.from('spots').select('*').order('ord', { ascending: true }),
      supabase.from('fish_species').select('*').order('id'),
      supabase.from('custom_spots').select('*').order('created_at', { ascending: false }),
      supabase.from('catches').select('*').order('caught_at', { ascending: false }),
      supabase.from('catch_posts').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.rpc('admin_list'),
      supabase.from('app_content').select('value').eq('key', 'local_rules').maybeSingle(),
    ]);
    if (s.error) errs.push('spots: ' + s.error.message); else setSpots((s.data as SpotRow[]) ?? []);
    if (f.error) errs.push('fish_species: ' + f.error.message); else setFish((f.data as FishRow[]) ?? []);
    if (p.error) errs.push('custom_spots: ' + p.error.message); else setPins((p.data as PinRow[]) ?? []);
    if (c.error) errs.push('catches: ' + c.error.message); else setCatches((c.data as CatchRow[]) ?? []);
    if (!cp.error) setCommunityPosts((cp.data as CatchRow[]) ?? []);
    if (ad.error) errs.push('admins: ' + ad.error.message); else setAdmins((ad.data as AdminRow[]) ?? []);
    if (ct.data?.value) {
      try { const v = JSON.parse(ct.data.value); setContent({ en: v.en ?? '', fr: v.fr ?? '', ar: v.ar ?? '' }); setContentDirty(false); } catch { /* keep */ }
    }
    setErrors(errs);
    setLoading(false);
  }, []);

  const deleteCommunityPost = useCallback(async (row: CatchRow) => {
    if (!supabase) return;
    const { error } = await supabase.from('catch_posts').delete().eq('id', row.id);
    if (error) { notify('Delete failed: ' + error.message, 'err'); return; }
    setCommunityPosts((prev) => prev.filter((x) => x.id !== row.id));
    notify('Public catch post deleted.');
  }, [notify]);

  // Auth: track the Supabase user.
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setUser(data.session?.user ?? null); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => { setUser(session?.user ?? null); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  // Check the admins table.
  useEffect(() => {
    if (!user) { setAdmin(null); return; }
    let alive = true;
    setAdmin(null);
    void checkIsAdmin().then((ok) => { if (alive) setAdmin(ok); });
    return () => { alive = false; };
  }, [user?.id]);

  useEffect(() => { if (admin) void loadAll(); }, [admin, loadAll]);
  useEffect(() => { setQuery(''); }, [view]);
  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

  const fishAll = useMemo(
    () => (FISH_SPECIES as any[]).map((f) => ({ id: f.id, label: `${f.emoji || '🐟'} ${f.nameEn} · ${f.nameDarija}` })),
    [],
  );
  const spotNameById = useMemo(() => new Map(spots.map((s) => [s.id, s.name])), [spots]);
  const fishNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of FISH_SPECIES as any[]) m.set(f.id, `${f.emoji || ''} ${f.nameEn}`.trim());
    for (const f of fish) if (f.name_en) m.set(f.id, `${f.emoji || ''} ${f.name_en}`.trim());
    return m;
  }, [fish]);

  /* ---------------- stats ---------------- */
  const stats = useMemo(() => {
    const totalCaught = catches.reduce((a, c) => a + (Number(c.count) || 1), 0);
    const good = catches.filter((c) => c.result === 'good').length;
    const avgPred = catches.length
      ? Math.round(catches.reduce((a, c) => a + (Number(c.predicted_score) || 0), 0) / catches.length)
      : 0;
    const anglers = new Set(catches.map((c) => c.user_id).filter(Boolean)).size;
    const bySpot = new Map<string, number>();
    const bySpecies = new Map<string, number>();
    for (const c of catches) {
      const n = Number(c.count) || 1;
      const sk = c.spot_id || c.spot_name || '—';
      const fk = c.species_id || '—';
      bySpot.set(sk, (bySpot.get(sk) ?? 0) + n);
      bySpecies.set(fk, (bySpecies.get(fk) ?? 0) + n);
    }
    const topSpots = Array.from(bySpot.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const topSpecies = Array.from(bySpecies.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    // Catches per month, last 6 months.
    const months: { label: string; n: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({
        label: d.toLocaleDateString('en-GB', { month: 'short' }),
        n: catches.filter((c) => String(c.caught_date || c.caught_at || '').slice(0, 7) === key).length,
      });
    }
    return { totalCaught, good, avgPred, anglers, topSpots, topSpecies, months };
  }, [catches]);

  /* ---------------- filtered lists ---------------- */
  const q = query.trim().toLowerCase();
  const filteredSpots = useMemo(() => spots.filter((s) => !q || [s.id, s.name, s.name_fr, s.name_ar, s.type].some((v) => String(v ?? '').toLowerCase().includes(q))), [spots, q]);
  const filteredFish = useMemo(() => fish.filter((f) => !q || [f.id, f.name_en, f.name_fr, f.name_darija, f.name_ar, f.scientific, f.category].some((v) => String(v ?? '').toLowerCase().includes(q))), [fish, q]);
  const filteredCatches = useMemo(() => catches.filter((c) => {
    if (catchSpot !== 'all' && (c.spot_id || '') !== catchSpot) return false;
    if (catchSpecies !== 'all' && (c.species_id || '') !== catchSpecies) return false;
    if (catchResult !== 'all' && (c.result || '') !== catchResult) return false;
    if (!q) return true;
    return [c.spot_name, c.spot_id, c.species_id, c.notes, c.result, c.caught_date].some((v) => String(v ?? '').toLowerCase().includes(q));
  }), [catches, catchSpot, catchSpecies, catchResult, q]);
  const filteredPins = useMemo(() => pins.filter((p) => !q || [p.name, p.id, p.notes, p.user_id].some((v) => String(v ?? '').toLowerCase().includes(q))), [pins, q]);

  /* ---------------- spot editor ---------------- */
  const openSpot = (row: SpotRow | null) => {
    const draft = row ? { ...emptySpot, ...row } : { ...emptySpot, ord: spots.length + 1 };
    setSpotOrig(row ? { ...emptySpot, ...row } : null);
    setSpotDraft(draft);
  };
  const spotDirty = !!spotDraft && JSON.stringify(spotDraft) !== JSON.stringify(spotOrig);

  const saveSpot = async () => {
    if (!supabase || !spotDraft) return;
    if (!String(spotDraft.id).trim() || !String(spotDraft.name).trim()) { notify('Spot id and name are required.', 'err'); return; }
    setSaving(true);
    const row = {
      ...spotDraft,
      id: String(spotDraft.id).trim(),
      ord: Math.round(numOr(spotDraft.ord, 0)),
      lat: numOr(spotDraft.lat, 0),
      lon: numOr(spotDraft.lon, 0),
      max_wave: numOrNull(spotDraft.max_wave),
      ideal_swell_min: numOrNull(spotDraft.ideal_swell_min),
      ideal_swell_max: numOrNull(spotDraft.ideal_swell_max),
      swell_tolerance: numOrNull(spotDraft.swell_tolerance),
      ideal_wind_max: numOrNull(spotDraft.ideal_wind_max),
      shore_face_deg: numOrNull(spotDraft.shore_face_deg),
      max_safe_swell_m: numOrNull(spotDraft.max_safe_swell_m),
      max_safe_period_s: numOrNull(spotDraft.max_safe_period_s),
      rocky: !!spotDraft.rocky,
      best_tide: splitList(spotDraft.best_tide).join(','),
      best_times: splitList(spotDraft.best_times).join(','),
      preferred_wind_dirs: splitList(spotDraft.preferred_wind_dirs).join(','),
      species: splitList(spotDraft.species).join(','),
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from('spots').upsert(row, { onConflict: 'id' });
    setSaving(false);
    if (error) { notify('Could not save spot: ' + error.message, 'err'); return; }
    notify('Spot saved.');
    setSpotDraft(null); setSpotOrig(null);
    await loadAll();
  };

  const deleteSpot = async () => {
    if (!supabase || !spotDraft || !spotOrig) return;
    if (!confirm(`Delete spot “${spotOrig.name}”? This cannot be undone.`)) return;
    setSaving(true);
    const { error } = await supabase.from('spots').delete().eq('id', spotOrig.id);
    setSaving(false);
    if (error) { notify('Could not delete: ' + error.message, 'err'); return; }
    notify('Spot deleted.');
    setSpotDraft(null); setSpotOrig(null);
    await loadAll();
  };

  const syncSpotsFromCode = async () => {
    if (!supabase) return;
    if (!confirm(`Sync ${MOHAMMEDIA_SPOTS.length} built-in spots into the database? Existing rows with the same id are overwritten.`)) return;
    setSaving(true);
    const rows = (MOHAMMEDIA_SPOTS as any[]).map((s, i) => ({
      id: s.id, ord: s.order ?? i + 1, name: s.name, name_fr: s.nameFr, name_ar: s.nameAr,
      short_name: s.shortName, short_fr: s.shortFr, short_ar: s.shortAr,
      lat: s.lat, lon: s.lon, type: s.type, type_fr: s.typeFr, type_ar: s.typeAr,
      terrain: s.terrain, rocky: !!s.rocky, max_wave: s.maxWave,
      ideal_swell_min: s.idealSwell?.min ?? 0.5, ideal_swell_max: s.idealSwell?.max ?? 1.5,
      swell_tolerance: s.swellTolerance, best_tide: (s.bestTide || []).join(','),
      best_times: (s.bestTimes || []).join(','), ideal_wind_max: s.idealWindMax,
      preferred_wind_dirs: (s.preferredWindDirs || []).join(','), species: (s.species || []).join(','),
      description_en: s.description?.en ?? '', description_fr: s.description?.fr ?? '', description_ar: s.description?.ar ?? '',
      tip_en: s.tip?.en ?? '', tip_fr: s.tip?.fr ?? '', tip_ar: s.tip?.ar ?? '',
      safety_note_en: s.safetyNote?.en ?? '', safety_note_fr: s.safetyNote?.fr ?? '', safety_note_ar: s.safetyNote?.ar ?? '',
      sector_id: s.sector_id ?? null, cell_id: s.cell_id ?? null, shore_face_deg: s.shore_face_deg ?? null,
      bottom_type: s.bottom_type ?? null, access_risk: s.access_risk ?? null, best_tide_stage: s.best_tide_stage ?? 'ANY',
      max_safe_swell_m: s.hazard_thresholds?.max_safe_swell_m ?? null, max_safe_period_s: s.hazard_thresholds?.max_safe_period_s ?? null,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from('spots').upsert(rows, { onConflict: 'id' });
    setSaving(false);
    if (error) { notify('Sync failed: ' + error.message, 'err'); return; }
    notify(`${rows.length} spots synced from the built-in data.`);
    await loadAll();
  };

  /* ---------------- fish editor ---------------- */
  const openFish = (row: FishRow | null) => {
    const base = row ? { ...emptyFish, ...row } : { ...emptyFish };
    const draft = { ...base, baits: Array.isArray(base.baits) ? base.baits.join(', ') : (base.baits ?? ''), lures: Array.isArray(base.lures) ? base.lures.join(', ') : (base.lures ?? ''), peak_months: Array.isArray(base.peak_months) ? base.peak_months : [], best_times: Array.isArray(base.best_times) ? base.best_times : [], preferred_tide: Array.isArray(base.preferred_tide) ? base.preferred_tide : [] };
    setFishOrig(row ? { ...base } : null);
    setFishDraft(draft);
  };
  const fishDirty = !!fishDraft && JSON.stringify(fishDraft) !== JSON.stringify(fishOrig);

  const saveFish = async () => {
    if (!supabase || !fishDraft) return;
    if (!String(fishDraft.id).trim() || !String(fishDraft.name_en).trim()) { notify('Species id and English name are required.', 'err'); return; }
    setSaving(true);
    const row = {
      ...fishDraft,
      id: String(fishDraft.id).trim(),
      peak_months: (fishDraft.peak_months || []).map(Number).filter((n: number) => n >= 1 && n <= 12),
      best_times: (fishDraft.best_times || []).filter(Boolean),
      preferred_tide: (fishDraft.preferred_tide || []).filter(Boolean),
      ideal_swell_min: numOrNull(fishDraft.ideal_swell_min),
      ideal_swell_max: numOrNull(fishDraft.ideal_swell_max),
      water_temp_min: numOrNull(fishDraft.water_temp_min),
      water_temp_max: numOrNull(fishDraft.water_temp_max),
      wind_max: numOrNull(fishDraft.wind_max),
      baits: splitList(fishDraft.baits),
      lures: splitList(fishDraft.lures),
      notes: fishDraft.notes || null,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from('fish_species').upsert(row, { onConflict: 'id' });
    setSaving(false);
    if (error) { notify('Could not save species: ' + error.message, 'err'); return; }
    notify('Species saved.');
    setFishDraft(null); setFishOrig(null);
    await loadAll();
  };

  const deleteFish = async () => {
    if (!supabase || !fishDraft || !fishOrig) return;
    if (!confirm(`Delete species “${fishOrig.name_en}”? This cannot be undone.`)) return;
    setSaving(true);
    const { error } = await supabase.from('fish_species').delete().eq('id', fishOrig.id);
    setSaving(false);
    if (error) { notify('Could not delete: ' + error.message, 'err'); return; }
    notify('Species deleted.');
    setFishDraft(null); setFishOrig(null);
    await loadAll();
  };

  const syncFishFromCode = async () => {
    if (!supabase) return;
    if (!confirm(`Sync all ${FISH_SPECIES.length} built-in species into the database? Existing rows with the same id are overwritten.`)) return;
    setSaving(true);
    const rows = (FISH_SPECIES as any[]).map(fishToRow);
    let lastErr = '';
    for (let i = 0; i < rows.length; i += 25) {
      const { error } = await supabase.from('fish_species').upsert(rows.slice(i, i + 25), { onConflict: 'id' });
      if (error) { lastErr = error.message; break; }
    }
    setSaving(false);
    if (lastErr) { notify('Sync failed: ' + lastErr, 'err'); return; }
    notify(`${rows.length} species synced from the built-in database.`);
    await loadAll();
  };

  /* ---------------- other actions ---------------- */
  const deleteCatch = async (row: CatchRow) => {
    if (!supabase) return;
    if (!confirm('Delete this catch log for every user?')) return;
    const { error } = await supabase.from('catches').delete().eq('id', row.id);
    if (error) { notify(error.message, 'err'); return; }
    notify('Catch deleted.');
    setCatches((prev) => prev.filter((c) => c.id !== row.id));
  };

  const deletePin = async (row: PinRow) => {
    if (!supabase) return;
    if (!confirm('Delete this saved pin?')) return;
    const { error } = await supabase.from('custom_spots').delete().eq('user_id', row.user_id).eq('id', row.id);
    if (error) { notify(error.message, 'err'); return; }
    notify('Pin deleted.');
    setPins((prev) => prev.filter((p) => !(p.user_id === row.user_id && p.id === row.id)));
  };

  const saveContent = async () => {
    if (!supabase) return;
    setSaving(true);
    const { error } = await supabase.from('app_content').upsert(
      { key: 'local_rules', value: JSON.stringify(content), updated_at: new Date().toISOString() },
      { onConflict: 'key' },
    );
    setSaving(false);
    if (error) { notify(error.message, 'err'); return; }
    setContentDirty(false);
    notify('Rules text saved.');
  };

  const exportCatches = () => {
    const head = ['id', 'caught_date', 'caught_time', 'spot_id', 'spot_name', 'species_id', 'count', 'predicted_score', 'result', 'notes', 'user_id'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [head.join(','), ...filteredCatches.map((c) => head.map((k) => esc(c[k])).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `sayad-catches-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const addAdmin = async () => {
    if (!supabase || !newAdminEmail.trim()) return;
    setAdminBusy(true);
    const { data, error } = await supabase.rpc('admin_add', { p_email: newAdminEmail.trim() });
    setAdminBusy(false);
    if (error) { notify(error.message, 'err'); return; }
    const code = String(data ?? '');
    if (code === 'ok') { setNewAdminEmail(''); notify('Admin added. They can sign in at /?admin.'); await loadAll(); return; }
    if (code === 'not-found') { notify('No account uses that email yet. Ask them to sign in once in the app first.', 'err'); return; }
    if (code === 'forbidden') { notify('Only admins can add admins.', 'err'); return; }
    notify('Could not add admin: ' + code, 'err');
  };

  const removeAdmin = async (row: AdminRow) => {
    if (!supabase) return;
    if (!confirm(`Remove admin access from ${row.email ?? shortId(row.user_id)}?`)) return;
    setAdminBusy(true);
    const { data, error } = await supabase.rpc('admin_remove', { p_user_id: row.user_id });
    setAdminBusy(false);
    if (error) { notify(error.message, 'err'); return; }
    const code = String(data ?? '');
    if (code === 'ok') { notify('Admin removed.'); await loadAll(); return; }
    if (code === 'self') { notify('You cannot remove your own admin access.', 'err'); return; }
    if (code === 'last-admin') { notify('At least one admin must remain.', 'err'); return; }
    notify('Could not remove admin: ' + code, 'err');
  };

  const signOutAdmin = async () => {
    await signOut();
    setUser(null);
    setAdmin(null);
    setSpots([]); setFish([]); setPins([]); setCatches([]); setAdmins([]);
  };

  /* ---------------- screens before the panel ---------------- */
  if (!supabase) {
    return (
      <div className="adm-gate" dir="ltr">
        <div className="adm-gate-card">
          <h1>Admin panel</h1>
          <p>Supabase is not configured in this copy of the app.</p>
          <a className="adm-btn" href="/">← Back to the app</a>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="adm-gate" dir="ltr">
        <div className="adm-gate-card">
          <span className="adm-brand-mark">S</span>
          <h1>Admin sign in</h1>
          <p>Sign in with your email. Only accounts listed in the admins table can open this panel.</p>
          {!linkSent ? (
            <form
              className="adm-signin-form"
              onSubmit={async (e) => {
                e.preventDefault();
                setSending(true); setAuthErr(null);
                const res = await sendSignInLink(email);
                setSending(false);
                if (res.error) setAuthErr(res.error); else setLinkSent(true);
              }}
            >
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" aria-label="Email" />
              <button type="submit" className="adm-btn primary" disabled={sending}>{sending ? 'Sending…' : 'Send sign-in link'}</button>
            </form>
          ) : (
            <p className="adm-ok">Check your email and open the sign-in link. This page reloads signed in.</p>
          )}
          {authErr && <p className="adm-err">{authErr}</p>}
          <a className="adm-link" href="/">← Back to the app</a>
        </div>
      </div>
    );
  }

  if (admin === null) {
    return (
      <div className="adm-gate" dir="ltr">
        <div className="adm-gate-card">
          <span className="spinner" aria-hidden="true" />
          <h1>Checking access…</h1>
          <p>Signed in as {user.email}.</p>
        </div>
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="adm-gate" dir="ltr">
        <div className="adm-gate-card">
          <h1>Admin access required</h1>
          <p>Signed in as <strong>{user.email}</strong>, but this account is not an admin yet.</p>
          <p>Run this once in the Supabase SQL editor, then refresh this page:</p>
          <pre className="adm-code">
{`insert into public.admins (user_id)
select id from auth.users where email = '${user.email ?? ''}'
on conflict (user_id) do nothing;`}
          </pre>
          <div className="adm-gate-actions">
            <button type="button" className="adm-btn" onClick={() => void signOutAdmin()}>Sign out</button>
            <a className="adm-btn" href="/">← Back to the app</a>
          </div>
        </div>
      </div>
    );
  }

  const nav: { id: View; label: string; icon: string; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: '◫' },
    { id: 'spots', label: 'Spots', icon: '◎', count: spots.length },
    { id: 'fish', label: 'Fish species', icon: '◈', count: fish.length },
    { id: 'catches', label: 'Catches', icon: '✓', count: catches.length },
    { id: 'pins', label: 'User pins', icon: '⚑', count: pins.length },
    { id: 'content', label: 'Content', icon: '✎' },
    { id: 'admins', label: 'Admins', icon: '★', count: admins.length },
    { id: 'terminal', label: 'Console', icon: '>_', count: debugLogs.filter((d) => d.level === 'error').length || undefined },
  ];

  /* ---------------- editor drawers ---------------- */
  const spotDrawer = spotDraft && (
    <Drawer
      title={spotOrig ? `Edit spot · ${spotOrig.name}` : 'New spot'}
      subtitle={spotOrig ? spotOrig.id : 'Shown on the map and in the spot list'}
      dirty={spotDirty}
      saving={saving}
      onClose={() => { setSpotDraft(null); setSpotOrig(null); }}
      onSave={() => void saveSpot()}
      onDelete={spotOrig ? () => void deleteSpot() : undefined}
    >
      <h3 className="adm-section-title">Identity</h3>
      <div className="adm-grid2">
        <Field label="ID" hint="Short key, no spaces. Cannot be changed after saving."><input value={spotDraft.id} disabled={!!spotOrig} onChange={(e) => setSpotDraft({ ...spotDraft, id: e.target.value })} /></Field>
        <Field label="Order"><input type="number" value={spotDraft.ord} onChange={(e) => setSpotDraft({ ...spotDraft, ord: e.target.value })} /></Field>
        <Field label="Name (EN)"><input value={spotDraft.name ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, name: e.target.value })} /></Field>
        <Field label="Name (FR)"><input value={spotDraft.name_fr ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, name_fr: e.target.value })} /></Field>
        <Field label="Name (AR)"><input value={spotDraft.name_ar ?? ''} dir="rtl" onChange={(e) => setSpotDraft({ ...spotDraft, name_ar: e.target.value })} /></Field>
        <Field label="Short name (EN)"><input value={spotDraft.short_name ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, short_name: e.target.value })} /></Field>
        <Field label="Short name (FR)"><input value={spotDraft.short_fr ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, short_fr: e.target.value })} /></Field>
        <Field label="Short name (AR)"><input value={spotDraft.short_ar ?? ''} dir="rtl" onChange={(e) => setSpotDraft({ ...spotDraft, short_ar: e.target.value })} /></Field>
        <Field label="Latitude"><input type="number" step="0.0001" value={spotDraft.lat} onChange={(e) => setSpotDraft({ ...spotDraft, lat: e.target.value })} /></Field>
        <Field label="Longitude"><input type="number" step="0.0001" value={spotDraft.lon} onChange={(e) => setSpotDraft({ ...spotDraft, lon: e.target.value })} /></Field>
        <Field label="Type (EN)"><input value={spotDraft.type ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, type: e.target.value })} /></Field>
        <Field label="Type (FR)"><input value={spotDraft.type_fr ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, type_fr: e.target.value })} /></Field>
        <Field label="Type (AR)"><input value={spotDraft.type_ar ?? ''} dir="rtl" onChange={(e) => setSpotDraft({ ...spotDraft, type_ar: e.target.value })} /></Field>
        <Field label="Terrain" hint="e.g. rocks, beach, estuary, breakwater"><input value={spotDraft.terrain ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, terrain: e.target.value })} /></Field>
        <div className="adm-field"><span>Rocky shore</span><Toggle label="Rocks or breakwater" checked={!!spotDraft.rocky} onChange={(v) => setSpotDraft({ ...spotDraft, rocky: v })} /></div>
      </div>

      <h3 className="adm-section-title">Safety limits</h3>
      <p className="adm-hint">The safety score is separate from the fish score. When swell, period, gusts or onshore wind pass these limits, the spot shows HAZARDOUS.</p>
      <div className="adm-grid3">
        <Field label="Sector">
          <select value={spotDraft.sector_id ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, sector_id: e.target.value })}>
            <option value="">—</option>
            {SECTOR_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Bottom type">
          <select value={spotDraft.bottom_type ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, bottom_type: e.target.value })}>
            <option value="">—</option>
            {BOTTOM_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Access risk">
          <select value={spotDraft.access_risk ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, access_risk: e.target.value })}>
            <option value="">—</option>
            {ACCESS_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Max safe swell (m)"><input type="number" step="0.1" value={spotDraft.max_safe_swell_m ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, max_safe_swell_m: e.target.value })} /></Field>
        <Field label="Max safe period (s)"><input type="number" step="1" value={spotDraft.max_safe_period_s ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, max_safe_period_s: e.target.value })} /></Field>
        <Field label="Max wave overtopping (m)" hint="Old safety flag limit"><input type="number" step="0.1" value={spotDraft.max_wave ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, max_wave: e.target.value })} /></Field>
        <Field label="Shore face (0–360°)" hint="Direction the shore looks at. Used for onshore wind."><input type="number" step="5" value={spotDraft.shore_face_deg ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, shore_face_deg: e.target.value })} /></Field>
        <Field label="Best tide stage">
          <select value={spotDraft.best_tide_stage ?? 'ANY'} onChange={(e) => setSpotDraft({ ...spotDraft, best_tide_stage: e.target.value })}>
            {['ANY', 'RISING', 'HIGH_SLACK', 'FALLING', 'LOW_SLACK'].map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Cell id" hint="Auto grid key from coordinates"><input value={spotDraft.cell_id ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, cell_id: e.target.value })} /></Field>
      </div>

      <h3 className="adm-section-title">Fish scoring</h3>
      <div className="adm-grid3">
        <Field label="Ideal swell min (m)"><input type="number" step="0.1" value={spotDraft.ideal_swell_min ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, ideal_swell_min: e.target.value })} /></Field>
        <Field label="Ideal swell max (m)"><input type="number" step="0.1" value={spotDraft.ideal_swell_max ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, ideal_swell_max: e.target.value })} /></Field>
        <Field label="Swell tolerance"><input type="number" step="0.05" value={spotDraft.swell_tolerance ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, swell_tolerance: e.target.value })} /></Field>
        <Field label="Ideal wind max (km/h)"><input type="number" step="1" value={spotDraft.ideal_wind_max ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, ideal_wind_max: e.target.value })} /></Field>
        <Field label="Preferred wind directions (comma)" hint="N, NNE, NE…">
          <input value={spotDraft.preferred_wind_dirs ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, preferred_wind_dirs: e.target.value })} />
        </Field>
      </div>
      <div className="adm-grid2">
        <Field label="Best tide (pick one or more)"><Choice options={TIDE_OPTIONS} value={spotDraft.best_tide} onChange={(v) => setSpotDraft({ ...spotDraft, best_tide: v })} /></Field>
        <Field label="Best time of day"><Choice options={TIME_OPTIONS} value={spotDraft.best_times} onChange={(v) => setSpotDraft({ ...spotDraft, best_times: v })} /></Field>
      </div>
      <Field label="Species available at this spot" hint="Used to rank fish for this spot. Search and click to add or remove." wide>
        <SpeciesPicker all={fishAll} value={spotDraft.species} onChange={(v) => setSpotDraft({ ...spotDraft, species: v })} />
      </Field>

      <h3 className="adm-section-title">Text shown in the app</h3>
      <div className="adm-grid2">
        <Field label="Description (EN)" wide><textarea rows={3} value={spotDraft.description_en ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, description_en: e.target.value })} /></Field>
        <Field label="Description (FR)" wide><textarea rows={3} value={spotDraft.description_fr ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, description_fr: e.target.value })} /></Field>
        <Field label="Description (AR)" wide><textarea rows={3} dir="rtl" value={spotDraft.description_ar ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, description_ar: e.target.value })} /></Field>
        <Field label="Local tip (EN)" wide><textarea rows={2} value={spotDraft.tip_en ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, tip_en: e.target.value })} /></Field>
        <Field label="Local tip (FR)" wide><textarea rows={2} value={spotDraft.tip_fr ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, tip_fr: e.target.value })} /></Field>
        <Field label="Local tip (AR)" wide><textarea rows={2} dir="rtl" value={spotDraft.tip_ar ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, tip_ar: e.target.value })} /></Field>
        <Field label="Safety note (EN)" wide><textarea rows={2} value={spotDraft.safety_note_en ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, safety_note_en: e.target.value })} /></Field>
        <Field label="Safety note (FR)" wide><textarea rows={2} value={spotDraft.safety_note_fr ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, safety_note_fr: e.target.value })} /></Field>
        <Field label="Safety note (AR)" wide><textarea rows={2} dir="rtl" value={spotDraft.safety_note_ar ?? ''} onChange={(e) => setSpotDraft({ ...spotDraft, safety_note_ar: e.target.value })} /></Field>
      </div>
    </Drawer>
  );

  const fishDrawer = fishDraft && (
    <Drawer
      title={fishOrig ? `Edit species · ${fishOrig.name_en}` : 'New species'}
      subtitle={fishOrig ? fishOrig.id : 'Edited data is merged into the app fish guide'}
      dirty={fishDirty}
      saving={saving}
      onClose={() => { setFishDraft(null); setFishOrig(null); }}
      onSave={() => void saveFish()}
      onDelete={fishOrig ? () => void deleteFish() : undefined}
    >
      <h3 className="adm-section-title">Names</h3>
      <div className="adm-grid2">
        <Field label="ID" hint="e.g. SP-61"><input value={fishDraft.id} disabled={!!fishOrig} onChange={(e) => setFishDraft({ ...fishDraft, id: e.target.value })} /></Field>
        <Field label="Emoji"><input value={fishDraft.emoji ?? ''} maxLength={4} onChange={(e) => setFishDraft({ ...fishDraft, emoji: e.target.value })} /></Field>
        <Field label="Name (EN)"><input value={fishDraft.name_en ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, name_en: e.target.value })} /></Field>
        <Field label="Name (FR)"><input value={fishDraft.name_fr ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, name_fr: e.target.value })} /></Field>
        <Field label="Name (Darija)"><input value={fishDraft.name_darija ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, name_darija: e.target.value })} /></Field>
        <Field label="Name (AR)"><input value={fishDraft.name_ar ?? ''} dir="rtl" onChange={(e) => setFishDraft({ ...fishDraft, name_ar: e.target.value })} /></Field>
        <Field label="Scientific name"><input value={fishDraft.scientific ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, scientific: e.target.value })} /></Field>
        <Field label="Category"><input value={fishDraft.category ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, category: e.target.value })} /></Field>
        <Field label="Coast"><input value={fishDraft.coast ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, coast: e.target.value })} /></Field>
        <Field label="Clarity"><input value={fishDraft.clarity ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, clarity: e.target.value })} /></Field>
      </div>

      <h3 className="adm-section-title">Season, tide and water</h3>
      <p className="adm-hint">These values feed the fish match score for every spot: month, tide stage, time of day, swell window and water temperature.</p>
      <Field label="Peak months" wide>
        <div className="adm-months">
          {MONTHS.map((m, i) => {
            const on = (fishDraft.peak_months || []).includes(i + 1);
            return (
              <button
                key={m}
                type="button"
                className={`adm-month${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => {
                  const cur = new Set<number>((fishDraft.peak_months || []).map(Number));
                  if (on) cur.delete(i + 1); else cur.add(i + 1);
                  setFishDraft({ ...fishDraft, peak_months: Array.from(cur).sort((a, b) => a - b) });
                }}
              >
                {m}
              </button>
            );
          })}
        </div>
      </Field>
      <div className="adm-grid2">
        <Field label="Best time of day"><Choice options={TIME_OPTIONS} value={fishDraft.best_times} onChange={(v) => setFishDraft({ ...fishDraft, best_times: splitList(v) })} /></Field>
        <Field label="Preferred tide"><Choice options={TIDE_OPTIONS} value={fishDraft.preferred_tide} onChange={(v) => setFishDraft({ ...fishDraft, preferred_tide: splitList(v) })} /></Field>
      </div>
      <div className="adm-grid3">
        <Field label="Ideal swell min (m)"><input type="number" step="0.1" value={fishDraft.ideal_swell_min ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, ideal_swell_min: e.target.value })} /></Field>
        <Field label="Ideal swell max (m)"><input type="number" step="0.1" value={fishDraft.ideal_swell_max ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, ideal_swell_max: e.target.value })} /></Field>
        <Field label="Max wind (km/h)"><input type="number" step="1" value={fishDraft.wind_max ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, wind_max: e.target.value })} /></Field>
        <Field label="Water temp min (°C)"><input type="number" step="0.5" value={fishDraft.water_temp_min ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, water_temp_min: e.target.value })} /></Field>
        <Field label="Water temp max (°C)"><input type="number" step="0.5" value={fishDraft.water_temp_max ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, water_temp_max: e.target.value })} /></Field>
      </div>

      <h3 className="adm-section-title">Habitat and tackle</h3>
      <div className="adm-grid2">
        <Field label="Habitat"><input value={fishDraft.habitat ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, habitat: e.target.value })} /></Field>
        <Field label="Depth"><input value={fishDraft.depth ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, depth: e.target.value })} /></Field>
        <Field label="Season text" hint="e.g. Year-round (Peak Oct-Apr)"><input value={fishDraft.peak ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, peak: e.target.value })} /></Field>
        <Field label="Safety / legal note"><input value={fishDraft.safety ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, safety: e.target.value })} /></Field>
        <Field label="Baits (comma separated)" wide><input value={fishDraft.baits ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, baits: e.target.value })} /></Field>
        <Field label="Lures (comma separated)" wide><input value={fishDraft.lures ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, lures: e.target.value })} /></Field>
        <Field label="Rig" wide><textarea rows={2} value={fishDraft.rig ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, rig: e.target.value })} /></Field>
        <Field label="Tip" wide><textarea rows={2} value={fishDraft.tip ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, tip: e.target.value })} /></Field>
        <Field label="Internal notes" wide><textarea rows={2} value={fishDraft.notes ?? ''} onChange={(e) => setFishDraft({ ...fishDraft, notes: e.target.value })} /></Field>
      </div>
    </Drawer>
  );

  /* ---------------- main panel ---------------- */
  return (
    <div className="adm-shell" dir="ltr">
      <aside className="adm-side">
        <a className="adm-brand" href="/">
          <span className="adm-brand-mark">S</span>
          <span><strong>Sayad</strong><small>Admin panel</small></span>
        </a>
        <nav className="adm-nav" aria-label="Admin sections">
          {nav.map((n) => (
            <button key={n.id} type="button" className={`adm-nav-btn${view === n.id ? ' active' : ''}`} onClick={() => setView(n.id)} aria-current={view === n.id ? 'page' : undefined}>
              <span className="adm-nav-ico" aria-hidden="true">{n.icon}</span>
              <span>{n.label}</span>
              {typeof n.count === 'number' && <small>{n.count}</small>}
            </button>
          ))}
        </nav>
        <div className="adm-side-foot">
          <span className="adm-email" title={user.email ?? ''}>{user.email}</span>
          <div className="adm-side-actions">
            <a className="adm-mini" href="/">Open app</a>
            <button type="button" className="adm-mini" onClick={() => void signOutAdmin()}>Sign out</button>
          </div>
        </div>
      </aside>

      <main className="adm-main">
        <header className="adm-top">
          <div>
            <h1>{nav.find((n) => n.id === view)?.label}</h1>
            <p>{view === 'overview' ? 'Live summary of spots, fish, catches and pins.' : view === 'spots' ? 'Edit every spot value used by the app and the scoring engine.' : view === 'fish' ? 'Edit fish data. Saved values override the built-in database in the app.' : view === 'catches' ? 'Private catch logs from all signed-in users. Admins can see and moderate them.' : view === 'pins' ? 'Saved user pins from every account.' : view === 'content' ? 'Rules text shown in the spot popup safety tab.' : 'Accounts allowed to use this panel.'}</p>
          </div>
          <div className="adm-top-actions">
            <button type="button" className="adm-btn" onClick={() => void loadAll()} disabled={loading}>
              <RefreshIcon size={15} /> {loading ? 'Loading…' : 'Refresh'}
            </button>
          </div>
        </header>

        {errors.length > 0 && (
          <div className="adm-alert" role="alert">
            <strong>Some data did not load:</strong> {errors.join(' · ')}
          </div>
        )}

        {view !== 'overview' && (
          <div className="adm-toolbar">
            <input
              type="search"
              className="adm-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={view === 'spots' ? 'Search spots by name, id or type…' : view === 'fish' ? 'Search species by name or scientific name…' : view === 'catches' ? 'Search catches…' : view === 'pins' ? 'Search pins…' : 'Search…'}
              aria-label="Search"
            />
            {view === 'spots' && (
              <>
                <button type="button" className="adm-btn primary" onClick={() => openSpot(null)}>+ Add spot</button>
                <button type="button" className="adm-btn" onClick={() => void syncSpotsFromCode()} disabled={saving}>Sync built-in spots</button>
              </>
            )}
            {view === 'fish' && (
              <>
                <button type="button" className="adm-btn primary" onClick={() => openFish(null)}>+ Add species</button>
                <button type="button" className="adm-btn" onClick={() => void syncFishFromCode()} disabled={saving}>Sync all 60 built-in species</button>
              </>
            )}
            {view === 'catches' && (
              <button type="button" className="adm-btn" onClick={exportCatches} disabled={filteredCatches.length === 0}>Export CSV</button>
            )}
          </div>
        )}

        {view === 'overview' && (
          <>
            <div className="adm-stats">
              <div className="adm-stat"><span>Spots</span><strong>{spots.length}</strong><small>{spots.filter((s) => s.rocky).length} rocky / breakwater</small></div>
              <div className="adm-stat"><span>Fish species</span><strong>{fish.length}</strong><small>{fish.filter((f) => f.peak_months?.length).length} with peak months</small></div>
              <div className="adm-stat"><span>Catches logged</span><strong>{stats.totalCaught}</strong><small>{catches.length} reports · {stats.anglers} anglers</small></div>
              <div className="adm-stat"><span>Avg predicted score</span><strong>{catches.length ? stats.avgPred : '—'}</strong><small>{catches.length ? `${Math.round((stats.good / catches.length) * 100)}% rated good` : 'No catches yet'}</small></div>
            </div>

            <div className="adm-cols">
              <section className="adm-card">
                <h2>Top spots by catches</h2>
                {stats.topSpots.length === 0 ? <p className="adm-muted">No catches logged yet. Stats fill in when users log catches.</p> : (
                  <ul className="adm-rank">
                    {stats.topSpots.map(([id, n]) => (
                      <li key={id}><span>{spotNameById.get(id) ?? id}</span><strong>{n}</strong></li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="adm-card">
                <h2>Top species by catches</h2>
                {stats.topSpecies.length === 0 ? <p className="adm-muted">No catches logged yet.</p> : (
                  <ul className="adm-rank">
                    {stats.topSpecies.map(([id, n]) => (
                      <li key={id}><span>{fishNameById.get(id) ?? id}</span><strong>{n}</strong></li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="adm-card">
                <h2>Catches per month</h2>
                <div className="adm-bars" aria-hidden="true">
                  {stats.months.map((m, i) => {
                    const max = Math.max(1, ...stats.months.map((x) => x.n));
                    return (
                      <div className="adm-bar" key={i}>
                        <span className="adm-bar-fill" style={{ height: `${Math.max(3, (m.n / max) * 100)}%` }} />
                        <b>{m.n}</b>
                        <small>{m.label}</small>
                      </div>
                    );
                  })}
                </div>
              </section>
              <section className="adm-card">
                <h2>Latest catches</h2>
                {catches.length === 0 ? <p className="adm-muted">No catches logged yet.</p> : (
                  <ul className="adm-recent">
                    {catches.slice(0, 6).map((c) => (
                      <li key={c.id}>
                        <span>{fishNameById.get(c.species_id) ?? c.species_id ?? '—'}</span>
                        <small>{c.spot_name || spotNameById.get(c.spot_id) || c.spot_id || '—'} · {c.caught_date || String(c.caught_at || '').slice(0, 10)}</small>
                        <b>{c.predicted_score ?? '—'}/100</b>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
            <section className="adm-card">
              <h2>Quick actions</h2>
              <div className="adm-quick">
                <button type="button" className="adm-btn" onClick={() => { setView('spots'); openSpot(null); }}>+ Add a spot</button>
                <button type="button" className="adm-btn" onClick={() => { setView('fish'); openFish(null); }}>+ Add a fish species</button>
                <button type="button" className="adm-btn" onClick={() => setView('content')}>Edit local rules text</button>
                <button type="button" className="adm-btn" onClick={() => setView('admins')}>Manage admins</button>
              </div>
            </section>
          </>
        )}

        {view === 'spots' && (
          <>
            <AdminSpotMap
              lat={33.7}
              lon={-7.38}
              spots={spots.map((s) => ({ id: s.id, name: s.name, lat: Number(s.lat), lon: Number(s.lon) }))}
              onSelectSpot={(id) => {
                const found = spots.find((s) => s.id === id);
                if (found) openSpot(found);
              }}
              onPick={(la, lo) => {
                openSpot({
                  ...emptySpot,
                  id: `spot-${Math.round(la * 1000)}-${Math.round(Math.abs(lo) * 1000)}`,
                  lat: la,
                  lon: lo,
                  ord: spots.length + 1,
                });
              }}
            />
            <section className="adm-card flush">
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr><th>Order</th><th>Name</th><th>ID</th><th>Type</th><th>Coords</th><th>Species</th><th>Safety</th></tr>
                </thead>
                <tbody>
                  {filteredSpots.map((s) => (
                    <tr key={s.id} onClick={() => openSpot(s)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') openSpot(s); }} className="adm-row-click">
                      <td>{s.ord}</td>
                      <td><strong>{s.name}</strong><small>{s.name_ar || s.name_fr}</small></td>
                      <td><code>{s.id}</code></td>
                      <td>{s.type}</td>
                      <td>{Number(s.lat).toFixed(3)}, {Number(s.lon).toFixed(3)}</td>
                      <td>{splitList(s.species).length}</td>
                      <td>{s.rocky ? 'Rocky' : 'Soft'} · {(s.max_safe_swell_m ?? s.max_wave ?? '—')} m</td>
                    </tr>
                  ))}
                  {filteredSpots.length === 0 && <tr><td colSpan={7} className="adm-empty">No spots match. {spots.length === 0 ? 'Click “Sync built-in spots” to load the 12 code spots.' : ''}</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
          </>
        )}

        {view === 'fish' && (
          <section className="adm-card flush">
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr><th>ID</th><th>Species</th><th>Scientific</th><th>Category</th><th>Season</th><th>Peak months</th><th>Limits</th></tr>
                </thead>
                <tbody>
                  {filteredFish.map((f) => (
                    <tr key={f.id} onClick={() => openFish(f)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') openFish(f); }} className="adm-row-click">
                      <td><code>{f.id}</code></td>
                      <td><strong>{f.emoji} {f.name_en}</strong><small>{f.name_darija} · {f.name_fr}</small></td>
                      <td><em>{f.scientific}</em></td>
                      <td>{f.category || '—'}</td>
                      <td>{f.peak || '—'}</td>
                      <td>{Array.isArray(f.peak_months) && f.peak_months.length ? f.peak_months.map((m: number) => MONTHS[m - 1]).join(' ') : '—'}</td>
                      <td>{f.water_temp_min ?? '—'}–{f.water_temp_max ?? '—'} °C · swell {f.ideal_swell_min ?? '—'}–{f.ideal_swell_max ?? '—'} m</td>
                    </tr>
                  ))}
                  {filteredFish.length === 0 && <tr><td colSpan={7} className="adm-empty">No species found. Use “Sync all 60 built-in species” to copy the built-in fish database into the table.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {view === 'catches' && (
          <>
            <section className="adm-card flush" style={{ marginBottom: 16 }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(15,28,46,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.92rem' }}>Public Community Posts ({communityPosts.length})</strong>
                <small style={{ opacity: 0.7 }}>Moderation · 1-click delete</small>
              </div>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr><th>Photo</th><th>Date</th><th>Author</th><th>Spot</th><th>Species</th><th>Notes</th><th /></tr>
                  </thead>
                  <tbody>
                    {communityPosts.map((cp) => (
                      <tr key={cp.id}>
                        <td>
                          {cp.image_data ? (
                            <img src={cp.image_data} alt="" style={{ width: 44, height: 34, objectFit: 'cover', borderRadius: 6 }} />
                          ) : '—'}
                        </td>
                        <td>{String(cp.created_at || '').slice(0, 10)}</td>
                        <td>{cp.author_name || 'Angler'}</td>
                        <td>{cp.spot_name || spotNameById.get(cp.spot_id) || cp.spot_id}</td>
                        <td>{fishNameById.get(cp.species_id) ?? cp.species_id}</td>
                        <td className="adm-notes">{cp.notes || '—'}</td>
                        <td><button type="button" className="adm-btn tiny danger" onClick={() => void deleteCommunityPost(cp)}>Delete</button></td>
                      </tr>
                    ))}
                    {communityPosts.length === 0 && <tr><td colSpan={7} className="adm-empty">No public community posts yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
            <div className="adm-filters">
              <label>Spot
                <select value={catchSpot} onChange={(e) => setCatchSpot(e.target.value)}>
                  <option value="all">All spots</option>
                  {Array.from(new Set(catches.map((c) => c.spot_id).filter(Boolean))).map((id) => <option key={String(id)} value={String(id)}>{spotNameById.get(String(id)) ?? String(id)}</option>)}
                </select>
              </label>
              <label>Species
                <select value={catchSpecies} onChange={(e) => setCatchSpecies(e.target.value)}>
                  <option value="all">All species</option>
                  {Array.from(new Set(catches.map((c) => c.species_id).filter(Boolean))).map((id) => <option key={String(id)} value={String(id)}>{fishNameById.get(String(id)) ?? String(id)}</option>)}
                </select>
              </label>
              <label>Result
                <select value={catchResult} onChange={(e) => setCatchResult(e.target.value)}>
                  <option value="all">All results</option>
                  {['good', 'fair', 'poor'].map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
              <span className="adm-filter-count">{filteredCatches.length} of {catches.length} logs</span>
            </div>
            <section className="adm-card flush">
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr><th>Date</th><th>Spot</th><th>Species</th><th>Count</th><th>Predicted</th><th>Result</th><th>User</th><th>Notes</th><th /></tr>
                  </thead>
                  <tbody>
                    {filteredCatches.map((c) => (
                      <tr key={c.id}>
                        <td>{c.caught_date || String(c.caught_at || '').slice(0, 10)}<small>{c.caught_time || ''}</small></td>
                        <td>{c.spot_name || spotNameById.get(c.spot_id) || c.spot_id || '—'}</td>
                        <td>{fishNameById.get(c.species_id) ?? c.species_id ?? '—'}</td>
                        <td>{c.count ?? 1}</td>
                        <td>{c.predicted_score ?? '—'}</td>
                        <td>{c.result || '—'}</td>
                        <td><code title={c.user_id ?? ''}>{shortId(c.user_id)}</code></td>
                        <td className="adm-notes">{c.notes || '—'}</td>
                        <td><button type="button" className="adm-btn tiny danger" onClick={() => void deleteCatch(c)}>Delete</button></td>
                      </tr>
                    ))}
                    {filteredCatches.length === 0 && <tr><td colSpan={9} className="adm-empty">No catches match the filters.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {view === 'pins' && (
          <section className="adm-card flush">
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Name</th><th>Coords</th><th>Notes</th><th>User</th><th>Saved</th><th /></tr></thead>
                <tbody>
                  {filteredPins.map((p) => (
                    <tr key={`${p.user_id}-${p.id}`}>
                      <td><strong>{p.name}</strong><small><code>{p.id}</code></small></td>
                      <td>{Number(p.lat).toFixed(4)}, {Number(p.lon).toFixed(4)}</td>
                      <td className="adm-notes">{p.notes || '—'}</td>
                      <td><code title={p.user_id ?? ''}>{shortId(p.user_id)}</code></td>
                      <td>{String(p.created_at || '').slice(0, 10)}</td>
                      <td><button type="button" className="adm-btn tiny danger" onClick={() => void deletePin(p)}>Delete</button></td>
                    </tr>
                  ))}
                  {filteredPins.length === 0 && <tr><td colSpan={6} className="adm-empty">No saved pins yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {view === 'content' && (
          <section className="adm-card">
            <h2>Local rules text</h2>
            <p className="adm-hint">Shown in the Safety tab of every spot popup, in the user's selected language.</p>
            <div className="adm-grid1">
              <Field label="English"><textarea rows={4} value={content.en} onChange={(e) => { setContent({ ...content, en: e.target.value }); setContentDirty(true); }} /></Field>
              <Field label="French"><textarea rows={4} value={content.fr} onChange={(e) => { setContent({ ...content, fr: e.target.value }); setContentDirty(true); }} /></Field>
              <Field label="Arabic"><textarea rows={4} dir="rtl" value={content.ar} onChange={(e) => { setContent({ ...content, ar: e.target.value }); setContentDirty(true); }} /></Field>
            </div>
            <div className="adm-save-row">
              {contentDirty && <span className="adm-dirty">Unsaved changes</span>}
              <button type="button" className="adm-btn primary" onClick={() => void saveContent()} disabled={saving || !contentDirty}>{saving ? 'Saving…' : 'Save rules text'}</button>
            </div>
          </section>
        )}

        {view === 'admins' && (
          <>
            <section className="adm-card">
              <h2>Add an admin</h2>
              <p className="adm-hint">The person must sign in once at <code>/?admin</code> with their email first. Then add that email here.</p>
              <div className="adm-inline-form">
                <input type="email" value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="name@example.com" aria-label="New admin email" />
                <button type="button" className="adm-btn primary" onClick={() => void addAdmin()} disabled={adminBusy || !newAdminEmail.trim()}>{adminBusy ? 'Working…' : 'Add admin'}</button>
              </div>
            </section>
            <section className="adm-card flush">
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>Email</th><th>User id</th><th>Admin since</th><th /></tr></thead>
                  <tbody>
                    {admins.map((a) => (
                      <tr key={a.user_id}>
                        <td><strong>{a.email ?? '—'}</strong>{a.user_id === user.id ? <small>You</small> : null}</td>
                        <td><code>{a.user_id}</code></td>
                        <td>{String(a.created_at || '').slice(0, 10)}</td>
                        <td>{a.user_id !== user.id && <button type="button" className="adm-btn tiny danger" onClick={() => void removeAdmin(a)} disabled={adminBusy}>Remove</button>}</td>
                      </tr>
                    ))}
                    {admins.length === 0 && <tr><td colSpan={4} className="adm-empty">No admins listed. Run the SQL shown on the access screen for your own account.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
        {view === 'terminal' && (() => {
          const termQ = termSearch.trim().toLowerCase();
          const filteredLogs = debugLogs.filter((entry) => {
            if (termLevel !== 'all' && entry.level !== termLevel) return false;
            if (!termQ) return true;
            return `${entry.scope} ${entry.message} ${entry.data ?? ''}`.toLowerCase().includes(termQ);
          });
          const runHealthCheck = async () => {
            setHealthBusy(true);
            debugLog('health', 'Starting diagnostics check…');
            try {
              const t0 = performance.now();
              const r = await fetch('https://marine-api.open-meteo.com/v1/marine?latitude=33.7&longitude=-7.38&hourly=wave_height&forecast_days=1');
              debugLog('health', `Open-Meteo Marine HTTP ${r.status} in ${Math.round(performance.now() - t0)}ms`, undefined, r.ok ? 'info' : 'error');
            } catch (e) {
              debugLog('health', 'Open-Meteo check failed', e instanceof Error ? e.message : String(e), 'error');
            }
            if (supabase) {
              try {
                const t1 = performance.now();
                const { error } = await supabase.from('spots').select('id', { count: 'exact', head: true });
                debugLog('health', error ? `Supabase error: ${error.message}` : `Supabase spots OK (${Math.round(performance.now() - t1)}ms)`, undefined, error ? 'error' : 'info');
              } catch (e) {
                debugLog('health', 'Supabase check failed', e instanceof Error ? e.message : String(e), 'error');
              }
            }
            const swReg = typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
            debugLog('health', `SW: ${swReg?.active ? 'active' : 'none'} · Online: ${navigator.onLine} · Viewport: ${window.innerWidth}x${window.innerHeight}`);
            setHealthBusy(false);
          };
          const copyLogs = async () => {
            const text = filteredLogs.map((e) => `${e.time} [${e.level.toUpperCase()}] ${e.scope}: ${e.message}${e.data ? ' ' + e.data : ''}`).join('\n');
            try { await navigator.clipboard.writeText(text); notify('Logs copied to clipboard'); } catch { notify('Clipboard blocked', 'err'); }
          };
          return (
            <section className="adm-card">
              <div className="adm-term-head">
                <div>
                  <h2>System Terminal &amp; Debugger</h2>
                  <p className="adm-hint">Live runtime errors, warnings, slow/failed network calls, and diagnostics.</p>
                </div>
                <div className="adm-term-actions">
                  <button type="button" className="adm-btn primary" onClick={() => void runHealthCheck()} disabled={healthBusy}>
                    {healthBusy ? 'Checking…' : 'Run Health Check'}
                  </button>
                  <button type="button" className="adm-btn" onClick={() => void copyLogs()}>Copy</button>
                  <button type="button" className="adm-btn danger" onClick={() => clearDebug()}>Clear</button>
                </div>
              </div>

              <div className="adm-term-bar">
                <div className="adm-choices">
                  {(['all', 'info', 'warn', 'error'] as const).map((lvl) => (
                    <button key={lvl} type="button" className={`adm-choice${termLevel === lvl ? ' on' : ''}`} onClick={() => setTermLevel(lvl)}>
                      {lvl.toUpperCase()} ({lvl === 'all' ? debugLogs.length : debugLogs.filter((d) => d.level === lvl).length})
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  className="adm-term-search"
                  value={termSearch}
                  onChange={(e) => setTermSearch(e.target.value)}
                  placeholder="Filter scope, error, URL…"
                  aria-label="Filter terminal logs"
                />
              </div>

              <div className="adm-terminal" role="log" aria-live="polite">
                {filteredLogs.length === 0 ? (
                  <div className="adm-term-empty">$ waiting for events… (errors, warnings, and network issues appear here)</div>
                ) : (
                  filteredLogs.slice().reverse().map((e) => (
                    <div key={e.id} className={`adm-term-line ${e.level}`}>
                      <span className="t-time">{e.time}</span>
                      <span className={`t-lvl ${e.level}`}>{e.level.toUpperCase()}</span>
                      <span className="t-scope">[{e.scope}]</span>
                      <span className="t-msg">{e.message}</span>
                      {e.data ? <span className="t-data">{e.data}</span> : null}
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })()}
      </main>

      {spotDrawer}
      {fishDrawer}
      {toast && (
        <div className={`adm-toast ${toast.kind}`} role="status" aria-live="polite">{toast.text}</div>
      )}
    </div>
  );
}
