# orașul în grijă — Distributed Civic Platform (Cluj-Napoca)

A distributed application for reporting urban issues, classifying them with AI assistance, analyzing them spatially, and tracking the work done to fix them. The name means "the city in good care" in Romanian.

> **Architecture documentation and diagrams (block, use case, sequence, database schema):** see [DOCUMENTATIE.md](./DOCUMENTATIE.md) (in Romanian).

## Project structure

- **`demo/`** — Spring Boot 4.1.3 core backend (Java 21, port `8081`) with SQLite (`smartcity.db`), Auth0 JWT + RBAC (`CITIZEN`, `OPERATOR`, `ADMIN`), WebSocket STOMP (`/ws`), an MCP server (`/mcp`, `/sse`), and OpenAI (`gpt-4o-mini`) and Nominatim integrations.
- **`spatial-ai-service/`** — Python FastAPI microservice (port `8000`) for duplicate detection (TF-IDF + cosine similarity), spatial clustering (Haversine, 350 m), and priority / SLA scoring.
- **`frontend/`** — React + TypeScript + Vite + Leaflet web app, served by Nginx on port `5173` when running in Docker.
- **`mobile-app/mobile-app/`** — Expo / React Native mobile app with Auth0 PKCE login, native GPS, filtering, voting, comments, live WebSocket notifications, and an intervention workflow for operators.
- **`docker-compose.yml`** — Runs the containers (`spatial-ai-service`, `core-service`, `frontend-web`).

## Configuration

Copy the example files and fill in the values:

| Example | Destination | Contents |
|---|---|---|
| `.env.example` | `.env` | `OPENAI_API_KEY` (optional) |
| `frontend/.env.example` | `frontend/.env` | Client ID of your Auth0 SPA application |
| `mobile-app/mobile-app/.env.example` | `mobile-app/mobile-app/.env` | Backend address; on a physical phone, use your computer's local IP |

The database is created on first start, with the default departments and categories. New accounts get the `CITIZEN` role. To create the first administrator, sign in once, then run this against the SQLite database (`demo/data/smartcity.db` with Docker, `demo/smartcity.db` locally):

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'your-address@example.com';
```

## Quick start

### With Docker Compose
```bash
docker compose up --build
```
- Web UI (Nginx): `http://localhost:5173`
- Core Backend API: `http://localhost:8081`
- Spatial AI Service: `http://localhost:8000`

### Local development
1. **Spatial AI (`spatial-ai-service/`):** `uvicorn main:app --host 0.0.0.0 --port 8000`
2. **Backend (`demo/`):** `./mvnw spring-boot:run`
3. **Web frontend (`frontend/`):** `npm run dev`
4. **Mobile app (`mobile-app/mobile-app/`):** `npx expo start`

## License

Released under the [MIT](./LICENSE) license.
