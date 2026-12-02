"use client";
import {
  Children,
  isValidElement,
  useEffect,
  useCallback,
  useId,
  useRef,
  useState,
  type ReactNode,
  type SelectHTMLAttributes,
  type ChangeEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
type Option = { value: string; label: ReactNode; disabled?: boolean };
function optionsOf(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap((c) => {
    if (
      !isValidElement<{
        value?: string | number;
        children?: ReactNode;
        disabled?: boolean;
      }>(c)
    )
      return [];
    return c.type === "option"
      ? [
          {
            value: String(c.props.value ?? ""),
            label: c.props.children,
            disabled: c.props.disabled,
          },
        ]
      : optionsOf(c.props.children);
  });
}
export function StyledSelect({
  children,
  value,
  defaultValue,
  onChange,
  className,
  id,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const uid = useId(),
    ref = useRef<HTMLSelectElement>(null),
    button = useRef<HTMLButtonElement>(null),
    list = useRef<HTMLDivElement>(null);
  const [local, setLocal] = useState(String(defaultValue ?? ""));
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 285 });
  const [label, setLabel] = useState(
    props["aria-label"] || "Seleccionar opción",
  );
  const ariaLabel = props["aria-label"];
  const options = optionsOf(children);
  const selected = String(value ?? local);
  const current = options.find((o) => o.value === selected) || options[0];
  useEffect(() => {
    const source = ref.current?.labels?.[0];
    if (!ariaLabel && source) {
      const clone = source.cloneNode(true) as HTMLElement;
      clone
        .querySelectorAll(".iber-select,select,button")
        .forEach((el) => el.remove());
      setLabel(clone.textContent?.trim() || "Seleccionar opción");
    }
    const form = ref.current?.form;
    const reset = () => setLocal(String(defaultValue ?? ""));
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [ariaLabel, defaultValue]);
  const anchorMenu = useCallback(() => {
    if (!button.current) return;
    const b = button.current.getBoundingClientRect();
    if (b.bottom <= 0 || b.top >= innerHeight || b.right <= 0 || b.left >= innerWidth) { setOpen(false); return; }
    const below = innerHeight - b.bottom - 12;
    const above = b.top - 12;
    const up = below < 180 && above > below;
    const height = Math.max(0, Math.min(285, up ? above : below));
    const width = Math.min(Math.max(b.width, 170), innerWidth - 16);
    setPosition({ left: Math.max(8, Math.min(b.left, innerWidth - width - 8)), top: up ? Math.max(8, b.top - Math.min(height, list.current?.scrollHeight ?? options.length * 46 + 12) - 6) : b.bottom + 6, width, maxHeight: height });
  }, [options.length]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (
        !button.current?.contains(e.target as Node) &&
        !list.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && list.current?.contains(e.target)) return;
      anchorMenu();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open, anchorMenu]);
  const choose = (o: Option) => {
    if (o.disabled) return;
    setLocal(o.value);
    if (ref.current) {
      ref.current.value = o.value;
      onChange?.({
        target: ref.current,
        currentTarget: ref.current,
      } as ChangeEvent<HTMLSelectElement>);
      if (!onChange)
        ref.current.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setOpen(false);
    button.current?.focus();
  };
  const show = () => {
    if (!button.current) return;
    if (open) setOpen(false);
    else { anchorMenu(); setOpen(true); }
  };
  return (
    <span className="iber-select">
      <select
        {...props}
        id={id || uid}
        ref={ref}
        value={current?.value ?? ""}
        onChange={(e) => {
          setLocal(e.target.value);
          onChange?.(e);
        }}
        tabIndex={-1}
        aria-hidden="true"
        className="iber-select-native"
        onInvalid={() => button.current?.focus()}
        onFocus={() => button.current?.focus()}
      >
        {children}
      </select>
      <button
        ref={button}
        type="button"
        disabled={props.disabled}
        className={`iber-select-trigger ${className || ""}`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? uid + "-options" : undefined}
        onClick={show}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) show();
            else
              list.current
                ?.querySelector<HTMLButtonElement>("[role=option]")
                ?.focus();
          }
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {current?.label}
        <ChevronDown size={16} />
      </button>
      {open &&
        createPortal(
          <div
            ref={list}
            id={uid + "-options"}
            className="iber-select-options"
            role="listbox"
            aria-label={label}
            style={position}
            onKeyDown={(e) => {
              const els = Array.from(
                list.current?.querySelectorAll<HTMLButtonElement>(
                  "button:not(:disabled)",
                ) || [],
              );
              const i = els.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                els[
                  (i + (e.key === "ArrowDown" ? 1 : -1) + els.length) %
                    els.length
                ]?.focus();
              }
              if (e.key === "Escape" || e.key === "Tab") setOpen(false);
            }}
          >
            {options.map((o, i) => (
              <button
                key={i}
                type="button"
                role="option"
                aria-selected={o.value === current?.value}
                disabled={o.disabled}
                onClick={() => choose(o)}
              >
                {o.label}
                {o.value === current?.value && <Check size={16} />}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}
