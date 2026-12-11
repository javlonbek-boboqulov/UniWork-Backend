import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";

import { type ButtonSize, type ButtonVariant, buttonClassName } from "./buttonClassName";

type StyleProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  block?: boolean;
};

type ButtonProps = StyleProps & ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode };

/** primary = ink, accent = red, secondary = white with ink border, danger = red outline. */
export default function Button({
  variant, size, iconOnly, block, className = "", type = "button", ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, iconOnly, block }, className)}
      {...rest}
    />
  );
}

type ButtonLinkProps = StyleProps & LinkProps;

export function ButtonLink({ variant, size, iconOnly, block, className = "", ...rest }: ButtonLinkProps) {
  return <Link className={buttonClassName({ variant, size, iconOnly, block }, className)} {...rest} />;
}
