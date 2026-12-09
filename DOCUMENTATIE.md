# Documentație Tehnică și Arhitecturală — „orașul în grijă” (Cluj-Napoca)

Această documentație descrie arhitectura distribuită, cazurile de utilizare, fluxurile de execuție și schema bazei de date ale platformei civice **orașul în grijă**, conform implementării reale din modulele `demo/`, `spatial-ai-service/`, `frontend/`, `mobile-app/mobile-app/` și `docker-compose.yml`.

---

## 1. Diagramă Bloc — Arhitectura Distribuită

```mermaid
flowchart TB
    subgraph CLIENTS["Clienți"]
        WEB["Client Web - React 18, Vite, Leaflet"]
        MOB["Client Mobil - Expo / React Native, GPS"]
    end

    subgraph DOCKER["Infrastructură Docker - docker-compose.yml"]
        NGINX["Reverse Proxy Nginx :5173 → :80<br/>/api/, /ws, /spatial-ai/"]
        CORE["Core Backend - Spring Boot :8081<br/>REST API, WebSocket STOMP /ws, MCP Server /mcp"]
        PY["Microserviciu Spatial AI - Python FastAPI :8000<br/>TF-IDF, cosine similarity, Haversine 350m"]
        DB[("Bază de date SQLite<br/>smartcity.db - 8 tabele JPA")]
    end

    subgraph EXT["Servicii Externe"]
        AUTH0["Auth0 - OAuth2 / OIDC / JWT"]
        OSM["OpenStreetMap Tile Server - HTTPS"]
        OPENAI["OpenAI API - gpt-4o-mini"]
        NOMINATIM["Nominatim Geocoding API - HTTPS<br/>IncidentMcpTools.geocodeInCluj"]
    end

    WEB -->|"HTTPS / REST & STOMP WS"| NGINX
    NGINX -->|"proxy_pass /api/ & /ws"| CORE
    NGINX -.->|"proxy_pass /spatial-ai/"| PY
    MOB -->|"HTTP REST & STOMP /ws :8081"| CORE

    WEB <-->|"Login SPA & Access Token"| AUTH0
    MOB <-->|"Auth0 PKCE & UserInfo"| AUTH0
    CORE -->|"Validare JWT JWKS / Issuer / Audience"| AUTH0

    WEB -->|"Încărcare hărți Leaflet"| OSM

    CORE <-->|"REST JSON /analyze & /hotspots"| PY
    CORE <-->|"JPA / Hibernate SQLiteDialect"| DB
    CORE <-->|"Tool-calling / Chat Completions"| OPENAI
    CORE <-->|"Geocodare adrese Cluj-Napoca"| NOMINATIM
```

### Rezumat componente și porturi
- **Client Web (`frontend/`)**: React + TypeScript + Vite + React Router + TanStack Query + `@stomp/stompjs` + `@auth0/auth0-react` + Leaflet. Servit prin Nginx pe portul `5173` (`5173:80` în `docker-compose.yml`).
- **Client Mobil (`mobile-app/mobile-app/`)**: Expo / React Native cu `expo-auth-session` (PKCE Auth0), `expo-location` (coordonate GPS), `fetch` REST și `@stomp/stompjs` peste WebSocket.
- **Core Backend (`demo/`)**: Spring Boot 4.1.3 (Java 21) pe portul `8081`, securizat ca OAuth2 Resource Server cu RBAC (`AuthorizationService` + `SecurityConfig`), WebSocket STOMP (`/ws`, `/topic/incidents`), server MCP (`/mcp`, `/sse`), integrare OpenAI (`AiTriageService`) și client Python (`SpatialAnalyticsClient`).
- **Microserviciu Spatial AI (`spatial-ai-service/`)**: FastAPI + scikit-learn pe portul `8000` (`/health`, `/analyze`, `/hotspots`), cu mod degradat automat în `SpatialAnalyticsClient` dacă serviciul este offline.

---

## 2. Diagramă Use-Case

```mermaid
flowchart LR
    VIS(["Vizitator neautentificat"])
    CIT(["Cetățean - CITIZEN"])
    OP(["Operator / Lucrător teren - OPERATOR"])
    ADM(["Administrator - ADMIN"])

    subgraph UC_PUBLIC["Acces Public"]
        UC1["Vizualizare și filtrare sesizări"]
        UC2["Vizualizare hartă Leaflet și clustere AI"]
        UC3["Consultare departamente, categorii și audit"]
        UC4["Vizualizare analiză Spatial AI per sesizare"]
    end

    subgraph UC_CITIZEN["Acțiuni Cetățean Autentificat"]
        UC5["Autentificare Auth0 și sincronizare profil"]
        UC6["Raportare sesizare cu hartă sau GPS mobil"]
        UC7["Vot comunitar de impact 1-5"]
        UC8["Adăugare comentarii publice"]
    end

    subgraph UC_STAFF["Operațiuni Teren și AI - OPERATOR & ADMIN"]
        UC9["Actualizare status sesizare cu justificare audit"]
        UC10["Alocare, avansare și finalizare intervenții"]
        UC11["Vizualizare și adăugare note interne"]
        UC12["Triere automată AI și Asistent Raportare AI"]
        UC13["Acces unelte MCP /mcp și /sse"]
    end

    subgraph UC_ADMIN["Administrare Sistem - ADMIN"]
        UC14["Editare și ștergere sesizări"]
        UC15["Gestionare utilizatori și schimbare roluri"]
        UC16["CRUD departamente și categorii"]
    end

    VIS --> UC1
    VIS --> UC2
    VIS --> UC3
    VIS --> UC4

    CIT --> UC1
    CIT --> UC2
    CIT --> UC3
    CIT --> UC4
    CIT --> UC5
    CIT --> UC6
    CIT --> UC7
    CIT --> UC8

    OP --> UC5
    OP --> UC6
    OP --> UC7
    OP --> UC8
    OP --> UC9
    OP --> UC10
    OP --> UC11
    OP --> UC12
    OP --> UC13

    ADM --> UC9
    ADM --> UC10
    ADM --> UC11
    ADM --> UC12
    ADM --> UC13
    ADM --> UC14
    ADM --> UC15
    ADM --> UC16
```

---

## 3. Diagrame Secvențiale

### Fluxul 1 — Raportare Sesizare, Triere AI, Spatial AI și WebSocket Live

```mermaid
sequenceDiagram
    autonumber
    actor C as Cetățean - Web sau Mobil
    participant API as IncidentController & IncidentService
    participant DB as SQLite - smartcity.db
    participant AI as AiTriageService & IncidentMcpTools
    participant OAI as OpenAI API - gpt-4o-mini
    participant NOM as Nominatim Geocoding API
    participant PY as Spatial AI - FastAPI
    participant WS as STOMP Broker /topic/incidents

    C->>API: POST /api/incidents cu JWT Auth0 și date sesizare
    API->>DB: Salvează Incident cu status forțat OPEN
    DB-->>API: Incident salvat cu ID generat
    API->>WS: Publish mesaj sesizare nouă pe /topic/incidents
    WS-->>C: Broadcast actualizare live către Web și Mobil

    par Clasificare asincronă dacă lipsesc categoria sau departamentul
        API-)AI: classifyIncidentAsync pentru incidentId
        AI->>OAI: Cerere chat completions cu unelte MCP
        OAI-->>AI: Apel unelte getClassificationOptions și categorizeAndAssignIncident
        opt Coordonate lipsă în incident
            AI->>NOM: Căutare adresă sau reper în Cluj-Napoca
            NOM-->>AI: Latitudine și longitudine validate
        end
        AI->>DB: Actualizează category, department și coordonate
        AI->>WS: Publish clasificare și alocare departament
    and Analiză spațială și semantică sincronă
        API->>PY: POST /analyze cu sesizarea țintă și lista activă
        PY-->>API: Duplicate, hotspot 350m, priorityScore, recommendedSlaHours
        API->>DB: Salvează notă Spatial AI în audit_logs
        opt Duplicat sau hotspot detectat
            API->>WS: Publish alertă Spatial AI pe /topic/incidents
        end
    end

    API-->>C: 200 OK IncidentDTO
```

### Fluxul 2 — Intervenție în Teren și Rezolvare Automată

```mermaid
sequenceDiagram
    autonumber
    actor S as Admin sau Operator
    participant INT as InterventionController
    participant INC as IncidentService
    participant DB as SQLite - smartcity.db
    participant WS as STOMP Broker /topic/incidents
    actor CL as Clienți Web și Mobil

    S->>INT: POST /api/interventions cu incidentId și workerId
    INT->>DB: Verifică rol responsabil ADMIN/OPERATOR și salvează ASSIGNED
    DB-->>INT: Intervenție creată
    INT-->>S: 200 OK Intervention

    S->>INT: PATCH /api/interventions/id/status - EN_ROUTE / WORKING
    INT->>DB: Actualizează statusul intervenției
    INT-->>S: 200 OK Intervention

    S->>INT: PATCH /api/interventions/id/complete cu resolutionNotes
    INT->>DB: Marchează intervenția FINISHED și setează completedAt
    INT->>INC: updateIncidentStatus către RESOLVED cu motiv automat
    INC->>DB: Actualizează incidentul la status RESOLVED
    INC->>DB: Inserează înregistrare în audit_logs
    INC->>WS: Publish schimbare status RESOLVED pe /topic/incidents
    WS-->>CL: Actualizare live notificări și reîmprospătare date
    INT-->>S: 200 OK Intervention finalizată
```

---

## 4. Schema Bazei de Date (`smartcity.db`)

```mermaid
erDiagram
    users {
        bigint id PK
        varchar auth0_id UK
        varchar email UK
        varchar full_name
        varchar role
    }

    departments {
        bigint id PK
        varchar name UK
        varchar contact_email
        varchar emergency_phone
        bigint head_staff_id FK
        boolean is_active
    }

    categories {
        bigint id PK
        bigint department_id FK
        varchar name UK
        int sla_hours
        varchar default_severity
    }

    incidents {
        bigint id PK
        varchar title
        varchar description
        varchar status
        varchar category
        double latitude
        double longitude
        bigint citizen_id FK
        bigint department_id FK
        datetime created_at
    }

    incident_comments {
        bigint id PK
        bigint incident_id FK
        bigint user_id FK
        varchar comment_text
        boolean is_internal
        datetime created_at
    }

    incident_votes {
        bigint id PK
        bigint incident_id FK
        bigint citizen_id FK
        int impact_level
        datetime voted_at
    }

    incident_interventions {
        bigint id PK
        bigint incident_id FK
        bigint worker_id FK
        datetime assigned_at
        datetime completed_at
        varchar status
        varchar resolution_notes
        varchar proof_photo_url
    }

    audit_logs {
        bigint id PK
        bigint incident_id FK
        bigint changed_by_user_id FK
        varchar old_status
        varchar new_status
        varchar change_reason
        datetime logged_at
    }

    users ||--o{ departments : "conduce head_staff_id"
    departments ||--o{ categories : "conține"
    users ||--o{ incidents : "raportează citizen_id"
    departments ||--o{ incidents : "gestionează department_id"
    incidents ||--o{ incident_comments : "are comentarii"
    users ||--o{ incident_comments : "scrie user_id"
    incidents ||--o{ incident_votes : "primește voturi"
    users ||--o{ incident_votes : "votează citizen_id"
    incidents ||--o{ incident_interventions : "are intervenții"
    users ||--o{ incident_interventions : "execută worker_id"
    incidents ||--o{ audit_logs : "înregistrează audit"
    users ||--o{ audit_logs : "modifică changed_by_user_id"
```
