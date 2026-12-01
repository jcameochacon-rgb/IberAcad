"use client";
import {
  Children,
  isValidElement,
  useEffect,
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
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0 });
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
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("resize", close);
    };
  }, [open]);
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
    const b = button.current.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(b.left, innerWidth - b.width - 8)),
      top: b.bottom + 6 + Math.min(0, innerHeight - b.bottom - 300),
      width: b.width,
    });
    setOpen(!open);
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
