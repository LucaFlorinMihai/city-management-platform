import axios from 'axios'
import type {
  AuditLog,
  Category,
  CategorySeverity,
  Comment,
  Department,
  IncidentDTO,
  SpatialAnalysis,
  TrendingIncident,
  User,
  UserRole,
} from './types'

const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL
export const apiBaseUrl = rawApiBaseUrl === undefined ? 'http://localhost:8081' : rawApiBaseUrl.trim()

export const api = axios.create({ baseURL: apiBaseUrl, timeout: 12000 })

let tokenGetter: (() => Promise<string | undefined>) | undefined
export function setTokenGetter(getter: () => Promise<string | undefined>) { tokenGetter = getter }
api.interceptors.request.use(async (config) => {
  if (tokenGetter) {
    const token = await tokenGetter()
    if (token) config.headers.Authorization = `Bearer ${token}`
  }
  return config
})
export const apiError = (error: unknown) => {
  if (axios.isAxiosError(error)) return error.response?.data?.message || error.response?.data?.error || (error.code === 'ERR_NETWORK' ? 'Nu se poate ajunge la serverul municipal. Verificați dacă serviciul rulează.' : error.message)
  return 'A apărut o eroare neașteptată. Încercați din nou.'
}

export const getIncidents = async (params?: Record<string, string>) => {
  if (!params || Object.keys(params).length === 0) return getPublicIncidents()
  return (await api.get<IncidentDTO[]>('/api/incidents/filter', { params })).data
}
export const getPublicIncidents = async () => (await api.get<IncidentDTO[]>('/api/incidents/public')).data
export const getIncident = async (id: string) => (await api.get<IncidentDTO>(`/api/incidents/public/${id}`)).data
export const updateIncident = async (id: string | number, payload: {
  title: string
  description: string
  category?: string
  latitude?: number | null
  longitude?: number | null
  department?: { id: number }
}) => (await api.put<IncidentDTO>(`/api/incidents/${id}`, payload)).data
export const deleteIncident = async (id: string | number) => {
  await api.delete(`/api/incidents/${id}`)
}
export const getSpatialAnalysis = async (id: string) =>
  (await api.get<SpatialAnalysis>(`/api/incidents/${id}/spatial-analysis`)).data

export const getDepartments = async () => (await api.get<Department[]>('/api/departments')).data
export const createDepartment = async (payload: {
  name: string
  contactEmail: string
  emergencyPhone?: string
  isActive: boolean
}) => (await api.post<Department>('/api/departments', payload)).data
export const updateDepartment = async (id: number, payload: {
  name: string
  contactEmail: string
  emergencyPhone?: string
  isActive: boolean
}) => (await api.put<Department>(`/api/departments/${id}`, payload)).data
export const deleteDepartment = async (id: number) => {
  await api.delete(`/api/departments/${id}`)
}

export const getCategories = async () => (await api.get<Category[]>('/api/categories')).data
export const createCategory = async (payload: {
  name: string
  slaHours: number
  defaultSeverity: CategorySeverity
  department: { id: number }
}) => (await api.post<Category>('/api/categories', payload)).data
export const updateCategory = async (id: number, payload: {
  name: string
  slaHours: number
  defaultSeverity: CategorySeverity
  department: { id: number }
}) => (await api.put<Category>(`/api/categories/${id}`, payload)).data
export const deleteCategory = async (id: number) => {
  await api.delete(`/api/categories/${id}`)
}

export const getUsers = async () => (await api.get<User[]>('/api/users')).data
export const updateUserRole = async (id: number, role: UserRole) =>
  (await api.patch<User>(`/api/users/${id}/role`, { role })).data

export const getTrending = async () => (await api.get<TrendingIncident[]>('/api/incidents/trending')).data
export const getAudit = async (id: string) => (await api.get<AuditLog[]>(`/api/incidents/${id}/audit`)).data
export const getComments = async (id: string) => (await api.get<Comment[]>(`/api/incidents/${id}/comments`)).data
export const syncUser = async (profile?: { email?: string; fullName?: string }) =>
  (await api.post<User>('/api/users/sync', profile ?? {})).data
export const askAdminAi = async (question: string) => (await api.post<{ answer: string }>('/api/ai/ask', { question }, { timeout: 45000 })).data.answer
