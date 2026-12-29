import math
import re
import unicodedata
from typing import List, Optional
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

app = FastAPI(
    title="Cluj-Napoca Spatial & Semantic AI Microservice",
    description="Microserviciu pentru detecția duplicatelor spațio-semantice, a zonelor critice (hotspots) și calculul scorului de urgență.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class IncidentPayload(BaseModel):
    id: Optional[int] = None
    title: str
    description: str
    category: Optional[str] = None
    status: Optional[str] = "OPEN"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    voteCount: int = 0


class AnalyzeRequest(BaseModel):
    target: IncidentPayload
    existingIncidents: List[IncidentPayload] = []


class NearbyMatch(BaseModel):
    incidentId: int
    title: str
    distanceMeters: Optional[float]
    semanticSimilarity: float
    isDuplicateCandidate: bool


class AnalyzeResponse(BaseModel):
    incidentId: Optional[int]
    isDuplicate: bool
    duplicateOfId: Optional[int]
    duplicateConfidence: float
    isHotspot: bool
    nearbyActiveCount: int
    hotspotRadiusMeters: int = 350
    priorityScore: int
    recommendedSlaHours: int
    summaryBadge: str
    matches: List[NearbyMatch]


HIGH_RISK_KEYWORDS = {
    "cabluri": 28,
    "curent": 26,
    "electr": 25,
    "gaz": 35,
    "scurgere": 22,
    "inundat": 24,
    "incendiu": 35,
    "foc": 30,
    "avarie": 22,
    "accident": 30,
    "pericol": 28,
    "prabus": 30,
    "surpat": 28,
    "blocat": 18,
    "semafor": 20,
    "canalizare": 18,
    "groapa": 15,
}


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def compute_similarities(target_text: str, candidate_texts: List[str]) -> List[float]:
    if not candidate_texts:
        return []
    try:
        vectorizer = TfidfVectorizer(lowercase=True, ngram_range=(1, 2))
        matrix = vectorizer.fit_transform([target_text] + candidate_texts)
        sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()
        return [round(float(s), 3) for s in sims]
    except ValueError:
        target_tokens = set(re.findall(r"\w+", target_text.lower()))
        scores = []
        for text in candidate_texts:
            tokens = set(re.findall(r"\w+", text.lower()))
            union = target_tokens | tokens
            scores.append(round(len(target_tokens & tokens) / len(union), 3) if union else 0.0)
        return scores


def strip_diacritics(text: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFD", text) if not unicodedata.combining(ch))


def calculate_priority(target: IncidentPayload, nearby_count: int, is_duplicate: bool) -> tuple[int, int]:
    text = strip_diacritics(f"{target.title} {target.description}".lower())
    score = 35 + min(target.voteCount * 4, 20)
    for kw, weight in HIGH_RISK_KEYWORDS.items():
        if kw in text:
            score += weight
    if nearby_count >= 2:
        score += min(nearby_count * 6, 18)
    if is_duplicate:
        score = max(25, score - 10)

    score = max(10, min(100, score))
    if score >= 80:
        sla = 4
    elif score >= 60:
        sla = 12
    elif score >= 45:
        sla = 24
    else:
        sla = 48
    return score, sla


@app.get("/health")
def health():
    return {"status": "UP", "service": "spatial-ai-service"}


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze_incident(req: AnalyzeRequest):
    target = req.target
    active_others = [
        inc for inc in req.existingIncidents
        if inc.id != target.id and (inc.status or "OPEN") in ("OPEN", "IN_PROGRESS")
    ]

    target_text = f"{target.title} {target.description}".strip()
    candidate_texts = [f"{inc.title} {inc.description}".strip() for inc in active_others]
    similarities = compute_similarities(target_text, candidate_texts)

    matches: List[NearbyMatch] = []
    nearby_active_count = 0
    best_dup_id: Optional[int] = None
    best_dup_conf = 0.0

    for inc, sim in zip(active_others, similarities):
        dist: Optional[float] = None
        if (
            target.latitude is not None
            and target.longitude is not None
            and inc.latitude is not None
            and inc.longitude is not None
        ):
            dist = round(haversine_meters(target.latitude, target.longitude, inc.latitude, inc.longitude), 1)
            if dist <= 350.0:
                nearby_active_count += 1

        same_cat = bool(target.category and inc.category and target.category.upper() == inc.category.upper())
        is_dup = False
        confidence = sim

        if dist is not None and dist <= 150.0 and (sim >= 0.25 or (same_cat and dist <= 60.0)):
            is_dup = True
            proximity_bonus = max(0.0, (150.0 - dist) / 150.0) * 0.45
            confidence = round(min(0.99, sim + proximity_bonus + (0.1 if same_cat else 0.0)), 2)
        elif dist is None and sim >= 0.48:
            is_dup = True
            confidence = round(min(0.95, sim), 2)

        if is_dup and confidence > best_dup_conf and inc.id is not None:
            best_dup_conf = confidence
            best_dup_id = inc.id

        if is_dup or (dist is not None and dist <= 350.0) or sim >= 0.30:
            matches.append(
                NearbyMatch(
                    incidentId=inc.id or 0,
                    title=inc.title,
                    distanceMeters=dist,
                    semanticSimilarity=sim,
                    isDuplicateCandidate=is_dup,
                )
            )

    matches.sort(key=lambda m: (not m.isDuplicateCandidate, m.distanceMeters if m.distanceMeters is not None else 99999.0))
    is_duplicate = best_dup_id is not None
    is_hotspot = nearby_active_count >= 2
    priority_score, sla_hours = calculate_priority(target, nearby_active_count, is_duplicate)

    badges = []
    if is_duplicate:
        badges.append(f"Posibil duplicat al #INC-{best_dup_id} ({int(best_dup_conf * 100)}%)")
    if is_hotspot:
        badges.append(f"Zonă critică ({nearby_active_count + 1} sesizări pe 350m)")
    badges.append(f"Prioritate {priority_score}/100 · SLA {sla_hours}h")

    return AnalyzeResponse(
        incidentId=target.id,
        isDuplicate=is_duplicate,
        duplicateOfId=best_dup_id,
        duplicateConfidence=best_dup_conf,
        isHotspot=is_hotspot,
        nearbyActiveCount=nearby_active_count,
        priorityScore=priority_score,
        recommendedSlaHours=sla_hours,
        summaryBadge=" | ".join(badges),
        matches=matches[:5],
    )


@app.post("/hotspots")
def detect_city_hotspots(incidents: List[IncidentPayload]):
    active = [
        inc for inc in incidents
        if (inc.status or "OPEN") in ("OPEN", "IN_PROGRESS")
        and inc.latitude is not None
        and inc.longitude is not None
    ]
    clusters = []
    visited = set()

    for inc in active:
        if inc.id in visited:
            continue
        neighbors = [
            other for other in active
            if haversine_meters(inc.latitude, inc.longitude, other.latitude, other.longitude) <= 350.0
        ]
        if len(neighbors) >= 2:
            for n in neighbors:
                if n.id is not None:
                    visited.add(n.id)
            avg_lat = round(sum(n.latitude for n in neighbors) / len(neighbors), 6)
            avg_lng = round(sum(n.longitude for n in neighbors) / len(neighbors), 6)
            clusters.append({
                "centerLat": avg_lat,
                "centerLng": avg_lng,
                "radiusMeters": 350,
                "incidentCount": len(neighbors),
                "incidentIds": [n.id for n in neighbors],
                "titles": [n.title for n in neighbors[:3]],
            })

    clusters.sort(key=lambda c: c["incidentCount"], reverse=True)
    return {"hotspotCount": len(clusters), "hotspots": clusters}