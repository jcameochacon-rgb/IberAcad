import type { ReactNode } from "react";

export function PublicPageHeader({
  label,
  title,
  description,
  children,
}: {
  label?: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="public-page-header">
      <div className="public-page-header__inner">
        <h1 className="public-page-header__eyebrow">{title}</h1>
        {label && label !== title ? <p className="public-page-header__label">{label}</p> : null}
        {description ? <p>{description}</p> : null}
        {children}
      </div>
    </section>
  );
}
