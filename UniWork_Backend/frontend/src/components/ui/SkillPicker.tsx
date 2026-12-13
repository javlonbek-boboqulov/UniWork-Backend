import { type KeyboardEvent, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

import {
  MAX_SKILLS,
  PROFILE_SKILLS_MAX_LENGTH,
  type SkillLimits,
  addSkill,
  popularToShow,
  skillKey,
  suggestSkills,
} from "../../services/skills";

type SkillPickerProps = {
  id: string;
  label: string;
  hint?: string;
  value: readonly string[];
  onChange: (skills: string[]) => void;
  /**
   * Popular skills under the field, best first. Only those not chosen yet are
   * shown, at most 12; pressing one adds it. The rest are found by search.
   */
  popular?: readonly string[];
  popularTitle?: string;
  max?: number;
  /** Length limit of the comma-separated string the backend stores. */
  maxLength?: number;
  disabled?: boolean;
};

/**
 * Chosen skills as removable chips (the only place a chosen skill shows), a
 * search field with suggestions from services/skills (a combobox: ↑ ↓ to
 * move, Enter to add), up to 12 popular skills not chosen yet, and "Boshqa…"
 * for any skill not on the list.
 */
export default function SkillPicker({
  id, label, hint, value, onChange, popular = [], popularTitle = "Mashhur ko'nikmalar", max = MAX_SKILLS,
  maxLength = PROFILE_SKILLS_MAX_LENGTH, disabled,
}: SkillPickerProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [focused, setFocused] = useState(false);
  const [message, setMessage] = useState("");
  const [otherNote, setOtherNote] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const limits: SkillLimits = { max, maxLength };
  const shownPopular = popularToShow(popular, value);
  const suggestions = suggestSkills(query, value);
  const typed = query.trim();
  // The typed text itself is offered last when it is not already a suggestion.
  const options = typed && !suggestions.some((skill) => skillKey(skill) === skillKey(typed))
    ? [...suggestions, typed]
    : suggestions;
  const listOpen = focused && options.length > 0;

  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  function add(skill: string) {
    const result = addSkill(value, skill, limits);
    setMessage(result.error ?? "");
    if (result.skills.length !== value.length) onChange(result.skills);
    setOtherNote(false);
    setQuery("");
    setActive(-1);
  }

  function remove(skill: string) {
    setMessage("");
    onChange(value.filter((item) => skillKey(item) !== skillKey(skill)));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case "ArrowDown":
        if (!options.length) return;
        event.preventDefault();
        setActive((index) => (index + 1) % options.length);
        break;
      case "ArrowUp":
        if (!options.length) return;
        event.preventDefault();
        setActive((index) => (index <= 0 ? options.length - 1 : index - 1));
        break;
      case "Enter":
      case ",":
        // Enter inside a form would submit it: here it only adds the skill.
        if (!typed && event.key === ",") return;
        event.preventDefault();
        if (active >= 0 && active < options.length) add(options[active]);
        else if (typed) add(typed);
        break;
      case "Backspace":
        if (!query && value.length) remove(value[value.length - 1]);
        break;
      case "Escape":
        if (query) {
          event.preventDefault();
          setQuery("");
          setActive(-1);
        }
        break;
    }
  }

  const hintId = `${id}-hint`;
  const full = value.length >= max;

  return (
    <div className="field skill-picker">
      <label className="field-label" htmlFor={id}>{label}</label>

      {value.length > 0 && (
        <ul className="chips skill-chosen" aria-label="Tanlangan ko'nikmalar">
          {value.map((skill) => (
            <li key={skill}>
              <button
                type="button"
                className="chip"
                aria-pressed="true"
                aria-label={`${skill}: olib tashlash`}
                onClick={() => remove(skill)}
                disabled={disabled}
              >
                {skill}
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="skill-combobox">
        <input
          ref={input}
          id={id}
          className="input"
          type="text"
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={listOpen && active >= 0 ? optionId(active) : undefined}
          aria-describedby={hintId}
          autoComplete="off"
          value={query}
          placeholder={full ? `Ko'pi bilan ${max} ta` : "Ko'nikma qidiring, masalan: Python"}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(-1);
            setMessage("");
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={60}
          disabled={disabled}
        />
        <ul id={listId} role="listbox" aria-label="Takliflar" className="skill-options" hidden={!listOpen}>
          {listOpen && options.map((skill, index) => {
            const isTyped = index === suggestions.length;
            return (
              <li
                key={`${index}-${skill}`}
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                className={index === active ? "active" : undefined}
                // Keep focus in the field; the click adds the skill.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => add(skill)}
              >
                {isTyped ? <><Plus size={16} aria-hidden="true" /> Qo'shish: "{skill}"</> : skill}
              </li>
            );
          })}
        </ul>
      </div>

      <p className="field-hint" id={hintId}>
        {hint ? `${hint} ` : ""}
        {otherNote
          ? "Ro'yxatda yo'q ko'nikmani maydonga yozing va Enter bosing. "
          : ""}
        {value.length}/{max} ta tanlangan. Backspace oxirgisini o'chiradi.
      </p>
      {message && <p className="field-error" role="status">{message}</p>}

      {shownPopular.length > 0 && (
        <div className="skill-section" role="group" aria-label={popularTitle}>
          <p className="skill-section-title" aria-hidden="true">{popularTitle}</p>
          <div className="chips">
            {shownPopular.map((skill) => (
              <button
                key={skill}
                type="button"
                className="chip"
                aria-label={`${skill}: qo'shish`}
                onClick={() => add(skill)}
                disabled={disabled}
              >
                <Plus size={16} aria-hidden="true" />
                {skill}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="chips">
        <button
          type="button"
          className="chip chip-other"
          onClick={() => {
            setOtherNote(true);
            input.current?.focus();
          }}
          disabled={disabled}
        >
          Boshqa…
        </button>
      </div>
    </div>
  );
}
