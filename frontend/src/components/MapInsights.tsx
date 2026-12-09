import { AlertTriangle, MapPin, X } from 'lucide-react'
import { Link } from 'react-router-dom'

type Hotspot = {
  centerLat: number
  centerLng: number
  radiusMeters: number
  incidentCount: number
  titles: string[]
}

export function MapInsights({ hotspots, visible, onToggle }: { hotspots: Hotspot[]; visible: boolean; onToggle: () => void }) {
  return (
    <aside className="map-insights" aria-label="Zone critice detectate de Spatial AI">
      <div className="map-insights-head">
        <span className="map-insights-icon"><AlertTriangle size={17} /></span>
        <div><strong>Zone critice AI</strong><p>Clustere active pe o rază de 350 m</p></div>
        <button className="icon-button small" onClick={onToggle} aria-label={visible ? 'Ascunde zonele critice' : 'Arată zonele critice'}>{visible ? <X size={16} /> : <MapPin size={16} />}</button>
      </div>
      {hotspots.length ? <div className="map-insights-list">{hotspots.slice(0, 3).map((hotspot, index) => <Link className="map-insight" to="/dashboard" key={`${hotspot.centerLat}-${hotspot.centerLng}`}>
        <span>HOTSPOT {String(index + 1).padStart(2, '0')}</span>
        <strong>{hotspot.incidentCount} sesizări active</strong>
        <small>{hotspot.titles.slice(0, 2).join(' · ') || `${hotspot.centerLat.toFixed(4)}, ${hotspot.centerLng.toFixed(4)}`}</small>
      </Link>)}</div> : <p className="map-insights-empty">Nu sunt zone critice active în acest moment.</p>}
    </aside>
  )
}
