export type ButtonVariant = "primary" | "accent" | "secondary" | "danger" | "ghost";
export type ButtonSize = "md" | "sm";

type StyleProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Square icon-only button; give it an aria-label. */
  iconOnly?: boolean;
  block?: boolean;
};

export function buttonClassName({
  variant = "primary",
  size = "md",
  iconOnly = false,
  block = false,
}: StyleProps = {}, extra = ""): string {
  return [
    "btn",
    `btn-${variant}`,
    size === "sm" ? "btn-sm" : "",
    iconOnly ? "btn-icon" : "",
    block ? "btn-block" : "",
    extra,
  ].filter(Boolean).join(" ");
}
