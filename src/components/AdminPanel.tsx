import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { checkIsAdmin, sendSignInLink, signOut } from '../services/auth';
import { MOHAMMEDIA_SPOTS } from '../data/mohammediaSpots';

type Tab = 'basespots' | 'custompins' | 'catches' | 'species' | 'content';

type BaseSpot = {
  id: string; ord: number; name: string; name_fr: string; name_ar: string;
  short_name: string; short_fr: string; short_ar: string;
  lat: number; lon: number; type: string; type_fr: string; type_ar: string;
  terrain: string; rocky: boolean; max_wave: number;
  ideal_swell_min: number; ideal_swell_max: number; swell_tolerance: number;
  best_tide: string; best_times: string; ideal_wind_max: number;
  preferred_wind_dirs: string; species: string;
  description_en: string; description_fr: string; description_ar: string;
};
type CustomSpot = { id: string; name: string; lat: number; lon: number; notes?: string | null; created_at?: string; _src?: 'db' | 'local' };
type CatchRow = { id: string; spot_id: string | null; spot_name: string | null; species_id: string | null; count: number | null; predicted_score: number | null; result: string | null; notes: string | null; caught_date: string | null; caught_time: string | null; _src?: 'db' | 'local' };
type SpeciesRow = { id: string; name_en: string; name_fr: string; name_ar: string; scientific: string; habitat: string | null; season: string | null; bait: string | null; notes: string | null };

const emptyBase: BaseSpot = {
  id: '', ord: 0, name: '', name_fr: '', name_ar: '', short_name: '', short_fr: '', short_ar: '',
  lat: 0, lon: 0, type: '', type_fr: '', type_ar: '', terrain: '', rocky: false, max_wave: 2,
  ideal_swell_min: 0.5, ideal_swell_max: 1.5, swell_tolerance: 0.9, best_tide: '', best_times: '',
  ideal_wind_max: 30, preferred_wind_dirs: '', species: '', description_en: '', description_fr: '', description_ar: '',
};

export default function AdminPanel() {
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [linkSent, setLinkSent] = useState(false);
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<Tab>('basespots');
  const [baseSpots, setBaseSpots] = useState<BaseSpot[]>([]);
  const [customSpots, setCustomSpots] = useState<CustomSpot[]>([]);
  const [catches, setCatches] = useState<CatchRow[]>([]);
  const [species, setSpecies] = useState<SpeciesRow[]>([]);
  const [content, setContent] = useState<{ en: string; fr: string; ar: string }>({ en: '', fr: '', ar: '' });
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<BaseSpot | null>(null);


  const loadAll = async () => {
    if (!supabase) { setMsg('Supabase not configured'); return; }
    setLoading(true);
    const errs: string[] = [];
    // base spots
    try {
      const { data, error } = await supabase.from('spots').select('*').order('ord', { ascending: true });
      if (error) errs.push('spots: ' + error.message);
      else setBaseSpots((data as BaseSpot[]) || []);
    } catch (e) { errs.push('spots: ' + (e instanceof Error ? e.message : 'fail')); }
    // custom pins
    try {
      const s = await supabase.from('custom_spots').select('*').order('created_at', { ascending: false });
      let db: CustomSpot[] = [];
      if (s.error) errs.push('custom_spots: ' + s.error.message);
      else db = ((s.data as CustomSpot[]) || []).map((r) => ({ ...r, _src: 'db' }));
      let local: CustomSpot[] = [];
      try { const r = localStorage.getItem('sayad.pins.v1'); if (r) local = (JSON.parse(r) as any[]).map((p) => ({ id: p.id, name: p.name, lat: p.lat, lon: p.lon, notes: p.notes ?? null, created_at: p.savedAt, _src: 'local' })); } catch {}
      const seen = new Set(db.map((x) => x.id));
      setCustomSpots([...db, ...local.filter((x) => !seen.has(x.id))]);
    } catch (e) { errs.push('custom: ' + (e instanceof Error ? e.message : 'fail')); }
    // catches
    try {
      const c = await supabase.from('catches').select('*').order('caught_at', { ascending: false });
      let db: CatchRow[] = [];
      if (c.error) errs.push('catches: ' + c.error.message);
      else db = ((c.data as CatchRow[]) || []).map((r) => ({ ...r, _src: 'db' }));
      let local: CatchRow[] = [];
      try { const r = localStorage.getItem('sayad.catches.v1'); if (r) local = (JSON.parse(r) as any[]).map((x) => ({ id: x.id, spot_id: x.spotId, spot_name: x.spotName, species_id: x.speciesId, count: x.count, predicted_score: x.predictedScore, result: x.result ?? null, notes: x.notes ?? null, caught_date: x.date, caught_time: x.time, _src: 'local' })); } catch {}
      const seen = new Set(db.map((x) => x.id));
      setCatches([...db, ...local.filter((x) => !seen.has(x.id))]);
    } catch (e) { errs.push('catches: ' + (e instanceof Error ? e.message : 'fail')); }
    // species
    try {
      const sp = await supabase.from('fish_species').select('*').order('id');
      if (sp.error) errs.push('species: ' + sp.error.message);
      else setSpecies((sp.data as SpeciesRow[]) || []);
    } catch (e) { errs.push('species: ' + (e instanceof Error ? e.message : 'fail')); }
    // content
    try {
      const { data } = await supabase.from('app_content').select('value').eq('key', 'local_rules').maybeSingle();
      if (data?.value) {
        const v = JSON.parse(data.value);
        setContent({ en: v.en ?? '', fr: v.fr ?? '', ar: v.ar ?? '' });
      }
    } catch (e) { /* ignore */ }
    setMsg(errs.length ? errs.join(' | ') : null);
    setLoading(false);
  };

  // Admin access needs a signed-in Supabase user listed in public.admins.
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setUser(data.session?.user ?? null); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => { setUser(session?.user ?? null); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!user) { setAdmin(null); return; }
    let alive = true;
    setAdmin(null);
    void checkIsAdmin().then((ok) => { if (alive) setAdmin(ok); });
    return () => { alive = false; };
  }, [user?.id]);

  useEffect(() => { if (admin) void loadAll(); }, [admin]);

  const deleteCustomSpot = async (id: string) => {
    if (!confirm('Delete this spot?')) return;
    if (supabase) { const { error } = await supabase.from('custom_spots').delete().eq('id', id); if (error) setMsg(error.message); }
    try { const r = localStorage.getItem('sayad.pins.v1'); if (r) { const list = (JSON.parse(r) as any[]).filter((p) => p.id !== id); localStorage.setItem('sayad.pins.v1', JSON.stringify(list)); } } catch {}
    await loadAll();
  };

  const deleteCatch = async (id: string) => {
    if (!confirm('Delete this catch?')) return;
    if (supabase) { const { error } = await supabase.from('catches').delete().eq('id', id); if (error) setMsg(error.message); }
    try { const r = localStorage.getItem('sayad.catches.v1'); if (r) { const list = (JSON.parse(r) as any[]).filter((c) => c.id !== id); localStorage.setItem('sayad.catches.v1', JSON.stringify(list)); } } catch {}
    await loadAll();
  };

  const updateSpeciesNotes = async (id: string, notes: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('fish_species').update({ notes }).eq('id', id);
    if (error) setMsg(error.message); else setMsg('Saved');
  };

  const saveBaseSpot = async (spot: BaseSpot) => {
    if (!supabase) return;
    const { error } = await supabase.from('spots').upsert(spot, { onConflict: 'id' });
    if (error) setMsg(error.message); else { setMsg('Saved'); setEditing(null); await loadAll(); }
  };

  const deleteBaseSpot = async (id: string) => {
    if (!supabase) return;
    if (!confirm('Delete this base spot?')) return;
    const { error } = await supabase.from('spots').delete().eq('id', id);
    if (error) setMsg(error.message); else await loadAll();
  };

  const saveContent = async () => {
    if (!supabase) return;
    const { error } = await supabase.from('app_content').upsert({ key: 'local_rules', value: JSON.stringify(content), updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (error) setMsg(error.message); else setMsg('Saved');
  };

  const seedBaseSpots = async () => {
    if (!supabase) return;
    if (!confirm('Seed spots table with the 12 code spots?')) return;
    const rows = MOHAMMEDIA_SPOTS.map((s: any, i: number) => ({
      id: s.id, ord: s.order ?? i + 1, name: s.name, name_fr: s.nameFr, name_ar: s.nameAr,
      short_name: s.shortName, short_fr: s.shortFr, short_ar: s.shortAr,
      lat: s.lat, lon: s.lon, type: s.type, type_fr: s.typeFr, type_ar: s.typeAr,
      terrain: s.terrain, rocky: !!s.rocky, max_wave: s.maxWave,
      ideal_swell_min: s.idealSwell?.min ?? 0.5, ideal_swell_max: s.idealSwell?.max ?? 1.5,
      swell_tolerance: s.swellTolerance, best_tide: (s.bestTide || []).join(','),
      best_times: (s.bestTimes || []).join(','), ideal_wind_max: s.idealWindMax,
      preferred_wind_dirs: (s.preferredWindDirs || []).join(','),
      species: (s.species || []).join(','), description_en: s.description?.en ?? '',
      description_fr: s.description?.fr ?? '', description_ar: s.description?.ar ?? '',
    }));
    const { error } = await supabase.from('spots').upsert(rows, { onConflict: 'id' });
    if (error) setMsg(error.message); else { setMsg('Seeded'); await loadAll(); }
  };

  if (!supabase) {
    return (
      <div className="admin-panel">
        <h1>Admin panel</h1>
        <p>Supabase is not configured.</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-panel">
        <h1>Admin sign in</h1>
        <p>Sign in with your email. Only accounts listed in the admins table can use this panel.</p>
        {!linkSent ? (
          <form
            className="admin-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setSending(true);
              setAuthErr(null);
              const res = await sendSignInLink(email);
              setSending(false);
              if (res.error) setAuthErr(res.error);
              else setLinkSent(true);
            }}
          >
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            <button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send sign-in link'}</button>
          </form>
        ) : (
          <p>Check your email and open the sign-in link. This page reloads signed in.</p>
        )}
        {authErr && <p className="admin-msg">{authErr}</p>}
        <p><a href="/">← Back to the app</a></p>
      </div>
    );
  }

  if (admin === null) {
    return (
      <div className="admin-panel">
        <h1>Admin panel</h1>
        <p>Checking access…</p>
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="admin-panel">
        <h1>Admin access required</h1>
        <p>Signed in as {user.email}, but this account is not an admin.</p>
        <p>Run this once in the Supabase SQL editor, then refresh this page:</p>
        <pre style={{ background: '#1e293b', padding: 12, borderRadius: 8, overflow: 'auto' }}>
{`insert into public.admins (user_id)\nselect id from auth.users where email = '${user.email ?? ''}'\non conflict (user_id) do nothing;`}
        </pre>
        <button type="button" className="ghost-btn" onClick={() => void signOut()}>Sign out</button>{' '}
        <a href="/">← Back to the app</a>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <header className="admin-head">
        <h1>Admin panel</h1>
        <button type="button" className="ghost-btn" onClick={() => void loadAll()} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
      </header>
      {msg && <p className="admin-msg">{msg}</p>}
      <p className="admin-msg" style={{ color: '#94a3b8' }}>Signed in as {user.email}. Writes use your admin role from the Supabase admins table (see supabase-schema.sql).</p>
      <p><a href="/" style={{ color: '#94a3b8' }}>← Back to the app</a></p>
      <nav className="admin-tabs">
        {(['basespots', 'custompins', 'catches', 'species', 'content'] as Tab[]).map((id) => (
          <button key={id} type="button" className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{id}</button>
        ))}
      </nav>
      <div className="admin-body">
        {tab === 'basespots' && (
          <div>
            <button type="button" className="ghost-btn" onClick={() => void seedBaseSpots()} style={{ marginBottom: 12 }}>Seed from code spots</button>
            <button type="button" className="ghost-btn" onClick={() => setEditing({ ...emptyBase })} style={{ marginBottom: 12, marginLeft: 8 }}>Add base spot</button>
            {editing && (
              <div className="admin-form" style={{ flexDirection: 'column' }}>
                <input placeholder="ID" value={editing.id} onChange={(e) => setEditing({ ...editing, id: e.target.value })} />
                <input placeholder="Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                <input placeholder="Name FR" value={editing.name_fr} onChange={(e) => setEditing({ ...editing, name_fr: e.target.value })} />
                <input placeholder="Name AR" value={editing.name_ar} onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })} />
                <input placeholder="Lat" value={editing.lat} onChange={(e) => setEditing({ ...editing, lat: parseFloat(e.target.value) || 0 })} />
                <input placeholder="Lon" value={editing.lon} onChange={(e) => setEditing({ ...editing, lon: parseFloat(e.target.value) || 0 })} />
                <input placeholder="Type" value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value })} />
                <input placeholder="Terrain" value={editing.terrain} onChange={(e) => setEditing({ ...editing, terrain: e.target.value })} />
                <input placeholder="Species (comma)" value={editing.species} onChange={(e) => setEditing({ ...editing, species: e.target.value })} />
                <input placeholder="Best times (comma)" value={editing.best_times} onChange={(e) => setEditing({ ...editing, best_times: e.target.value })} />
                <input placeholder="Description EN" value={editing.description_en} onChange={(e) => setEditing({ ...editing, description_en: e.target.value })} />
                <button type="button" className="ghost-btn" onClick={() => void saveBaseSpot(editing)}>Save</button>
                <button type="button" className="text-danger" onClick={() => setEditing(null)}>Cancel</button>
              </div>
            )}
            <table className="admin-table">
              <thead><tr><th>ID</th><th>Name</th><th>Lat</th><th>Lon</th><th></th></tr></thead>
              <tbody>
                {baseSpots.map((s) => (
                  <tr key={s.id}>
                    <td>{s.id}</td><td>{s.name}</td><td>{s.lat}</td><td>{s.lon}</td>
                    <td>
                      <button type="button" className="ghost-btn" onClick={() => setEditing({ ...s })}>Edit</button>
                      <button type="button" className="text-danger" onClick={() => void deleteBaseSpot(s.id)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {baseSpots.length === 0 && <p className="admin-msg">No base spots in DB. Click "Seed from code spots".</p>}
          </div>
        )}
        {tab === 'custompins' && (
          <div>
            {customSpots.length === 0 && <p className="admin-msg">No custom pins saved yet.</p>}
            <table className="admin-table">
              <thead><tr><th>ID</th><th>Name</th><th>Lat</th><th>Lon</th><th>Notes</th><th>Src</th><th></th></tr></thead>
              <tbody>
                {customSpots.map((s) => (
                  <tr key={s.id}>
                    <td>{s.id}</td><td>{s.name}</td><td>{s.lat}</td><td>{s.lon}</td><td>{s.notes ?? ''}</td><td>{s._src}</td>
                    <td><button type="button" className="text-danger" onClick={() => void deleteCustomSpot(s.id)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'catches' && (
          <div>
            {catches.length === 0 && <p className="admin-msg">No catches logged yet.</p>}
            <table className="admin-table">
              <thead><tr><th>Date</th><th>Spot</th><th>Species</th><th>Count</th><th>Score</th><th>Result</th><th>Notes</th><th></th></tr></thead>
              <tbody>
                {catches.map((c) => (
                  <tr key={c.id}>
                    <td>{c.caught_date} {c.caught_time}</td><td>{c.spot_name}</td><td>{c.species_id}</td><td>{c.count}</td><td>{c.predicted_score}</td><td>{c.result}</td><td>{c.notes}</td>
                    <td><button type="button" className="text-danger" onClick={() => void deleteCatch(c.id)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'species' && (
          <table className="admin-table">
            <thead><tr><th>ID</th><th>Name (EN)</th><th>Scientific</th><th>Notes</th><th></th></tr></thead>
            <tbody>
              {species.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td><td>{s.name_en}</td><td>{s.scientific}</td>
                  <td><input defaultValue={s.notes ?? ''} onBlur={(e) => void updateSpeciesNotes(s.id, e.target.value)} /></td>
                  <td></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'content' && (
          <div>
            <h3 className="admin-sub">Local rules text</h3>
            <div className="admin-form" style={{ flexDirection: 'column' }}>
              <label style={{ color: '#94a3b8' }}>English</label>
              <textarea value={content.en} onChange={(e) => setContent({ ...content, en: e.target.value })} rows={3} style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155', borderRadius: 8, padding: 8 }} />
              <label style={{ color: '#94a3b8' }}>French</label>
              <textarea value={content.fr} onChange={(e) => setContent({ ...content, fr: e.target.value })} rows={3} style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155', borderRadius: 8, padding: 8 }} />
              <label style={{ color: '#94a3b8' }}>Arabic</label>
              <textarea value={content.ar} onChange={(e) => setContent({ ...content, ar: e.target.value })} rows={3} style={{ background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155', borderRadius: 8, padding: 8 }} />
              <button type="button" className="ghost-btn" onClick={() => void saveContent()}>Save</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}