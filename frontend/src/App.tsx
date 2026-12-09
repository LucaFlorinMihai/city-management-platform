import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useAuth0 } from '@auth0/auth0-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Activity, AlertCircle, ArrowDownUp, ArrowUpRight, Bell, Check, ChevronDown, ChevronLeft, CircleHelp, ClipboardList, Clock, Construction, Edit3, Filter, LayoutDashboard, Leaf, Lightbulb, List, LogIn, LogOut, Map as MapIcon, Menu, MessageSquare, Plus, Recycle, Search, Send, Settings, ShieldCheck, Siren, Sparkles, Star, Table2, Trash2, TrendingUp, X } from 'lucide-react'
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { api, apiError, deleteIncident, getAudit, getCategories, getComments, getDepartments, getIncident, getIncidents, getPublicIncidents, getSpatialAnalysis, getTrending, getUsers, updateIncident } from './api'
import type { AuditLog, IncidentDTO, IncidentStatus, TrendingIncident, User } from './types'
import { AdminAiReportPanel } from './AdminAiReportPanel'
import { useServices } from './hooks/useServices'
import { useHotspots } from './hooks/useHotspots'
import { MapPage } from './pages/MapPage'
import { AdminPage } from './pages/AdminPage'
import 'leaflet/dist/leaflet.css'

const statuses: IncidentStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'REJECTED']
const statusLabels: Record<string, string> = { OPEN: 'Deschisă', IN_PROGRESS: 'În lucru', RESOLVED: 'Rezolvată', REJECTED: 'Respinsă', CLOSED: 'Închisă' }
const fmtDate = (value?: string) => value ? new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const monoDate = (value?: string) => value ? new Date(value).toLocaleString('ro-RO', { hour12: false }) : '—'

function Shell() {
  const auth = useServices()
  const location = useLocation()
  const [mobileNav, setMobileNav] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [alerts, setAlerts] = useState<string[]>([])
  const [liveToast, setLiveToast] = useState('')
  const [connected, setConnected] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  useEffect(() => {
    const listen = (event: Event) => {
      const message = String((event as CustomEvent).detail)
      setAlerts((current) => [message, ...current].slice(0, 12))
      setLiveToast(message)
      window.setTimeout(() => setLiveToast((current) => current === message ? '' : current), 5500)
    }
    window.addEventListener('incident-alert', listen)
    return () => window.removeEventListener('incident-alert', listen)
  }, [])
  useEffect(() => {
    const listen = (event: Event) => setConnected(Boolean((event as CustomEvent).detail))
    window.addEventListener('connection-state', listen)
    return () => window.removeEventListener('connection-state', listen)
  }, [])
  const role = String(auth.role).toUpperCase()
  const isAdmin = auth.isAuthenticated && role === 'ADMIN'
  const pageName = location.pathname === '/' ? 'Sesizări' : location.pathname.startsWith('/incidents/') ? 'Detalii sesizare' : location.pathname === '/dashboard' ? 'Panou de control' : location.pathname === '/map' ? 'Hartă' : location.pathname === '/trending' ? 'Prioritate ridicată' : location.pathname === '/admin' ? 'Administrare' : 'Departamente'
  const hasClient = Boolean(import.meta.env.VITE_AUTH0_CLIENT_ID)
  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <Link to="/" className="brand"><span className="brand-mark"><Activity size={20}/></span><span>orașul<span className="brand-light">în grijă</span><small>CLUJ-NAPOCA · 2026</small></span></Link>
      <div className="workspace-label">Împreună pentru oraș</div>
      <nav className="nav-list">
        <NavLink onClick={() => setMobileNav(false)} to="/" end><List/>Sesizări</NavLink>
        <NavLink onClick={() => setMobileNav(false)} to="/dashboard"><LayoutDashboard/>Panou de control</NavLink>
        <NavLink onClick={() => setMobileNav(false)} to="/map"><MapIcon/>Hartă</NavLink>
        <NavLink onClick={() => setMobileNav(false)} to="/trending"><TrendingUp/>Prioritate ridicată</NavLink>
        <NavLink onClick={() => setMobileNav(false)} to="/directories"><ClipboardList/>Departamente</NavLink>
        {isAdmin && <NavLink onClick={() => setMobileNav(false)} to="/admin"><Settings/>Administrare</NavLink>}
      </nav>
      <div className="sidebar-bottom">
        <div className="profile-card"><span className="avatar">{auth.user?.name?.slice(0, 1) || 'V'}</span><div className="profile-info"><strong>{auth.user?.name || 'Vizitator'}</strong><span>{auth.user?.email || 'Acces public'}</span></div><span className="role-tag">{role}</span></div>
        {hasClient ? auth.isAuthenticated ? <button className="sidebar-action" onClick={() => void auth.logout({ logoutParams: { returnTo: window.location.origin } })}><LogOut/>Deconectare</button> : <button className="sidebar-action" onClick={() => void auth.loginWithRedirect({ authorizationParams: { audience: import.meta.env.VITE_AUTH0_AUDIENCE } })}><LogIn/>Autentificare</button> : <div className="auth-note"><CircleHelp size={15}/> Adăugați Client ID-ul Auth0 în <code>.env</code> pentru autentificare.</div>}
        <div className="sidebar-foot"><ShieldCheck size={14}/> Platformă municipală</div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="icon-button mobile-menu" aria-label="Deschide meniul" onClick={() => setMobileNav(!mobileNav)}><Menu/></button><div className="breadcrumbs"><span>Cluj-Napoca</span><span className="crumb-sep">/</span><strong id="route-title">{pageName}</strong></div><div className="top-actions"><span className={`connection ${connected ? 'is-online' : ''}`}><i/>{connected ? 'Conectat' : 'Deconectat'}</span><button className="button primary report-cta" onClick={() => setReportOpen(true)}><Plus size={16}/> Raportează sesizare</button><div className="notification-wrap"><button className="icon-button bell-button" aria-label="Notificări" onClick={() => setNoticeOpen(!noticeOpen)}><Bell size={18}/>{alerts.length > 0 && <b/>}</button>{noticeOpen && <div className="notification-popover"><div className="popover-head"><strong>Activitate recentă</strong><button className="icon-button small" onClick={() => setNoticeOpen(false)}><X size={15}/></button></div>{alerts.length ? alerts.map((a, i) => <div className="alert-line" key={`${a}-${i}`}><span className="alert-dot"/>{a}<small>Acum</small></div>) : <div className="empty-notices">Nu există notificări noi.</div>}</div>}</div></div></header>
      <div className="route-content">{auth.error && <div className="auth-error" role="alert"><AlertCircle size={18}/><div><strong>Autentificarea nu a putut fi inițializată.</strong><span>{auth.error.message}</span></div></div>}<Routes><Route path="/" element={<IncidentsPage role={role} signedIn={auth.isAuthenticated}/>}/><Route path="/incidents/:id" element={<IncidentPage role={role} signedIn={auth.isAuthenticated} currentUserId={auth.profile?.id}/>}/><Route path="/dashboard" element={<Dashboard role={role}/>}/><Route path="/map" element={<MapPage/>}/><Route path="/trending" element={<TrendingPage/>}/><Route path="/directories" element={<DirectoriesPage/>}/><Route path="/admin" element={<AdminPage role={role} signedIn={auth.isAuthenticated} currentUserId={auth.profile?.id}/>}/><Route path="*" element={<IncidentsPage role={role} signedIn={auth.isAuthenticated}/>}/></Routes></div>
    </main>
    {mobileNav && <button className="mobile-scrim" aria-label="Închide meniul" onClick={() => setMobileNav(false)}/>}
    {liveToast && <div className="live-toast"><span><Activity size={16}/></span><div><strong>Actualizare în timp real</strong><p>{liveToast}</p></div><button aria-label="Închide notificarea" onClick={() => setLiveToast('')}><X size={15}/></button></div>}
    {reportOpen && <ReportModal onClose={() => setReportOpen(false)} signedIn={auth.isAuthenticated} onLogin={() => void auth.loginWithRedirect({ authorizationParams: { audience: import.meta.env.VITE_AUTH0_AUDIENCE } })}/>}
  </div>
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>
}
function ErrorBanner({ error }: { error: unknown }) { return <div className="error-banner"><AlertCircle size={17}/><span>{apiError(error)}</span></div> }
function StatusPill({ status }: { status: string }) { return <span className={`status-pill status-${status.toLowerCase()}`}><i/>{statusLabels[status] || status}</span> }
function TriageBadge({ incident }: { incident: IncidentDTO }) { const waiting = !incident.category && !incident.departmentName; if (!waiting && incident.category && incident.departmentName) return null; return <span className={`triage-badge ${waiting ? 'is-pending' : ''}`}><i/>{waiting ? 'În curs de clasificare AI' : 'Neclasificat'}</span> }
function HotspotPill() {
  return (
    <span
      className="mono"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 7px',
        borderRadius: '999px',
        fontSize: '11px',
        fontWeight: 600,
        background: '#fef2f2',
        color: '#b91c1c',
        border: '1px solid #fecaca',
      }}
    >
      <Siren size={11} /> Hotspot AI
    </span>
  )
}
function Loading() { return <div className="loading-line"><span className="spinner"/>Se încarcă datele din registru…</div> }
function EmptyState({ title, description }: { title: string; description: string }) { return <div className="empty-state"><div className="empty-icon"><ClipboardList size={22}/></div><strong>{title}</strong><p>{description}</p></div> }

function IncidentsPage({ role, signedIn }: { role: string; signedIn: boolean }) {
  const canWork = signedIn && ['ADMIN', 'OPERATOR'].includes(role)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [sort, setSort] = useState('date')
  const [view, setView] = useState<'table'|'grid'>('table')
  const [aiFeedback, setAiFeedback] = useState<{ type: 'success'|'error'; text: string } | null>(null)
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['incidents', keyword, status, category, departmentId], queryFn: () => getIncidents({ ...(keyword ? { keyword } : {}), ...(status ? { status } : {}), ...(category ? { category } : {}), ...(departmentId ? { departmentId } : {}) }) })
  const departments = useQuery({ queryKey: ['departments'], queryFn: getDepartments })
  const categories = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  const hotspots = useHotspots()

  const hotspotIncidentIds = useMemo(() => {
    const ids = new Set<number>()
    for (const h of hotspots.data?.hotspots || []) {
      for (const id of h.incidentIds) ids.add(id)
    }
    return ids
  }, [hotspots.data])

  const aiTriage = useMutation({ mutationFn: () => api.post<{ result: string }>('/api/ai/classify'), onSuccess: ({ data }) => { setAiFeedback({ type: 'success', text: data.result }); void client.invalidateQueries({ queryKey: ['incidents'] }); void client.invalidateQueries({ queryKey: ['incident'] }); void client.invalidateQueries({ queryKey: ['departments'] }); void client.invalidateQueries({ queryKey: ['trending'] }); void client.invalidateQueries({ queryKey: ['hotspots'] }) }, onError: error => setAiFeedback({ type: 'error', text: apiError(error) }) })
  const sorted = useMemo(() => [...(query.data || [])].sort((a, b) => sort === 'votes' ? b.voteCount - a.voteCount : sort === 'status' ? a.status.localeCompare(b.status) : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [query.data, sort])
  const active = [status && `Status: ${statusLabels[status] || status}`, category && `Categorie: ${category}`, departmentId && `Departament: ${departments.data?.find(d => String(d.id) === departmentId)?.name}`].filter(Boolean) as string[]
  return <><PageHeading eyebrow="Registru public · Cluj-Napoca" title="Sesizări" description="Urmăriți problemele raportate și evoluția intervențiilor din oraș." action={<div className="head-count"><span>În registru</span><strong>{query.data?.length ?? '—'}</strong></div>}/>
    {hotspots.data && hotspots.data.hotspotCount > 0 && (
      <div
        className="panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '12px 16px',
          marginBottom: '14px',
          background: '#fef2f2',
          borderColor: '#fecaca',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#991b1b' }}>
          <Siren size={18} />
          <div>
            <strong>
              Spatial AI: {hotspots.data.hotspotCount}{' '}
              {hotspots.data.hotspotCount === 1 ? 'zonă critică detectată' : 'zone critice detectate'}
            </strong>
            <div style={{ fontSize: '13px', opacity: 0.9 }}>
              {hotspots.data.hotspots
                .map(h => `${h.incidentCount} sesizări grupate pe rază de ${h.radiusMeters} m (${h.titles.slice(0, 2).join(', ')})`)
                .join(' · ')}
            </div>
          </div>
        </div>
        <Link to="/map" className="button secondary small-button">
          Vezi pe hartă
        </Link>
      </div>
    )}
    <section className="panel filter-panel"><div className="filter-main"><label className="search-box"><Search size={17}/><input placeholder="Caută după titlu sau descriere…" value={keyword} onChange={e => setKeyword(e.target.value)}/>{keyword && <button onClick={() => setKeyword('')} aria-label="Șterge căutarea"><X size={14}/></button>}</label><select aria-label="Filtru status" value={status} onChange={e => setStatus(e.target.value)}><option value="">Toate statusurile</option>{statuses.map(s => <option key={s} value={s}>{statusLabels[s]}</option>)}</select><select aria-label="Filtru categorie" value={category} onChange={e => setCategory(e.target.value)}><option value="">Toate categoriile</option>{categories.data?.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}</select><select aria-label="Filtru departament" value={departmentId} onChange={e => setDepartmentId(e.target.value)}><option value="">Toate departamentele</option>{departments.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
      <div className="filter-footer"><div className="chip-list"><Filter size={14}/>{active.length ? active.map((chip, i) => <span className="filter-chip" key={i}>{chip}</span>) : <span className="muted">Fără filtre active</span>}{active.length > 0 && <button className="text-button" onClick={() => { setStatus('');setCategory('');setDepartmentId('');setKeyword('') }}>Resetează filtrele</button>}</div><div className="view-controls">{canWork && <button className="button secondary ai-triage-button" onClick={() => aiTriage.mutate()} disabled={aiTriage.isPending}><Activity size={14}/>{aiTriage.isPending ? 'Clasificare AI…' : 'Clasifică cu AI'}</button>}<label className="sort-control"><ArrowDownUp size={14}/><select aria-label="Ordonare" value={sort} onChange={e => setSort(e.target.value)}><option value="date">Cele mai recente</option><option value="votes">Cele mai votate</option><option value="status">După status</option></select></label><button className={`icon-button view-toggle ${view==='table'?'selected':''}`} title="Tabel" onClick={() => setView('table')}><Table2 size={17}/></button><button className={`icon-button view-toggle ${view==='grid'?'selected':''}`} title="Carduri" onClick={() => setView('grid')}><LayoutDashboard size={17}/></button></div></div>
    </section>
    {aiFeedback && <div className={`ai-feedback ${aiFeedback.type}`} role={aiFeedback.type === 'error' ? 'alert' : 'status'}><AlertCircle size={16}/><span>{aiFeedback.text}</span><button className="icon-button small" aria-label="Închide mesajul AI" onClick={() => setAiFeedback(null)}><X size={14}/></button></div>}
    {query.isLoading ? <Loading/> : query.error ? <ErrorBanner error={query.error}/> : sorted.length === 0 ? <EmptyState title="Nu există sesizări care să corespundă" description="Modificați criteriile de căutare sau eliminați filtrele active."/> : view === 'table' ? <IncidentTable incidents={sorted} hotspotIds={hotspotIncidentIds}/> : <div className="incident-grid">{sorted.map(i => <IncidentCard key={i.id} incident={i} isHotspot={hotspotIncidentIds.has(i.id)}/>)}</div>}
    <p className="data-note"><ShieldCheck size={14}/> Informațiile sunt preluate în timp real din registrul municipal.</p>
  </>
}
function IncidentTable({ incidents, hotspotIds }: { incidents: IncidentDTO[]; hotspotIds: Set<number> }) { return <div className="panel table-panel"><table><thead><tr><th>SESIZARE</th><th>CATEGORIE</th><th>DEPARTAMENT</th><th>STATUS</th><th>VOTURI</th><th>DATA RAPORTĂRII</th><th/></tr></thead><tbody>{incidents.map(i => <tr key={i.id}><td><Link to={`/incidents/${i.id}`} className="incident-title"><span className="incident-id" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>#INC-{String(i.id).padStart(3,'0')}{hotspotIds.has(i.id) && <HotspotPill/>}</span><strong>{i.title}</strong><small>{i.description}</small></Link></td><td><div className="triage-cell"><TriageBadge incident={i}/><span>{i.category || 'Neclasificată'}</span></div></td><td>{i.departmentName || 'În curs de alocare'}</td><td><StatusPill status={i.status}/></td><td><span className="vote-count"><Star size={14}/>{i.voteCount}</span></td><td className="mono date-cell">{fmtDate(i.createdAt)}</td><td><Link className="row-open" to={`/incidents/${i.id}`} aria-label="Deschide sesizarea"><ChevronDown size={16}/></Link></td></tr>)}</tbody></table></div> }
function IncidentCard({ incident: i, isHotspot }: { incident: IncidentDTO; isHotspot: boolean }) { return <Link className="panel incident-card" to={`/incidents/${i.id}`}><div className="card-top"><span className="incident-id" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>#INC-{String(i.id).padStart(3,'0')}{isHotspot && <HotspotPill/>}</span><StatusPill status={i.status}/></div><h3>{i.title}</h3><p>{i.description}</p><div className="card-meta"><TriageBadge incident={i}/><span>{i.category || 'Neclasificată'}</span><span><Star size={14}/>{i.voteCount}</span></div><div className="card-bottom">{i.departmentName || 'În curs de alocare'}<span className="mono">{fmtDate(i.createdAt)}</span></div></Link> }

function ReportModal({ onClose, signedIn, onLogin }: { onClose: () => void; signedIn: boolean; onLogin: () => void }) {
  const qc = useQueryClient(); const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [category, setCategory] = useState(''); const [coords, setCoords] = useState<[number, number] | null>(null); const [formError, setFormError] = useState('')
  const cats = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  const mutation = useMutation({
    mutationFn: (body: { title: string; description: string; category?: string; status: string; latitude?: number; longitude?: number }) => api.post<{ id?: number }>('/api/incidents', body),
    onSuccess: async (res) => {
      void qc.invalidateQueries({ queryKey: ['incidents'] })
      void qc.invalidateQueries({ queryKey: ['hotspots'] })
      const createdId = res?.data?.id
      if (createdId) {
        try {
          const logs = await getAudit(String(createdId))
          const aiNote = logs.find(l => /ai|duplicat|similar|urg/i.test(l.changeReason || ''))
          if (aiNote?.changeReason) {
            window.dispatchEvent(new CustomEvent('incident-alert', {
              detail: `Spatial AI (#INC-${String(createdId).padStart(3, '0')}): ${aiNote.changeReason}`,
            }))
          }
        } catch {
          // fallback silențios dacă nu există notă de audit AI
        }
      }
      onClose()
    },
  })
  const submit = (e: FormEvent) => { e.preventDefault(); setFormError(''); if (!signedIn) { setFormError('Autentificați-vă pentru a trimite o sesizare.'); return } const fullDescription = coords ? `${description.trim()}\n\nLocație selectată: ${coords[0].toFixed(6)}, ${coords[1].toFixed(6)}` : description.trim(); mutation.mutate({ title: title.trim(), description: fullDescription, ...(category ? { category } : {}), ...(coords ? { latitude: coords[0], longitude: coords[1] } : {}), status: 'OPEN' }) }
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section className="modal report-modal"><div className="modal-heading"><div><div className="eyebrow">Formular nou</div><h2>Raportează o sesizare</h2><p>Descrieți problema, iar echipa municipală o va direcționa către departamentul potrivit.</p></div><button className="icon-button" onClick={onClose} aria-label="Închide"><X/></button></div><form onSubmit={submit}><label>Titlul sesizării<input required minLength={5} maxLength={160} placeholder="Ex. Groapă pe strada Memorandumului" value={title} onChange={e => setTitle(e.target.value)}/></label><label>Descriere detaliată<textarea required minLength={10} maxLength={2000} rows={4} placeholder="Adăugați repere și detalii utile pentru intervenție…" value={description} onChange={e => setDescription(e.target.value)}/></label><label>Categorie orientativă <span className="optional">(opțional)</span><select value={category} onChange={e => setCategory(e.target.value)}><option value="">Lăsați echipa să clasifice</option>{cats.data?.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}</select></label><div className="location-field"><div><strong>Locație pe hartă</strong><span>{coords ? `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}` : 'Selectați punctul aproximativ al sesizării.'}</span></div><MapPicker coords={coords} onPick={setCoords}/></div>{!signedIn && <div className="inline-callout"><AlertCircle size={16}/> Este necesară autentificarea pentru a trimite o sesizare. <button type="button" className="text-button" onClick={onLogin}>Autentificare</button></div>}{formError && <div className="inline-error">{formError}</div>}{mutation.error && <ErrorBanner error={mutation.error}/>}<div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Anulează</button><button className="button primary" disabled={mutation.isPending}><Send size={15}/>{mutation.isPending?'Se trimite…':'Trimite sesizarea'}</button></div></form></section></div>
}

function EditIncidentModal({ incident, onClose, onSaved }: { incident: IncidentDTO; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(incident.title)
  const [description, setDescription] = useState(incident.description)
  const [category, setCategory] = useState(incident.category || '')
  const [departmentId, setDepartmentId] = useState(incident.departmentId ? String(incident.departmentId) : '')
  const [coords, setCoords] = useState<[number, number] | null>(
    incident.latitude != null && incident.longitude != null ? [incident.latitude, incident.longitude] : null
  )
  const cats = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  const deps = useQuery({ queryKey: ['departments'], queryFn: getDepartments })
  const mutation = useMutation({
    mutationFn: () =>
      updateIncident(incident.id, {
        title: title.trim(),
        description: description.trim(),
        ...(category ? { category } : {}),
        ...(departmentId ? { department: { id: Number(departmentId) } } : {}),
        ...(coords ? { latitude: coords[0], longitude: coords[1] } : {}),
      }),
    onSuccess: () => {
      onSaved()
      onClose()
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !description.trim()) return
    mutation.mutate()
  }
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <section className="modal report-modal">
        <div className="modal-heading">
          <div>
            <div className="eyebrow">Administrare · #INC-{String(incident.id).padStart(3, '0')}</div>
            <h2>Editează sesizarea</h2>
            <p>Actualizați titlul, descrierea, încadrarea sau poziția geografică.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Închide"><X /></button>
        </div>
        <form onSubmit={submit}>
          <label>
            Titlul sesizării
            <input required minLength={5} maxLength={160} value={title} onChange={e => setTitle(e.target.value)} />
          </label>
          <label>
            Descriere detaliată
            <textarea required minLength={10} maxLength={2000} rows={4} value={description} onChange={e => setDescription(e.target.value)} />
          </label>
          <label>
            Categorie
            <select value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">Neclasificată</option>
              {cats.data?.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </label>
          <label>
            Departament responsabil
            <select value={departmentId} onChange={e => setDepartmentId(e.target.value)}>
              <option value="">Nealocat</option>
              {deps.data?.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <div className="location-field">
            <div>
              <strong>Locație pe hartă</strong>
              <span>{coords ? `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}` : 'Selectați punctul pe hartă.'}</span>
            </div>
            <MapPicker coords={coords} onPick={setCoords} />
          </div>
          {mutation.error && <ErrorBanner error={mutation.error} />}
          <div className="modal-actions">
            <button type="button" className="button secondary" onClick={onClose}>Anulează</button>
            <button className="button primary" disabled={mutation.isPending}>
              <Check size={15} /> {mutation.isPending ? 'Se salvează…' : 'Salvează modificările'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function MapPicker({ coords, onPick }: { coords: [number, number] | null; onPick: (coords: [number, number]) => void }) {
  function Picker() { useMapEvents({ click(e) { onPick([e.latlng.lat, e.latlng.lng]) } }); return null }
  return <div className="picker-map"><MapContainer center={coords ?? [46.7712, 23.6236]} zoom={13} scrollWheelZoom={false}><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><Picker/>{coords && <Marker position={coords} icon={markerIcon('OPEN')}/>}</MapContainer></div>
}
interface InterventionItem {
  id: number
  incident?: { id: number }
  worker?: User
  assignedAt?: string
  completedAt?: string
  status: 'ASSIGNED' | 'EN_ROUTE' | 'WORKING' | 'FINISHED'
  resolutionNotes?: string
  proofPhotoUrl?: string
}

const interventionLabels: Record<string, string> = {
  ASSIGNED: 'Alocată',
  EN_ROUTE: 'În deplasare',
  WORKING: 'În execuție',
  FINISHED: 'Finalizată',
}

function IncidentPage({ role, signedIn, currentUserId }: { role: string; signedIn: boolean; currentUserId?: number }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [impact, setImpact] = useState(3)
  const [comment, setComment] = useState('')
  const [internal, setInternal] = useState(false)
  const [nextStatus, setNextStatus] = useState('')
  const [reason, setReason] = useState('')
  const [workerId, setWorkerId] = useState('')
  const [notesById, setNotesById] = useState<Record<number, string>>({})
  const [editOpen, setEditOpen] = useState(false)

  const canWork = signedIn && ['ADMIN', 'OPERATOR'].includes(role)
  const isAdmin = signedIn && role === 'ADMIN'

  const incident = useQuery({ queryKey: ['incident', id], queryFn: () => getIncident(id) })
  const audit = useQuery({ queryKey: ['audit', id], queryFn: () => getAudit(id) })
  const comments = useQuery({ queryKey: ['comments', id], queryFn: () => getComments(id) })
  const trending = useQuery({ queryKey: ['trending'], queryFn: getTrending })
  const hotspots = useHotspots()
  const spatialAnalysis = useQuery({
    queryKey: ['spatial-analysis', id],
    queryFn: () => getSpatialAnalysis(id),
  })
  const interventions = useQuery({
    queryKey: ['interventions', id],
    queryFn: async () => (await api.get<InterventionItem[]>('/api/interventions')).data.filter(iv => String(iv.incident?.id) === String(id)),
    enabled: canWork,
  })
  const users = useQuery({
    queryKey: ['users'],
    queryFn: getUsers,
    enabled: isAdmin,
  })

  const eligibleWorkers: User[] = isAdmin
    ? (users.data || []).filter(
        u => !u.auth0Id?.endsWith('@clients') && ['ADMIN', 'OPERATOR'].includes(String(u.role).toUpperCase())
      )
    : canWork && currentUserId
      ? [{ id: currentUserId, auth0Id: null, email: null, fullName: 'Contul meu (Operator)', role }]
      : []

  useEffect(() => {
    if (workerId) return
    if (currentUserId && eligibleWorkers.some(u => u.id === currentUserId)) setWorkerId(String(currentUserId))
    else if (eligibleWorkers.length) setWorkerId(String(eligibleWorkers[0].id))
  }, [currentUserId, eligibleWorkers, workerId])

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['incident', id] })
    void qc.invalidateQueries({ queryKey: ['incidents'] })
    void qc.invalidateQueries({ queryKey: ['audit', id] })
    void qc.invalidateQueries({ queryKey: ['comments', id] })
    void qc.invalidateQueries({ queryKey: ['trending'] })
    void qc.invalidateQueries({ queryKey: ['interventions', id] })
    void qc.invalidateQueries({ queryKey: ['hotspots'] })
    void qc.invalidateQueries({ queryKey: ['spatial-analysis', id] })
  }

  const removeIncident = useMutation({
    mutationFn: () => deleteIncident(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['incidents'] })
      void qc.invalidateQueries({ queryKey: ['hotspots'] })
      void qc.invalidateQueries({ queryKey: ['trending'] })
      navigate('/')
    },
  })

  const vote = useMutation({ mutationFn: () => api.post(`/api/incidents/${id}/vote`, { impactLevel: impact }), onSuccess: invalidate })
  const addComment = useMutation({ mutationFn: () => api.post(`/api/incidents/${id}/comments`, { commentText: comment, isInternal: internal }), onSuccess: () => { setComment(''); invalidate() } })
  const changeStatus = useMutation({ mutationFn: () => api.patch(`/api/incidents/${id}/status`, { status: nextStatus, reason }), onSuccess: () => { setReason(''); invalidate() } })
  const assignIntervention = useMutation({
    mutationFn: () => api.post('/api/interventions', { incidentId: Number(id), workerId: Number(workerId) }),
    onSuccess: invalidate,
  })
  const advanceIntervention = useMutation({
    mutationFn: ({ ivId, status }: { ivId: number; status: string }) => api.patch(`/api/interventions/${ivId}/status`, { status }),
    onSuccess: invalidate,
  })
  const completeIntervention = useMutation({
    mutationFn: ({ ivId, resolutionNotes }: { ivId: number; resolutionNotes: string }) =>
      api.patch(`/api/interventions/${ivId}/complete`, { resolutionNotes: resolutionNotes.trim() || 'Intervenție finalizată în teren.' }),
    onSuccess: (_, vars) => {
      setNotesById(prev => ({ ...prev, [vars.ivId]: '' }))
      invalidate()
    },
  })

  if (incident.isLoading) return <Loading />
  if (incident.error) return <ErrorBanner error={incident.error} />
  const i = incident.data!
  const matchedHotspot = hotspots.data?.hotspots.find(h => h.incidentIds.includes(i.id))
  const impactSummary = trending.data?.find(item => item.id === i.id)
  const averageImpact = impactSummary && impactSummary.totalVotes > 0 ? impactSummary.impactScore / impactSummary.totalVotes : null
  const ivList = interventions.data || []

  return (
    <>
      <div className="detail-back">
        <Link to="/"><ChevronLeft size={16} /> Înapoi la sesizări</Link>
        <span className="mono">#INC-{String(i.id).padStart(3, '0')}</span>
      </div>
      <PageHeading
        eyebrow="Spațiu de lucru · Sesizare"
        title={i.title}
        description="Raport public · Cluj-Napoca"
        action={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <StatusPill status={i.status} />
            {isAdmin && (
              <>
                <button type="button" className="button secondary small-button" onClick={() => setEditOpen(true)}>
                  <Edit3 size={14} /> Editează
                </button>
                <button
                  type="button"
                  className="button danger small-button"
                  disabled={removeIncident.isPending}
                  onClick={() => {
                    if (window.confirm(`Ștergeți definitiv sesizarea #INC-${String(i.id).padStart(3, '0')}? Vor fi șterse și voturile, comentariile, intervențiile și auditul asociat.`)) {
                      removeIncident.mutate()
                    }
                  }}
                >
                  <Trash2 size={14} /> {removeIncident.isPending ? 'Se șterge…' : 'Șterge'}
                </button>
              </>
            )}
          </div>
        }
      />
      {removeIncident.error && <ErrorBanner error={removeIncident.error} />}
      <div className="detail-grid">
        <div className="detail-main">
          {matchedHotspot && (
            <section
              className="panel detail-panel"
              style={{ background: '#fef2f2', borderColor: '#fecaca' }}
            >
              <div className="section-heading" style={{ marginBottom: '6px' }}>
                <h2 style={{ color: '#991b1b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Siren size={17} /> Zonă critică detectată de Spatial AI
                </h2>
                <span className="mono" style={{ color: '#991b1b', fontSize: '12px' }}>
                  Rază {matchedHotspot.radiusMeters} m · {matchedHotspot.incidentCount} sesizări
                </span>
              </div>
              <p style={{ color: '#7f1d1d', marginBottom: '10px', fontSize: '14px' }}>
                Microserviciul AI a grupat această sesizare într-un cluster spațial activ alături de alte raportări din imediata apropiere:
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {matchedHotspot.incidentIds.map((relatedId, idx) => (
                  <Link
                    key={relatedId}
                    to={`/incidents/${relatedId}`}
                    className="button secondary small-button"
                    style={relatedId === i.id ? { fontWeight: 700, borderColor: '#dc2626' } : undefined}
                  >
                    #INC-{String(relatedId).padStart(3, '0')} · {matchedHotspot.titles[idx] || 'Sesizare'}
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="panel detail-panel">
            <div className="section-heading"><h2>Descrierea problemei</h2><span className="mono">{fmtDate(i.createdAt)}</span></div>
            <p className="long-description">{i.description}</p>
            <div className="metadata-grid">
              <div><span>Categorie</span><strong>{i.category || 'În curs de clasificare'}</strong></div>
              <div><span>Departament responsabil</span><strong>{i.departmentName || 'În curs de alocare'}</strong></div>
              <div><span>Raportat de</span><strong>{i.citizenEmail || 'Cetățean'}</strong></div>
              <div><span>Voturi de impact</span><strong>{i.voteCount}</strong></div>
            </div>
          </section>

          <section className="panel detail-panel">
            <div className="section-heading">
              <h2><Sparkles size={17} /> Analiză Spatial AI</h2>
              {spatialAnalysis.data && (
                <span className={`ops-pill mono ${spatialAnalysis.data.serviceAvailable ? 'info' : 'warn'}`}>
                  {spatialAnalysis.data.serviceAvailable ? 'SERVICIU ACTIV' : 'MOD DEGRADAT'}
                </span>
              )}
            </div>

            {spatialAnalysis.isLoading ? (
              <Loading />
            ) : spatialAnalysis.error ? (
              <div className="spatial-degraded">
                <AlertCircle size={16} />
                <span>Microserviciul de analiză spațială nu a răspuns. Datele de bază ale sesizării rămân disponibile.</span>
              </div>
            ) : spatialAnalysis.data ? (
              <div className="spatial-body">
                {!spatialAnalysis.data.serviceAvailable && (
                  <div className="spatial-degraded">
                    <AlertCircle size={16} />
                    <span>{spatialAnalysis.data.summaryBadge || 'Microserviciul Spatial AI este offline; se afișează valorile implicite de rezervă.'}</span>
                  </div>
                )}

                <div className="spatial-metrics">
                  <div className="spatial-metric-card">
                    <span>SCOR PRIORITATE</span>
                    <div className="spatial-score-row">
                      <strong className="mono">{spatialAnalysis.data.priorityScore}/100</strong>
                      <div className="spatial-bar">
                        <div
                          className={`spatial-bar-fill ${spatialAnalysis.data.priorityScore >= 75 ? 'is-high' : spatialAnalysis.data.priorityScore >= 50 ? 'is-med' : ''}`}
                          style={{ width: `${Math.min(100, Math.max(5, spatialAnalysis.data.priorityScore))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="spatial-metric-card">
                    <span>SLA RECOMANDAT</span>
                    <strong className="mono spatial-sla">
                      <Clock size={15} /> {spatialAnalysis.data.recommendedSlaHours} ore
                    </strong>
                  </div>
                </div>

                {spatialAnalysis.data.serviceAvailable && spatialAnalysis.data.summaryBadge && (
                  <p className="spatial-summary">{spatialAnalysis.data.summaryBadge}</p>
                )}

                {spatialAnalysis.data.matches && spatialAnalysis.data.matches.length > 0 ? (
                  <div className="spatial-matches">
                    <div className="spatial-matches-head">
                      Sesizări similare sau în apropiere ({spatialAnalysis.data.matches.length})
                    </div>
                    {spatialAnalysis.data.matches.map(m => (
                      <Link key={m.incidentId} to={`/incidents/${m.incidentId}`} className="spatial-match-item">
                        <div>
                          <span className="mono incident-id">#INC-{String(m.incidentId).padStart(3, '0')}</span>
                          <strong>{m.title}</strong>
                        </div>
                        <div className="spatial-match-meta mono">
                          {m.distanceMeters != null && <span>{Math.round(m.distanceMeters)} m</span>}
                          <span>Similaritate {Math.round(m.semanticSimilarity * 100)}%</span>
                          {m.isDuplicateCandidate && (
                            <span className="ops-pill warn">Posibil duplicat</span>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : spatialAnalysis.data.serviceAvailable ? (
                  <p className="muted empty-inline">Nu au fost identificate duplicate sau sesizări similare în apropiere.</p>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="panel detail-panel">
            <div className="section-heading">
              <h2><Siren size={17} /> Intervenții în teren</h2>
              {canWork && <span className="muted">{ivList.length} {ivList.length === 1 ? 'intervenție' : 'intervenții'}</span>}
            </div>

            {!canWork ? (
              <p className="muted empty-inline">Informațiile despre intervențiile în teren sunt disponibile echipelor operaționale autentificate.</p>
            ) : interventions.isLoading ? (
              <Loading />
            ) : ivList.length ? (
              <div className="intervention-list">
                {ivList.map(iv => {
                  const workerLabel = iv.worker?.fullName || iv.worker?.email || 'Responsabil teren'
                  const isFinished = iv.status === 'FINISHED'
                  return (
                    <div className={`intervention-card ${isFinished ? 'is-finished' : ''}`} key={iv.id}>
                      <div className="intervention-top">
                        <div>
                          <span className="mono incident-id">#INT-{String(iv.id).padStart(3, '0')}</span>
                          <strong>{workerLabel}</strong>
                        </div>
                        <span className={`iv-pill iv-${iv.status.toLowerCase()}`}>
                          <i />{interventionLabels[iv.status] || iv.status}
                        </span>
                      </div>

                      <div className="intervention-dates mono">
                        Alocată: {monoDate(iv.assignedAt)}
                        {iv.completedAt ? ` · Finalizată: ${monoDate(iv.completedAt)}` : ''}
                      </div>

                      {iv.resolutionNotes && <p className="intervention-notes">{iv.resolutionNotes}</p>}

                      {canWork && !isFinished && (
                        <div className="intervention-controls">
                          <div className="intervention-step-buttons">
                            {iv.status === 'ASSIGNED' && (
                              <button
                                type="button"
                                className="button secondary small-button"
                                disabled={advanceIntervention.isPending}
                                onClick={() => advanceIntervention.mutate({ ivId: iv.id, status: 'EN_ROUTE' })}
                              >
                                Pornește deplasarea
                              </button>
                            )}
                            {(iv.status === 'ASSIGNED' || iv.status === 'EN_ROUTE') && (
                              <button
                                type="button"
                                className="button secondary small-button"
                                disabled={advanceIntervention.isPending}
                                onClick={() => advanceIntervention.mutate({ ivId: iv.id, status: 'WORKING' })}
                              >
                                Începe lucrarea
                              </button>
                            )}
                          </div>

                          <div className="intervention-complete-row">
                            <input
                              placeholder="Note de rezolvare în teren (ex. Asfaltat și semnalizat)…"
                              value={notesById[iv.id] || ''}
                              onChange={e => setNotesById(prev => ({ ...prev, [iv.id]: e.target.value }))}
                            />
                            <button
                              type="button"
                              className="button primary small-button"
                              disabled={completeIntervention.isPending}
                              onClick={() => completeIntervention.mutate({ ivId: iv.id, resolutionNotes: notesById[iv.id] || '' })}
                            >
                              <Check size={14} /> Finalizează
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="muted empty-inline">Nu există încă intervenții alocate pentru această sesizare.</p>
            )}

            {canWork && (
              <form
                className="intervention-assign-bar"
                onSubmit={e => {
                  e.preventDefault()
                  if (workerId) assignIntervention.mutate()
                }}
              >
                <select aria-label="Responsabil intervenție" value={workerId} onChange={e => setWorkerId(e.target.value)}>
                  <option value="">Alegeți responsabilul din teren…</option>
                  {eligibleWorkers.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.fullName || u.email || `Utilizator #${u.id}`} ({u.role})
                    </option>
                  ))}
                </select>
                <button className="button secondary small-button" disabled={!workerId || assignIntervention.isPending}>
                  <Send size={13} /> {assignIntervention.isPending ? 'Se alocă…' : 'Alocă intervenție'}
                </button>
              </form>
            )}
            {(assignIntervention.error || advanceIntervention.error || completeIntervention.error) && (
              <ErrorBanner error={assignIntervention.error || advanceIntervention.error || completeIntervention.error} />
            )}
          </section>

          <section className="panel detail-panel">
            <div className="section-heading"><h2><MessageSquare size={17} /> Conversație publică</h2><span className="muted">{comments.data?.length ?? 0} mesaje</span></div>
            {comments.isLoading ? <Loading /> : comments.data?.length ? <div className="comment-list">{comments.data.map(c => <div className={`comment-item ${c.isInternal ? 'internal-comment' : ''}`} key={c.id}><div className="comment-avatar">{c.author?.fullName?.slice(0, 1) || 'U'}</div><div className="comment-body"><div className="comment-by"><strong>{c.author?.fullName || c.author?.email || 'Utilizator'}</strong>{c.isInternal && <span className="internal-tag">NOTĂ INTERNĂ</span>}<time className="mono">{fmtDate(c.createdAt)}</time></div><p>{c.commentText}</p></div></div>)}</div> : <p className="muted empty-inline">Nu există comentarii. Adăugați primul mesaj în conversație.</p>}
            {signedIn ? <form className="comment-compose" onSubmit={e => { e.preventDefault(); if (comment.trim()) addComment.mutate() }}><textarea value={comment} onChange={e => setComment(e.target.value)} required maxLength={1000} placeholder="Scrieți un răspuns pentru această sesizare…" /><div className="compose-footer">{canWork && <label className="checkbox-line"><input type="checkbox" checked={internal} onChange={e => setInternal(e.target.checked)} /> Notă internă</label>}<button className="button primary small-button" disabled={addComment.isPending}><Send size={14} />Trimite</button></div>{addComment.error && <ErrorBanner error={addComment.error} />}</form> : <p className="inline-callout"><LogIn size={15} /> Autentificați-vă pentru a participa la conversație.</p>}
          </section>

          <section className="panel detail-panel">
            <div className="section-heading"><h2><Activity size={17} /> Istoric de audit</h2><span className="muted">{audit.data?.length ?? 0} modificări</span></div>
            {audit.isLoading ? <Loading /> : audit.data?.length ? <div className="timeline">{audit.data.map((a: AuditLog) => <div className="timeline-item" key={a.id}><span className="timeline-dot" /><div><div className="timeline-title"><StatusPill status={a.newStatus} /><span className="timeline-transition">{a.oldStatus} → {a.newStatus}</span></div><p>{a.changeReason}</p><div className="timeline-meta mono">{monoDate(a.loggedAt)} · {a.changedBy?.fullName || a.changedBy?.email || (a.changedBy?.auth0Id?.endsWith('@clients') ? 'Sistem (API)' : 'Administrator')}</div></div></div>)}</div> : <p className="muted empty-inline">Nu au fost înregistrate schimbări de status.</p>}
          </section>
        </div>

        <aside className="detail-side">
          <section className="panel side-panel"><div className="eyebrow">Impact în comunitate</div><h3>Susțineți sesizarea</h3><p>Evaluați impactul asupra comunității, de la 1 la 5.</p><div className="rating-row">{[1, 2, 3, 4, 5].map(n => <button key={n} aria-label={`Impact ${n} din 5`} className={`rating-star ${impact >= n ? 'active' : ''}`} onClick={() => setImpact(n)}><Star size={20} fill={impact >= n ? 'currentColor' : 'none'} /></button>)}</div><div className="vote-total"><strong>{i.voteCount}</strong><span>susțineri înregistrate</span></div><div className="impact-average"><span>Impact mediu</span><strong>{averageImpact === null ? '—' : `${averageImpact.toFixed(1)} / 5`}</strong></div><button className="button secondary full-button" onClick={() => signedIn ? vote.mutate() : window.dispatchEvent(new CustomEvent('login-request'))} disabled={vote.isPending}><Check size={15} />{vote.isPending ? 'Se înregistrează…' : 'Confirmă impactul'}</button>{vote.error && <div className="inline-error">{apiError(vote.error)}</div>}<small className="muted">Un singur vot per cetățean; votul poate fi actualizat.</small></section>
          {canWork && <section className="panel side-panel workflow-panel"><div className="eyebrow">Flux de lucru</div><h3>Actualizare status</h3><label>Status nou<select value={nextStatus} onChange={e => setNextStatus(e.target.value)}><option value="">Alegeți statusul</option>{statuses.map(s => <option key={s} value={s}>{statusLabels[s]}</option>)}</select></label><label>Justificare obligatorie<textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={500} placeholder="Descrieți motivul schimbării…" /></label><button className="button primary full-button" disabled={!nextStatus || !reason.trim() || changeStatus.isPending} onClick={() => changeStatus.mutate()}>{changeStatus.isPending ? 'Se salvează…' : 'Salvează modificarea'}</button>{changeStatus.error && <div className="inline-error">{apiError(changeStatus.error)}</div>}</section>}
          <section className="side-facts"><div><span>IDENTIFICATOR</span><strong className="mono">#INC-{String(i.id).padStart(3, '0')}</strong></div><div><span>DATA RAPORTĂRII</span><strong className="mono">{monoDate(i.createdAt)}</strong></div><div><span>DEPARTAMENT</span><strong>{i.departmentName || 'Nealocat'}</strong></div></section>
        </aside>
      </div>
      {editOpen && isAdmin && (
        <EditIncidentModal
          incident={i}
          onClose={() => setEditOpen(false)}
          onSaved={invalidate}
        />
      )}
    </>
  )
}

function Dashboard({ role }: { role: string }) {
  const incidents = useQuery({ queryKey: ['incidents', 'dashboard'], queryFn: getPublicIncidents })
  const departments = useQuery({ queryKey: ['departments'], queryFn: getDepartments })
  const hotspots = useHotspots()

  if (incidents.isLoading) {
    return (
      <>
        <PageHeading eyebrow="Analiză operațională" title="Panou de control" description="Situația în timp real a registrului municipal Cluj-Napoca." />
        <Loading />
      </>
    )
  }
  if (incidents.error) return <ErrorBanner error={incidents.error} />

  const data = incidents.data || []
  const openCount = data.filter(i => i.status === 'OPEN').length
  const inProgressCount = data.filter(i => i.status === 'IN_PROGRESS').length
  const activeCount = openCount + inProgressCount
  const resolvedCount = data.filter(i => i.status === 'RESOLVED').length
  const rate = data.length ? Math.round((resolvedCount / data.length) * 100) : 0

  const unclassifiedCount = data.filter(i => !i.category || !i.departmentName).length
  const mappedCount = data.filter(i => (i.latitude != null && i.longitude != null) || extractCoordsFromDescription(i.description) != null).length
  const totalVotes = data.reduce((sum, i) => sum + (i.voteCount || 0), 0)
  const canUseAiReports = ['ADMIN', 'OPERATOR'].includes(role)

  const avgActiveAge = (() => {
    const active = data.filter(i => (i.status === 'OPEN' || i.status === 'IN_PROGRESS') && i.createdAt)
    if (!active.length) return '0h'
    const now = Date.now()
    const totalHours = active.reduce((sum, i) => sum + Math.max(0, now - new Date(i.createdAt).getTime()) / 36e5, 0)
    const avgHours = totalHours / active.length
    return avgHours < 24 ? `${Math.round(avgHours)}h` : `${(avgHours / 24).toFixed(1)}z`
  })()

  const deptRows = (departments.data || [])
    .filter(d => d.isActive)
    .map(d => {
      const items = data.filter(i => i.departmentId === d.id)
      return {
        id: d.id,
        name: d.name,
        open: items.filter(i => i.status === 'OPEN').length,
        inProgress: items.filter(i => i.status === 'IN_PROGRESS').length,
        resolved: items.filter(i => i.status === 'RESOLVED').length,
        total: items.length,
      }
    })
    .sort((a, b) => b.total - a.total)

  const maxDeptTotal = Math.max(...deptRows.map(d => d.total), 1)
  const hasClassified = data.some(i => Boolean(i.category?.trim()))

  const priorityIncidents = [...data]
    .filter(i => i.status === 'OPEN' || i.status === 'IN_PROGRESS')
    .sort((a, b) => {
      if ((b.voteCount || 0) !== (a.voteCount || 0)) return (b.voteCount || 0) - (a.voteCount || 0)
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    })
    .slice(0, 4)

  const formatAge = (iso?: string) => {
    if (!iso) return 'recent'
    const hours = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 36e5))
    if (hours < 24) return `acum ${hours}h`
    const days = Math.floor(hours / 24)
    return days === 1 ? 'acum 1 zi' : `acum ${days} zile`
  }

  return (
    <>
      <PageHeading
        eyebrow="Analiză operațională"
        title="Panou de control"
        description="Situația în timp real a registrului municipal Cluj-Napoca."
      />

      <div className="ops-ledger-strip">
        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Registru activ</span>
          <div className="ops-ledger-main">
            <strong>{data.length}</strong>
            <span className="ops-pill neutral mono">{mappedCount}/{data.length} pe hartă</span>
          </div>
          <span className="ops-ledger-foot">Total sesizări înregistrate</span>
        </div>

        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Necesită intervenție</span>
          <div className="ops-ledger-main">
            <strong>{activeCount}</strong>
            <span className="ops-pill warn mono">{openCount} noi · {inProgressCount} în lucru</span>
          </div>
          <span className="ops-ledger-foot">
            {unclassifiedCount > 0 ? `${unclassifiedCount} așteaptă clasificare` : 'Toate sesizările sunt triate'}
          </span>
        </div>

        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Vechime medie activă</span>
          <div className="ops-ledger-main">
            <strong>{avgActiveAge}</strong>
            <span className="ops-pill info mono">{totalVotes} confirmări</span>
          </div>
          <span className="ops-ledger-foot">Durată medie pentru cazurile deschise</span>
        </div>

        <div className="ops-ledger-cell">
          <span className="ops-ledger-label">Rată de rezolvare</span>
          <div className="ops-ledger-main">
            <strong>{rate}%</strong>
            <span className="ops-pill ok mono">{resolvedCount} închise</span>
          </div>
          <span className="ops-ledger-foot">Din totalul sesizărilor raportate</span>
        </div>
      </div>

      <div className="ops-asymmetric-grid">
        <div className="ops-main-col">
          <section className="panel chart-panel">
            <div className="section-heading">
              <div>
                <h2>Distribuție pe categorii</h2>
                <p>Stadiul intervențiilor grupate pe domeniu urban</p>
              </div>
            </div>
            {hasClassified ? (
              <CategoryStatusChart incidents={data} />
            ) : (
              <EmptyState title="Nu există clasificări" description="Datele vor apărea când sesizările vor fi clasificate." />
            )}
          </section>

          <section className="panel chart-panel">
            <div className="section-heading">
              <div>
                <h2>Capacitate pe departamente</h2>
                <p>Volumul activ și distribuția pe echipe operaționale</p>
              </div>
            </div>

            {deptRows.length ? (
              <div className="dept-matrix">
                {deptRows.map(dept => {
                  const sharePct = data.length ? Math.round((dept.total / data.length) * 100) : 0
                  const barPct = dept.total > 0 ? Math.max(10, Math.round((dept.total / maxDeptTotal) * 100)) : 0
                  return (
                    <div key={dept.id} className="dept-matrix-row">
                      <div className="dept-matrix-top">
                        <span className="dept-matrix-name">{dept.name}</span>
                        <div className="dept-matrix-badges mono">
                          {dept.open > 0 && <span className="mini-tag open">{dept.open} deschise</span>}
                          {dept.inProgress > 0 && <span className="mini-tag progress">{dept.inProgress} în lucru</span>}
                          {dept.resolved > 0 && <span className="mini-tag resolved">{dept.resolved} rezolvate</span>}
                          <span className="dept-share">{dept.total} ({sharePct}%)</span>
                        </div>
                      </div>
                      <div className="dept-matrix-bar">
                        <div className="dept-matrix-fill" style={{ width: `${barPct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <EmptyState title="Nu există alocări" description="Volumul va apărea după repartizarea sesizărilor." />
            )}
          </section>
        </div>

        <aside className="ops-side-col">
          <section className="panel chart-panel">
            <div className="section-heading">
              <div>
                <h2>Zone critice (Spatial AI)</h2>
                <p>Clustere detectate pe rază de 350 m (Haversine)</p>
              </div>
              <span className="ops-pill warn mono">{hotspots.data?.hotspotCount ?? 0}</span>
            </div>

            {hotspots.isLoading ? (
              <Loading />
            ) : hotspots.data?.hotspots?.length ? (
              <div className="priority-feed">
                {hotspots.data.hotspots.map((h, idx) => (
                  <Link key={idx} to="/map" className="priority-item">
                    <div className="priority-item-head">
                      <span className="mono priority-id">HOTSPOT #{idx + 1} · {h.radiusMeters}m</span>
                      <span className="priority-status open">{h.incidentCount} sesizări</span>
                    </div>
                    <div className="priority-title">
                      <span>{h.titles.join(' · ')}</span>
                      <ArrowUpRight size={14} className="priority-arrow" />
                    </div>
                    <div className="priority-meta">
                      <span>Centru GPS</span>
                      <span className="mono">{h.centerLat.toFixed(4)}, {h.centerLng.toFixed(4)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="Nicio zonă critică activă" description="Nu există aglomerări de sesizări pe rază de 350 m." />
            )}
          </section>

          <section className="panel chart-panel">
            <div className="section-heading">
              <div>
                <h2>Priorități în teren</h2>
                <p>Sesizări active ordonate după impact și vechime</p>
              </div>
            </div>

            {priorityIncidents.length ? (
              <div className="priority-feed">
                {priorityIncidents.map(inc => (
                  <Link key={inc.id} to={`/incidents/${inc.id}`} className="priority-item">
                    <div className="priority-item-head">
                      <span className="mono priority-id">
                        #INC-{String(inc.id).padStart(3, '0')}
                      </span>
                      <span className={`priority-status ${inc.status === 'IN_PROGRESS' ? 'in-progress' : 'open'}`}>
                        {inc.status === 'IN_PROGRESS' ? 'În lucru' : 'Deschisă'}
                      </span>
                    </div>
                    <div className="priority-title">
                      <span>{inc.title}</span>
                      <ArrowUpRight size={14} className="priority-arrow" />
                    </div>
                    <div className="priority-meta">
                      <span>{inc.departmentName || inc.category || 'Neatribuită'}</span>
                      <span className="mono">
                        {inc.voteCount > 0 ? `${inc.voteCount} voturi · ` : ''}
                        {formatAge(inc.createdAt)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="Nicio urgență activă" description="Toate sesizările din registru sunt rezolvate." />
            )}
          </section>

          <section className="panel chart-panel ops-health-card">
            <div className="section-heading">
              <div>
                <h2>Calitatea datelor</h2>
                <p>Acoperire geografică și triere automată</p>
              </div>
            </div>

            <div className="health-rows">
              <div className="health-row">
                <div>
                  <div className="health-title">Poziționate pe hartă</div>
                  <div className="health-sub">Sesizări cu coordonate GPS validate</div>
                </div>
                <strong className="mono">{mappedCount} / {data.length}</strong>
              </div>
              <div className="health-row">
                <div>
                  <div className="health-title">Clasificate și alocate</div>
                  <div className="health-sub">Încadrate la categorie și departament</div>
                </div>
                <strong className="mono">{data.length - unclassifiedCount} / {data.length}</strong>
              </div>
              <div className="health-row">
                <div>
                  <div className="health-title">Sprijin comunitar</div>
                  <div className="health-sub">Confirmări de impact acordate de cetățeni</div>
                </div>
                <strong className="mono">{totalVotes}</strong>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {canUseAiReports && <AdminAiReportPanel />}

      <div className="dashboard-footer">
        <ShieldCheck size={15} /> Indicatorii se actualizează automat când se modifică registrul.
      </div>
    </>
  )
}

function CategoryStatusChart({ incidents }: { incidents: { category?: string | null; status: string }[] }) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null)

  const classified = incidents.filter(i => i.category && i.category.trim().length > 0)
  if (classified.length === 0) {
    return <div className="status-chart-empty">Nu există sesizări clasificate momentan.</div>
  }

  const grouped = new Map<string, { open: number; inProgress: number; resolved: number; total: number }>()
  for (const item of classified) {
    const key = item.category!.trim().toUpperCase()
    const current = grouped.get(key) ?? { open: 0, inProgress: 0, resolved: 0, total: 0 }
    const status = (item.status || 'OPEN').toUpperCase()
    if (status === 'RESOLVED') current.resolved += 1
    else if (status === 'IN_PROGRESS') current.inProgress += 1
    else current.open += 1
    current.total += 1
    grouped.set(key, current)
  }

  const rows = Array.from(grouped.entries())
    .map(([name, counts]) => ({
      name,
      ...counts,
      resolutionPct: Math.round((counts.resolved / counts.total) * 100),
    }))
    .sort((a, b) => b.total - a.total)

  const maxTotal = Math.max(...rows.map(r => r.total), 1)
  const totalResolved = rows.reduce((sum, r) => sum + r.resolved, 0)
  const overallPct = Math.round((totalResolved / classified.length) * 100)

  return (
    <div className="status-chart">
      <div className="status-chart-header">
        <div className="status-chart-legend">
          <span><i className="dot-open" />Deschise</span>
          <span><i className="dot-progress" />În lucru</span>
          <span><i className="dot-resolved" />Rezolvate</span>
        </div>
        <div className="status-chart-summary mono">
          {totalResolved}/{classified.length} rezolvate ({overallPct}%)
        </div>
      </div>

      <div className="status-chart-rows">
        {rows.map(row => {
          const trackWidth = `${Math.max(18, (row.total / maxTotal) * 100)}%`
          const openPct = (row.open / row.total) * 100
          const progressPct = (row.inProgress / row.total) * 100
          const resolvedPct = (row.resolved / row.total) * 100
          const isHovered = hoveredCategory === row.name

          return (
            <div
              key={row.name}
              className={`status-chart-row ${isHovered ? 'hovered' : ''}`}
              onMouseEnter={() => setHoveredCategory(row.name)}
              onMouseLeave={() => setHoveredCategory(null)}
            >
              <div className="status-row-label">
                <span className="status-row-name">{row.name.replace(/_/g, ' ')}</span>
                <span className="status-row-count mono">{row.total}</span>
              </div>

              <div className="status-row-track-area">
                <div className="status-row-track" style={{ width: trackWidth }}>
                  {row.open > 0 && (
                    <div
                      className="seg-open"
                      style={{ width: `${openPct}%` }}
                      title={`${row.open} deschise`}
                    />
                  )}
                  {row.inProgress > 0 && (
                    <div
                      className="seg-progress"
                      style={{ width: `${progressPct}%` }}
                      title={`${row.inProgress} în lucru`}
                    />
                  )}
                  {row.resolved > 0 && (
                    <div
                      className="seg-resolved"
                      style={{ width: `${resolvedPct}%` }}
                      title={`${row.resolved} rezolvate`}
                    />
                  )}
                </div>
                {isHovered && (
                  <span className="status-row-breakdown mono">
                    {row.open} deschise · {row.inProgress} în lucru · {row.resolved} rezolvate
                  </span>
                )}
              </div>

              <div className="status-row-rate mono">
                {row.resolutionPct}% rezolvat
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function extractCoordsFromDescription(description?: string): [number, number] | null {
  if (!description) return null
  const match = description.match(/Locație selectată:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i)
  if (!match) return null
  const lat = Number(match[1])
  const lng = Number(match[2])
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null
}

function markerIcon(status:string) { const color=status==='RESOLVED'?'#059669':status==='IN_PROGRESS'?'#4f46e5':'#d97706'; return L.divIcon({className:'map-marker',html:`<span style="--marker:${color}"></span>`,iconSize:[22,22],iconAnchor:[11,11]}) }

function TrendingPage(){const query=useQuery({queryKey:['trending'],queryFn:getTrending});return <><PageHeading eyebrow="Coadă de prioritate" title="Impact ridicat" description="Sesizări active ordonate după scorul de impact în comunitate." action={<div className="head-count"><span>Priorități</span><strong>{query.data?.length??'—'}</strong></div>}/>{query.isLoading?<Loading/>:query.error?<ErrorBanner error={query.error}/>:query.data?.length?<div className="panel table-panel"><table><thead><tr><th>RANG</th><th>SESIZARE</th><th>CATEGORIE</th><th>VOTURI</th><th>SCOR IMPACT</th><th/></tr></thead><tbody>{query.data.map((i:TrendingIncident,index)=><tr key={i.id}><td><span className={`rank ${index<3?'top-rank':''}`}>{String(index+1).padStart(2,'0')}</span></td><td><Link className="incident-title" to={`/incidents/${i.id}`}><strong>{i.title}</strong><span className="incident-id">#INC-{String(i.id).padStart(3,'0')}</span></Link></td><td>{i.category||'Neclasificată'}</td><td>{i.totalVotes}</td><td><div className="impact-score"><span style={{width:`${Math.min(100,i.impactScore*5)}%`}}/>{i.impactScore}</div></td><td><Link className="button secondary small-button" to={`/incidents/${i.id}`}>Vezi detalii</Link></td></tr>)}</tbody></table></div>:<EmptyState title="Coada de priorități este goală" description="Sesizările active cu voturi de impact vor apărea aici."/>}<div className="info-callout"><Siren size={17}/><p><strong>Cum se calculează prioritatea</strong><br/>Scorul agregă evaluările de impact (1–5) primite de la cetățeni pentru fiecare sesizare activă.</p></div></>}

function departmentVisual(name: string) { const label = name.toLowerCase(); if (label.includes('infrastructur') || label.includes('drum')) return { tone: 'infrastructure', Icon: Construction }; if (label.includes('salubritate') || label.includes('mediu')) return { tone: 'environment', Icon: Recycle }; if (label.includes('iluminat')) return { tone: 'lighting', Icon: Lightbulb }; if (label.includes('verde') || label.includes('parc')) return { tone: 'parks', Icon: Leaf }; return { tone: 'default', Icon: Activity } }
function DirectoriesPage(){const deps=useQuery({queryKey:['departments'],queryFn:getDepartments});const cats=useQuery({queryKey:['categories'],queryFn:getCategories});const inc=useQuery({queryKey:['incidents'],queryFn:getPublicIncidents});if(deps.error)return <ErrorBanner error={deps.error}/>;return <><PageHeading eyebrow="Structura municipală" title="Departamente și categorii" description="Echipele responsabile și domeniile de clasificare ale registrului civic."/><h2 className="directory-title">Departamente active <span>{deps.data?.filter(d=>d.isActive).length??'—'}</span></h2>{deps.isLoading?<Loading/>:<div className="directory-grid">{(deps.data||[]).filter(d=>d.isActive).map(d=>{const visual=departmentVisual(d.name);const DepartmentIcon=visual.Icon;return <section className={`panel directory-card ${visual.tone}`} key={d.id}><div className={`directory-icon ${visual.tone}`}><DepartmentIcon size={20}/></div><h3>{d.name}</h3><div className="dept-live-count"><strong>{inc.data?.filter(i=>i.departmentId===d.id).length??'—'}</strong><span>sesizări în registru</span></div><div className="directory-contact"><span>Contact</span><a href={`mailto:${d.contactEmail}`}>{d.contactEmail}</a>{d.emergencyPhone&&<a href={`tel:${d.emergencyPhone}`}>{d.emergencyPhone}</a>}</div><div className="dept-categories">{(cats.data||[]).filter(c=>c.department?.id===d.id).map(c=><span className={visual.tone} key={c.id}>{c.name}</span>)}</div></section>})}</div>}<h2 className="directory-title categories-title">Categorii de sesizări <span>{cats.data?.length??'—'}</span></h2>{cats.error?<ErrorBanner error={cats.error}/>:<div className="panel category-list">{(cats.data||[]).map(c=>{const visual=departmentVisual(c.department?.name||c.name);return <div key={c.id} className={`category-row ${visual.tone}`}><div><strong>{c.name}</strong><span>{c.department?.name}</span></div><span className={`severity ${visual.tone}`}>{c.defaultSeverity}</span><span className="sla">Termen orientativ: {c.slaHours} h</span><strong className="category-count">{inc.data?.filter(i=>i.category?.toUpperCase()===c.name.toUpperCase()).length??'—'} sesizări</strong></div>})}</div>}</>}

export default function App(){const login=useAuth0();useEffect(()=>{const handler=()=>void login.loginWithRedirect({ authorizationParams: { audience: import.meta.env.VITE_AUTH0_AUDIENCE } });window.addEventListener('login-request',handler);return()=>window.removeEventListener('login-request',handler)},[login.loginWithRedirect]);return <BrowserRouter><Shell/></BrowserRouter>}
