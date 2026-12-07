import { useEffect, useState } from "react";
import "./App.css";
import MoonLaptop from "./MoonLaptop";
import PartnerPage from "./PartnerPage";

const downloads = {
  windows:
    "https://github.com/Prasshhchawda/singularityweb/releases/download/v1.0.0/Singularity.Setup.exe",
  mac:
    "https://github.com/Prasshhchawda/singularity/releases/download/v1.0.0/Singularity-1.0.0-arm64.dmg",
};

const agents = [
  {
    number: "01",
    name: "Product management",
    detail: "Keep priorities, roadmaps, and product work moving.",
  },
  {
    number: "02",
    name: "Project operations",
    detail: "Coordinate projects, tasks, and everyday execution.",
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
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M10 5l5 5-5 5" />
    </svg>
  );
}

function DownloadPage({ onHome }) {
  return (
    <main className="download-page">
      <header className="download-header shell">
        <button className="back-link" onClick={onHome}>
          <span>←</span> Back to home
        </button>
        <a className="brand-mark" href="#top" aria-label="Singularity home">
          S
        </a>
      </header>

      <section className="download-panel">
        <p className="eyebrow">7 AI agents · compatible with all niches</p>
        <h1>
          Meet your
          <br />
          <em>AI team.</em>
        </h1>
        <p className="download-lede">
          Choose your platform to get started with your personal AI agents.
        </p>

        <div className="download-options">
          <a className="download-card" href={downloads.windows}>
            <span className="download-icon">↓</span>
            <span>
              <strong>Windows</strong>
              <small>Download Singularity Setup.exe</small>
            </span>
            <ArrowIcon />
          </a>

          <a className="download-card" href={downloads.mac}>
            <span className="download-icon">↓</span>
            <span>
              <strong>macOS</strong>
              <small>Download for Mac (.dmg)</small>
            </span>
            <ArrowIcon />
          </a>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const [page, setPage] = useState(
    window.location.hash === "#download"
      ? "download"
      : window.location.hash === "#equity"
        ? "equity"
        : "home",
  );

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === "#download") {
        setPage("download");
      } else if (window.location.hash === "#equity") {
        setPage("equity");
      } else {
        setPage("home");
      }
    };

    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  function openDownloads(event) {
    event?.preventDefault();
    window.location.hash = "download";
    setPage("download");
  }

  function openEquity(event) {
    event?.preventDefault();
    window.location.hash = "equity";
    setPage("equity");
  }

  function goHome() {
    history.pushState(null, "", window.location.pathname + window.location.search);
    setPage("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (page === "download") {
    return <DownloadPage onHome={goHome} />;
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
          </nav>

          <a
            className="nav-cta"
            href="#download"
            onClick={openDownloads}
          >
            Get started <ArrowIcon />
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
              Meet Singularity — seven AI agents working together to simplify
              product management, projects, operations, logistics, and inventory.
            </p>

            <div className="hero-actions">
              <a
                className="button button-light"
                href="#download"
                onClick={openDownloads}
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
                Seven agents.
                <br />
                <em>One smoother business.</em>
              </h2>
            </div>
            <p>
              Purpose-built support for the work that keeps your business moving.
            </p>
          </div>

          <div className="agent-grid">
            {agents.map((agent) => (
              <article className="agent-card" key={agent.number}>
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
              </article>
            ))}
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
            href="#download"
            onClick={openDownloads}
          >
            Get started <ArrowIcon />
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
              <strong>07</strong>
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
            href="#download"
            onClick={openDownloads}
          >
            Download Singularity <ArrowIcon />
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
            <a href="#download" onClick={openDownloads}>
              Downloads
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
    </main>
  );
}
