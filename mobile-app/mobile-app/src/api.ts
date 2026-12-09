import { API_BASE_URL } from './config'

export interface IncidentItem {
  id: number
  title: string
  description: string
  category?: string | null
  departmentId?: number | null
  departmentName?: string | null
  status: string
  voteCount: number
  latitude?: number | null
  longitude?: number | null
  citizenEmail?: string | null
  createdAt: string
}

export interface CategoryItem {
  id: number
  name: string
  defaultSeverity?: string
  slaHours?: number
}

export interface CommentItem {
  id: number
  commentText: string
  isInternal?: boolean
  createdAt: string
  author?: {
    fullName?: string
    email?: string
  }
}

export interface InterventionItem {
  id: number
  incident?: { id: number; title?: string }
  worker?: { id: number; fullName?: string; email?: string }
  assignedAt?: string
  completedAt?: string
  status: 'ASSIGNED' | 'EN_ROUTE' | 'WORKING' | 'FINISHED'
  resolutionNotes?: string
}

export interface UserProfile {
  id: number
  email?: string
  fullName?: string
  role: string
}

let accessToken: string | null = null

export function setMobileToken(token: string | null) {
  accessToken = token
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    const text = await response.text()
    let message = `Eroare server (${response.status})`
    try {
      const parsed = JSON.parse(text)
      message = parsed.message || parsed.error || message
    } catch {
      if (text) message = text
    }
    throw new Error(message)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function fetchIncidents(params: { keyword?: string; status?: string; category?: string }) {
  const query = new URLSearchParams()
  if (params.keyword?.trim()) query.set('keyword', params.keyword.trim())
  if (params.status) query.set('status', params.status)
  if (params.category) query.set('category', params.category)
  const qs = query.toString()
  return request<IncidentItem[]>(`/api/incidents/filter${qs ? `?${qs}` : ''}`)
}

export function fetchIncidentById(id: number) {
  return request<IncidentItem>(`/api/incidents/public/${id}`)
}

export function fetchCategories() {
  return request<CategoryItem[]>('/api/categories')
}

export function fetchComments(incidentId: number) {
  return request<CommentItem[]>(`/api/incidents/${incidentId}/comments`)
}

export function postComment(incidentId: number, commentText: string) {
  return request<CommentItem>(`/api/incidents/${incidentId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ commentText, isInternal: false }),
  })
}

export function voteIncident(incidentId: number, impactLevel: number) {
  return request(`/api/incidents/${incidentId}/vote`, {
    method: 'POST',
    body: JSON.stringify({ impactLevel }),
  })
}

export function createIncident(payload: {
  title: string
  description: string
  category?: string
  latitude?: number
  longitude?: number
}) {
  return request<IncidentItem>('/api/incidents', {
    method: 'POST',
    body: JSON.stringify({ ...payload, status: 'OPEN' }),
  })
}

export function syncMobileUser(payload: { email?: string; fullName?: string }) {
  return request<UserProfile>('/api/users/sync', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchInterventions() {
  return request<InterventionItem[]>('/api/interventions')
}

export function updateInterventionStatus(id: number, status: string) {
  return request<InterventionItem>(`/api/interventions/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function completeIntervention(id: number, resolutionNotes: string) {
  return request<InterventionItem>(`/api/interventions/${id}/complete`, {
    method: 'PATCH',
    body: JSON.stringify({ resolutionNotes }),
  })
}


