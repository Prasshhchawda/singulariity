# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Team chat setup

The local `.env.local` file contains the Supabase project URL/publishable key and the server-only Gemini key. It is ignored by Git; do not rename `GEMINI_API_KEY` to a `VITE_` variable.

1. In Supabase SQL Editor, run [`supabase/user-profiles.sql`](./supabase/user-profiles.sql) for authenticated profiles and the email-confirmation-safe profile trigger.
2. Enable email/password authentication in Supabase and add your app URL (for local development, `http://localhost:5173`) to the Supabase redirect allow list.
3. Run `npm run dev` and `npm run server` in separate terminals.
4. For Cloudflare Pages deployment, keep `functions/api/agent.js` in the repository and configure `GEMINI_API_KEY` as a secret, plus `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as environment variables in the Cloudflare dashboard. The chat API validates the Supabase access token before calling Gemini.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
