import { useState } from "react";

const email = "praharshchhawda@gmail.com";

const styles = `
.pp{--bg:#e6e8e4;--card:#eef0ec;--ink:#1d2320;--soft:#5d6661;--line:#d3d7d1;--accent:#34493f;--onAccent:#eef0ec;--good:#2f6b4a;--bad:#9a3b2e;font-family:'Figtree',system-ui,-apple-system,'Segoe UI',sans-serif;background:var(--bg);color:var(--ink);min-height:100vh;line-height:1.6;-webkit-font-smoothing:antialiased}
@media(prefers-color-scheme:dark){.pp{--bg:#1b1f1d;--card:#232826;--ink:#e8ebe6;--soft:#9aa49e;--line:#333a37;--accent:#c9d6cc;--onAccent:#1b1f1d;--good:#7fc79f;--bad:#e08b7d}}
.pp *{box-sizing:border-box}
.pp .wrap{max-width:880px;margin:0 auto;padding:0 24px}
.pp nav{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:28px 0}
.pp .logo{font-weight:700;letter-spacing:-.02em}
.pp .btn{display:inline-block;background:var(--accent);color:var(--onAccent);padding:14px 26px;border-radius:999px;text-decoration:none;font-weight:600;transition:transform .2s,opacity .2s}
.pp .btn:hover{opacity:.9;transform:translateY(-1px)}
.pp .btn:focus-visible,.pp input:focus-visible,.pp .back:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.pp .back{border:0;background:none;color:var(--soft);font:inherit;font-weight:600;padding:10px 0;cursor:pointer}
.pp h1{font-size:clamp(2.4rem,7vw,4.4rem);line-height:1.03;letter-spacing:-.04em;font-weight:600;margin:64px 0 24px;max-width:13em}
.pp h2{font-size:clamp(1.6rem,4vw,2.2rem);letter-spacing:-.03em;font-weight:600;margin:0 0 12px}
.pp .lead{font-size:1.2rem;color:var(--soft);max-width:34em;margin:0 0 36px}
.pp section{padding:56px 0}
.pp .panel{background:var(--card);border-radius:28px;padding:36px}
.pp .steps{display:grid;gap:16px;margin-top:28px;counter-reset:s;padding:0;list-style:none}
.pp .steps li{counter-increment:s;background:var(--card);border-radius:22px;padding:22px 24px 22px 76px;position:relative}
.pp .steps li:before{content:counter(s);position:absolute;left:24px;top:20px;width:34px;height:34px;border-radius:50%;background:var(--accent);color:var(--onAccent);display:grid;place-items:center;font-weight:600}
.pp .steps b{display:block;font-size:1.1rem}
.pp .steps span,.pp p{color:var(--soft)}
.pp .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px;margin:24px 0}
.pp label{display:block;font-size:.9rem;color:var(--soft)}
.pp input{width:100%;margin-top:6px;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:inherit}
.pp .row{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid var(--line)}
.pp .row b{color:var(--ink);text-align:right}
.pp .verdict{margin-top:16px;padding:16px 20px;border-radius:18px;font-weight:600;background:var(--bg)}
.pp .rules{display:grid;gap:14px;padding:0;list-style:none;margin:24px 0 0}
.pp .rules li{background:var(--card);border-radius:20px;padding:18px 22px}
.pp .rules b{display:block;color:var(--ink)}
.pp footer{padding:40px 0 64px;font-size:.9rem;color:var(--soft)}
.pp .kid{border-left:4px solid var(--accent);padding-left:20px;margin-top:20px;font-size:1.1rem}
@media(max-width:600px){.pp .grid{grid-template-columns:1fr}.pp .panel{padding:24px}.pp nav{flex-wrap:wrap}.pp h1{margin-top:44px}}
`;

const inr = (amount) => "₹" + Math.round(amount).toLocaleString("en-IN");

function Field({ label, value, set }) {
  return (
    <label>
      {label}
      <input
        type="number"
        min="0"
        value={value}
        onChange={(event) => set(Number(event.target.value) || 0)}
      />
    </label>
  );
}

function Calculator() {
  const [employees, setEmployees] = useState(10);
  const [salary, setSalary] = useState(80000);
  const [price, setPrice] = useState(40000);
  const [cost, setCost] = useState(15000);
  const [buyback, setBuyback] = useState(300000);

  const revenue = employees * price;
  const profitMonth = employees * (price - cost);
  const profit12 = profitMonth * 12;
  const cap = profit12 * 0.2;
  const clientSaves = employees * (salary - price);
  const safe = profitMonth > 0 && buyback <= cap;

  return (
    <div className="panel">
      <div className="grid">
        <Field label="AI employees the client hires" value={employees} set={setEmployees} />
        <Field label="Salary of one human (per month)" value={salary} set={setSalary} />
        <Field label="What I charge per AI employee" value={price} set={setPrice} />
        <Field label="What one AI employee costs me to run" value={cost} set={setCost} />
        <Field label="Exit price of the 1% stake" value={buyback} set={setBuyback} />
      </div>
      <div className="row"><span>The client saves every month</span><b>{inr(clientSaves)}</b></div>
      <div className="row"><span>I earn every month</span><b>{inr(revenue)}</b></div>
      <div className="row"><span>My profit every month</span><b>{inr(profitMonth)}</b></div>
      <div className="row"><span>My profit in 12 months</span><b>{inr(profit12)}</b></div>
      <div className="row"><span>Most I will ever pay for your 1% (20% of that profit)</span><b>{inr(cap)}</b></div>
      <div className="verdict" style={{ color: safe ? "var(--good)" : "var(--bad)" }}>
        {safe
          ? `Safe. I pay ${inr(buyback)} for the stake and still keep ${inr(profit12 - buyback)} from this client.`
          : "Not safe. The stake costs more than my rule allows, so this deal would not go ahead."}
      </div>
    </div>
  );
}

export default function PartnerPage({ onHome }) {
  return (
    <main className="pp">
      <style>{styles}</style>
      <div className="wrap">
        <nav aria-label="Partner page navigation">
          <button className="back" type="button" onClick={onHome}>← Back to home</button>
          <span className="logo">Singularity</span>
          <a className="btn" href={`mailto:${email}`}>Introduce a client</a>
        </nav>

        <h1>Bring me one client. Own 1% of the company.</h1>
        <p className="lead">
          I sell AI employees that do the work of a human for about half the salary. If you introduce a
          business that signs with me, you get 1% of my company, then a clear exit with a payout.
        </p>
        <a className="btn" href={`mailto:${email}`}>Introduce a client</a>

        <section>
          <h2>How it works</h2>
          <p>Four steps, in this order.</p>
          <ol className="steps">
            <li><b>You introduce a guaranteed client</b><span>A real business that agrees in writing to start with me. A maybe does not count.</span></li>
            <li><b>The client signs and I start work</b><span>Their AI employees go live and the client begins paying.</span></li>
            <li><b>You receive 1% of the company</b><span>The stake is yours once the client has paid for its first full month.</span></li>
            <li><b>You exit after 12 months</b><span>Between month 12 and month 18, I buy your 1% back at the price we agreed on day one.</span></li>
          </ol>
        </section>

        <section>
          <h2>Explained for a 12-year-old</h2>
          <p className="kid">
            Imagine I run a lemonade stand. You bring me a big customer who buys lemonade every single day.
            To say thanks, I give you a tiny slice of my stand. Later I buy that slice back from you with the
            money the customer gave me. You get paid, I still have my stand, and I never spend more than the
            customer earned me.
          </p>
        </section>

        <section>
          <h2>Try the numbers</h2>
          <p>A company pays a person ₹80,000 a month. My AI employee costs them ₹40,000. Change any box to test it.</p>
          <Calculator />
        </section>

        <section>
          <h2>My promise: I never lose on this</h2>
          <ul className="rules">
            <li><b>Paid from the client's profit</b>Your exit price can never be more than 20% of the profit I make from the client you brought, in the first 12 months.</li>
            <li><b>The price is fixed on day one</b>You know your exit amount before you start, so nobody argues later.</li>
            <li><b>No client, no stake</b>The 1% is only created after your client has paid.</li>
            <li><b>Everything in writing</b>A signed agreement covers the stake, the exit window and the price.</li>
          </ul>
        </section>

        <section>
          <div className="panel">
            <h2>Know a business that pays too many salaries?</h2>
            <p className="lead" style={{ marginBottom: 24 }}>Send me an introduction and let's talk.</p>
            <a className="btn" href={`mailto:${email}`}>Introduce a client</a>
          </div>
        </section>

        <footer>The final terms are set in a written agreement. Figures above are examples.</footer>
      </div>
    </main>
  );
}
