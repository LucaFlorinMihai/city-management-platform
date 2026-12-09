import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import * as Location from 'expo-location'
import * as WebBrowser from 'expo-web-browser'
import { makeRedirectUri, ResponseType, useAuthRequest, useAutoDiscovery } from 'expo-auth-session'
import { Client } from '@stomp/stompjs'
import {
  Activity,
  Check,
  ChevronRight,
  List,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  PlusCircle,
  Search,
  Send,
  Siren,
  Star,
  User as UserIcon,
  X,
} from 'lucide-react-native'
import {
  CategoryItem,
  CommentItem,
  completeIntervention,
  createIncident,
  fetchCategories,
  fetchComments,
  fetchIncidentById,
  fetchIncidents,
  fetchInterventions,
  IncidentItem,
  InterventionItem,
  postComment,
  setMobileToken,
  syncMobileUser,
  updateInterventionStatus,
  UserProfile,
  voteIncident,
} from './src/api'
import { API_BASE_URL, AUTH0_CONFIG } from './src/config'

WebBrowser.maybeCompleteAuthSession()

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Deschisă',
  IN_PROGRESS: 'În lucru',
  RESOLVED: 'Rezolvată',
  REJECTED: 'Respinsă',
}

const INTERVENTION_LABELS: Record<string, string> = {
  ASSIGNED: 'Alocată',
  EN_ROUTE: 'În deplasare',
  WORKING: 'În execuție',
  FINISHED: 'Finalizată',
}

const COLORS = {
  canvas: '#eef2f6',
  surface: '#ffffff',
  surfaceSubtle: '#f8fafc',
  navy: '#0f172a',
  navyRaised: '#16213a',
  text: '#0f172a',
  textMuted: '#475569',
  textSubtle: '#64748b',
  border: '#e2e8f0',
  primary: '#2563eb',
  primaryHover: '#1d4ed8',
  primarySoft: '#eff6ff',
  success: '#059669',
  successSoft: '#ecfdf5',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  progress: '#4f46e5',
  progressSoft: '#eef2ff',
  critical: '#e11d48',
  criticalSoft: '#fff1f2',
  amber: '#d97706',
  amberSoft: '#fef3c7',
  teal: '#0d9488',
  tealSoft: '#ccfbf1',
  indigo: '#4f46e5',
  indigoSoft: '#e0e7ff',
  emerald: '#059669',
  emeraldSoft: '#d1fae5',
} as const

function statusColors(status: string) {
  if (status === 'RESOLVED') return { bg: COLORS.successSoft, text: '#047857', dot: COLORS.success }
  if (status === 'IN_PROGRESS') return { bg: COLORS.progressSoft, text: '#3730a3', dot: COLORS.progress }
  if (status === 'REJECTED') return { bg: COLORS.criticalSoft, text: '#be123c', dot: COLORS.critical }
  return { bg: COLORS.warningSoft, text: '#92400e', dot: COLORS.warning }
}

function departmentColors(category?: string | null) {
  const normalized = (category || '').toLocaleLowerCase('ro-RO')
  if (/infrastruct|drum|strad|construct|trafic|route/.test(normalized)) {
    return { bg: COLORS.amberSoft, text: '#92400e' }
  }
  if (/salub|mediu|deșeu|deseu|curăț|curat|recicl/.test(normalized)) {
    return { bg: COLORS.tealSoft, text: '#0f766e' }
  }
  if (/ilumin|lamp|electric|energie/.test(normalized)) {
    return { bg: COLORS.indigoSoft, text: '#4338ca' }
  }
  if (/spaț|spat|verde|parc|copac|arbor/.test(normalized)) {
    return { bg: COLORS.emeraldSoft, text: '#047857' }
  }
  return { bg: COLORS.primarySoft, text: COLORS.primaryHover }
}

function formatShortDate(iso?: string) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString('ro-RO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export default function App() {
  const [tab, setTab] = useState<'feed' | 'report' | 'field' | 'account'>('feed')
  const [incidents, setIncidents] = useState<IncidentItem[]>([])
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [interventions, setInterventions] = useState<InterventionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null)
  const [comments, setComments] = useState<CommentItem[]>([])
  const [impactRating, setImpactRating] = useState(4)
  const [commentInput, setCommentInput] = useState('')
  const [detailBusy, setDetailBusy] = useState(false)

  const [reportTitle, setReportTitle] = useState('')
  const [reportDesc, setReportDesc] = useState('')
  const [reportCategory, setReportCategory] = useState('')
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [notesMap, setNotesMap] = useState<Record<number, string>>({})
  const [wsConnected, setWsConnected] = useState(false)
  const [liveBanner, setLiveBanner] = useState('')

  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [authUserName, setAuthUserName] = useState<string | null>(null)
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [authStatus, setAuthStatus] = useState('')

  const discovery = useAutoDiscovery(`https://${AUTH0_CONFIG.domain}`)
  const redirectUri = makeRedirectUri()
  const [request, , promptAsync] = useAuthRequest(
    {
      clientId: AUTH0_CONFIG.clientId,
      redirectUri,
      responseType: ResponseType.Code,
      usePKCE: true,
      scopes: ['openid', 'profile', 'email'],
      extraParams: { audience: AUTH0_CONFIG.audience },
    },
    discovery
  )

  const handleLogin = async () => {
    if (!discovery || !request) {
      setAuthStatus('Se inițializează conexiunea cu Auth0, încearcă din nou într-o secundă.')
      return
    }
    setAuthBusy(true)
    setAuthStatus('Se deschide autentificarea Auth0…')
    try {
      const res = await promptAsync()
      if (res.type !== 'success') {
        setAuthStatus(`Autentificare anulată (${res.type}).`)
        return
      }

      const code = res.params?.code
      if (!code || !request.codeVerifier) {
        setAuthStatus('Lipsește codul de autorizare din răspunsul Auth0.')
        return
      }

      setAuthStatus('Se schimbă codul în token de acces…')
      const tokenEndpoint = discovery.tokenEndpoint || `https://${AUTH0_CONFIG.domain}/oauth/token`
      const tokenRes = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
        },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          client_id: AUTH0_CONFIG.clientId,
          code_verifier: request.codeVerifier,
          code,
          redirect_uri: redirectUri,
        }),
      })

      const tokenData = await tokenRes.json()
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || `Eroare token (${tokenRes.status})`)
      }

      const token: string = tokenData.access_token
      setMobileToken(token)

      let email: string | undefined
      let fullName: string | undefined
      if (discovery.userInfoEndpoint) {
        try {
          const infoRes = await fetch(discovery.userInfoEndpoint, {
            headers: { Authorization: `Bearer ${token}` },
          })
          if (infoRes.ok) {
            const info = await infoRes.json()
            email = info.email
            fullName = info.name || info.nickname
            setAuthUserName(fullName || null)
            setAuthUserEmail(email || null)
          }
        } catch {}
      }

      setAuthStatus('Se sincronizează profilul cu serverul…')
      const synced = await syncMobileUser({ email, fullName })
      setProfile(synced)
      setAuthStatus('')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Eroare necunoscută la autentificare.'
      setAuthStatus(`Eroare: ${msg}`)
      Alert.alert('Eroare autentificare', msg)
    } finally {
      setAuthBusy(false)
    }
  }

  const loadData = useCallback(async () => {
    try {
      const incList = await fetchIncidents({ keyword, status: statusFilter, category: categoryFilter })
      setIncidents(incList)

      try {
        const catList = await fetchCategories()
        setCategories(catList)
      } catch {}

      if (profile && ['ADMIN', 'OPERATOR'].includes(String(profile.role).toUpperCase())) {
        const ivList = await fetchInterventions()
        setInterventions(ivList)
      }
    } catch (err) {
      Alert.alert('Eroare conexiune', err instanceof Error ? err.message : 'Nu s-au putut încărca datele.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [keyword, statusFilter, categoryFilter, profile])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    const wsUrl = API_BASE_URL.replace(/^http/, 'ws') + '/ws'
    const client = new Client({
      brokerURL: wsUrl,
      reconnectDelay: 5000,
      forceBinaryWSFrames: true,
      appendMissingNULLonIncoming: true,
      onConnect: () => {
        setWsConnected(true)
        client.subscribe('/topic/incidents', msg => {
          const text = msg.body || 'Actualizare nouă în registrul municipal.'
          setLiveBanner(text)
          void loadData()
          setTimeout(() => setLiveBanner(curr => (curr === text ? '' : curr)), 5000)
        })
      },
      onWebSocketClose: () => setWsConnected(false),
      onWebSocketError: () => setWsConnected(false),
    })
    client.activate()
    return () => {
      void client.deactivate()
    }
  }, [loadData])

  const openDetails = async (item: IncidentItem) => {
    setSelectedIncident(item)
    setComments([])
    try {
      const [fresh, commList] = await Promise.all([fetchIncidentById(item.id), fetchComments(item.id)])
      setSelectedIncident(fresh)
      setComments(commList)
    } catch {}
  }

  const handleVote = async () => {
    if (!selectedIncident) return
    if (!profile) {
      Alert.alert('Autentificare necesară', 'Autentifică-te din tab-ul Cont pentru a confirma impactul.')
      return
    }
    setDetailBusy(true)
    try {
      await voteIncident(selectedIncident.id, impactRating)
      const updated = await fetchIncidentById(selectedIncident.id)
      setSelectedIncident(updated)
      void loadData()
      Alert.alert('Confirmat', 'Evaluarea ta de impact a fost înregistrată.')
    } catch (err) {
      Alert.alert('Eroare', err instanceof Error ? err.message : 'Votul nu a putut fi salvat.')
    } finally {
      setDetailBusy(false)
    }
  }

  const handleSendComment = async () => {
    if (!selectedIncident || !commentInput.trim()) return
    if (!profile) {
      Alert.alert('Autentificare necesară', 'Autentifică-te din tab-ul Cont pentru a comenta.')
      return
    }
    setDetailBusy(true)
    try {
      await postComment(selectedIncident.id, commentInput.trim())
      setCommentInput('')
      const commList = await fetchComments(selectedIncident.id)
      setComments(commList)
    } catch (err) {
      Alert.alert('Eroare', err instanceof Error ? err.message : 'Comentariul nu a fost trimis.')
    } finally {
      setDetailBusy(false)
    }
  }

  const captureGps = async () => {
    setGpsLoading(true)
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert('Permisiune refuzată', 'Activează accesul la locație pentru a prelua coordonatele GPS.')
        return
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
    } catch {
      Alert.alert('Eroare GPS', 'Nu s-au putut obține coordonatele curente.')
    } finally {
      setGpsLoading(false)
    }
  }

  const handleCreateReport = async () => {
    if (!profile) {
      Alert.alert('Autentificare necesară', 'Autentifică-te din tab-ul Cont pentru a trimite o sesizare.')
      return
    }
    if (reportTitle.trim().length < 5 || reportDesc.trim().length < 10) {
      Alert.alert('Date incomplete', 'Titlul trebuie să aibă minim 5 caractere, iar descrierea minim 10.')
      return
    }
    setSubmitting(true)
    try {
      const fullDescription = gpsCoords
        ? `${reportDesc.trim()}\n\nLocație selectată: ${gpsCoords.lat.toFixed(6)}, ${gpsCoords.lng.toFixed(6)}`
        : reportDesc.trim()

      await createIncident({
        title: reportTitle.trim(),
        description: fullDescription,
        ...(reportCategory ? { category: reportCategory } : {}),
        ...(gpsCoords ? { latitude: gpsCoords.lat, longitude: gpsCoords.lng } : {}),
      })
      setReportTitle('')
      setReportDesc('')
      setReportCategory('')
      setGpsCoords(null)
      setTab('feed')
      void loadData()
      Alert.alert('Sesizare trimisă', 'Sesizarea a fost înregistrată în sistemul municipal.')
    } catch (err) {
      Alert.alert('Eroare', err instanceof Error ? err.message : 'Nu s-a putut trimite sesizarea.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleLogout = () => {
    setMobileToken(null)
    setProfile(null)
    setAuthUserName(null)
    setAuthUserEmail(null)
    setAuthStatus('')
    setInterventions([])
  }

  const canWork = Boolean(profile && ['ADMIN', 'OPERATOR'].includes(String(profile.role).toUpperCase()))

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Activity size={18} color="#ffffff" />
          </View>
          <View>
            <Text style={styles.brandTitle}>
              orașul <Text style={styles.brandTitleLight}>în grijă</Text>
            </Text>
            <Text style={styles.brandSub}>CLUJ-NAPOCA · MOBIL</Text>
          </View>
        </View>
        <View style={[styles.wsBadge, wsConnected && styles.wsBadgeOn]}>
          <View style={[styles.wsDot, wsConnected && styles.wsDotOn]} />
          <Text style={[styles.wsText, wsConnected && styles.wsTextOn]}>
            {wsConnected ? 'Live' : 'Offline'}
          </Text>
        </View>
      </View>

      {liveBanner ? (
        <View style={styles.liveBanner}>
          <Activity size={14} color="#ffffff" />
          <Text style={styles.liveBannerText} numberOfLines={2}>
            {liveBanner}
          </Text>
          <Pressable onPress={() => setLiveBanner('')}>
            <X size={15} color="#ffffff" />
          </Pressable>
        </View>
      ) : null}

      {tab === 'feed' && (
        <View style={styles.body}>
          <View style={styles.filterBox}>
            <View style={styles.searchRow}>
              <Search size={16} color={COLORS.textSubtle} />
              <TextInput
                style={styles.searchInput}
                placeholder="Caută sesizări în Cluj-Napoca…"
                placeholderTextColor={COLORS.textSubtle}
                value={keyword}
                onChangeText={setKeyword}
              />
              {keyword ? (
                <Pressable onPress={() => setKeyword('')}>
                  <X size={15} color={COLORS.textSubtle} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
              {['', 'OPEN', 'IN_PROGRESS', 'RESOLVED'].map(st => {
                const active = statusFilter === st
                return (
                  <Pressable
                    key={st || 'ALL'}
                    onPress={() => setStatusFilter(st)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {st ? STATUS_LABELS[st] : 'Toate'}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>

            {categories.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
                <Pressable
                  onPress={() => setCategoryFilter('')}
                  style={[styles.chip, !categoryFilter && styles.chipActive]}
                >
                  <Text style={[styles.chipText, !categoryFilter && styles.chipTextActive]}>
                    Toate domeniile
                  </Text>
                </Pressable>
                {categories.map(cat => {
                  const active = categoryFilter === cat.name
                  const tone = departmentColors(cat.name)
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setCategoryFilter(cat.name)}
                      style={[styles.chip, !active && { backgroundColor: tone.bg }, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, !active && { color: tone.text }, active && styles.chipTextActive]}>
                        {cat.name.replace(/_/g, ' ')}
                      </Text>
                    </Pressable>
                  )
                })}
              </ScrollView>
            )}
          </View>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={COLORS.primary} size="large" />
            </View>
          ) : (
            <FlatList
              data={incidents}
              keyExtractor={item => String(item.id)}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  tintColor={COLORS.primary}
                  onRefresh={() => {
                    setRefreshing(true)
                    void loadData()
                  }}
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>Nicio sesizare găsită</Text>
                  <Text style={styles.emptySub}>Modifică filtrele sau raportează o problemă nouă.</Text>
                </View>
              }
              renderItem={({ item }) => {
                const badge = statusColors(item.status)
                const categoryTone = departmentColors(item.category)
                return (
                  <Pressable style={styles.card} onPress={() => void openDetails(item)}>
                    <View style={styles.cardTop}>
                      <Text style={styles.incId}>#INC-{String(item.id).padStart(3, '0')}</Text>
                      <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                        <View style={[styles.statusDot, { backgroundColor: badge.dot }]} />
                        <Text style={[styles.statusText, { color: badge.text }]}>
                          {STATUS_LABELS[item.status] || item.status}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardDesc} numberOfLines={2}>
                      {item.description}
                    </Text>

                    <View style={[styles.categoryBadge, { backgroundColor: categoryTone.bg }]}>
                      <Text style={[styles.categoryBadgeText, { color: categoryTone.text }]} numberOfLines={1}>
                        {(item.category || 'Neclasificată').replace(/_/g, ' ')}
                      </Text>
                    </View>

                    <View style={styles.cardFooter}>
                      <Text style={styles.cardMeta}>
                        {item.voteCount} voturi
                      </Text>
                      <View style={styles.cardOpen}>
                        <Text style={styles.cardDate}>{formatShortDate(item.createdAt)}</Text>
                        <ChevronRight size={15} color={COLORS.primary} />
                      </View>
                    </View>
                  </Pressable>
                )
              }}
            />
          )}
        </View>
      )}

      {tab === 'report' && (
        <ScrollView style={styles.body} contentContainerStyle={styles.formScroll}>
          <Text style={styles.pageTitle}>Raportează sesizare</Text>
          <Text style={styles.pageSub}>
            Trimite o problemă din teren direct în registrul municipal Cluj-Napoca.
          </Text>

          <View style={styles.formCard}>
            <Text style={styles.label}>Titlul sesizării</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex. Lampă stradală defectă pe str. Clinicilor"
              placeholderTextColor={COLORS.textSubtle}
              value={reportTitle}
              onChangeText={setReportTitle}
            />

            <Text style={styles.label}>Descriere</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              multiline
              numberOfLines={4}
              placeholder="Detalii utile pentru echipa de intervenție…"
              placeholderTextColor={COLORS.textSubtle}
              value={reportDesc}
              onChangeText={setReportDesc}
            />

            <Text style={styles.label}>Categorie orientativă (opțional)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
              <Pressable
                onPress={() => setReportCategory('')}
                style={[styles.chip, !reportCategory && styles.chipActive]}
              >
                <Text style={[styles.chipText, !reportCategory && styles.chipTextActive]}>
                  Clasificare AI automată
                </Text>
              </Pressable>
              {categories.map(cat => {
                const active = reportCategory === cat.name
                const tone = departmentColors(cat.name)
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setReportCategory(cat.name)}
                    style={[styles.chip, !active && { backgroundColor: tone.bg }, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, !active && { color: tone.text }, active && styles.chipTextActive]}>
                      {cat.name.replace(/_/g, ' ')}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>

            <Text style={styles.label}>Localizare GPS</Text>
            <Pressable style={styles.gpsBtn} onPress={() => void captureGps()} disabled={gpsLoading}>
              <MapPin size={16} color={COLORS.primary} />
              <Text style={styles.gpsBtnText}>
                {gpsLoading
                  ? 'Se preiau coordonatele…'
                  : gpsCoords
                  ? `GPS activ: ${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}`
                  : 'Preia locația curentă a telefonului'}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.primaryBtn, submitting && styles.btnDisabled]}
              disabled={submitting}
              onPress={() => void handleCreateReport()}
            >
              <Send size={16} color="#ffffff" />
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Se trimite…' : 'Trimite sesizarea'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      )}

      {tab === 'field' && (
        <ScrollView style={styles.body} contentContainerStyle={styles.formScroll}>
          <Text style={styles.pageTitle}>Intervenții în teren</Text>
          <Text style={styles.pageSub}>
            Actualizează stadiul lucrărilor alocate echipelor operaționale.
          </Text>

          {!canWork ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Acces restricționat</Text>
              <Text style={styles.emptySub}>
                Autentifică-te cu un cont OPERATOR sau ADMIN pentru a gestiona intervențiile.
              </Text>
            </View>
          ) : interventions.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Nicio intervenție alocată</Text>
              <Text style={styles.emptySub}>Intervențiile atribuite vor apărea aici.</Text>
            </View>
          ) : (
            interventions.map(iv => {
              const finished = iv.status === 'FINISHED'
              return (
                <View key={iv.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.incId}>#INT-{String(iv.id).padStart(3, '0')}</Text>
                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: finished ? COLORS.successSoft : COLORS.progressSoft },
                      ]}
                    >
                      <Text style={[styles.statusText, { color: finished ? '#047857' : '#3730a3' }]}>
                        {INTERVENTION_LABELS[iv.status] || iv.status}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.cardTitle}>
                    {iv.incident?.title || `Sesizare #${iv.incident?.id ?? ''}`}
                  </Text>
                  <Text style={styles.cardMeta}>
                    Responsabil: {iv.worker?.fullName || iv.worker?.email || 'Operator'}
                  </Text>

                  {iv.resolutionNotes ? (
                    <Text style={styles.cardDesc}>{iv.resolutionNotes}</Text>
                  ) : null}

                  {!finished && (
                    <View style={styles.ivActions}>
                      <View style={styles.ivRow}>
                        {iv.status === 'ASSIGNED' && (
                          <Pressable
                            style={styles.secondaryBtn}
                            onPress={async () => {
                              try {
                                await updateInterventionStatus(iv.id, 'EN_ROUTE')
                                void loadData()
                              } catch (err) {
                                Alert.alert(
                                  'Eroare',
                                  err instanceof Error ? err.message : 'Nu s-a putut actualiza statusul intervenției.'
                                )
                              }
                            }}
                          >
                            <Text style={styles.secondaryBtnText}>În deplasare</Text>
                          </Pressable>
                        )}
                        {(iv.status === 'ASSIGNED' || iv.status === 'EN_ROUTE') && (
                          <Pressable
                            style={styles.secondaryBtn}
                            onPress={async () => {
                              try {
                                await updateInterventionStatus(iv.id, 'WORKING')
                                void loadData()
                              } catch (err) {
                                Alert.alert(
                                  'Eroare',
                                  err instanceof Error ? err.message : 'Nu s-a putut actualiza statusul intervenției.'
                                )
                              }
                            }}
                          >
                            <Text style={styles.secondaryBtnText}>Începe lucrarea</Text>
                          </Pressable>
                        )}
                      </View>

                      <TextInput
                        style={styles.input}
                        placeholder="Note finalizare intervenție…"
                        placeholderTextColor={COLORS.textSubtle}
                        value={notesMap[iv.id] || ''}
                        onChangeText={txt => setNotesMap(prev => ({ ...prev, [iv.id]: txt }))}
                      />
                      <Pressable
                        style={styles.primaryBtn}
                        onPress={async () => {
                          try {
                            await completeIntervention(
                              iv.id,
                              (notesMap[iv.id] || '').trim() || 'Intervenție finalizată din aplicația mobilă.'
                            )
                            setNotesMap(prev => ({ ...prev, [iv.id]: '' }))
                            void loadData()
                            Alert.alert('Finalizat', 'Intervenția și sesizarea au fost marcate ca rezolvate.')
                          } catch (err) {
                            Alert.alert(
                              'Eroare',
                              err instanceof Error ? err.message : 'Intervenția nu a putut fi finalizată.'
                            )
                          }
                        }}
                      >
                        <Check size={15} color="#ffffff" />
                        <Text style={styles.primaryBtnText}>Finalizează intervenția</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              )
            })
          )}
        </ScrollView>
      )}

      {tab === 'account' && (
        <ScrollView style={styles.body} contentContainerStyle={styles.formScroll}>
          <Text style={styles.pageTitle}>Cont și conexiune</Text>
          <Text style={styles.pageSub}>Autentificare Auth0 și sincronizare cu serverul municipal.</Text>

          <View style={styles.formCard}>
            <Text style={styles.accountName}>
              {profile?.fullName || authUserName || 'Vizitator (Acces public)'}
            </Text>
            <Text style={styles.accountEmail}>{profile?.email || authUserEmail || 'Neautentificat'}</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>ROL: {profile?.role || 'CITIZEN'}</Text>
            </View>

            {authStatus ? <Text style={styles.statusBanner}>{authStatus}</Text> : null}

            {profile ? (
              <Pressable style={styles.secondaryBtn} onPress={handleLogout}>
                <LogOut size={15} color={COLORS.navy} />
                <Text style={styles.secondaryBtnText}>Deconectare</Text>
              </Pressable>
            ) : (
              <Pressable
                style={[styles.primaryBtn, authBusy && styles.btnDisabled]}
                disabled={!request || authBusy}
                onPress={() => void handleLogin()}
              >
                <LogIn size={15} color="#ffffff" />
                <Text style={styles.primaryBtnText}>
                  {authBusy ? 'Se autentifică…' : 'Autentificare cu Auth0'}
                </Text>
              </Pressable>
            )}

            <Text style={styles.techHint}>Server API: {API_BASE_URL}</Text>
            <Text style={styles.techHint}>Redirect URI Auth0: {redirectUri}</Text>
          </View>
        </ScrollView>
      )}

      <View style={styles.tabBar}>
        <Pressable style={styles.tabItem} onPress={() => setTab('feed')}>
          <List size={20} color={tab === 'feed' ? '#93c5fd' : '#cbd5e1'} />
          <Text style={[styles.tabLabel, tab === 'feed' && styles.tabLabelActive]}>Sesizări</Text>
        </Pressable>
        <Pressable style={styles.tabItem} onPress={() => setTab('report')}>
          <PlusCircle size={20} color={tab === 'report' ? '#93c5fd' : '#cbd5e1'} />
          <Text style={[styles.tabLabel, tab === 'report' && styles.tabLabelActive]}>Raportează</Text>
        </Pressable>
        <Pressable style={styles.tabItem} onPress={() => setTab('field')}>
          <Siren size={20} color={tab === 'field' ? '#93c5fd' : '#cbd5e1'} />
          <Text style={[styles.tabLabel, tab === 'field' && styles.tabLabelActive]}>Teren</Text>
        </Pressable>
        <Pressable style={styles.tabItem} onPress={() => setTab('account')}>
          <UserIcon size={20} color={tab === 'account' ? '#93c5fd' : '#cbd5e1'} />
          <Text style={[styles.tabLabel, tab === 'account' && styles.tabLabelActive]}>Cont</Text>
        </Pressable>
      </View>

      <Modal visible={Boolean(selectedIncident)} animationType="slide" onRequestClose={() => setSelectedIncident(null)}>
        <SafeAreaView style={styles.safe}>
          <View style={styles.modalHeader}>
            <Text style={styles.incId}>
              {selectedIncident ? `#INC-${String(selectedIncident.id).padStart(3, '0')}` : ''}
            </Text>
            <Pressable onPress={() => setSelectedIncident(null)} style={styles.closeBtn}>
              <X size={20} color={COLORS.navy} />
            </Pressable>
          </View>

          {selectedIncident && (
            <ScrollView style={styles.body} contentContainerStyle={styles.formScroll}>
              <Text style={styles.pageTitle}>{selectedIncident.title}</Text>
              <Text style={styles.cardMeta}>
                {(selectedIncident.category || 'Neclasificată').replace(/_/g, ' ')} ·{' '}
                {selectedIncident.departmentName || 'În curs de alocare'}
              </Text>

              <View style={styles.formCard}>
                <Text style={styles.detailDesc}>{selectedIncident.description}</Text>
                <Text style={styles.cardMeta}>
                  Raportat: {formatShortDate(selectedIncident.createdAt)} · {selectedIncident.voteCount} susțineri
                </Text>
              </View>

              <View style={styles.formCard}>
                <Text style={styles.sectionTitle}>Susține sesizarea (Impact 1–5)</Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map(n => (
                    <Pressable key={n} onPress={() => setImpactRating(n)} style={styles.starBtn}>
                      <Star
                        size={26}
                        color={impactRating >= n ? '#f59e0b' : '#cbd5e1'}
                        fill={impactRating >= n ? '#f59e0b' : 'none'}
                      />
                    </Pressable>
                  ))}
                </View>
                <Pressable
                  style={styles.secondaryBtn}
                  disabled={detailBusy}
                  onPress={() => void handleVote()}
                >
                  <Check size={15} color={COLORS.navy} />
                  <Text style={styles.secondaryBtnText}>Confirmă impactul</Text>
                </Pressable>
              </View>

              <View style={styles.formCard}>
                <View style={styles.commentHead}>
                  <MessageSquare size={16} color={COLORS.primary} />
                  <Text style={styles.sectionTitle}>Conversație ({comments.length})</Text>
                </View>

                {comments.map(c => (
                  <View key={c.id} style={styles.commentItem}>
                    <Text style={styles.commentAuthor}>
                      {c.author?.fullName || c.author?.email || 'Utilizator'} · {formatShortDate(c.createdAt)}
                    </Text>
                    <Text style={styles.commentBody}>{c.commentText}</Text>
                  </View>
                ))}

                <TextInput
                  style={[styles.input, { marginTop: 10 }]}
                  placeholder="Adaugă un comentariu…"
                  placeholderTextColor={COLORS.textSubtle}
                  value={commentInput}
                  onChangeText={setCommentInput}
                />
                <Pressable
                  style={styles.primaryBtn}
                  disabled={detailBusy || !commentInput.trim()}
                  onPress={() => void handleSendComment()}
                >
                  <Send size={14} color="#ffffff" />
                  <Text style={styles.primaryBtnText}>Trimite comentariu</Text>
                </Pressable>
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.canvas },
  header: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { color: '#ffffff', fontSize: 19, fontWeight: '700' },
  brandTitleLight: { color: '#bfdbfe', fontWeight: '400' },
  brandSub: { color: '#cbd5e1', fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  wsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  wsBadgeOn: { backgroundColor: 'rgba(5,150,105,0.28)' },
  wsDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#94a3b8' },
  wsDotOn: { backgroundColor: '#6ee7b7' },
  wsText: { color: '#cbd5e1', fontSize: 11, fontWeight: '700' },
  wsTextOn: { color: '#ecfdf5' },
  liveBanner: {
    backgroundColor: COLORS.primaryHover,
    paddingHorizontal: 16,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveBannerText: { flex: 1, color: '#ffffff', fontSize: 12, fontWeight: '600' },
  body: { flex: 1 },
  filterBox: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: COLORS.surfaceSubtle,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    gap: 8,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 13 },
  chipsRow: { flexDirection: 'row' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 7,
  },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  chipTextActive: { color: '#ffffff' },
  listContent: { padding: 14, gap: 11, paddingBottom: 30 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 7,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  incId: { fontSize: 11, fontWeight: '800', color: COLORS.textSubtle },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '800' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  cardDesc: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18 },
  categoryBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 99,
  },
  categoryBadgeText: { fontSize: 11, fontWeight: '800' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  cardMeta: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  cardOpen: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cardDate: { fontSize: 11, color: COLORS.textSubtle },
  formScroll: { padding: 16, gap: 12, paddingBottom: 36 },
  pageTitle: { fontSize: 23, fontWeight: '800', color: COLORS.text },
  pageSub: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18 },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.text,
  },
  textArea: { minHeight: 92, textAlignVertical: 'top' },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    backgroundColor: COLORS.primarySoft,
  },
  gpsBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryHover, flex: 1 },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 6,
  },
  primaryBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  secondaryBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { color: COLORS.navy, fontSize: 12, fontWeight: '800' },
  btnDisabled: { opacity: 0.6 },
  ivActions: { gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.border },
  ivRow: { flexDirection: 'row', gap: 8 },
  accountName: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  accountEmail: { fontSize: 13, color: COLORS.textMuted },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  roleBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.primaryHover },
  statusBanner: {
    fontSize: 12,
    color: '#92400e',
    backgroundColor: COLORS.warningSoft,
    padding: 10,
    borderRadius: 8,
    fontWeight: '600',
  },
  techHint: { fontSize: 11, color: COLORS.textSubtle, marginTop: 4 },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  emptySub: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.navy,
    borderTopWidth: 1,
    borderTopColor: COLORS.navyRaised,
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '700', color: '#cbd5e1' },
  tabLabelActive: { color: '#dbeafe' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  closeBtn: { padding: 6 },
  detailDesc: { fontSize: 14, color: COLORS.text, lineHeight: 20 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.text },
  starsRow: { flexDirection: 'row', gap: 8, marginVertical: 4 },
  starBtn: { padding: 4 },
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  commentItem: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 3,
  },
  commentAuthor: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  commentBody: { fontSize: 13, color: COLORS.text, lineHeight: 18 },
})
