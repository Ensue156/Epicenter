# Epicenter Technical Overview

## Stack

- Node.js HTTP server
- Vanilla HTML/CSS/JavaScript frontend
- Server-Sent Events for live updates
- Local JSON file persistence
- No npm package dependencies

## Why this stack

The first goal is to make the app easy to run. A no-dependency Node app is less fragile than a multi-package setup for the first local launch.

## API routes

### GET `/api/health`

Returns a health check.

### POST `/api/rooms`

Creates a room.

Request body:

```json
{
  "title": "Movie Night",
  "hostName": "Aaron",
  "mediaUrl": "https://youtube.com/watch?v=...",
  "mediaKind": "youtube"
}
```

### GET `/api/rooms/:id`

Returns room state and comments.

### POST `/api/rooms/:id/comments`

Creates a timestamped comment.

Request body:

```json
{
  "userName": "Aaron",
  "text": "This part is insane",
  "timestamp": 124,
  "spoiler": false
}
```

### POST `/api/rooms/:id/state`

Updates the shared room clock.

Request body:

```json
{
  "currentTime": 124,
  "isPlaying": true,
  "userName": "Aaron"
}
```

### GET `/api/rooms/:id/events`

Server-Sent Events stream for comments and clock state.

## Data storage

Data is stored at:

```text
data/db.json
```

For production, replace this with Postgres/Supabase before serious public usage.

## Production notes

The current JSON-file storage is fine for a demo or early prototype. It is not the final database architecture for a real app with many users.

Recommended production architecture:

- Frontend: React/Next.js or this vanilla frontend hardened further
- API: Node/Fastify/Express
- Realtime: Socket.IO, Supabase Realtime, or WebSockets
- Database: Postgres
- Auth: Clerk, Supabase Auth, Auth0, or custom email login
- Hosting: Render/Fly/Railway/Vercel + managed Postgres
