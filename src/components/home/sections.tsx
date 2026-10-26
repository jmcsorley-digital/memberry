import { Link } from "@tanstack/react-router";
import {
  ArrowRight, Youtube, FileText, NotebookPen, Check, CalendarClock, Link2, ListChecks,
  Layers, ClipboardList, MessageCircle, Network, Bell, BarChart3, Sparkles, Quote, ChevronRight,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import flashcardMascot from "@/assets/memberry-responding.png.asset.json";
import readingMascot from "@/assets/memberry-reading.png.asset.json";
import celebratingMascot from "@/assets/memberry-celebrating.png.asset.json";

const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-auth-raspberry px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-soft transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-auth-raspberry focus-visible:ring-offset-2";
const btnSecondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-auth-line bg-auth-cream px-5 py-2.5 text-sm font-semibold text-auth-ink transition hover:bg-auth-blush focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-auth-raspberry focus-visible:ring-offset-2";
const eyebrow = "text-xs font-bold uppercase tracking-[0.14em] text-auth-raspberry";
const h2 = "text-3xl font-extrabold tracking-tight text-auth-ink sm:text-4xl";
const card = "rounded-2xl border border-auth-line bg-card";

function SignupLink({ children, className = btnPrimary }: { children: React.ReactNode; className?: string }) {
  return (
    <Link to="/auth" search={{ mode: "signup" }} className={className}>
      {children}
    </Link>
  );
}

export function HomeNav() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
      <a href="#top" className="flex min-w-0 items-center gap-2 text-xl font-extrabold text-auth-ink">
        <BrandMark className="h-9 w-9 shrink-0" /> Memberry
      </a>
      <nav aria-label="Homepage sections" className="hidden items-center gap-8 text-sm font-medium text-auth-muted md:flex">
        <a href="#how-it-works" className="hover:text-auth-ink">How it works</a>
        <a href="#features" className="hover:text-auth-ink">Features</a>
        <a href="#faq" className="hover:text-auth-ink">FAQ</a>
      </nav>
      <div className="flex shrink-0 items-center gap-2">
        <Link to="/auth" search={{ mode: "login" }} className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-auth-ink hover:text-auth-raspberry">
          Sign in
        </Link>
        <SignupLink className={btnPrimary + " hidden sm:inline-flex"}>Start learning free</SignupLink>
      </div>
    </header>
  );
}

export function Hero() {
  return (
    <section id="top" className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 sm:px-8 lg:grid-cols-2 lg:pt-14">
      <div className="min-w-0">
        <p className="inline-flex rounded-full bg-auth-blush px-3 py-1 text-xs font-bold uppercase tracking-wider text-auth-raspberry">
          Videos, PDFs &amp; notes
        </p>
        <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight text-auth-ink sm:text-5xl lg:text-6xl">
          Turn what you’re learning into what you remember.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-auth-muted">
          Bring your YouTube videos, PDFs, and notes. Memberry turns them into quizzes, flashcards,
          and reviews that help the learning stick.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <SignupLink>Start learning free <ArrowRight className="h-4 w-4" /></SignupLink>
          <a href="#how-it-works" className={btnSecondary}>See how it works</a>
        </div>
        <p className="mt-4 text-sm text-auth-muted">Completely free. No credit card required.</p>
      </div>

      <div className="relative min-w-0 rounded-[2rem] bg-auth-lavender p-5 sm:p-8" aria-label="Example: a source becomes a quiz question saved for review" role="img">
        <div className="grid grid-cols-3 gap-3 pr-0 sm:pr-24">
          {[
            { icon: Youtube, label: "YouTube video" },
            { icon: FileText, label: "PDF document" },
            { icon: NotebookPen, label: "Your notes" },
          ].map((t) => (
            <div key={t.label} className={card + " flex flex-col items-start gap-2 p-3 shadow-soft"}>
              <t.icon className="h-5 w-5 text-auth-raspberry" aria-hidden />
              <span className="text-xs font-semibold text-auth-ink">{t.label}</span>
            </div>
          ))}
        </div>
        <div className={card + " mt-5 p-5 shadow-soft sm:mr-16"}>
          <div className="flex items-center justify-between text-xs text-auth-muted">
            <span className="font-semibold">How memory works</span><span>1 of 5</span>
          </div>
          <p className="mt-3 font-bold text-auth-ink">Which activity strengthens recall most?</p>
          <ul className="mt-3 space-y-2 text-sm">
            {["Rereading your notes", "Testing yourself", "Highlighting text"].map((o, i) => (
              <li key={o} className={"flex items-center gap-2 rounded-lg border px-3 py-2 " + (i === 1 ? "border-auth-raspberry bg-auth-blush font-semibold text-auth-ink" : "border-auth-line text-auth-muted")}>
                <span className={"h-3.5 w-3.5 shrink-0 rounded-full border-2 " + (i === 1 ? "border-auth-raspberry bg-auth-raspberry" : "border-auth-line")} />
                {o}
                {i === 1 && <Check className="ml-auto h-4 w-4 text-auth-raspberry" aria-hidden />}
              </li>
            ))}
          </ul>
        </div>
        <div className={card + " relative z-10 -mt-4 ml-auto flex w-fit items-center gap-3 px-4 py-3 shadow-soft"}>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-auth-raspberry text-primary-foreground"><Check className="h-4 w-4" aria-hidden /></span>
          <span className="text-sm"><b className="block text-auth-ink">Saved for review</b><span className="text-xs text-auth-muted">Comes back when it’s due</span></span>
        </div>
        <img src={flashcardMascot.url} alt="" width={160} height={160} className="pointer-events-none absolute -right-4 -top-8 hidden h-40 w-40 object-contain sm:block" />
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    { icons: [Link2, FileText], title: "Add your material", body: "Bring in a YouTube link, a PDF, Markdown or text file, or pasted text." },
    { icons: [ListChecks], title: "Test your understanding", body: "Practice with questions based on your material." },
    { icons: [CalendarClock, Layers], title: "Keep it fresh", body: "Return for reviews spaced out over time." },
  ];
  return (
    <section id="how-it-works" className="scroll-mt-8 border-t border-auth-line py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className={eyebrow + " text-center"}>How it works</p>
        <h2 className={h2 + " mt-2 text-center"}>From saved to remembered.</h2>
        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className={card + " relative p-7"}>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-auth-blush text-sm font-extrabold text-auth-raspberry">{i + 1}</span>
              <div className="my-6 flex h-20 items-center justify-center gap-3 rounded-xl bg-auth-lavender" aria-hidden>
                {s.icons.map((I, k) => <I key={k} className="h-9 w-9 text-auth-raspberry" />)}
              </div>
              <h3 className="text-lg font-extrabold text-auth-ink">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-auth-muted">{s.body}</p>
              {i < 2 && <ChevronRight className="absolute -right-5 top-1/2 hidden h-6 w-6 text-auth-line md:block" aria-hidden />}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ReviewSpotlight() {
  return (
    <section className="px-3 sm:px-6">
      <div className="mx-auto grid max-w-6xl items-center gap-10 rounded-[2rem] bg-auth-lavender px-6 py-14 sm:px-10 lg:grid-cols-2">
        <div className="min-w-0">
          <p className={eyebrow}>Your Review Room</p>
          <h2 className={h2 + " mt-2"}>A little practice. More that stays with you.</h2>
          <p className="mt-4 max-w-md text-lg text-auth-muted">
            Practice bringing ideas to mind, then revisit them over time. Memberry schedules each
            card so it returns right around when you’d start to forget it.
          </p>
          <div className="mt-8"><SignupLink>Start learning free <ArrowRight className="h-4 w-4" /></SignupLink></div>
        </div>
        <div className={card + " min-w-0 p-5 shadow-soft"} role="img" aria-label="Review Room preview: question 3 of 10 with a Reveal answer button">
          <div className="flex items-center gap-3 text-xs text-auth-muted">
            <span className="font-semibold text-auth-ink">Review Room</span>
            <span className="ml-auto">3 of 10</span>
            <span className="h-2 w-24 overflow-hidden rounded-full bg-auth-lavender"><span className="block h-full w-[30%] rounded-full bg-auth-raspberry" /></span>
          </div>
          <div className="mt-5 rounded-xl border border-auth-line px-6 py-12 text-center">
            <p className="text-xl font-bold text-auth-ink">What is active recall?</p>
            <span className="mt-6 inline-flex rounded-xl bg-auth-raspberry px-5 py-2.5 text-sm font-bold text-primary-foreground">Reveal answer</span>
          </div>
          <p className="mt-4 text-center text-xs text-auth-muted">Rate how well you remembered after you reveal the answer.</p>
        </div>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section id="features" className="scroll-mt-8 py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className={eyebrow + " text-center"}>Features</p>
        <h2 className={h2 + " mt-2 text-center"}>More ways to make it stick.</h2>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          <article className="rounded-2xl bg-auth-blush p-7">
            <Layers className="h-7 w-7 text-auth-raspberry" aria-hidden />
            <h3 className="mt-4 text-xl font-extrabold text-auth-ink">Flashcards</h3>
            <p className="mt-2 text-auth-muted">Build decks from your sources and add them to your reviews.</p>
            <div className="relative mt-6 h-28" aria-hidden>
              <div className={card + " absolute left-6 top-3 h-24 w-56 rotate-[-4deg]"} />
              <div className={card + " absolute left-0 top-0 flex h-24 w-56 items-center justify-center p-4 text-center text-sm font-semibold text-auth-ink shadow-soft"}>What does spacing reviews do?</div>
            </div>
          </article>
          <article className="rounded-2xl bg-auth-lavender p-7">
            <ClipboardList className="h-7 w-7 text-auth-raspberry" aria-hidden />
            <h3 className="mt-4 text-xl font-extrabold text-auth-ink">Action workbooks</h3>
            <p className="mt-2 text-auth-muted">Turn useful ideas into practical next steps, then export to PDF.</p>
            <div className={card + " mt-6 p-4 text-sm"} aria-hidden>
              <p className="font-semibold text-auth-ink">1. Where could you apply this idea this week?</p>
              <div className="mt-3 h-10 rounded-lg border border-dashed border-auth-line" />
            </div>
          </article>
          <article className="rounded-2xl bg-auth-lavender p-7">
            <MessageCircle className="h-7 w-7 text-auth-raspberry" aria-hidden />
            <h3 className="mt-4 text-xl font-extrabold text-auth-ink">Ask Memberry</h3>
            <p className="mt-2 text-auth-muted">Get help grounded in your own sources, with citations — and a hint before the answer.</p>
            <div className="mt-6 space-y-2 text-sm" aria-hidden>
              <p className="ml-auto w-fit max-w-[80%] rounded-2xl bg-auth-raspberry px-4 py-2 text-primary-foreground">Can I get a hint?</p>
              <div className={card + " w-fit max-w-[85%] px-4 py-2 text-auth-ink"}>
                Think about what happens when you try to remember without looking.
                <span className="mt-2 flex items-center gap-1 text-xs text-auth-muted"><Quote className="h-3 w-3" /> From your source</span>
              </div>
            </div>
          </article>
          <article className="rounded-2xl bg-auth-blush p-7">
            <Network className="h-7 w-7 text-auth-raspberry" aria-hidden />
            <h3 className="mt-4 text-xl font-extrabold text-auth-ink">Learning Map</h3>
            <p className="mt-2 text-auth-muted">See how your topics connect and how your mastery grows.</p>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-xs font-semibold text-auth-ink" aria-hidden>
              {["Memory basics", "Types of memory", "Active recall"].map((t, i) => (
                <span key={t} className="flex items-center gap-2">
                  <span className={card + " px-3 py-1.5"}>{t}</span>
                  {i < 2 && <ArrowRight className="h-3.5 w-3.5 text-auth-muted" />}
                </span>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

export function Habit() {
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const done = [1, 1, 0, 1, 1, 0, 0];
  return (
    <section className="border-t border-auth-line py-16">
      <div className="mx-auto grid max-w-5xl items-center gap-10 px-5 sm:px-8 md:grid-cols-[auto_1fr]">
        <img src={readingMascot.url} alt="" width={180} height={180} loading="lazy" className="mx-auto h-44 w-44 object-contain" />
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold text-auth-ink sm:text-3xl">Build a habit that feels manageable.</h2>
          <p className="mt-3 text-auth-muted">
            Choose your review rhythm and get gentle email reminders. Track your streak and progress,
            and keep a motivation vault and daily affirmations close by.
          </p>
          <ul className="mt-4 flex flex-wrap gap-4 text-sm text-auth-ink">
            <li className="flex items-center gap-1.5"><Bell className="h-4 w-4 text-auth-raspberry" aria-hidden />Reminders</li>
            <li className="flex items-center gap-1.5"><BarChart3 className="h-4 w-4 text-auth-raspberry" aria-hidden />Progress</li>
            <li className="flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-auth-raspberry" aria-hidden />Affirmations</li>
          </ul>
          <div className={card + " mt-6 w-fit p-4"} role="img" aria-label="Example week showing four review days">
            <p className="text-xs font-semibold text-auth-muted">Example week</p>
            <div className="mt-2 flex gap-2">
              {days.map((d, i) => (
                <span key={i} className={"grid h-9 w-9 place-items-center rounded-lg text-xs font-bold " + (done[i] ? "bg-auth-raspberry text-primary-foreground" : "bg-auth-lavender text-auth-muted")}>{d}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const FAQS = [
  { q: "What can I import?", a: "YouTube links, PDFs, Markdown (.md) and plain-text (.txt) files, and pasted text such as notes or articles." },
  { q: "Is Memberry free?", a: "Yes. Create an account and start studying for free — no credit card required." },
  { q: "How do reviews work?", a: "You choose which questions and cards to keep. Memberry schedules each one with a spaced-repetition algorithm (FSRS), so it comes back sooner when it’s hard and later as you master it." },
  { q: "Can I export flashcards?", a: "Not yet — you can study them in Memberry and add them to your reviews. Action workbooks can be exported to PDF." },
  { q: "How does Memberry use my source material?", a: "Your sources are private to your account. Memberry uses them to create your quizzes, flashcards, summaries, and answers when you ask for help." },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-8 border-t border-auth-line py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className={eyebrow}>FAQ</p>
          <h2 className={h2 + " mt-2"}>Common questions.</h2>
        </div>
        <Accordion type="single" collapsible className="space-y-3">
          {FAQS.map((f, i) => (
            <AccordionItem key={f.q} value={`q${i}`} className={card + " px-5"}>
              <AccordionTrigger className="min-h-11 text-left font-bold text-auth-ink">{f.q}</AccordionTrigger>
              <AccordionContent className="text-auth-muted">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="px-3 pb-12 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-[2rem] bg-auth-blush px-6 py-12 text-center sm:flex-row sm:px-12 sm:text-left">
        <img src={celebratingMascot.url} alt="" width={160} height={160} loading="lazy" className="h-36 w-36 shrink-0 object-contain sm:h-40 sm:w-40" />
        <div className="min-w-0">
          <h2 className={h2}>Make your next study session stick.</h2>
          <div className="mt-6"><SignupLink>Create a free account <ArrowRight className="h-4 w-4" /></SignupLink></div>
        </div>
      </div>
    </section>
  );
}

export function HomeFooter() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-auth-muted sm:flex-row sm:px-8">
      <span className="flex items-center gap-2 font-extrabold text-auth-ink"><BrandMark className="h-6 w-6" /> Memberry</span>
      <nav aria-label="Footer" className="flex flex-wrap gap-5">
        <a href="#how-it-works" className="hover:text-auth-ink">How it works</a>
        <a href="#features" className="hover:text-auth-ink">Features</a>
        <a href="#faq" className="hover:text-auth-ink">FAQ</a>
        <Link to="/auth" search={{ mode: "login" }} className="hover:text-auth-ink">Sign in</Link>
      </nav>
    </footer>
  );
}
