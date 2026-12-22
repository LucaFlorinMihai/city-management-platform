# orașul în grijă — Platformă Civică Distribuită (Cluj-Napoca)

Aplicație distribuită pentru raportarea, clasificarea asistată de AI, analiza spațială și urmărirea intervențiilor asupra problemelor urbane.

> **Documentație arhitecturală și diagrame (bloc, use-case, secvențiale, schemă BD):** consultați [DOCUMENTATIE.md](./DOCUMENTATIE.md).

## Structura proiectului

- **`demo/`** — Core Backend Spring Boot 4.1.3 (Java 21, port `8081`), SQLite (`smartcity.db`), Auth0 JWT + RBAC (`CITIZEN`, `OPERATOR`, `ADMIN`), WebSocket STOMP (`/ws`), MCP Server (`/mcp`, `/sse`) și integrare OpenAI (`gpt-4o-mini`) + Nominatim.
- **`spatial-ai-service/`** — Microserviciu Python FastAPI (port `8000`) pentru detecția duplicatelor (TF-IDF + cosine similarity), clustere spațiale (Haversine 350 m) și calcul scor de prioritate / SLA.
- **`frontend/`** — Aplicație Web React + TypeScript + Vite + Leaflet, servită în Docker prin Nginx pe portul `5173`.
- **`mobile-app/mobile-app/`** — Aplicație mobilă Expo / React Native (autentificare Auth0 PKCE, GPS nativ, filtrare, vot, comentarii, notificări live WebSocket și flux intervenții pentru operatori).
- **`docker-compose.yml`** — Orchestrarea containerelor (`spatial-ai-service`, `core-service`, `frontend-web`).

## Configurare

Copiați fișierele exemplu și completați valorile:

| Exemplu | Destinație | Conținut |
|---|---|---|
| `.env.example` | `.env` | `OPENAI_API_KEY` (opțional) |
| `frontend/.env.example` | `frontend/.env` | Client ID-ul aplicației SPA din Auth0 |
| `mobile-app/mobile-app/.env.example` | `mobile-app/mobile-app/.env` | Adresa backendului; pe telefon fizic, IP-ul local al calculatorului |

Baza de date se creează la prima pornire, cu departamentele și categoriile implicite. Conturile noi primesc rolul `CITIZEN`. Pentru primul administrator, autentificați-vă o dată, apoi rulați în baza SQLite (`demo/data/smartcity.db` cu Docker, `demo/smartcity.db` local):

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'adresa-voastra@example.com';
```

## Rulare rapidă

### Cu Docker Compose
```bash
docker compose up --build
```
- Web UI (Nginx): `http://localhost:5173`
- Core Backend API: `http://localhost:8081`
- Spatial AI Service: `http://localhost:8000`

### Dezvoltare locală
1. **Spatial AI (`spatial-ai-service/`):** `uvicorn main:app --host 0.0.0.0 --port 8000`
2. **Backend (`demo/`):** `./mvnw spring-boot:run`
3. **Frontend Web (`frontend/`):** `npm run dev`
4. **Aplicație Mobilă (`mobile-app/mobile-app/`):** `npx expo start`

## Licență

Distribuit sub licența [MIT](./LICENSE).
