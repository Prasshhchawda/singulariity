import { useState } from "react";
import { supabase } from "../lib/supabase";
import { saveUserProfile } from "../services/profileService";

export default function Login({ onBack, onAuthenticated }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!supabase) {
      setError(
        "Supabase is not configured. Verify VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local, then restart the Vite dev server.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (loginError) throw loginError;
      const userName =
        data.user.user_metadata?.name ||
        data.user.user_metadata?.full_name ||
        data.user.email?.split("@")[0];
      await saveUserProfile(data.user, userName);
      onAuthenticated();
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="team-chat-page">
      <header className="team-chat-header">
        <button className="back-link" type="button" onClick={onBack}>
          <span aria-hidden="true">←</span> Back
        </button>
        <a className="brand-mark" href="#top" aria-label="Singularity home">S</a>
      </header>
      <section className="auth-panel">
        <h1>Welcome back</h1>
        <form className="auth-form" onSubmit={handleSubmit}>
          <input
            className="auth-input"
            autoComplete="email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email"
            aria-label="Email"
          />
          <input
            className="auth-input"
            autoComplete="current-password"
            type="password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
            aria-label="Password"
          />
          <button className="auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Log in"}
          </button>
        </form>
        {error && <p className="team-chat-error">{error}</p>}
      </section>
    </main>
  );
}
