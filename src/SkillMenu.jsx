import { useEffect, useRef, useState } from "react";
import { SKILLS_API_PATH } from "./services/api";

export default function SkillMenu({ selected, onSelect }) {
  const [isOpen, setIsOpen] = useState(false);
  const [skills, setSkills] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const menuRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSkills() {
      try {
        const response = await fetch(SKILLS_API_PATH, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error("Skills could not be loaded.");
        }

        const result = await response.json();
        if (!Array.isArray(result.skills)) {
          throw new Error("The skills service returned an invalid list.");
        }
        setSkills(result.skills);
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          setError(loadError.message || "Skills could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadSkills();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div className="skill-menu" ref={menuRef}>
      <button
        className="skill-menu-trigger"
        type="button"
        aria-label="Choose a skill"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        ref={triggerRef}
      >
        ▴
      </button>
      {isOpen && (
        <div className="skill-menu-list" role="menu" aria-label="Choose a skill">
          <p className="skill-menu-heading">Choose a skill</p>
          {isLoading && <p className="skill-menu-message">Loading skills...</p>}
          {error && (
            <p className="skill-menu-message skill-menu-error" role="alert">
              {error}
            </p>
          )}
          {!isLoading &&
            !error &&
            skills.map((skill) => (
              <button
                className="skill-menu-option"
                key={skill.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={selected === skill.id}
                onClick={() =>
                  onSelect(selected === skill.id ? "" : skill.id)
                }
              >
                <span>{skill.name}</span>
                <span className="skill-menu-check" aria-hidden="true">
                  {selected === skill.id ? "✓" : ""}
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
