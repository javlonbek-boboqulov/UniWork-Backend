import { useEffect } from "react";

import { announce as announceText } from "../../services/announce";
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
  /**
   * Read the new state out through the app's status region. Defaults to
   * animate (a state that changed just now); a decorative stamp that only
   * plays, like the landing sample, passes false.
   */
  announce?: boolean;
  className?: string;
};

function stampClassName(status: StampStatus, animate = false, extra = ""): string {
  const { tone } = stampInfo[status];
  return ["stamp", `stamp-${tone}`, animate ? "stamp-animate" : "", extra].filter(Boolean).join(" ");
}

export default function Stamp({ status, animate = false, label, announce = animate, className = "" }: StampProps) {
  const info = stampInfo[status];
  const text = label ?? info.label;

  // Announce only a state that changed just now, not every loaded stamp.
  // The status region is already in the DOM; the text arrives after it.
  useEffect(() => {
    if (announce) announceText(text);
  }, [announce, text]);

  return (
    <span className={stampClassName(status, animate, className)} data-tone={info.tone}>
      {text}
    </span>
  );
}
