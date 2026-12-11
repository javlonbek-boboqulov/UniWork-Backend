import type { ReactNode } from "react";

export type TagTone = "default" | "red" | "green" | "amber";

type TagProps = {
  tone?: TagTone;
  children: ReactNode;
  className?: string;
};

export default function Tag({ tone = "default", children, className = "" }: TagProps) {
  return <span className={["tag", tone === "default" ? "" : `tag-${tone}`, className].filter(Boolean).join(" ")}>{children}</span>;
}
