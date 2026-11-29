# UniWork Frontend

The UniWork web client is built with React, TypeScript, and Vite.

## Requirements

- Node.js (current LTS recommended)
- npm
- UniWork API running locally

## Setup

From this directory:

```bash
npm install
```

## Development

```bash
npm run dev
```

Vite prints the local development URL in the terminal.

## Production build

```bash
npm run build
```

## Preview the production build

```bash
npm run preview
```

## Lint

```bash
npm run lint
```

## Main dependencies

- React
- TypeScript
- React Router
- Lucide React
- Vite

## Backend

The frontend is intended to work with the UniWork FastAPI service. Start the backend separately and make sure its CORS configuration allows the frontend development origin.

See the repository root README for backend installation and API documentation.
