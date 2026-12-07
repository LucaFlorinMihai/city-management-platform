import axios from 'axios'
import type { AuditLog, Category, Comment, Department, IncidentDTO, TrendingIncident, User } from './types'

export const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8081', timeout: 12000 })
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
  if (axios.isAxiosError(error)) return error.response?.data?.message || error.response?.data?.error || (error.code === 'ERR_NETWORK' ? 'Nu se poate ajunge la serverul municipal. Verificați dacă serviciul rulează pe portul 8081.' : error.message)
  return 'A apărut o eroare neașteptată. Încercați din nou.'
}
export const getIncidents = async (params?: Record<string, string>) => {
  if (!params || Object.keys(params).length === 0) return getPublicIncidents()
  return (await api.get<IncidentDTO[]>('/api/incidents/filter', { params })).data
}
export const getPublicIncidents = async () => (await api.get<IncidentDTO[]>('/api/incidents/public')).data
export const getIncident = async (id: string) => (await api.get<IncidentDTO>(`/api/incidents/public/${id}`)).data
export const getDepartments = async () => (await api.get<Department[]>('/api/departments')).data
export const getCategories = async () => (await api.get<Category[]>('/api/categories')).data
export const getTrending = async () => (await api.get<TrendingIncident[]>('/api/incidents/trending')).data
export const getAudit = async (id: string) => (await api.get<AuditLog[]>(`/api/incidents/${id}/audit`)).data
export const getComments = async (id: string) => (await api.get<Comment[]>(`/api/incidents/${id}/comments`)).data
export const syncUser = async (profile?: { email?: string; fullName?: string }) =>
  (await api.post<User>('/api/users/sync', profile ?? {})).data
export const askAdminAi = async (question: string) => (await api.post<{ answer: string }>('/api/ai/ask', { question }, { timeout: 45000 })).data.answer
