"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode } from "react";
import { navItems } from "../lib/demo-data";

type AppShellProps = {
  title: string;
  eyebrow: string;
  description: string;
  children: ReactNode;
};

export function AppShell({ title, eyebrow, description, children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand-block">
          <p className="brand-kicker">GenMarketing OSS</p>
          <h1>Campaign studio</h1>
          <p className="brand-copy">Plan campaigns, shape prompts, generate content, and review output.</p>
        </div>

        <nav className="nav-stack" aria-label="Primary">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? "nav-card nav-card-active" : "nav-card"}
            >
              <span className="nav-label">{item.label}</span>
              <span className="nav-description">{item.description}</span>
            </Link>
          ))}
        </nav>

      </aside>

      <main className="content">
        <header className="page-header">
          <p className="eyebrow">{eyebrow}</p>
          <div className="page-header-row">
            <div>
              <h2>{title}</h2>
              <p className="page-description">{description}</p>
            </div>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
