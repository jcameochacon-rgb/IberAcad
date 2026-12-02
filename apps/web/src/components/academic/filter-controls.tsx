"use client";

import { StyledSelect } from "@/components/ui/styled-select";
import type { ReactNode } from "react";
export function Filter({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="academic-filter">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function SelectFilter({
  label,
  value,
  onChange,
  options,
  empty = "Todos",
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  options: { id: string; label: string }[];
  empty?: string;
  disabled?: boolean;
}) {
  return (
    <Filter label={label}>
      <StyledSelect
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        <option value="">{empty}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </StyledSelect>
    </Filter>
  );
}
export function Pager({
  page,
  pages,
  total,
  size,
  onPage,
  onSize,
}: {
  page: number;
  pages: number;
  total: number;
  size: number;
  onPage: (n: number) => void;
  onSize: (n: number) => void;
}) {
  return (
    <div className="academic-pager">
      <span role="status">
        {total} resultados · Página {page + 1} de {pages}
      </span>
      <Filter label="Por página">
        <StyledSelect
          value={size}
          onChange={(e) => onSize(Number(e.target.value))}
        >
          <option value="10">10</option>
          <option value="20">20</option>
        </StyledSelect>
      </Filter>
      <button
        type="button"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
      >
        Anterior
      </button>
      <button
        type="button"
        disabled={page + 1 >= pages}
        onClick={() => onPage(page + 1)}
      >
        Siguiente
      </button>
    </div>
  );
}
