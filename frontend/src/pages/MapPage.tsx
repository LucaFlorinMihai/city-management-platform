import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Circle, MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import { getPublicIncidents } from '../api'
import { MapInsights } from '../components/MapInsights'
import { useHotspots } from '../hooks/useHotspots'
import type { IncidentDTO } from '../types'

const statusLabels: Record<string, string> = { OPEN: 'Deschisă', IN_PROGRESS: 'În lucru', RESOLVED: 'Rezolvată', REJECTED: 'Respinsă', CLOSED: 'Închisă' }

function extractCoordsFromDescription(description?: string): [number, number] | null {
  const match = description?.match(/Locație selectată:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i)
  if (!match) return null
  const lat = Number(match[1]); const lng = Number(match[2])
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null
}

function demoCoordinates(i: IncidentDTO, index: number): [number, number] {
  const seed = (i.id * 37 + index * 17) % 100
  return [46.7712 + (seed % 10 - 5) * 0.008, 23.6236 + (Math.floor(seed / 10) - 5) * 0.011]
}

function markerIcon(status: string) {
  const color = status === 'RESOLVED' ? '#059669' : status === 'IN_PROGRESS' ? '#4f46e5' : '#d97706'
  return L.divIcon({ className: 'map-marker', html: `<span style="--marker:${color}"></span>`, iconSize: [22, 22], iconAnchor: [11, 11] })
}

export function MapPage() {
  const query = useQuery({ queryKey: ['incidents', 'map'], queryFn: getPublicIncidents })
  const hotspots = useHotspots()
  const [showHotspots, setShowHotspots] = useState(true)
  const hotspotList = hotspots.data?.hotspots || []

  return <>
    <div className="page-heading"><div><h1>Harta orașului</h1><p>Vizualizați punctele de intervenție și zonele critice detectate automat de microserviciul AI.</p></div></div>
    <div className="map-legend panel">
      <span><i className="legend-open" />Deschisă</span><span><i className="legend-progress" />În lucru</span><span><i className="legend-resolved" />Rezolvată</span>
      <button type="button" className="button secondary small-button" onClick={() => setShowHotspots(value => !value)}>{showHotspots ? 'Ascunde zone AI' : 'Arată zone AI'}</button>
      <span className="map-count">{query.data?.length ?? '—'} sesizări</span>
    </div>
    {query.error ? <div className="error-banner">Nu se poate încărca harta. Verificați conexiunea la registrul municipal și reîncercați.</div> : <div className="map-workspace"><div className="panel big-map"><MapContainer center={[46.7712, 23.6236]} zoom={12} scrollWheelZoom><TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {showHotspots && hotspotList.map((hotspot, index) => <Circle key={`hotspot-${index}`} center={[hotspot.centerLat, hotspot.centerLng]} radius={hotspot.radiusMeters} pathOptions={{ color: '#e11d48', fillColor: '#fb7185', fillOpacity: 0.16, weight: 2, dashArray: '6 4' }}><Popup><strong>Zonă critică AI (Hotspot #{index + 1})</strong><br />{hotspot.incidentCount} sesizări pe rază de {hotspot.radiusMeters} m</Popup></Circle>)}
      {(query.data || []).map((incident, index) => { const point = incident.latitude != null && incident.longitude != null ? [incident.latitude, incident.longitude] as [number, number] : extractCoordsFromDescription(incident.description) ?? demoCoordinates(incident, index); return <Marker key={incident.id} position={point} icon={markerIcon(incident.status)}><Popup><Link to={`/incidents/${incident.id}`}><strong>{incident.title}</strong><br />#{String(incident.id).padStart(3, '0')} · {statusLabels[incident.status] || incident.status}</Link><br />{incident.category || 'Neclasificată'} · {incident.voteCount} voturi</Popup></Marker> })}
    </MapContainer></div><MapInsights hotspots={hotspotList} visible={showHotspots} onToggle={() => setShowHotspots(value => !value)} /></div>}
    <p className="map-note">Cercurile rose punctate marchează clusterele de 350 m calculate prin Haversine și TF-IDF. O zonă indisponibilă nu blochează consultarea sesizărilor.</p>
  </>
}
