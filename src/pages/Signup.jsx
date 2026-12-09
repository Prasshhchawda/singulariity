import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Signup({ onBack, onAuthenticated }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    const cleanName = name.trim();
    if (!cleanName) {
      setError("A name is required.");
      return;
    }

    if (!supabase) {
      setError(
        "Supabase is not configured. Verify VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local, then restart the Vite dev server.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error: signupError } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { name: cleanName },
          emailRedirectTo: `${window.location.origin}${window.location.pathname}#team`,
        },
      });
      if (signupError) throw signupError;

      if (data.user && data.session) {
        onAuthenticated();
      } else if (data.user) {
        setNotice("Check your email to confirm your account. The database trigger creates your profile securely.");
      }
    } catch (signupError) {
      setError(signupError.message);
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
        <h1>Create your account</h1>
        <form className="auth-form" onSubmit={handleSubmit}>
          <input
            className="auth-input"
            autoComplete="name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
            aria-label="Your name"
          />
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
            autoComplete="new-password"
            type="password"
            minLength="8"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password (at least 8 characters)"
            aria-label="Password"
          />
          <button className="auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Sign up"}
          </button>
        </form>
        {error && <p className="team-chat-error">{error}</p>}
        {notice && <p className="auth-notice" role="status">{notice}</p>}
      </section>
    </main>
  );
}
