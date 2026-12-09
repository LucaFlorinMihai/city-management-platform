import { useQuery } from '@tanstack/react-query'
import { api } from '../api'

export interface SpatialHotspot {
  centerLat: number
  centerLng: number
  radiusMeters: number
  incidentCount: number
  incidentIds: number[]
  titles: string[]
}

interface HotspotsResponse {
  hotspotCount: number
  hotspots: SpatialHotspot[]
}

export function useHotspots() {
  return useQuery({
    queryKey: ['hotspots'],
    queryFn: async () => (await api.get<HotspotsResponse>('/api/incidents/hotspots')).data,
    staleTime: 15_000,
  })
}
