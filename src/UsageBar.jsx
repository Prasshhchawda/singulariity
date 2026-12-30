import { useEffect, useRef } from "react";
import { USAGE_API_PATH } from "./services/api";

export default function UsageBar({
  usage,
  setUsage,
  accessToken,
  email = "team@yourcompany.com",
}) {
  const dialog = useRef(null);

  useEffect(() => {
    if (!accessToken) return undefined;

    let active = true;
    fetch(USAGE_API_PATH, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Could not load trial usage.");
        }
        if (active) setUsage(result);
      })
      .catch((error) => {
        if (active) console.error("Could not load trial usage:", error);
      });

    return () => {
      active = false;
    };
  }, [accessToken, setUsage]);

  useEffect(() => {
    if (usage?.over && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, [usage]);

  if (!usage || usage.unlimited) return null;
  const pct = Math.min(100, Math.floor((usage.used / usage.limit) * 100));

  return (
    <div style={{ maxWidth: 420, margin: "0 auto", fontFamily: "system-ui, sans-serif", fontSize: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span>Trial usage</span>
        <span>{pct}% used</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{ height: 8, borderRadius: 4, background: "#8884", overflow: "hidden" }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            background: pct >= 80 ? "#d64545" : "#3b7de0",
          }}
        />
      </div>
      <dialog
        ref={dialog}
        style={{ border: 0, borderRadius: 12, padding: 24, maxWidth: 320 }}
      >
        <h3>Trial limit reached</h3>
        <p>Please contact the team to use more.</p>
        <p><a href={`mailto:${email}`}>Contact the team</a></p>
        <button onClick={() => dialog.current?.close()}>Close</button>
      </dialog>
    </div>
  );
}
