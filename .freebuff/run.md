# How to run the dev server

## Prerequisites
- Node.js, npm installed
- `.env.local` — copy from the main checkout or create manually with API base URL

## How to run

```bash
cd /c/Users/k/Documents/ofijan-cms
npx next dev --port 3000
```

The server starts on `http://localhost:3000`.

## Notes
- No build step needed before dev; Next.js handles it with Turbopack.
- If port 3000 is in use, kill the existing process or pass `--port 3001`.
- The `.env.local` file (if needed) should be copied from the main checkout; it typically contains `NEXT_PUBLIC_API_URL`.
