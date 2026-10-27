import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { EFFECTIVE_DATE, OPERATOR, OPERATOR_LOCATION, POLICIES_PUBLISHED } from "@/lib/legal/config";

export type LegalSection = { id: string; title: string; body: ReactNode };

export function LegalPage({ title, intro, sections }: { title: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <div className="min-h-screen bg-auth-cream text-auth-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold text-auth-raspberry">
          <BrandMark className="h-9 w-9" /> Memberry
        </Link>
        <nav aria-label="Policies" className="flex gap-5 text-sm font-medium text-auth-muted">
          <Link to="/privacy" className="hover:text-auth-ink" activeProps={{ className: "text-auth-ink" }}>Privacy</Link>
          <Link to="/terms" className="hover:text-auth-ink" activeProps={{ className: "text-auth-ink" }}>Terms</Link>
        </nav>
      </header>

      {!POLICIES_PUBLISHED && (
        <div role="note" className="mx-auto max-w-6xl px-5 sm:px-8">
          <p className="rounded-2xl bg-auth-blush px-4 py-3 text-sm font-semibold text-auth-raspberry">
            Draft — not yet in effect. This page is under review and has not been published.
          </p>
        </div>
      )}

      <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <p className="text-xs font-bold uppercase tracking-wider text-auth-muted">On this page</p>
          <ol className="mt-3 space-y-2 text-sm">
            {sections.map((s) => (
              <li key={s.id}><a href={`#${s.id}`} className="text-auth-muted hover:text-auth-raspberry">{s.title}</a></li>
            ))}
          </ol>
        </aside>
        <article className="max-w-[68ch]">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-3 text-sm text-auth-muted">
            {EFFECTIVE_DATE ? <>Effective {EFFECTIVE_DATE}</> : <>Effective date: set on publication</>}
          </p>
          <div className="mt-6 space-y-4 text-base leading-relaxed [&_a]:font-medium [&_a]:text-auth-raspberry [&_a]:underline [&_a]:underline-offset-4">{intro}</div>
          {sections.map((s) => (
            <section key={s.id} id={s.id} className="mt-10 scroll-mt-8">
              <h2 className="text-2xl font-bold tracking-tight">{s.title}</h2>
              <div className="mt-3 space-y-4 leading-relaxed [&_a]:font-medium [&_a]:text-auth-raspberry [&_a]:underline [&_a]:underline-offset-4 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
                {s.body}
              </div>
            </section>
          ))}
        </article>
      </main>

      <footer className="mx-auto max-w-6xl px-5 py-8 text-sm text-auth-muted sm:px-8">
        © {OPERATOR} · {OPERATOR_LOCATION}
      </footer>
    </div>
  );
}

export function Mail({ to }: { to: string }) {
  return <a href={`mailto:${to}`}>{to}</a>;
}
