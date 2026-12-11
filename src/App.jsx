import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import "./App.css";
import MoonLaptop from "./MoonLaptop";
import PartnerPage from "./PartnerPage";
import LoginPage from "./pages/Login";
import SignupPage from "./pages/Signup";
import { supabase } from "./lib/supabase";
import { saveUserProfile } from "./services/profileService";

const agents = [
  {
    number: "01",
    name: "Product management",
    detail: "Keep priorities, roadmaps, and product work moving.",
  },
  {
    number: "02",
    name: "Project manager",
    detail: "Plan project milestones, coordinate teams, and keep delivery on track.",
  },
  {
    number: "03",
    name: "Business operations",
    detail: "Reduce repetitive work and keep processes organized.",
  },
  {
    number: "04",
    name: "Logistics",
    detail: "Bring clarity to fulfilment, movement, and coordination.",
  },
  {
    number: "05",
    name: "Inventory",
    detail: "Track stock and make inventory workflows easier to manage.",
  },
  {
    number: "06",
    name: "Workflow automation",
    detail: "Connect recurring tasks into smoother workflows.",
  },
  {
    number: "07",
    name: "Business insights",
    detail: "Turn operational activity into clearer next steps.",
  },
  {
    number: "08",
    name: "Category manager",
    detail: "Manage categories, assortment, and product positioning.",
  },
];

const ACTIVE_AGENT = "Project manager";

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M10 5l5 5-5 5" />
    </svg>
  );
}

function TeamChatPage({
  onHome,
  onSignUp,
  onLogin,
  selectedAgent,
}) {
  const [step, setStep] = useState("name");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [detailsReady, setDetailsReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [authReady, setAuthReady] = useState(!supabase);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [messages, setMessages] = useState([]);
  const docked = detailsReady || messages.length > 0 || connected;

  useEffect(() => {
    if (!supabase) return undefined;

    let active = true;
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (active) {
          setConnected(Boolean(session));
          setAuthReady(true);
        }
      },
    );

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setConnected(Boolean(data.session));
      setAuthReady(true);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  function sendMessage(event) {
    event.preventDefault();
    const prompt = message.trim();
    if (!prompt || isSending) return;

    const history = [...messages, { role: "user", text: prompt }].map(
      ({ role, text }) => ({ role, text }),
    );
    setMessages((current) => [
      ...current,
      { role: "user", text: prompt },
      { role: "assistant", text: "" },
    ]);
    setMessage("");
    setIsSending(true);
    setError("");

    (async () => {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!data.session) throw new Error("Please log in to continue.");

        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/api/agent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.session.access_token}`,
            },
            body: JSON.stringify({
              history,
            }),
          },
        );

        if (!response.ok) {
          const responseText = await response.text();
          let result;
          try {
            result = responseText ? JSON.parse(responseText) : {};
          } catch {
            throw new Error("The AI service returned an invalid response.");
          }
          const errorMessage = [result.error, result.details]
            .filter(Boolean)
            .join(": ");
          throw new Error(errorMessage || "The AI could not answer right now.");
        }

        if (!response.body) {
          throw new Error("The AI service did not return a readable stream.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let pending = "";
        let reply = "";

        function appendEvent(event) {
          const data = event
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trimStart())
            .join("\n");
          if (!data || data === "[DONE]") return;

          let chunk;
          try {
            chunk = JSON.parse(data);
          } catch {
            throw new Error("The AI service returned an invalid stream.");
          }

          if (chunk?.error) {
            throw new Error(
              typeof chunk.error === "string"
                ? chunk.error
                : chunk.error.message || "The AI stream failed. Please retry.",
            );
          }

          const text = chunk?.candidates?.[0]?.content?.parts
            ?.map((part) => part.text)
            .filter(Boolean)
            .join("");
          if (text) {
            reply += text;
            setMessages((current) =>
              current.map((entry, index) =>
                index === current.length - 1
                  ? { ...entry, text: entry.text + text }
                  : entry,
              ),
            );
          }
        }

        while (true) {
          const { value, done } = await reader.read();
          pending += decoder.decode(value, { stream: !done });
          const events = pending.split(/\r?\n\r?\n/);
          pending = events.pop() || "";
          events.forEach(appendEvent);
          if (done) {
            if (pending.trim()) appendEvent(pending);
            break;
          }
        }

        if (!reply) {
          throw new Error("The AI returned an empty reply.");
        }
      } catch (requestError) {
        setMessages((current) =>
          current.filter(
            (entry, index) =>
              !(index === current.length - 1 && entry.role === "assistant" && !entry.text),
          ),
        );
        setError(requestError.message);
      } finally {
        setIsSending(false);
      }
    })();
  }

  function submitDetails(event) {
    event.preventDefault();
    setError("");

    if (step === "name") {
      const cleanName = name.trim();
      if (!cleanName) {
        setError("Enter your name to continue.");
        return;
      }
      setName(cleanName);
      setStep("email");
      return;
    }

    if (!email.trim()) {
      setError("Enter your email address to continue.");
      return;
    }

    setDetailsReady(true);
  }

  async function authenticateWithEmail(mode) {
    if (!supabase) {
      setError(
        "Supabase is not configured. Verify VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local, then restart the Vite dev server.",
      );
      return;
    }
    if (!password) {
      setError("Enter your password to continue.");
      return;
    }
    if (mode === "signup" && password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }

    setError("");
    setNotice("");
    setIsAuthenticating(true);
    try {
      if (mode === "signup") {
        const { data, error: signupError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { name: name.trim() },
            emailRedirectTo: `${window.location.origin}${window.location.pathname}#team`,
          },
        });
        if (signupError) throw signupError;
        if (data.session) {
          await saveUserProfile(data.user, name.trim());
          setConnected(true);
        } else {
          setNotice("Check your email to confirm your account. The database trigger creates your profile securely.");
        }
      } else {
        const { data, error: loginError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (loginError) throw loginError;
        const profileName =
          data.user.user_metadata?.name ||
          data.user.user_metadata?.full_name ||
          name.trim();
        await saveUserProfile(data.user, profileName);
        setConnected(true);
      }
    } catch (authError) {
      setError(authError.message);
    } finally {
      setIsAuthenticating(false);
    }
  }

  return (
    <main className={`team-chat-page ${docked ? "docked" : ""}`}>
      <section className="team-chat-column">
        <header className="team-chat-header">
          <button className="back-link" type="button" onClick={onHome}>
            <span aria-hidden="true">←</span> Back to home
          </button>
        </header>

        {!authReady ? (
          <div className="team-onboarding" role="status">Connecting...</div>
        ) : connected ? (
          <section className="team-chat-workspace">
            {selectedAgent && (
              <p className="team-chat-context">You selected {selectedAgent.name}.</p>
            )}
            <div className="team-chat-messages" aria-live="polite">
              {messages.map((chatMessage, index) => (
                <div
                  className={`chat-message ${chatMessage.role}`}
                  key={`${chatMessage.role}-${index}`}
                >
                  <ReactMarkdown remarkPlugins={[remarkBreaks]}>
                    {chatMessage.text ||
                      (chatMessage.role === "assistant" && isSending ? "Thinking..." : "")}
                  </ReactMarkdown>
                </div>
              ))}
              {error && <p className="team-chat-error">{error}</p>}
            </div>
            <form className="team-chat-compose expanded" onSubmit={sendMessage}>
              <textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Message your AI team..."
                aria-label="Message your AI team"
                rows="1"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form.requestSubmit();
                  }
                }}
              />
              <button
                type="submit"
                className="chat-send"
                aria-label="Send message"
                disabled={isSending || !message.trim()}
              >
                ↑
              </button>
            </form>
          </section>
        ) : (
          <section className={`team-onboarding ${detailsReady ? "docked" : ""}`}>
            {selectedAgent && (
              <p className="team-chat-context">You selected {selectedAgent.name}.</p>
            )}
            <form className="team-chat-compose compact" onSubmit={submitDetails}>
              <input
                autoFocus
                required
                type={step === "email" ? "email" : "text"}
                value={step === "email" ? email : name}
                onChange={(event) =>
                  step === "email"
                    ? setEmail(event.target.value)
                    : setName(event.target.value)
                }
                placeholder={step === "email" ? "Where do I mail you?" : "What do I call you?"}
                aria-label={step === "email" ? "Your email address" : "Your name"}
                disabled={detailsReady}
              />
              {!detailsReady && (
                <button
                  type="submit"
                  className="chat-send"
                  aria-label="Continue"
                >
                  ↑
                </button>
              )}
            </form>

            {detailsReady && (
              <section className="team-password-gate">
                <input
                  className="auth-input"
                  autoComplete="current-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Password"
                  aria-label="Password"
                />
                <div className="team-password-actions">
                  <button
                    className="auth-submit"
                    type="button"
                    disabled={isAuthenticating}
                    onClick={() => authenticateWithEmail("signup")}
                  >
                    {isAuthenticating ? "Please wait..." : "Create account"}
                  </button>
                  <button
                    className="auth-submit"
                    type="button"
                    disabled={isAuthenticating}
                    onClick={() => authenticateWithEmail("login")}
                  >
                    Log in
                  </button>
                </div>
              </section>
            )}
            {!detailsReady && (
              <div className="auth-links">
                <button type="button" onClick={onSignUp}>Sign up with password</button>
                <button type="button" onClick={onLogin}>Log in</button>
              </div>
            )}
            {error && <p className="team-chat-error">{error}</p>}
            {notice && <p className="auth-notice" role="status">{notice}</p>}
          </section>
        )}
      </section>

      <aside className="manager-floor" aria-label="Project manager workspace">
        <div className="manager-stage">
          <video
            className="manager-video"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            aria-label="Project manager"
          >
            <source src="/avatar/project-manager.mp4" type="video/mp4" />
          </video>
        </div>
        <p className="manager-name">Project manager</p>
        <section className="assigned-work">
          <h2>Assigned work <em>0</em></h2>
          <p>No tasks assigned yet.</p>
        </section>
      </aside>
    </main>
  );
}

const simulationRoles = [
  {
    role: "Customer Support Agent",
    useCase:
      "Answers size, shipping and return questions on WhatsApp, Instagram and email 24/7, and escalates only tricky cases.",
  },
  {
    role: "Order & Inventory Manager",
    useCase:
      "Tracks stock across sizes and colours, flags low inventory and auto-creates restock orders with suppliers.",
  },
  {
    role: "Social Media Manager",
    useCase:
      "Writes captions, schedules posts for new drops and replies to comments and DMs in your brand voice.",
  },
  {
    role: "Sales & Abandoned Cart Agent",
    useCase:
      "Follows up with shoppers who left items in the cart, offers sizing help and recovers lost sales.",
  },
  {
    role: "Product Listing Writer",
    useCase:
      "Turns product photos into SEO-ready titles, descriptions and tags for your store in seconds.",
  },
];

function SimulationSlot({ index, item }) {
  const [src, setSrc] = useState(null);

  useEffect(() => {
    return () => {
      if (src) URL.revokeObjectURL(src);
    };
  }, [src]);

  function onFileChange(event) {
    const file = event.currentTarget.files?.[0];
    if (file) setSrc(URL.createObjectURL(file));
    event.currentTarget.value = "";
  }

  return (
    <article className="simulation-slot">
      <label className="simulation-upload">
        {src ? (
          <img src={src} alt={`${item.role} screenshot`} />
        ) : (
          <span>Click to upload screenshot</span>
        )}
        <input
          type="file"
          accept="image/*"
          aria-label={`Upload screenshot for ${item.role}`}
          onChange={onFileChange}
        />
      </label>
      <div className="simulation-role">
        <span className="simulation-number">AI Employee #{index + 1}</span>
        <h2>{item.role}</h2>
        <p className="simulation-use-case">Use case</p>
        <p>{item.useCase}</p>
      </div>
    </article>
  );
}

function SimulationsPage({ onHome }) {
  return (
    <main className="simulations-page">
      <div className="simulations-content">
        <button className="simulation-back" type="button" onClick={onHome}>
          <span aria-hidden="true">←</span> Back to home
        </button>
        <p className="simulation-eyebrow">Simulation</p>
        <h1>How a Clothing Brand Can Be Automated</h1>
        <p className="simulation-intro">
          Five AI employees that run the busy work of a fashion brand — so your
          team can focus on design and growth.
        </p>
        <div className="simulation-list">
          {simulationRoles.map((item, index) => (
            <SimulationSlot key={item.role} index={index} item={item} />
          ))}
        </div>
      </div>
    </main>
  );
}

export default function App() {
  const [cartItems, setCartItems] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [page, setPage] = useState(
    window.location.pathname.replace(/\/+$/, "") === "/simulations"
      ? "simulations"
      : window.location.hash === "#team" || window.location.hash === "#download"
      ? "team"
      : window.location.hash === "#signup"
        ? "signup"
        : window.location.hash === "#login"
          ? "login"
          : window.location.hash === "#equity"
            ? "equity"
            : "home",
  );

  useEffect(() => {
    const syncHash = () => {
      if (window.location.pathname.replace(/\/+$/, "") === "/simulations") {
        setPage("simulations");
      } else if (window.location.hash === "#team" || window.location.hash === "#download") {
        setPage("team");
      } else if (window.location.hash === "#signup") {
        setPage("signup");
      } else if (window.location.hash === "#login") {
        setPage("login");
      } else if (window.location.hash === "#equity") {
        setPage("equity");
      } else {
        setPage("home");
      }
    };

    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, []);

  function scrollToAgents(event) {
    event?.preventDefault();
    window.history.pushState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#agents`,
    );
    document.getElementById("agents")?.scrollIntoView({ behavior: "smooth" });
  }

  function openEquity(event) {
    event?.preventDefault();
    window.location.hash = "equity";
    setPage("equity");
  }

  function openSimulations(event) {
    event?.preventDefault();
    window.history.pushState(null, "", "/simulations");
    setPage("simulations");
    window.scrollTo({ top: 0 });
  }

  function openTeam() {
    window.history.pushState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#team`,
    );
    setPage("team");
  }

  function openAgent(agent) {
    setSelectedAgent(agent);
    setCartOpen(false);
    openTeam();
  }

  function addToCart(agent) {
    if (agent.name !== ACTIVE_AGENT) return;
    setCartItems((current) =>
      current.some((item) => item.number === agent.number)
        ? current
        : [...current, agent],
    );
  }

  function removeFromCart(agentNumber) {
    setCartItems((current) =>
      current.filter((item) => item.number !== agentNumber),
    );
  }

  function checkoutCart() {
    if (!cartItems.length) return;
    setSelectedAgent(null);
    setCartOpen(false);
    openTeam();
  }

  function openSignUp() {
    window.location.hash = "signup";
    setPage("signup");
  }

  function openLogin() {
    window.location.hash = "login";
    setPage("login");
  }

  function goHome() {
    const pathname =
      window.location.pathname.replace(/\/+$/, "") === "/simulations"
        ? "/"
        : window.location.pathname;
    history.pushState(null, "", pathname + window.location.search);
    setPage("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (page === "simulations") {
    return <SimulationsPage onHome={goHome} />;
  }

  if (page === "team") {
    return (
      <TeamChatPage
        onHome={goHome}
        onSignUp={openSignUp}
        onLogin={openLogin}
        selectedAgent={selectedAgent}
      />
    );
  }

  if (page === "signup") {
    return <SignupPage onBack={openTeam} onAuthenticated={openTeam} />;
  }

  if (page === "login") {
    return <LoginPage onBack={openTeam} onAuthenticated={openTeam} />;
  }

  if (page === "equity") {
    return <PartnerPage onHome={goHome} />;
  }

  return (
    <main id="top" className="singularity-site">
      <section className="hero-shell">
        <MoonLaptop
          className="moon-laptop-canvas"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
          }}
        />
        <div className="hero-shade" />

        <header className="site-header shell">
          <a
            className="brand-lockup"
            href="#top"
            aria-label="Singularity home"
          >
            <span className="brand-mark">S</span>
            <span>singularity</span>
          </a>

          <nav className="main-nav" aria-label="Main navigation">
            <a href="#agents">AI team</a>
            <a href="#contact">Contact</a>
            <a href="#equity" onClick={openEquity}>Earn equity</a>
            <a href="/simulations" onClick={openSimulations}>Simulation</a>
          </nav>

          <a
            className="nav-cta"
            href="#agents"
            onClick={scrollToAgents}
          >
            Get your team <ArrowIcon />
          </a>
        </header>

        <div className="hero-content shell">
          <div className="hero-copy">
            <p className="hero-kicker">
              <span className="status-dot" />
              YOUR AI-POWERED OPERATIONS TEAM
            </p>

            <h1>
              Run your business.
              <br />
              <em>Not the busywork.</em>
            </h1>

            <p className="hero-description">
              Meet Singularity — eight AI agents working together to simplify
              product management, projects, operations, logistics, and inventory.
            </p>

            <div className="hero-actions">
              <a
                className="button button-light"
                href="#agents"
                onClick={scrollToAgents}
              >
                Meet your AI team <ArrowIcon />
              </a>
            </div>

          </div>
        </div>
      </section>

      <section className="agents-section" id="agents">
        <div className="shell">
          <div className="section-heading">
            <div>
              <div className="section-label">
                <span>02</span> / YOUR AI TEAM
              </div>
              <h2>
                Eight agents.
                <br />
                <em>One smoother business.</em>
              </h2>
            </div>
            <p>
              Purpose-built support for the work that keeps your business moving.
            </p>
          </div>

          <div className="agent-grid">
            {agents.map((agent) => {
              const available = agent.name === ACTIVE_AGENT;
              const added = cartItems.some(
                (item) => item.number === agent.number,
              );
              const cardContent = (
                <>
                  <div className="agent-card-top">
                    <span>{agent.number}</span>
                    <span className="agent-symbol">↗</span>
                  </div>
                  <div className="agent-graphic">
                    <span className="graphic-ring ring-a" />
                    <span className="graphic-ring ring-b" />
                    <span className="graphic-core">S</span>
                  </div>
                  <h3>{agent.name}</h3>
                  <p>{agent.detail}</p>
                </>
              );
              return (
                <article
                  className={`agent-card ${available ? "" : "maintenance"}`}
                  key={agent.number}
                >
                  {!available && (
                    <span className="agent-maintenance">On maintenance</span>
                  )}
                  {available ? (
                    <a
                      className="agent-card-select"
                      href="#team"
                      onClick={(event) => {
                        event.preventDefault();
                        openAgent(agent);
                      }}
                    >
                      {cardContent}
                    </a>
                  ) : (
                    <div className="agent-card-select" aria-disabled="true">
                      {cardContent}
                    </div>
                  )}
                  <div className="agent-price">
                    <span>Free trial</span>
                    <button
                      type="button"
                      className={`agent-hire-button ${added ? "added" : ""} ${available ? "" : "unavailable"}`}
                      aria-pressed={available ? added : undefined}
                      disabled={!available}
                      onClick={() => addToCart(agent)}
                    >
                      {!available ? "Unavailable" : added ? "Added to cart" : "Hire"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="systems-section shell">
        <div className="systems-copy">
          <div className="section-label">
            <span>03</span> / BUILT TO WORK TOGETHER
          </div>
          <h2>
            Less juggling.
            <br />
            <em>More momentum.</em>
          </h2>
          <p>
            Bring essential business workflows into one connected experience.
            Let your AI team take care of the repeatable work while you focus on
            what comes next.
          </p>
          <a
            className="button button-dark"
            href="#agents"
            onClick={scrollToAgents}
          >
            Get your team <ArrowIcon />
          </a>
        </div>

        <div className="dashboard-card">
          <div className="dashboard-top">
            <span className="dashboard-brand">
              <i>S</i> Singularity / Workspace
            </span>
            <span className="live-label">
              <b /> LIVE OVERVIEW
            </span>
          </div>

          <div className="dashboard-welcome">
            <small>YOUR BUSINESS, AT A GLANCE</small>
            <h3>
              Good things are
              <br />
              in motion.
            </h3>
          </div>

          <div className="dashboard-stats">
            <div>
              <small>AI AGENTS</small>
              <strong>08</strong>
              <span>Ready to assist</span>
            </div>
            <div>
              <small>WORKFLOWS</small>
              <strong>24</strong>
              <span>In your workspace</span>
            </div>
            <div>
              <small>FOCUS</small>
              <strong>∞</strong>
              <span>On growing your business</span>
            </div>
          </div>

          <div className="activity-list">
            <div>
              <span className="activity-icon">↗</span>
              <span>
                <b>Product workflow</b>
                <small>Organized and ready</small>
              </span>
              <em>Updated</em>
            </div>
            <div>
              <span className="activity-icon orange-icon">✳</span>
              <span>
                <b>Operations assistant</b>
                <small>Routine tasks streamlined</small>
              </span>
              <em>Active</em>
            </div>
          </div>
        </div>
      </section>

      <section className="closing-cta">
        <img
          src="https://cofounder.co/_next/image?url=%2Fbuild-ui-bits%2Fright-bottom-decor.png&w=1920&q=75&dpl=dpl_C2EeWT1BZmhZRp6iaFqTtPEj56Mc"
          alt=""
        />
        <div className="shell closing-content">
          <div className="section-label">
            <span>04</span> / GET STARTED
          </div>
          <h2>
            Make room for
            <br />
            <em>what matters.</em>
          </h2>
          <p>Your AI team is ready when you are.</p>
          <a
            className="button button-light"
            href="#agents"
            onClick={scrollToAgents}
          >
            Get your team <ArrowIcon />
          </a>
        </div>
      </section>

      <footer className="site-footer" id="contact">
        <div className="shell footer-main">
          <div className="footer-brand">
            <a className="brand-lockup" href="#top">
              <span className="brand-mark">S</span>
              <span>singularity</span>
            </a>
            <p>
              AI-powered operations.
              <br />
              More room to grow.
            </p>
          </div>

          <div className="footer-column">
            <small>EXPLORE</small>
            <a href="#agents">AI team</a>
            <a href="#agents" onClick={scrollToAgents}>
              Choose your team
            </a>
          </div>

          <div className="footer-column">
            <small>CONNECT</small>
            <a
              href="https://instagram.com/singularity_app"
              target="_blank"
              rel="noreferrer"
            >
              Instagram ↗
            </a>
            <a
              href="https://instagram.com/praharsh.chawda"
              target="_blank"
              rel="noreferrer"
            >
              Founder Instagram ↗
            </a>
            <a
              href="https://x.com/praharsh_chawda"
              target="_blank"
              rel="noreferrer"
            >
              X / Twitter ↗
            </a>
            <a href="mailto:praharshchhawda@gmail.com">Email ↗</a>
          </div>
        </div>

        <div className="shell footer-bottom">
          <span>© {new Date().getFullYear()} Singularity</span>
          <span>Built for a smarter way to work.</span>
        </div>
      </footer>
      <div className="site-cart">
        {cartOpen && (
          <section className="cart-panel" aria-label="Shopping cart">
            <div className="cart-panel-heading">
              <h2>Your cart</h2>
              <button
                type="button"
                className="cart-close"
                aria-label="Close cart"
                onClick={() => setCartOpen(false)}
              >
                ×
              </button>
            </div>
            {cartItems.length ? (
              <>
                <ul className="cart-items">
                  {cartItems.map((item) => (
                    <li key={item.number}>
                      <span>{item.name}</span>
                      <span>Free trial</span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name} from cart`}
                        onClick={() => removeFromCart(item.number)}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="cart-total">
                  <span>Total</span>
                  <strong>Free trial</strong>
                </div>
              </>
            ) : (
              <p className="cart-empty">Your cart is empty.</p>
            )}
            <button
              type="button"
              className="cart-checkout"
              disabled={!cartItems.length}
              onClick={checkoutCart}
            >
              Checkout
            </button>
          </section>
        )}
        <button
          type="button"
          className="cart-toggle"
          aria-expanded={cartOpen}
          aria-label={`Open cart, ${cartItems.length} items`}
          onClick={() => setCartOpen((open) => !open)}
        >
          <svg
            className="cart-toggle-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M3 4h2l2.2 11.5h11.3L21 8H6" />
            <circle cx="9" cy="19" r="1.2" />
            <circle cx="17" cy="19" r="1.2" />
          </svg>
          Cart
          <span className="cart-count">{cartItems.length}</span>
        </button>
      </div>
    </main>
  );
}
