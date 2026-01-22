# Workplace Meeting Rooms

This repo contains a React frontend and an Azure Functions BFF for viewing meeting room availability via Microsoft Graph.

## BFF (Azure Functions)

### Prereqs

- Node.js 18+
- Azure Functions Core Tools v4

### Setup

1. Copy `bff/local.settings.sample.json` to `bff/local.settings.json`.
2. Install dependencies: `npm install` in `bff/`.
3. Build and start:

```bash
npm run build
npm run start
```

Or run both in one step:

```bash
npm run start:build
```

### Endpoints

- `GET /api/health`
- `GET /api/rooms`
- `POST /api/availability`

All endpoints require `Authorization: Bearer <token>` except `health`.

#### `POST /api/availability` body

```json
{
  "start": "2026-01-22T08:00:00Z",
  "end": "2026-01-22T09:00:00Z",
  "roomEmails": ["room1@example.com", "room2@example.com"]
}
```

Times are interpreted as UTC.

### Required Graph permissions (delegated)

- `Place.Read.All`
- `Calendars.Read`

### Environment

- `Host.CORS` in `bff/local.settings.json` sets allowed origin for local frontend.

## Frontend

Not yet scaffolded. Planned stack: React + Vite + TypeScript.
