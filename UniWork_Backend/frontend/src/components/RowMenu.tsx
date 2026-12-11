import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Ellipsis } from "lucide-react";

export type RowMenuItem = {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** Draw a rule above this item (separates the dangerous ones). */
  separated?: boolean;
};

/**
 * The "⋯" menu on a row: secondary and dangerous actions live here so a
 * card shows one main button. Closes on Escape, on a click outside and
 * after a choice; focus returns to the trigger.
 */
export default function RowMenu({ label, items, icon }: { label: string; items: RowMenuItem[]; icon?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="row-menu" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="btn btn-secondary btn-icon"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        {icon ?? <Ellipsis size={20} aria-hidden="true" />}
      </button>
      {open && (
        <ul className="row-menu-list" id={menuId}>
          {items.map((item) => (
            <li key={item.label} className={item.separated ? "separated" : undefined}>
              <button
                type="button"
                className={item.danger ? "danger" : undefined}
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
