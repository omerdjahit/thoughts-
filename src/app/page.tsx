import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Compass, EyeOff, GitBranch, Layers, Play, Sparkles, Users } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { Waitlist } from "@/components/landing/Waitlist";
import { BubbleCta } from "@/components/landing/BubbleCta";
import { StandaloneRedirect } from "@/components/landing/StandaloneRedirect";
import s from "@/components/landing/landing.module.css";

export const metadata: Metadata = {
  title: "thoughts? · No clout. Just ideas.",
  description:
    "A living map of questions, perspectives and ideas. Follow topics, not people. No follower counts, no influencers. Join the waitlist.",
  openGraph: {
    title: "thoughts? · No clout. Just ideas.",
    description: "A living map of questions, perspectives and ideas. Follow topics, not people.",
    images: [{ url: "/brand/og.jpg", width: 1200, height: 630, alt: "thoughts? No clout. Just ideas." }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "thoughts? · No clout. Just ideas.",
    description: "A living map of questions, perspectives and ideas. Follow topics, not people.",
    images: ["/brand/og.jpg"],
  },
};

type Style = React.CSSProperties & Record<`--${string}`, string>;

const tint = (c: string, d: string, delay = "0s"): Style => ({ "--c": c, "--d": d, "--delay": delay });

export default function Landing() {
  return (
    <div className={`${s.page} min-h-full overflow-x-hidden text-white`}>
      <StandaloneRedirect />

      {/* ---------------------------------------------------------------- nav */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-ink/70 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 md:px-8">
          <LogoMark className="text-2xl" />
          <div className="flex items-center gap-2 text-sm">
            <a href="#waitlist" className="hidden rounded-full px-4 py-2 text-muted hover:text-white sm:block">
              Join the waitlist
            </a>
            <Link
              href="/explore"
              className="rounded-full bg-white px-4 py-2 font-semibold text-ink transition hover:bg-lavender"
            >
              Try it
            </Link>
          </div>
        </nav>
      </header>

      {/* ---------------------------------------------------------------- hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-12 pb-20 md:grid-cols-[1.05fr_1fr] md:px-8 md:pt-20 md:pb-28">
        <div>
          <p className={`${s.rise} text-sm font-semibold tracking-[0.25em] text-lavender uppercase`}>
            Ideas over identities
          </p>
          <h1
            className={`${s.rise} ${s.gradientText} mt-4 text-[3.2rem] leading-[0.98] font-extrabold tracking-tight md:text-7xl`}
            style={{ "--delay": "0.08s" } as Style}
          >
            No clout.
            <br />
            Just ideas.
          </h1>
          <p
            className={`${s.rise} mt-6 max-w-lg text-lg text-muted md:text-xl`}
            style={{ "--delay": "0.16s" } as Style}
          >
            thoughts? is a living map of questions, perspectives and ideas. Wander it, weigh in, and follow
            topics, not people. No follower counts. No influencers. Just the conversation.
          </p>
          <div
            className={`${s.rise} mt-8 flex flex-col gap-3 sm:flex-row sm:items-center`}
            style={{ "--delay": "0.24s" } as Style}
          >
            <Link
              href="/explore"
              className="group flex items-center justify-center gap-2 rounded-full bg-lavender px-7 py-4 text-lg font-semibold text-ink shadow-[0_0_40px_-6px_rgb(167_139_250/0.8)] transition hover:bg-white"
            >
              Try it now
              <ArrowRight size={20} className="transition group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#waitlist"
              className="flex items-center justify-center rounded-full border border-white/15 px-7 py-4 text-lg font-semibold hover:border-white/40 hover:bg-white/5"
            >
              Join the waitlist
            </a>
          </div>
          <Link
            href="/demo"
            className={`${s.rise} mt-6 inline-flex items-center gap-2 text-muted hover:text-white`}
            style={{ "--delay": "0.32s" } as Style}
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-white/10">
              <Play size={14} className="ml-0.5 fill-current" />
            </span>
            Watch the 30-second demo
          </Link>
        </div>

        <HeroArt />
      </section>

      {/* ---------------------------------------------------------------- pillars */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">
          Social media made you perform. <span className="text-lavender">This lets you think.</span>
        </h2>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <Pillar
            icon={<EyeOff size={22} />}
            color="#A78BFA"
            title="No follower counts"
            body="Nobody has a score. A thought rises because people find it worth discussing, not because of who posted it."
          />
          <Pillar
            icon={<Compass size={22} />}
            color="#22D3EE"
            title="Follow topics, not people"
            body="Your map grows around what you're curious about, from Psychology to Premier League tactics, at any depth."
          />
          <Pillar
            icon={<GitBranch size={22} />}
            color="#6EE7B7"
            title="Disagree well"
            body="Agree or disagree with ideas, not with people. Conversations branch, so every side of a question gets its say."
          />
        </div>
      </section>

      {/* ---------------------------------------------------------------- how it works */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="text-sm font-semibold tracking-[0.25em] text-lavender uppercase">How it works</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight md:text-5xl">Get lost in thought.</h2>
        <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-6">
          <Step
            n={1}
            icon={<Compass size={18} />}
            title="Explore the map"
            body="Every topic is a glowing territory. Pinch to zoom from big subjects down to single thoughts. Tap to go deeper."
            src="/landing/map.jpg"
            alt="The thoughts? World Map: glowing topic bubbles"
          />
          <Step
            n={2}
            icon={<Layers size={18} />}
            title="One thought at a time"
            body="For You serves one question, perspective or idea at a time, with a daily question everyone answers."
            src="/landing/for-you.jpg"
            alt="The For You feed showing one thought"
          />
          <Step
            n={3}
            icon={<GitBranch size={18} />}
            title="Weigh in"
            body="Reply, agree or disagree. Replies bloom out of a thought on the map, so you can see a debate take shape."
            src="/landing/conversation.jpg"
            alt="A conversation with agree and disagree replies"
          />
        </div>
      </section>

      {/* ---------------------------------------------------------------- create your own bubble */}
      <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <div className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-7 md:p-14">
          <div className="pointer-events-none absolute -top-32 -right-32 size-96 rounded-full bg-[#F472B6]/20 blur-3xl" />
          <div className="relative grid items-center gap-10 md:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-[#F472B6]/15 px-3 py-1 text-sm font-semibold text-[#F9A8D4]">
                <Sparkles size={14} /> Coming soon · For communities
              </span>
              <h2 className="mt-5 text-3xl font-bold tracking-tight md:text-5xl">Create your own bubble.</h2>
              <p className="mt-5 text-lg text-muted">
                Your running club, your fandom, your course, your city. Grow a bubble on the map where your people
                ask questions, share perspectives and build ideas together, and where anyone curious can wander in.
              </p>
              <ul className="mt-6 space-y-3 text-white/90">
                <BubblePoint>Your own space on the map, in your colours</BubblePoint>
                <BubblePoint>Your community posts, replies and debates inside it</BubblePoint>
                <BubblePoint>Ideas are judged on merit, so new members get heard too</BubblePoint>
              </ul>
              <BubbleCta className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#F472B6] px-6 py-3.5 font-semibold text-ink transition hover:bg-white">
                <Users size={18} /> Reserve a bubble for your community
              </BubbleCta>
            </div>
            <BubbleArt />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- waitlist */}
      <section id="waitlist" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 text-center md:px-8 md:py-24">
        <p className="text-sm font-semibold tracking-[0.25em] text-lavender uppercase">Early access</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight md:text-5xl">Get in early.</h2>
        <p className="mx-auto mt-4 mb-10 max-w-lg text-lg text-muted">
          Join the waitlist for early access. Then move up the queue by inviting friends.
        </p>
        <Waitlist />
        <p className="mt-8 text-muted">
          Can&apos;t wait?{" "}
          <Link href="/explore" className="font-semibold text-white underline decoration-lavender underline-offset-4">
            Try the preview now
          </Link>
        </p>
      </section>

      {/* ---------------------------------------------------------------- footer */}
      <footer className="border-t border-white/5 px-5 pt-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] md:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <LogoMark className="text-xl" />
            <p className="mt-1 text-sm text-faint">Get lost in thought. 18+ only.</p>
          </div>
          <div className="flex gap-5 text-sm text-muted">
            <Link href="/explore" className="hover:text-white">
              Try it
            </Link>
            <Link href="/demo" className="hover:text-white">
              Demo
            </Link>
            <a href="#waitlist" className="hover:text-white">
              Waitlist
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Pillar({ icon, color, title, body }: { icon: React.ReactNode; color: string; title: string; body: string }) {
  return (
    <div className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-7">
      <span
        className="flex size-11 items-center justify-center rounded-full"
        style={{ background: `${color}26`, color, boxShadow: `0 0 30px -6px ${color}` }}
      >
        {icon}
      </span>
      <h3 className="mt-5 text-xl font-bold">{title}</h3>
      <p className="mt-2 text-muted">{body}</p>
    </div>
  );
}

function Step(props: { n: number; icon: React.ReactNode; title: string; body: string; src: string; alt: string }) {
  return (
    <div className="flex flex-col items-center text-center">
      <div className={`${s.phone} w-[230px]`}>
        <div>
          <Image src={props.src} alt={props.alt} width={390} height={844} className="h-auto w-full" />
        </div>
      </div>
      <p className="mt-7 flex items-center gap-2 text-sm font-semibold text-lavender">
        <span className="flex size-6 items-center justify-center rounded-full bg-lavender/15">{props.n}</span>
        {props.icon}
      </p>
      <h3 className="mt-2 text-xl font-bold">{props.title}</h3>
      <p className="mt-2 max-w-xs text-muted">{props.body}</p>
    </div>
  );
}

function BubblePoint({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-2 size-2 shrink-0 rounded-full bg-[#F472B6] shadow-[0_0_10px_#F472B6]" />
      {children}
    </li>
  );
}

/** The hero: the real map in a phone, with topic bubbles drifting around it. */
function HeroArt() {
  return (
    <div className="relative mx-auto h-[540px] w-full max-w-[460px] md:h-[600px]">
      <span className={`${s.bubble} top-[6%] left-[0%] size-24 text-sm md:size-28`} style={tint("#34D399", "#047857", "-2s")}>
        Life
      </span>
      <span className={`${s.bubble} top-[2%] right-[2%] size-20 text-sm`} style={tint("#FBBF24", "#B45309", "-5s")}>
        Music
      </span>
      <span className={`${s.bubble} bottom-[16%] left-[-2%] size-[88px] text-sm`} style={tint("#2DD4BF", "#0F766E", "-3s")}>
        Sport
      </span>
      <span className={`${s.bubble} right-[-2%] bottom-[8%] size-24 text-sm`} style={tint("#60A5FA", "#1D4ED8", "-7s")}>
        Science
      </span>
      <span className={`${s.bubble} top-[44%] right-[-4%] size-16 text-xs`} style={tint("#FB923C", "#C2410C", "-1s")}>
        Food
      </span>
      <div className={`${s.phone} absolute top-1/2 left-1/2 w-[250px] -translate-x-1/2 -translate-y-1/2 md:w-[270px]`}>
        <div>
          <Image
            src="/landing/map.jpg"
            alt="The thoughts? map: glowing topic bubbles to explore"
            width={390}
            height={844}
            priority
            className="h-auto w-full"
          />
        </div>
      </div>
      <span
        className={`${s.glass} bottom-[1%] left-[12%] h-20 w-44 px-4 text-xs md:left-[6%]`}
        style={tint("#A78BFA", "#5B21B6", "-4s")}
      >
        Is happiness a skill you can practise?
      </span>
    </div>
  );
}

/** An example community bubble with thoughts around it. */
function BubbleArt() {
  const pink = tint("#F472B6", "#BE185D");
  return (
    <div className="relative mx-auto h-[360px] w-full max-w-[420px]" aria-hidden="true">
      <span className={s.link} style={{ ...pink, left: "50%", top: "50%", width: 150, transform: "rotate(-140deg)" }} />
      <span className={s.link} style={{ ...pink, left: "50%", top: "50%", width: 150, transform: "rotate(-35deg)" }} />
      <span className={s.link} style={{ ...pink, left: "50%", top: "50%", width: 140, transform: "rotate(150deg)" }} />
      <span className={s.link} style={{ ...pink, left: "50%", top: "50%", width: 150, transform: "rotate(30deg)" }} />
      <span
        className={`${s.bubble} top-1/2 left-1/2 size-40 -translate-x-1/2 -translate-y-1/2 flex-col px-4 text-lg`}
        style={{ ...tint("#F472B6", "#BE185D"), animation: "none" }}
      >
        Riverside
        <br />
        Runners
        <span className="mt-1 text-[11px] font-medium opacity-80">your bubble</span>
      </span>
      <span className={`${s.glass} top-[2%] left-[0%] h-[84px] w-40 px-4 text-xs`} style={tint("#7DD3FC", "#0369A1", "-1s")}>
        Best route for a first 10k?
      </span>
      <span className={`${s.glass} top-[4%] right-[0%] h-[84px] w-40 px-4 text-xs`} style={tint("#C4B5FD", "#6D28D9", "-6s")}>
        Rest days matter more than mileage
      </span>
      <span className={`${s.glass} bottom-[4%] left-[2%] h-[84px] w-40 px-4 text-xs`} style={tint("#FBBF24", "#B45309", "-3s")}>
        Idea: a Sunday social run for beginners
      </span>
      <span className={`${s.glass} right-[0%] bottom-[2%] h-[84px] w-40 px-4 text-xs`} style={tint("#C4B5FD", "#6D28D9", "-8s")}>
        Music while running ruins your pacing
      </span>
    </div>
  );
}
