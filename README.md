# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Team chat setup

The chat opens directly for guests. Guest conversations are kept only in the current browser session and are not saved; signed-in users continue to have Supabase-backed conversation history. Render accepts at most 10 guest chat requests per IP per hour and limits guest request history. This in-memory rate limit applies per Render server process.

The local `.env.local` file should define `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for signed-in chat/history and the Render API, plus the server-only `GEMINI_API_KEY`. It is ignored by Git; do not rename `GEMINI_API_KEY` to a `VITE_` variable. Restart the Vite dev server after changing `.env.local`.

1. In Supabase SQL Editor, run [`supabase/user-profiles.sql`](./supabase/user-profiles.sql) for authenticated profiles and the email-confirmation-safe profile trigger.
2. Enable email/password authentication in Supabase and add your app URL (for local development, `http://localhost:5173`) to the Supabase redirect allow list.
3. Run `npm run dev` and `npm run server` in separate terminals.
4. Render runs `server.js` as the production API and handles `/api/agent` and all Gemini requests. Keep `GEMINI_API_KEY` in Render; do not add it to the frontend or Cloudflare. Set the production Vite build variable `VITE_API_URL` to the existing Render API origin (`https://singulariity.onrender.com`). Production builds fail if that origin is missing or invalid. Cloudflare serves the React assets only; in local development Vite proxies `/api` to `http://localhost:3001`.

## Gemini File Search RAG

The Python scripts use one Gemini File Search store per client. Put each client's `.txt`, `.md`, or `.pdf` documents in `clients/<brand-name>/`. The local `stores.json` file maps client names to their store names and is ignored by Git.

From the repository root, create a Python environment, install dependencies, and create `.env` from the template if you do not already have one:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
copy .env.example .env
```

Open `.env` and paste your Gemini key after `GEMINI_API_KEY=`. If `.env` already exists, do not copy over it; just update the key in that file. Never commit `.env`.

Load the four-file demo data and ask a question:

```powershell
python rag.py ingest demo-brand
python rag.py ask demo-brand "Which product has the lowest average rating?"
```

The demo data is in [`clients/demo-brand/`](./clients/demo-brand/). Text and Markdown ingestion uses File Search's whitespace chunking with a 100-word maximum and no overlap. The API does not return per-document chunk counts, so the ingestion output reports the expected count from that configured rule; for PDFs it explicitly says the count is not exposed. Run `python rag.py ingest <brand-name>` again to index additional files for that client; files already in its store are skipped. The older `python test_questions.py <brand-name>` command runs ten sample questions.

## AI Product Manager

The standalone product manager reads `prompts/system.md`, `prompts/examples.md`, all Markdown files in `knowledge/`, and `memory/notes.md` on every request. It sends that context directly to Gemini using `gemini-3.5-flash-lite`; it does not use File Search or a vector database.

Add `GEMINI_API_KEY=...` to the root `.env` file (which is ignored by Git), then ask a question:

```powershell
python product_manager.py "What should we prioritize next?"
```

The prompt, examples, knowledge, and notes in this repository are sample content. Replace or update them with your own product context before relying on recommendations.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
