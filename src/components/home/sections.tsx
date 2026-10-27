import { POLICIES_PUBLISHED } from "@/lib/legal/config";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight, Youtube, FileText, NotebookPen, Check, CalendarClock, Link2, ListChecks,
  Layers, ClipboardList, MessageCircle, Network, Bell, BarChart3, Sparkles, Quote, ChevronRight,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import flashcardMascot from "@/assets/memberry-responding.png.asset.json";
import readingMascot from "@/assets/memberry-reading.png.asset.json";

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
        <SignupLink className={btnPrimary + " max-sm:hidden"}>Start learning free</SignupLink>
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

function Arrow() {
  return <ArrowRight className="hidden h-6 w-6 shrink-0 self-center text-auth-muted/50 lg:block" aria-hidden />;
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-8 border-t border-auth-line py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className={eyebrow + " text-center"}>How it works</p>
        <h2 className={h2 + " mt-2 text-center"}>One source. A smarter study routine.</h2>
        <ol className="mt-12 flex flex-col gap-6 lg:flex-row lg:items-stretch">
          <li className={card + " flex-1 p-6"}>
            <p className="text-sm font-bold text-auth-raspberry">Step 1</p>
            <h3 className="mt-1 text-lg font-extrabold text-auth-ink">Bring what you’re learning.</h3>
            <div className="relative mt-6 h-48" aria-hidden>
              <div className="absolute left-0 top-0 w-40 rotate-[-4deg] rounded-xl border border-auth-line bg-auth-cream p-3 shadow-soft">
                <Youtube className="h-5 w-5 text-auth-raspberry" />
                <p className="mt-2 text-xs font-semibold text-auth-ink">Intro to cells (video)</p>
              </div>
              <div className="absolute left-20 top-14 w-44 rounded-xl border border-auth-line bg-card p-3 shadow-soft">
                <FileText className="h-5 w-5 text-auth-raspberry" />
                <p className="mt-2 text-xs font-semibold text-auth-ink">Cell biology notes.pdf</p>
              </div>
              <div className="absolute left-4 top-28 w-40 rotate-[3deg] rounded-xl border border-auth-line bg-auth-blush p-3 shadow-soft">
                <NotebookPen className="h-5 w-5 text-auth-raspberry" />
                <p className="mt-2 text-xs font-semibold text-auth-ink">Lecture notes.md</p>
              </div>
            </div>
          </li>
          <Arrow />
          <li className={card + " flex-1 p-6"}>
            <p className="text-sm font-bold text-auth-raspberry">Step 2</p>
            <h3 className="mt-1 text-lg font-extrabold text-auth-ink">Put your memory to work.</h3>
            <div className="mt-6 rounded-xl border border-auth-line bg-auth-cream p-4" aria-hidden>
              <p className="text-sm font-bold text-auth-ink">Which organelle produces most of a cell’s energy?</p>
              <ul className="mt-3 space-y-1.5 text-xs">
                {["Ribosome", "Mitochondria", "Nucleus"].map((o, i) => (
                  <li key={o} className={"flex items-center gap-2 rounded-lg border px-2.5 py-1.5 " + (i === 1 ? "border-auth-raspberry bg-auth-blush font-semibold text-auth-ink" : "border-auth-line text-auth-muted")}>
                    <span className={"h-3 w-3 rounded-full border-2 " + (i === 1 ? "border-auth-raspberry bg-auth-raspberry" : "border-auth-line")} />
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          </li>
          <Arrow />
          <li className={card + " flex-1 p-6"}>
            <p className="text-sm font-bold text-auth-raspberry">Step 3</p>
            <h3 className="mt-1 text-lg font-extrabold text-auth-ink">Revisit it over time.</h3>
            <div className="mt-6 space-y-3" aria-hidden>
              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold text-auth-muted">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <span key={i} className={"rounded-md py-2 " + (i === 3 ? "bg-auth-raspberry text-primary-foreground" : "bg-auth-lavender")}>{d}</span>
                ))}
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-auth-line bg-auth-cream p-3">
                <CalendarClock className="h-5 w-5 shrink-0 text-auth-raspberry" />
                <div className="text-xs"><p className="font-bold text-auth-ink">Review due</p><p className="text-auth-muted">Cell biology · 4 cards</p></div>
              </div>
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
}

export function ReviewSpotlight() {
  return (
    <section className="px-3 sm:px-6">
      <div className="mx-auto grid max-w-6xl items-center gap-10 rounded-[2rem] bg-auth-lavender px-6 py-14 sm:px-10 lg:grid-cols-[1.15fr_1fr]">
        <div className={card + " order-2 min-w-0 p-5 shadow-soft lg:order-1"} role="img" aria-label="Review Room example: a revealed answer with Again, Hard, Good and Easy grade buttons">
          <div className="flex flex-wrap items-center gap-3 text-xs text-auth-muted">
            <span className="rounded-full bg-auth-blush px-2.5 py-1 font-semibold text-auth-raspberry">Cell biology notes</span>
            <span className="ml-auto">3 of 10</span>
            <span className="h-2 w-24 overflow-hidden rounded-full bg-auth-lavender"><span className="block h-full w-[30%] rounded-full bg-auth-raspberry" /></span>
          </div>
          <div className="mt-5 rounded-xl border border-auth-line p-5">
            <p className="text-lg font-bold text-auth-ink">Which organelle produces most of a cell’s energy?</p>
            <div className="mt-4 rounded-lg bg-auth-blush p-3 text-sm text-auth-ink">
              <p className="text-xs font-bold uppercase tracking-wider text-auth-raspberry">Answer</p>
              <p className="mt-1">Mitochondria — they make ATP through cellular respiration.</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 text-center text-sm font-semibold">
            {["Again", "Hard", "Good", "Easy"].map((g) => (
              <span key={g} className={"rounded-lg border py-2 " + (g === "Good" ? "border-auth-raspberry bg-auth-raspberry text-primary-foreground" : "border-auth-line text-auth-ink")}>{g}</span>
            ))}
          </div>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-auth-muted"><CalendarClock className="h-3.5 w-3.5" /> Next review is scheduled for you</p>
        </div>
        <div className="order-1 min-w-0 lg:order-2">
          <p className={eyebrow}>Your Review Room</p>
          <h2 className={h2 + " mt-2"}>Less rereading. More remembering.</h2>
          <p className="mt-4 text-lg text-auth-muted">Practice recalling ideas now, then revisit them over time with spaced repetition.</p>
          <ul className="mt-5 space-y-2 text-auth-ink">
            {["Practice recalling ideas.", "Return for spaced reviews."].map((b) => (
              <li key={b} className="flex items-center gap-2 font-semibold"><Check className="h-5 w-5 text-auth-raspberry" aria-hidden />{b}</li>
            ))}
          </ul>
          <div className="mt-7"><SignupLink>Start learning free <ArrowRight className="h-4 w-4" /></SignupLink></div>
        </div>
      </div>
    </section>
  );
}

export function AskSpotlight() {
  return (
    <section className="py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-2">
        <div className="min-w-0">
          <p className={eyebrow}>Ask Memberry</p>
          <h2 className={h2 + " mt-2"}>Stuck? Work through it with Memberry.</h2>
          <p className="mt-4 text-lg text-auth-muted">Get a hint, ask for an explanation, or explain it back.</p>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Things you can ask">
            {["Give me a hint", "Explain this", "Check my understanding"].map((c) => (
              <li key={c} className="rounded-full border border-auth-line bg-auth-lavender px-3.5 py-1.5 text-sm font-semibold text-auth-ink">{c}</li>
            ))}
          </ul>
        </div>
        <div className={card + " min-w-0 p-5 shadow-soft"} role="img" aria-label="Example conversation: a student asks for a hint and Memberry answers with a source reference">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-auth-muted"><FileText className="h-3.5 w-3.5" /> Context: Cell biology notes</p>
          <div className="mt-4 space-y-3 text-sm">
            <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-auth-raspberry px-4 py-2.5 text-primary-foreground">Why do muscle cells have so many mitochondria?</p>
            <div className="w-fit max-w-[88%] rounded-2xl rounded-bl-md bg-auth-lavender px-4 py-3 text-auth-ink">
              Good question. Think about what muscles need a lot of when they work hard — and which organelle supplies it. What do you think?
              <span className="mt-2 flex w-fit items-center gap-1 rounded-md bg-card px-2 py-1 text-xs text-auth-muted"><Quote className="h-3 w-3" /> From your source · page 2</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section id="features" className="scroll-mt-8 border-t border-auth-line py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className={eyebrow + " text-center"}>Features</p>
        <h2 className={h2 + " mt-2 text-center"}>Make the knowledge yours.</h2>
        <div className="mt-12 grid gap-5 lg:grid-cols-2 lg:grid-rows-2">
          <article className="flex flex-col rounded-2xl bg-auth-blush p-8 lg:row-span-2">
            <Layers className="h-7 w-7 text-auth-raspberry" aria-hidden />
            <h3 className="mt-4 text-2xl font-extrabold text-auth-ink">Flashcards that travel with you.</h3>
            <p className="mt-2 text-auth-muted">Practice here and add cards to your reviews.</p>
            <div className="relative mx-auto my-auto h-48 w-full max-w-xs pt-10" aria-hidden>
              <div className="absolute inset-x-6 top-6 h-40 rotate-[6deg] rounded-2xl border border-auth-line bg-auth-lavender" />
              <div className="absolute inset-x-3 top-3 h-40 rotate-[-3deg] rounded-2xl border border-auth-line bg-card" />
              <div className="absolute inset-x-0 top-0 flex h-40 flex-col items-center justify-center rounded-2xl border border-auth-line bg-card p-5 text-center shadow-soft">
                <p className="text-xs font-bold uppercase tracking-wider text-auth-raspberry">Cell biology</p>
                <p className="mt-2 font-bold text-auth-ink">What is the powerhouse of the cell?</p>
              </div>
            </div>
          </article>
          <article className="rounded-2xl bg-auth-lavender p-7">
            <ClipboardList className="h-7 w-7 text-auth-raspberry" aria-hidden />
            <h3 className="mt-4 text-xl font-extrabold text-auth-ink">Turn ideas into action.</h3>
            <p className="mt-2 text-auth-muted">Convert what you learn into practical next steps.</p>
            <div className={card + " mt-5 p-4 text-sm"} aria-hidden>
              <p className="font-semibold text-auth-ink">1. How could you explain cell energy to a friend?</p>
              <div className="mt-3 h-9 rounded-lg border border-dashed border-auth-line" />
            </div>
          </article>
          <article className="rounded-2xl border border-auth-line bg-card p-7">
            <Network className="h-7 w-7 text-auth-raspberry" aria-hidden />
            <h3 className="mt-4 text-xl font-extrabold text-auth-ink">See the connections.</h3>
            <p className="mt-2 text-auth-muted">Explore how your topics relate and build a bigger picture.</p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-semibold text-auth-ink" aria-hidden>
              {["Cells", "Organelles", "Energy"].map((t, i) => (
                <span key={t} className="flex items-center gap-2">
                  <span className="rounded-full bg-auth-blush px-3 py-1.5">{t}</span>
                  {i < 2 && <span className="h-px w-6 bg-auth-muted/50" />}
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
    <section className="px-3 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-[2rem] border border-auth-line bg-card px-6 py-6 text-center sm:px-10 md:flex-row md:text-left">
        <img src={readingMascot.url} alt="" width={112} height={112} loading="lazy" className="h-28 w-28 shrink-0 object-contain" />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-extrabold text-auth-ink">Build a rhythm that fits your life.</h2>
          <p className="mt-1 text-auth-muted">Gentle reminders. Visible progress. A little encouragement.</p>
        </div>
        <div className="shrink-0" role="img" aria-label="Example week showing four review days">
          <p className="text-xs font-semibold text-auth-muted">Example week</p>
          <div className="mt-2 flex gap-1.5">
            {days.map((d, i) => (
              <span key={i} className={"grid h-9 w-9 place-items-center rounded-lg text-xs font-bold " + (done[i] ? "bg-auth-raspberry text-primary-foreground" : "bg-auth-lavender text-auth-muted")}>{d}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const FAQS = [
  { q: "What can I import?", a: "YouTube links, PDFs, Markdown (.md) and plain-text (.txt) files, and pasted text such as notes or articles." },
  { q: "Is Memberry free?", a: "Yes. Create an account and start studying for free — no credit card required." },
  { q: "How do reviews work?", a: "You choose which questions and cards to keep. After each answer you rate it Again, Hard, Good or Easy, and Memberry’s spaced-repetition scheduler (FSRS) decides when it comes back." },
  { q: "Can I export my flashcards?", a: "Not yet — you can study them in Memberry and add them to your reviews. Action workbooks can be exported to PDF." },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-8 py-16">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:px-8 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <p className={eyebrow}>FAQ</p>
          <h2 className={h2 + " mt-2"}>A few things you might be wondering.</h2>
        </div>
        <Accordion type="single" collapsible className="divide-y divide-auth-line rounded-2xl border border-auth-line bg-card px-5">
          {FAQS.map((f, i) => (
            <AccordionItem key={f.q} value={`q${i}`} className="border-0">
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
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-auth-ink px-6 py-16 text-center">
        <Sparkles className="absolute left-[12%] top-8 h-5 w-5 text-auth-blush/60" aria-hidden />
        <Sparkles className="absolute bottom-10 right-[14%] h-6 w-6 text-auth-blush/50" aria-hidden />
        <h2 className="text-3xl font-extrabold tracking-tight text-auth-cream sm:text-4xl">Give your learning somewhere to stick.</h2>
        <p className="mt-3 text-lg text-auth-cream/80">Completely free. Easy to return to.</p>
        <div className="mt-8">
          <Link
            to="/auth"
            search={{ mode: "signup" }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-auth-cream px-6 py-3 text-sm font-bold text-auth-ink transition hover:bg-auth-blush focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-auth-cream focus-visible:ring-offset-2 focus-visible:ring-offset-auth-ink"
          >
            Create a free account <ArrowRight className="h-4 w-4" />
          </Link>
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
        {POLICIES_PUBLISHED && (
          <>
            <Link to="/privacy" className="hover:text-auth-ink">Privacy</Link>
            <Link to="/terms" className="hover:text-auth-ink">Terms</Link>
          </>
        )}
      </nav>
    </footer>
  );
}
