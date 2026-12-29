// API contracts mirror IncidentDTO and the Java entity getter names exactly.
export type IncidentStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED' | 'CLOSED' | string
export type UserRole = 'CITIZEN' | 'OPERATOR' | 'ADMIN' | string
export type CategorySeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'

export interface IncidentDTO {
  id: number; title: string; description: string; status: IncidentStatus; category: string | null;
  citizenId: number | null; citizenEmail: string | null; departmentId: number | null; departmentName: string | null;
  voteCount: number; createdAt: string; latitude: number | null; longitude: number | null;
}
export interface User { id: number; auth0Id: string | null; email: string | null; fullName: string | null; role: UserRole }
// Numele public al unei persoane; e-mailul și contul Auth0 nu sunt trimise.
export type PublicUser = Pick<User, 'id' | 'fullName'>
export interface Department { id: number; name: string; contactEmail: string; emergencyPhone: string | null; headStaff: PublicUser | null; isActive: boolean }
export interface Category { id: number; department: Department; name: string; slaHours: number; defaultSeverity: CategorySeverity }
export interface IncidentEntity { id: number; title: string | null; description: string | null; status: string | null; category: string | null; citizen: PublicUser | null; department: Department | null; createdAt: string | null }
export interface AuditLog { id: number; incident: IncidentEntity; changedBy: PublicUser; oldStatus: string; newStatus: string; changeReason: string; loggedAt: string }
export interface Comment { id: number; incident: IncidentEntity; author: PublicUser; commentText: string; isInternal: boolean | null; createdAt: string }
export interface TrendingIncident { id: number; title: string; category: string | null; totalVotes: number; impactScore: number }

export interface SpatialNearbyMatch {
  incidentId: number
  title: string
  distanceMeters: number | null
  semanticSimilarity: number
  isDuplicateCandidate: boolean
}

export interface SpatialAnalysis {
  incidentId: number | null
  serviceAvailable: boolean
  isDuplicate: boolean
  duplicateOfId?: number | null
  duplicateConfidence?: number
  isHotspot: boolean
  nearbyActiveCount?: number
  hotspotRadiusMeters?: number
  priorityScore: number
  recommendedSlaHours: number
  summaryBadge: string
  matches?: SpatialNearbyMatch[]
}
