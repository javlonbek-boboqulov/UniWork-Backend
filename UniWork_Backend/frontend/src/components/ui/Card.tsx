import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "article" | "section" | "div" | "li";
  /** Lifts with a hard shadow on hover (cards that lead somewhere). */
  interactive?: boolean;
  children?: ReactNode;
};

/** A sheet of paper: white, thin ink border, 4px corners. */
export default function Card({ as: Tag = "div", interactive = false, className = "", ...rest }: CardProps) {
  const classes = ["sheet", interactive ? "sheet-hover" : "", className].filter(Boolean).join(" ");
  return <Tag className={classes} {...rest} />;
}
