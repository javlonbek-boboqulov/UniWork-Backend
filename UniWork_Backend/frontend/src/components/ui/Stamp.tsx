import { type StampStatus, stampInfo } from "../../services/statuses";

type StampProps = {
  status: StampStatus;
  /**
   * Play the stamp animation. Set it when the state has just changed in
   * this session (the stamp is added to the DOM and plays once); a state
   * loaded from the server is shown still.
   */
  animate?: boolean;
  /** Override the default wording, e.g. a shorter label on a sample card. */
  label?: string;
  className?: string;
};

function stampClassName(status: StampStatus, animate = false, extra = ""): string {
  const { tone } = stampInfo[status];
  return ["stamp", `stamp-${tone}`, animate ? "stamp-animate" : "", extra].filter(Boolean).join(" ");
}

export default function Stamp({ status, animate = false, label, className = "" }: StampProps) {
  const info = stampInfo[status];
  return (
    <span
      className={stampClassName(status, animate, className)}
      data-tone={info.tone}
      // Announce only a state that changed just now, not every loaded stamp.
      role={animate ? "status" : undefined}
    >
      {label ?? info.label}
    </span>
  );
}
