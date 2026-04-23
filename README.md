# Hospitra — Find The Right Care

Healthcare marketplace platform connecting patients, hospitals, diagnostic centers, ambulance services, and corporate health programs.

## Stack

- React 18 + Vite 5
- Tailwind CSS 3
- Framer Motion (page transitions + scroll animations)
- React Router 6
- React Helmet Async (per-page SEO)
- Express backend (contact form, health check)
- Docker + Nginx for production

## Getting started

```bash
# Install frontend deps
npm install

# Install backend deps
cd server && npm install && cd ..

# Run frontend only
npm run dev

# Run both frontend + backend
npm run dev:full
```

Frontend: http://localhost:8000  
Backend:  http://localhost:3001/api/health

## Build

```bash
npm run build        # outputs to /dist
npm run preview      # preview built app on :8001
```

## Docker

```bash
docker compose up -d --build
```

## Pages

- `/` — Home
- `/about` — About Hospitra
- `/services` — All services
- `/hospitals` — For Hospitals / Diagnostics (partner onboarding)
- `/corporate` — Corporate health programs
- `/contact` — Contact form
- `/login` — Login / Signup

## Brand line

> Hospitra — Find The Right Care
