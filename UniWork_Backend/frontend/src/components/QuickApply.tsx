import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { RotateCcw, Send } from "lucide-react";

import { Button, ChoiceChips, TextArea } from "./ui";
import { ApiError, api, errorMessage } from "../services/api";
import {
  PAYMENT_NOTE,
  PHRASE_OPTIONS,
  START_OPTIONS,
  composeCoverLetter,
  daysOptions,
  matchedSkills,
  validateDays,
} from "../services/application";
import { useCurrentUser } from "../services/currentUser";
import { splitSkills } from "../services/labels";
import type { MyApplication, Task } from "../services/tasks";

type QuickApplyProps = {
  task: Task;
  /** Prefix for element ids; unique per panel on the page. */
  idPrefix: string;
  onApplied: (application: MyApplication) => void;
  /**
   * 409: an application already exists (another tab, a double click). The
   * panel goes away once the parent shows that application, so the parent
   * shows the message.
   */
  onConflict: (message: string) => void;
  /** Say next to the submit button how the work is paid (the task page). */
  paymentNote?: boolean;
};

const COVER_LETTER_MAX = 5000;

/**
 * The application form as picks: matching skills, when to start, how many
 * days, ready phrases. The letter is composed from them and stays editable;
 * once the student edits it, the picks no longer overwrite it.
 */
export default function QuickApply({ task, idPrefix, onApplied, onConflict, paymentNote }: QuickApplyProps) {
  const { user } = useCurrentUser();
  const location = useLocation();
  const profileLink = `/profile?next=${encodeURIComponent(location.pathname + location.search)}`;
  const profileSkills = splitSkills(user.skills);
  const profileIncomplete = profileSkills.length === 0 || !user.bio?.trim();

  const matches = matchedSkills(splitSkills(task.skills_required), profileSkills);
  const [skills, setSkills] = useState<string[]>(matches);
  const [start, setStart] = useState<string | null>(null);
  const [days, setDays] = useState<string | null>(task.estimated_days ? String(task.estimated_days) : null);
  const [phrases, setPhrases] = useState<string[]>([]);

  const [letter, setLetter] = useState("");
  const [edited, setEdited] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const composed = composeCoverLetter({ matchedSkills: skills, start, days, phrases });
  const text = edited ? letter : composed;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSending(true);
    try {
      const created = await api.post<MyApplication>(`/applications/tasks/${task.id}`, {
        cover_letter: text.trim() || null,
      });
      onApplied(created);
    } catch (err) {
      const message = errorMessage(err, "Ariza yuborilmadi.");
      if (err instanceof ApiError && err.status === 409) onConflict(message);
      else setError(message);
    } finally {
      setSending(false);
    }
  }

  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <form className="quick-apply" onSubmit={submit} aria-busy={sending}>
      {profileIncomplete && (
        <p className="quick-apply-note">
          Profilingiz chala: {profileSkills.length === 0 ? "ko'nikmalar" : "bio"} yo'q.{" "}
          <Link to={profileLink}>Profilni to'ldirish</Link>
        </p>
      )}

      {matches.length > 0 && (
        <ChoiceChips
          id={id("skills")}
          label="Sizda bor ko'nikmalar"
          hint="Topshiriq talab qiladi va profilingizda bor. Keraksizini olib tashlang."
          multiple
          options={matches.map((skill) => ({ value: skill, label: skill }))}
          value={skills}
          onChange={setSkills}
          otherLabel={null}
          disabled={sending}
        />
      )}

      <ChoiceChips
        id={id("start")}
        label="Qachon boshlaysiz"
        options={START_OPTIONS}
        value={start}
        onChange={setStart}
        otherInputLabel="Boshlash vaqti"
        otherInputProps={{ maxLength: 60, placeholder: "Masalan: dushanbadan" }}
        disabled={sending}
      />

      <ChoiceChips
        id={id("days")}
        label="Necha kunda bajarasiz"
        options={daysOptions(task.estimated_days)}
        value={days}
        onChange={setDays}
        otherInputLabel="Kunlar soni"
        otherInputProps={{ inputMode: "numeric", maxLength: 3 }}
        validateOther={validateDays}
        formatCustom={(value) => `${value} kun`}
        disabled={sending}
      />

      <ChoiceChips
        id={id("phrases")}
        label="Tayyor gaplar"
        multiple
        options={PHRASE_OPTIONS}
        value={phrases}
        onChange={setPhrases}
        otherInputLabel="O'z gapingiz"
        otherInputProps={{ maxLength: 200 }}
        disabled={sending}
      />

      <TextArea
        id={id("letter")}
        label="Kompaniyaga xat"
        hint={edited ? "Xatni o'zingiz tahrirladingiz: tanlovlar endi uni o'zgartirmaydi." : "Tanlovlardan yig'ildi. Xohlasangiz tahrirlang."}
        value={text}
        onChange={(event) => {
          setLetter(event.target.value);
          setEdited(true);
        }}
        rows={7}
        maxLength={COVER_LETTER_MAX}
        disabled={sending}
      />
      {edited && letter !== composed && (
        <Button variant="ghost" size="sm" onClick={() => setEdited(false)} disabled={sending}>
          <RotateCcw size={16} aria-hidden="true" />
          Tanlovlardan qayta yig'ish
        </Button>
      )}

      {/* On the task page this bar stays at the bottom of the screen on
          desktop (styles/tasks.css), so sending never needs a scroll. */}
      <div className="quick-apply-submit">
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        {paymentNote && <p className="quick-apply-payment" id={id("payment")}>{PAYMENT_NOTE}</p>}
        <Button
          type="submit"
          variant="accent"
          block
          disabled={sending}
          aria-describedby={paymentNote ? id("payment") : undefined}
        >
          <Send size={18} aria-hidden="true" />
          {sending ? "Yuborilmoqda..." : "Ariza yuborish"}
        </Button>
      </div>
    </form>
  );
}
