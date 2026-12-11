import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Compass,
  EyeOff,
  Film,
  GitBranch,
  Layers,
  Mic,
  Play,
  Share2,
  Smartphone,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { AppNotify } from "@/components/landing/AppNotify";
import { StandaloneRedirect } from "@/components/landing/StandaloneRedirect";
import s from "@/components/landing/landing.module.css";

const description =
  "A living map of questions, perspectives and ideas. Follow topics, not people, and settle it in a 1v1 debate. Free on the web now, with iPhone and Android apps coming soon.";

export const metadata: Metadata = {
  title: "thoughts? · No clout. Just ideas.",
  description,
  openGraph: {
    title: "thoughts? · No clout. Just ideas.",
    description,
    images: [{ url: "/brand/og.jpg", width: 1200, height: 630, alt: "thoughts? No clout. Just ideas." }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "thoughts? · No clout. Just ideas.",
    description,
    images: ["/brand/og.jpg"],
  },
};

type Style = React.CSSProperties & Record<`--${string}`, string>;

const tint = (c: string, d: string, delay = "0s"): Style => ({ "--c": c, "--d": d, "--delay": delay });

/** Where every "get started" button goes: the app, which walks a newcomer through making an account. */
const START = "/explore";
const SIGN_IN = "/explore?signin";

/** Thought type colours, as in the app (lib/theme.ts). */
const TYPES = [
  { label: "Questions", color: "#7DD3FC" },
  { label: "Perspectives", color: "#C4B5FD" },
  { label: "Ideas", color: "#FCD34D" },
];

export default function Landing() {
  return (
    <div className={`${s.page} min-h-full overflow-x-hidden text-white`}>
      <StandaloneRedirect />

      {/* ---------------------------------------------------------------- nav */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-ink/70 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 md:px-8">
          <LogoMark className="text-2xl" />
          <div className="flex items-center gap-1 text-sm">
            <Link href={SIGN_IN} className="rounded-full px-3.5 py-2 font-medium text-muted hover:text-white">
              Sign in
            </Link>
            <Link
              href={START}
              className="rounded-full bg-white px-4 py-2 font-semibold text-ink transition hover:bg-lavender"
            >
              Get started
            </Link>
          </div>
        </nav>
      </header>

      {/* ---------------------------------------------------------------- hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-10 pb-16 md:grid-cols-[1.05fr_1fr] md:px-8 md:pt-20 md:pb-28">
        <div>
          <a
            href="#app"
            className={`${s.rise} inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] py-1.5 pr-3.5 pl-2 text-[13px] text-white/85 hover:border-white/25`}
          >
            <span className="flex items-center gap-1.5 rounded-full bg-agree/15 px-2 py-0.5 font-semibold text-agree">
              <span className="size-1.5 rounded-full bg-agree shadow-[0_0_8px_currentColor]" /> Live
            </span>
            On the web now · apps coming soon
          </a>
          <h1
            className={`${s.rise} ${s.gradientText} mt-5 text-[3.2rem] leading-[0.98] font-extrabold tracking-tight md:text-7xl`}
            style={{ "--delay": "0.08s" } as Style}
          >
            No clout.
            <br />
            Just ideas.
          </h1>
          <p
            className={`${s.rise} mt-5 max-w-lg text-lg text-muted md:text-xl`}
            style={{ "--delay": "0.16s" } as Style}
          >
            A living map of questions, perspectives and ideas. Follow topics, not people. Agree, disagree, and when
            it gets heated, settle it in a 1v1 debate.
          </p>
          <div
            className={`${s.rise} mt-7 flex flex-col gap-3 sm:flex-row sm:items-center`}
            style={{ "--delay": "0.24s" } as Style}
          >
            <Link
              href={START}
              className="group flex items-center justify-center gap-2 rounded-full bg-lavender px-7 py-4 text-lg font-semibold text-ink shadow-[0_0_40px_-6px_rgb(167_139_250/0.8)] transition hover:bg-white"
            >
              Get started, it&apos;s free
              <ArrowRight size={20} className="transition group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/demo"
              className="flex items-center justify-center gap-2.5 rounded-full border border-white/15 px-6 py-4 text-lg font-semibold hover:border-white/40 hover:bg-white/5"
            >
              <Play size={16} className="fill-current" />
              Watch the demo
            </Link>
          </div>
          <p className={`${s.rise} mt-4 text-sm text-faint`} style={{ "--delay": "0.32s" } as Style}>
            Takes under a minute. 18+ only. Already have an account?{" "}
            <Link href={SIGN_IN} className="font-semibold text-white/85 underline decoration-lavender underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>

        <HeroArt />
      </section>

      {/* ---------------------------------------------------------------- pillars */}
      <section className="mx-auto max-w-6xl px-5 py-12 md:px-8 md:py-20">
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">
          Social media made you perform. <span className="text-lavender">This lets you think.</span>
        </h2>
        <div className="mt-8 grid gap-3 md:mt-12 md:grid-cols-3 md:gap-4">
          <Pillar
            icon={<EyeOff size={20} />}
            color="#A78BFA"
            title="No follower counts"
            body="Nobody has a score. A thought rises because it's worth discussing, not because of who posted it."
          />
          <Pillar
            icon={<Compass size={20} />}
            color="#22D3EE"
            title="Follow topics, not people"
            body="Your map grows around what you're curious about, from Psychology to Premier League tactics."
          />
          <Pillar
            icon={<GitBranch size={20} />}
            color="#6EE7B7"
            title="Disagree well"
            body="Agree or disagree with ideas, not people. Conversations branch, so every side gets its say."
          />
        </div>
      </section>

      {/* ---------------------------------------------------------------- features */}
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <p className="pt-10 text-sm font-semibold tracking-[0.25em] text-lavender uppercase md:pt-16">What&apos;s inside</p>

        <Feature
          icon={<Layers size={18} />}
          color="#C4B5FD"
          kicker="For You"
          title="One thought at a time."
          body="Cards you can tilt, flick and throw. Throw one right if you're with it, left if you're not, then see how everyone else voted."
          src="/landing/for-you-ideas.jpg"
          alt="The For You feed filtered to Ideas: a tilted idea card with Good idea and Bad idea buttons"
        >
          <div className="mt-5 flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <span
                key={t.label}
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm"
              >
                <span className="size-2 rounded-full" style={{ background: t.color, boxShadow: `0 0 8px ${t.color}` }} />
                {t.label}
              </span>
            ))}
          </div>
          <p className="mt-3 text-sm text-faint">Each type has its own colour. Filter to just the ones you&apos;re in the mood for.</p>
        </Feature>

        <Feature
          flip
          icon={<Compass size={18} />}
          color="#22D3EE"
          kicker="The map"
          title="Get lost in thought."
          body="Every topic is a glowing territory. Tap one and it opens up while everything off your path fades to an outline, so you always know where you are."
          src="/landing/map-focus.jpg"
          alt="The map focused on Movies & Film, with other topics faded to outlines"
        >
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#F87171]/12 px-3.5 py-1.5 text-sm font-semibold text-[#FCA5A5]">
            <Film size={15} aria-hidden /> New territory: Movies &amp; Film
          </p>
        </Feature>

        <Feature
          icon={<Swords size={18} />}
          color="#FB923C"
          kicker="1v1 debates"
          title="Settle it."
          body="Pick a side and go head to head: opening, rebuttal, closing, two minutes a turn. An AI judge reads it blind, twice, and scores the arguments, not the people."
          src="/landing/debate.jpg"
          alt="A finished debate: the AI judge's verdict and scores for each side"
        >
          <ul className="mt-5 space-y-2.5 text-white/90">
            <Point color="#FB923C" icon={<Mic size={15} />}>
              Talk instead of type with the mic
            </Point>
            <Point color="#FB923C" icon={<Sparkles size={15} />}>
              An Elo rating that moves with every rated game
            </Point>
            <Point color="#FB923C" icon={<Swords size={15} />}>
              Warm up against the AI sparring partner first
            </Point>
          </ul>
        </Feature>

        <Feature
          flip
          icon={<Sparkles size={18} />}
          color="#A78BFA"
          kicker="Your profile"
          title="See how you think."
          body="Your thinking profile maps where you roam, what you keep coming back to, and whether you find common ground or push back. Only you can see it."
          src="/landing/profile.jpg"
          alt="The thinking profile: a constellation of topics and how often you agree"
        />

        <Feature
          icon={<Share2 size={18} />}
          color="#F472B6"
          kicker="Share posters"
          title="Share a thought, not a selfie."
          body="One tap turns any thought into a poster for your story, with how people voted and the best reply."
          src="/landing/poster.jpg"
          alt="A share poster: an idea about phone timers with its vote split and top reply"
          poster
        />

        <Feature
          flip
          icon={<Users size={18} />}
          color="#F472B6"
          kicker="Community bubbles"
          title="Bring your people."
          body="Start a bubble for your running club, your course or your group chat. It sits on the map in its own colour, and anyone curious can wander in."
          art={<BubbleArt />}
        >
          <Link
            href="/bubbles"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#F472B6] px-5 py-3 font-semibold text-ink transition hover:bg-white"
          >
            <Users size={17} /> Start a bubble
          </Link>
        </Feature>
      </div>

      {/* ---------------------------------------------------------------- app coming soon */}
      <section id="app" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 md:px-8 md:py-24">
        <div className="relative overflow-hidden rounded-[2.25rem] border border-white/10 bg-white/[0.03] px-6 py-10 text-center md:px-14 md:py-16">
          <div className="pointer-events-none absolute -top-28 left-1/2 size-80 -translate-x-1/2 rounded-full bg-lavender/25 blur-3xl" />
          <div className="relative">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-lavender/15 text-lavender shadow-[0_0_40px_-6px_rgb(167_139_250/0.8)]">
              <Smartphone size={26} />
            </span>
            <p className="mt-5 text-sm font-semibold tracking-[0.25em] text-lavender uppercase">Coming soon</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-5xl">The app is on its way.</h2>
            <p className="mx-auto mt-4 max-w-md text-lg text-muted">
              thoughts? is coming to iPhone and Android. Leave your email and we&apos;ll tell you the day it lands.
            </p>
            <div className="mt-7">
              <AppNotify />
            </div>
            <div className="mx-auto mt-8 flex max-w-md items-start gap-3 rounded-2xl bg-white/[0.04] p-4 text-left text-sm text-muted">
              <BellRing size={18} className="mt-0.5 shrink-0 text-lavender" aria-hidden />
              <p>
                Don&apos;t want to wait? It already works in your browser. On iPhone, tap{" "}
                <span className="font-semibold text-white">Share</span> then{" "}
                <span className="font-semibold text-white">Add to Home Screen</span> and it opens like an app.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- final call */}
      <section className="mx-auto max-w-6xl px-5 pb-20 text-center md:px-8 md:pb-28">
        <h2 className="text-4xl font-extrabold tracking-tight md:text-6xl">
          What do <span className="text-lavender">you</span> think?
        </h2>
        <p className="mx-auto mt-4 max-w-md text-lg text-muted">The conversation&apos;s already going. Jump in.</p>
        <Link
          href={START}
          className="group mx-auto mt-8 flex w-full max-w-sm items-center justify-center gap-2 rounded-full bg-lavender px-7 py-4 text-lg font-semibold text-ink shadow-[0_0_40px_-6px_rgb(167_139_250/0.8)] transition hover:bg-white sm:w-auto sm:inline-flex"
        >
          Get started, it&apos;s free
          <ArrowRight size={20} className="transition group-hover:translate-x-0.5" />
        </Link>
      </section>

      {/* ---------------------------------------------------------------- footer */}
      <footer className="border-t border-white/5 px-5 pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] md:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <LogoMark className="text-xl" />
            <p className="mt-1 text-sm text-faint">Get lost in thought. 18+ only.</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            <Link href={START} className="hover:text-white">
              Get started
            </Link>
            <Link href={SIGN_IN} className="hover:text-white">
              Sign in
            </Link>
            <Link href="/demo" className="hover:text-white">
              Demo
            </Link>
            <a href="#app" className="hover:text-white">
              App
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Pillar({ icon, color, title, body }: { icon: React.ReactNode; color: string; title: string; body: string }) {
  return (
    <div className="flex gap-4 rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-5 md:block md:p-7">
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-full"
        style={{ background: `${color}26`, color, boxShadow: `0 0 30px -6px ${color}` }}
      >
        {icon}
      </span>
      <div>
        <h3 className="text-lg font-bold md:mt-5 md:text-xl">{title}</h3>
        <p className="mt-1 text-muted md:mt-2">{body}</p>
      </div>
    </div>
  );
}

/** A feature row: words, then a phone (side by side on wider screens, alternating). */
function Feature(props: {
  icon: React.ReactNode;
  color: string;
  kicker: string;
  title: string;
  body: string;
  src?: string;
  alt?: string;
  /** a share poster: shown as a tilted card rather than in a phone */
  poster?: boolean;
  art?: React.ReactNode;
  flip?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section className="grid items-center gap-9 border-b border-white/5 py-14 last:border-0 md:grid-cols-2 md:gap-16 md:py-24">
      <div className={props.flip ? "md:order-2" : ""}>
        <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: props.color }}>
          <span
            className="flex size-8 items-center justify-center rounded-full"
            style={{ background: `${props.color}22`, boxShadow: `0 0 24px -6px ${props.color}` }}
          >
            {props.icon}
          </span>
          {props.kicker}
        </p>
        <h3 className="mt-4 text-3xl font-bold tracking-tight md:text-5xl">{props.title}</h3>
        <p className="mt-4 max-w-md text-lg text-muted">{props.body}</p>
        {props.children}
      </div>
      <div className={`relative flex justify-center ${props.flip ? "md:order-1" : ""}`}>
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 size-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: `${props.color}2e` }}
        />
        {props.art ??
          (props.poster ? (
            <div className="relative w-[230px] rotate-[-4deg] overflow-hidden rounded-[1.5rem] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9),0_0_0_1px_rgb(255_255_255/0.1)] md:w-[270px]">
              <Image src={props.src!} alt={props.alt!} width={720} height={1280} className="h-auto w-full" />
            </div>
          ) : (
            <div className={`${s.phone} relative w-[240px] md:w-[280px]`}>
              <div>
                <Image src={props.src!} alt={props.alt!} width={780} height={1688} className="h-auto w-full" />
              </div>
            </div>
          ))}
      </div>
    </section>
  );
}

function Point({ color, icon, children }: { color: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full" style={{ background: `${color}1f`, color }}>
        {icon}
      </span>
      {children}
    </li>
  );
}

/** The hero: the For You feed in a phone, with topic bubbles drifting around it. */
function HeroArt() {
  return (
    <div className="relative mx-auto h-[520px] w-full max-w-[460px] md:h-[600px]">
      <span className={`${s.bubble} top-[4%] left-[0%] size-20 text-sm md:size-28`} style={tint("#34D399", "#047857", "-2s")}>
        Life
      </span>
      <span className={`${s.bubble} top-[0%] right-[2%] size-[72px] text-xs md:size-20 md:text-sm`} style={tint("#FBBF24", "#B45309", "-5s")}>
        Music
      </span>
      <span className={`${s.bubble} bottom-[18%] left-[-2%] size-20 text-sm md:size-[88px]`} style={tint("#F87171", "#B91C1C", "-3s")}>
        Film
      </span>
      <span className={`${s.bubble} right-[-2%] bottom-[10%] size-[84px] text-sm md:size-24`} style={tint("#60A5FA", "#1D4ED8", "-7s")}>
        Science
      </span>
      <span className={`${s.bubble} top-[40%] right-[-3%] size-14 text-xs md:size-16`} style={tint("#2DD4BF", "#0F766E", "-1s")}>
        Sport
      </span>
      <div className={`${s.phone} absolute top-1/2 left-1/2 w-[236px] -translate-x-1/2 -translate-y-1/2 md:w-[270px]`}>
        <div>
          <Image
            src="/landing/for-you.jpg"
            alt="The For You feed: one thought at a time, agree or disagree"
            width={780}
            height={1688}
            priority
            className="h-auto w-full"
          />
        </div>
      </div>
      <span
        className={`${s.glass} bottom-[0%] left-[8%] h-[72px] w-44 px-4 text-xs md:left-[4%]`}
        style={tint("#7DD3FC", "#0369A1", "-4s")}
      >
        Are films getting worse, or are we?
      </span>
    </div>
  );
}

/** An example community bubble with thoughts around it. */
function BubbleArt() {
  const pink = tint("#F472B6", "#BE185D");
  return (
    <div className="relative mx-auto h-[340px] w-full max-w-[400px]" aria-hidden="true">
      <span className={s.link} style={{ ...pink, left: "50%", top: "50%", width: 140, transform: "rotate(-140deg)" }} />
      <span className={s.link} style={{ ...pink, left: "50%", top: "50%", width: 140, transform: "rotate(-35deg)" }} />
      <span className={s.link} style={{ ...pink, left: "50%", top: "50%", width: 130, transform: "rotate(150deg)" }} />
      <span className={s.link} style={{ ...pink, left: "50%", top: "50%", width: 140, transform: "rotate(30deg)" }} />
      <span
        className={`${s.bubble} top-1/2 left-1/2 size-36 -translate-x-1/2 -translate-y-1/2 flex-col px-4 text-lg`}
        style={{ ...tint("#F472B6", "#BE185D"), animation: "none" }}
      >
        Riverside
        <br />
        Runners
        <span className="mt-1 text-[11px] font-medium opacity-80">your bubble</span>
      </span>
      <span className={`${s.glass} top-[2%] left-[0%] h-[76px] w-36 px-3 text-xs`} style={tint("#7DD3FC", "#0369A1", "-1s")}>
        Best route for a first 10k?
      </span>
      <span className={`${s.glass} top-[4%] right-[0%] h-[76px] w-36 px-3 text-xs`} style={tint("#C4B5FD", "#6D28D9", "-6s")}>
        Rest days matter more than mileage
      </span>
      <span className={`${s.glass} bottom-[4%] left-[2%] h-[76px] w-36 px-3 text-xs`} style={tint("#FBBF24", "#B45309", "-3s")}>
        Idea: a Sunday social run
      </span>
      <span className={`${s.glass} right-[0%] bottom-[2%] h-[76px] w-36 px-3 text-xs`} style={tint("#C4B5FD", "#6D28D9", "-8s")}>
        Music while running ruins pacing
      </span>
    </div>
  );
}
