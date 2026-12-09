import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Building2, Check, Edit3, FolderTree, Plus, ShieldCheck, Trash2, Users, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  apiError,
  createCategory,
  createDepartment,
  deleteCategory,
  deleteDepartment,
  getCategories,
  getDepartments,
  getUsers,
  updateCategory,
  updateDepartment,
  updateUserRole,
} from '../api'
import type { Category, CategorySeverity, Department, UserRole } from '../types'

const ROLES: UserRole[] = ['CITIZEN', 'OPERATOR', 'ADMIN']
const SEVERITIES: CategorySeverity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

export function AdminPage({
  role,
  signedIn,
  currentUserId,
}: {
  role: string
  signedIn: boolean
  currentUserId?: number
}) {
  const qc = useQueryClient()
  const isAdmin = signedIn && role === 'ADMIN'

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [roleDrafts, setRoleDrafts] = useState<Record<number, UserRole>>({})

  // Department form state
  const [editingDeptId, setEditingDeptId] = useState<number | null>(null)
  const [deptName, setDeptName] = useState('')
  const [deptEmail, setDeptEmail] = useState('')
  const [deptPhone, setDeptPhone] = useState('')
  const [deptActive, setDeptActive] = useState(true)

  // Category form state
  const [editingCatId, setEditingCatId] = useState<number | null>(null)
  const [catName, setCatName] = useState('')
  const [catDeptId, setCatDeptId] = useState('')
  const [catSla, setCatSla] = useState('24')
  const [catSeverity, setCatSeverity] = useState<CategorySeverity>('MEDIUM')

  const usersQuery = useQuery({ queryKey: ['users'], queryFn: getUsers, enabled: isAdmin })
  const deptsQuery = useQuery({ queryKey: ['departments'], queryFn: getDepartments, enabled: isAdmin })
  const catsQuery = useQuery({ queryKey: ['categories'], queryFn: getCategories, enabled: isAdmin })

  const notifyOk = (text: string) => setFeedback({ type: 'success', text })
  const notifyErr = (err: unknown) => setFeedback({ type: 'error', text: apiError(err) })

  const roleMutation = useMutation({
    mutationFn: ({ id, nextRole }: { id: number; nextRole: UserRole }) => updateUserRole(id, nextRole),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ['users'] })
      notifyOk(`Rolul utilizatorului ${updated.email || `#${updated.id}`} a fost actualizat la ${updated.role}.`)
    },
    onError: notifyErr,
  })

  const resetDeptForm = () => {
    setEditingDeptId(null)
    setDeptName('')
    setDeptEmail('')
    setDeptPhone('')
    setDeptActive(true)
  }

  const saveDeptMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: deptName.trim(),
        contactEmail: deptEmail.trim(),
        emergencyPhone: deptPhone.trim() || undefined,
        isActive: deptActive,
      }
      return editingDeptId ? updateDepartment(editingDeptId, payload) : createDepartment(payload)
    },
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: ['departments'] })
      void qc.invalidateQueries({ queryKey: ['categories'] })
      notifyOk(
        editingDeptId
          ? `Departamentul „${saved.name}” a fost actualizat.`
          : `Departamentul „${saved.name}” a fost creat.`
      )
      resetDeptForm()
    },
    onError: notifyErr,
  })

  const deleteDeptMutation = useMutation({
    mutationFn: (id: number) => deleteDepartment(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['departments'] })
      notifyOk('Departamentul a fost șters.')
    },
    onError: notifyErr,
  })

  const resetCatForm = () => {
    setEditingCatId(null)
    setCatName('')
    setCatDeptId('')
    setCatSla('24')
    setCatSeverity('MEDIUM')
  }

  const saveCatMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: catName.trim().toUpperCase(),
        slaHours: Math.max(1, Number(catSla) || 24),
        defaultSeverity: catSeverity,
        department: { id: Number(catDeptId) },
      }
      return editingCatId ? updateCategory(editingCatId, payload) : createCategory(payload)
    },
    onSuccess: (saved) => {
      void qc.invalidateQueries({ queryKey: ['categories'] })
      notifyOk(
        editingCatId
          ? `Categoria „${saved.name}” a fost actualizată.`
          : `Categoria „${saved.name}” a fost creată.`
      )
      resetCatForm()
    },
    onError: notifyErr,
  })

  const deleteCatMutation = useMutation({
    mutationFn: (id: number) => deleteCategory(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['categories'] })
      notifyOk('Categoria a fost ștearsă.')
    },
    onError: notifyErr,
  })

  if (!isAdmin) {
    return (
      <section className="panel detail-panel">
        <div className="section-heading">
          <h2><ShieldCheck size={18} /> Acces restricționat</h2>
        </div>
        <p className="muted">
          Această secțiune este disponibilă exclusiv administratorilor municipali (`ADMIN`).
        </p>
        <div style={{ marginTop: '14px' }}>
          <Link to="/" className="button secondary small-button">Înapoi la sesizări</Link>
        </div>
      </section>
    )
  }

  const usersList = usersQuery.data || []
  const deptsList = deptsQuery.data || []
  const catsList = catsQuery.data || []

  const startEditDept = (dept: Department) => {
    setEditingDeptId(dept.id)
    setDeptName(dept.name)
    setDeptEmail(dept.contactEmail)
    setDeptPhone(dept.emergencyPhone || '')
    setDeptActive(Boolean(dept.isActive))
  }

  const startEditCat = (cat: Category) => {
    setEditingCatId(cat.id)
    setCatName(cat.name)
    setCatDeptId(String(cat.department?.id || ''))
    setCatSla(String(cat.slaHours))
    setCatSeverity(cat.defaultSeverity)
  }

  const handleDeptSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!deptName.trim() || !deptEmail.trim()) return
    saveDeptMutation.mutate()
  }

  const handleCatSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!catName.trim() || !catDeptId) return
    saveCatMutation.mutate()
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">Consolă administrator</div>
          <h1>Administrare sistem</h1>
          <p>Gestionați rolurile utilizatorilor, departamentele municipale și categoriile de sesizări fără intervenție manuală în baza de date.</p>
        </div>
        <div className="head-count">
          <span>Utilizatori</span>
          <strong>{usersList.length}</strong>
        </div>
      </div>

      {feedback && (
        <div
          className={`ai-feedback ${feedback.type}`}
          role={feedback.type === 'error' ? 'alert' : 'status'}
          style={{ marginBottom: '16px' }}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <Check size={16} />}
          <span>{feedback.text}</span>
          <button className="icon-button small" aria-label="Închide mesajul" onClick={() => setFeedback(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="admin-stack">
        {/* Utilizatori și roluri */}
        <section className="panel detail-panel">
          <div className="section-heading">
            <div>
              <h2><Users size={18} /> Utilizatori &amp; Roluri</h2>
              <p className="muted">Acordați sau actualizați rolurile `CITIZEN`, `OPERATOR` și `ADMIN`.</p>
            </div>
            <span className="ops-pill neutral mono">{usersList.length} conturi</span>
          </div>

          {usersQuery.isLoading ? (
            <div className="loading-line"><span className="spinner" />Se încarcă utilizatorii…</div>
          ) : usersQuery.error ? (
            <div className="error-banner"><AlertCircle size={16} /><span>{apiError(usersQuery.error)}</span></div>
          ) : (
            <div className="table-panel" style={{ boxShadow: 'none' }}>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>UTILIZATOR</th>
                    <th>IDENTIFICATOR AUTH0</th>
                    <th>ROL CURENT</th>
                    <th>ACTUALIZARE ROL</th>
                  </tr>
                </thead>
                <tbody>
                  {usersList.map(u => {
                    const currentRole = String(u.role || 'CITIZEN').toUpperCase()
                    const selectedRole = roleDrafts[u.id] ?? currentRole
                    const unchanged = selectedRole === currentRole
                    return (
                      <tr key={u.id}>
                        <td className="mono incident-id">#{u.id}</td>
                        <td>
                          <div className="incident-title" style={{ minWidth: '180px' }}>
                            <strong>{u.fullName || 'Fără nume'}</strong>
                            <small>{u.email || 'Fără email'}</small>
                          </div>
                        </td>
                        <td className="mono" style={{ fontSize: '12px' }}>{u.auth0Id || '—'}</td>
                        <td>
                          <span className={`ops-pill mono ${currentRole === 'ADMIN' ? 'info' : currentRole === 'OPERATOR' ? 'warn' : 'neutral'}`}>
                            {currentRole}
                          </span>
                        </td>
                        <td>
                          <div className="admin-inline-actions">
                            <select
                              aria-label={`Rol pentru ${u.email || u.id}`}
                              className="admin-select"
                              value={selectedRole}
                              onChange={e => setRoleDrafts(prev => ({ ...prev, [u.id]: e.target.value }))}
                            >
                              {ROLES.map(r => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="button secondary small-button"
                              disabled={unchanged || roleMutation.isPending}
                              onClick={() => {
                                if (u.id === currentUserId && selectedRole !== 'ADMIN') {
                                  if (!window.confirm('Vă schimbați propriul rol din ADMIN? Veți pierde accesul la această pagină.')) {
                                    return
                                  }
                                }
                                roleMutation.mutate({ id: u.id, nextRole: selectedRole })
                              }}
                            >
                              <Check size={14} /> Salvează
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Departamente CRUD */}
        <section className="panel detail-panel">
          <div className="section-heading">
            <div>
              <h2><Building2 size={18} /> Departamente municipale</h2>
              <p className="muted">Creați, editați sau dezactivați departamentele operaționale.</p>
            </div>
            <span className="ops-pill neutral mono">{deptsList.length} departamente</span>
          </div>

          <form className="admin-form-grid" onSubmit={handleDeptSubmit}>
            <label>
              Nume departament
              <input
                required
                placeholder="Ex. Transport Public"
                value={deptName}
                onChange={e => setDeptName(e.target.value)}
              />
            </label>
            <label>
              Email contact
              <input
                required
                type="email"
                placeholder="contact@smartcity.ro"
                value={deptEmail}
                onChange={e => setDeptEmail(e.target.value)}
              />
            </label>
            <label>
              Telefon urgență
              <input
                placeholder="0264-111-005"
                value={deptPhone}
                onChange={e => setDeptPhone(e.target.value)}
              />
            </label>
            <label className="checkbox-line" style={{ alignSelf: 'end', minHeight: '44px' }}>
              <input
                type="checkbox"
                checked={deptActive}
                onChange={e => setDeptActive(e.target.checked)}
              />
              Departament activ
            </label>
            <div className="admin-form-actions">
              <button type="submit" className="button primary small-button" disabled={saveDeptMutation.isPending}>
                <Plus size={14} /> {editingDeptId ? 'Actualizează departament' : 'Adaugă departament'}
              </button>
              {editingDeptId && (
                <button type="button" className="button secondary small-button" onClick={resetDeptForm}>
                  Renunță
                </button>
              )}
            </div>
          </form>

          {deptsQuery.isLoading ? (
            <div className="loading-line"><span className="spinner" />Se încarcă departamentele…</div>
          ) : (
            <div className="table-panel" style={{ boxShadow: 'none', marginTop: '14px' }}>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>NUME</th>
                    <th>CONTACT</th>
                    <th>TELEFON</th>
                    <th>STARE</th>
                    <th>ACȚIUNI</th>
                  </tr>
                </thead>
                <tbody>
                  {deptsList.map(d => (
                    <tr key={d.id}>
                      <td className="mono incident-id">#{d.id}</td>
                      <td><strong>{d.name}</strong></td>
                      <td>{d.contactEmail}</td>
                      <td className="mono">{d.emergencyPhone || '—'}</td>
                      <td>
                        <span className={`ops-pill mono ${d.isActive ? 'ok' : 'warn'}`}>
                          {d.isActive ? 'ACTIV' : 'INACTIV'}
                        </span>
                      </td>
                      <td>
                        <div className="admin-inline-actions">
                          <button
                            type="button"
                            className="button secondary small-button"
                            onClick={() => startEditDept(d)}
                          >
                            <Edit3 size={13} /> Editează
                          </button>
                          <button
                            type="button"
                            className="button danger small-button"
                            disabled={deleteDeptMutation.isPending}
                            onClick={() => {
                              if (window.confirm(`Ștergeți departamentul „${d.name}”?`)) {
                                deleteDeptMutation.mutate(d.id)
                              }
                            }}
                          >
                            <Trash2 size={13} /> Șterge
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Categorii CRUD */}
        <section className="panel detail-panel">
          <div className="section-heading">
            <div>
              <h2><FolderTree size={18} /> Categorii de sesizări</h2>
              <p className="muted">Asociați fiecare categorie unui departament responsabil și stabiliți SLA-ul orientativ.</p>
            </div>
            <span className="ops-pill neutral mono">{catsList.length} categorii</span>
          </div>

          <form className="admin-form-grid" onSubmit={handleCatSubmit}>
            <label>
              Cod / Nume categorie
              <input
                required
                placeholder="Ex. TRAFIC_RUTIER"
                value={catName}
                onChange={e => setCatName(e.target.value)}
              />
            </label>
            <label>
              Departament responsabil
              <select required value={catDeptId} onChange={e => setCatDeptId(e.target.value)}>
                <option value="">Alegeți departamentul…</option>
                {deptsList.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </label>
            <label>
              Termen SLA (ore)
              <input
                required
                type="number"
                min={1}
                max={720}
                value={catSla}
                onChange={e => setCatSla(e.target.value)}
              />
            </label>
            <label>
              Severitate implicită
              <select
                value={catSeverity}
                onChange={e => setCatSeverity(e.target.value as CategorySeverity)}
              >
                {SEVERITIES.map(sev => (
                  <option key={sev} value={sev}>{sev}</option>
                ))}
              </select>
            </label>
            <div className="admin-form-actions">
              <button type="submit" className="button primary small-button" disabled={saveCatMutation.isPending}>
                <Plus size={14} /> {editingCatId ? 'Actualizează categorie' : 'Adaugă categorie'}
              </button>
              {editingCatId && (
                <button type="button" className="button secondary small-button" onClick={resetCatForm}>
                  Renunță
                </button>
              )}
            </div>
          </form>

          {catsQuery.isLoading ? (
            <div className="loading-line"><span className="spinner" />Se încarcă categoriile…</div>
          ) : (
            <div className="table-panel" style={{ boxShadow: 'none', marginTop: '14px' }}>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>CATEGORIE</th>
                    <th>DEPARTAMENT</th>
                    <th>SLA</th>
                    <th>SEVERITATE</th>
                    <th>ACȚIUNI</th>
                  </tr>
                </thead>
                <tbody>
                  {catsList.map(c => (
                    <tr key={c.id}>
                      <td className="mono incident-id">#{c.id}</td>
                      <td><strong>{c.name}</strong></td>
                      <td>{c.department?.name || '—'}</td>
                      <td className="mono">{c.slaHours} h</td>
                      <td>
                        <span className={`ops-pill mono ${c.defaultSeverity === 'CRITICAL' ? 'warn' : c.defaultSeverity === 'HIGH' ? 'info' : 'neutral'}`}>
                          {c.defaultSeverity}
                        </span>
                      </td>
                      <td>
                        <div className="admin-inline-actions">
                          <button
                            type="button"
                            className="button secondary small-button"
                            onClick={() => startEditCat(c)}
                          >
                            <Edit3 size={13} /> Editează
                          </button>
                          <button
                            type="button"
                            className="button danger small-button"
                            disabled={deleteCatMutation.isPending}
                            onClick={() => {
                              if (window.confirm(`Ștergeți categoria „${c.name}”?`)) {
                                deleteCatMutation.mutate(c.id)
                              }
                            }}
                          >
                            <Trash2 size={13} /> Șterge
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
