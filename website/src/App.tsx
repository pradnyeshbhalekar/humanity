import type { ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'

import { Icon } from './components/icons'
import { Logo } from './components/logo'
import { Splash } from './components/splash'
import { counselorFeatures, faq, features, helplines, installSteps, privacy, severities, steps } from './content'
import { absoluteApkUrl, apkMeta, site } from './site'

const YEAR = new Date().getFullYear()

const NAV = [
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#counselors', label: 'Counselors' },
  { href: '#helplines', label: 'Helplines' },
  { href: '#faq', label: 'FAQ' },
]

// ---------- Building blocks ----------

function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-6 ${className}`}>{children}</div>
}

const BUTTON = {
  primary: 'bg-sage-950 text-sage-50 hover:bg-sage-800',
  secondary: 'border border-sage-950/25 text-sage-950 hover:border-sage-950 hover:bg-sage-950/5',
  light: 'bg-sage text-sage-950 hover:bg-sage-200',
}

function ButtonLink({
  href,
  children,
  variant = 'primary',
  download,
}: {
  href: string
  children: ReactNode
  variant?: keyof typeof BUTTON
  download?: boolean
}) {
  return (
    <a
      href={href}
      download={download || undefined}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-medium transition-colors ${BUTTON[variant]}`}
    >
      {children}
    </a>
  )
}

function DownloadButton({ variant = 'primary' }: { variant?: keyof typeof BUTTON }) {
  return (
    <ButtonLink href={site.apk.url} variant={variant} download>
      <Icon name="download" className="size-[18px]" strokeWidth={2} />
      Download APK
    </ButtonLink>
  )
}

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="group inline-flex h-12 items-center gap-1.5 px-3 text-[15px] font-medium text-sage-950"
    >
      {children}
      <Icon name="arrow" className="size-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
    </a>
  )
}

function Eyebrow({ children, className = 'text-sage-700' }: { children: ReactNode; className?: string }) {
  return <p className={`text-xs font-semibold uppercase tracking-[0.18em] ${className}`}>{children}</p>
}

function SectionTitle({ eyebrow, title, intro }: { eyebrow: string; title: ReactNode; intro?: ReactNode }) {
  return (
    <div className="max-w-2xl">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-4 text-3xl font-bold tracking-[-0.025em] md:text-[2.75rem] md:leading-[1.08]">{title}</h2>
      {intro ? <p className="mt-4 text-lg leading-relaxed text-sage-800">{intro}</p> : null}
    </div>
  )
}

function Section({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <section id={id} className="border-t border-sage-950/15 py-24 md:py-32">
      <Container>{children}</Container>
    </section>
  )
}

// ---------- Sections ----------

function Header() {
  return (
    <header className="sticky top-0 z-10 bg-sage">
      <Container className="flex h-20 items-center justify-between">
        <a href="#top" aria-label="Positive Campus, back to top" className="text-sage-950">
          <Logo size={13} />
        </a>
        <nav aria-label="Main" className="flex items-center gap-8">
          <ul className="hidden items-center gap-7 lg:flex">
            {NAV.map((item) => (
              <li key={item.href}>
                <a href={item.href} className="text-sm text-sage-800 transition-colors hover:text-sage-950">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <a
            href="#download"
            className="inline-flex items-center gap-1.5 rounded-full bg-sage-950 px-4 py-2 text-sm font-medium text-sage-50 transition-colors hover:bg-sage-800"
          >
            <Icon name="download" className="size-4" strokeWidth={2} />
            Download
          </a>
        </nav>
      </Container>
    </header>
  )
}

function Hero() {
  return (
    <section id="top" className="pb-24 pt-16 md:pb-32 md:pt-24">
      <Container className="flex flex-col items-center text-center motion-safe:animate-fade-up">
        <h1 className="max-w-4xl text-5xl font-bold leading-[1.02] tracking-[-0.035em] md:text-[5.25rem]">
          How do you feel about the future?
        </h1>
        <p className="mt-7 max-w-2xl text-lg leading-relaxed text-sage-800 md:text-xl">
          A short, private check-in based on the Beck Hopelessness Scale. If you need it, Positive Campus
          helps you talk to a counselor on your campus or near you.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
          <DownloadButton />
          <TextLink href={site.web.assessment}>Try it on the web</TextLink>
        </div>
        <p className="mt-5 text-sm text-sage-700">{apkMeta()}</p>

        <ul className="mt-16 grid w-full max-w-3xl grid-cols-3 divide-x divide-sage-950/15 border-y border-sage-950/15">
          {[
            ['20', 'true-or-false statements'],
            ['3 min', 'to finish'],
            ['24x7', 'helplines, free'],
          ].map(([value, label]) => (
            <li key={label} className="px-3 py-6">
              <p className="text-2xl font-bold tracking-tight md:text-3xl">{value}</p>
              <p className="mt-1 text-xs text-sage-800 md:text-sm">{label}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

function Features() {
  return (
    <Section id="features">
      <SectionTitle
        eyebrow="Features"
        title="Made for the weeks that feel heavy."
        intro="A quick, honest check-in, then a real person to talk to if you need one. Nothing more to learn."
      />
      <ul className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <li key={f.title} className="rounded-3xl bg-sage-50 p-7">
            <span className="flex size-11 items-center justify-center rounded-full bg-sage-950 text-sage-50">
              <Icon name={f.icon} />
            </span>
            <h3 className="mt-6 text-lg font-semibold tracking-[-0.01em]">{f.title}</h3>
            <p className="mt-2 leading-relaxed text-sage-800">{f.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function HowItWorks() {
  return (
    <Section id="how">
      <SectionTitle eyebrow="How it works" title="Twenty statements, one honest answer each." />
      <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
        {steps.map((step, i) => (
          <li key={step.title} className="border-t border-sage-950/20 pt-6">
            <span className="text-sm font-medium tabular-nums text-sage-700">0{i + 1}</span>
            <h3 className="mt-3 text-xl font-semibold tracking-[-0.01em]">{step.title}</h3>
            <p className="mt-2 leading-relaxed text-sage-800">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-20 rounded-3xl bg-sage-50 p-7 md:p-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold">What your score means</h3>
          <p className="text-sm text-sage-700">Score out of 20</p>
        </div>
        <div
          className="mt-8 grid gap-1.5"
          style={{ gridTemplateColumns: severities.map((s) => `${s.span}fr`).join(' ') }}
        >
          <div className="col-span-2" />
          <p className="col-span-2 mb-2 flex items-center gap-2 text-sm font-medium">
            <span aria-hidden="true" className="h-px flex-1 bg-sage-950/30" />
            Booking opens here
            <span aria-hidden="true" className="h-px flex-1 bg-sage-950/30" />
          </p>
          {severities.map((s, i) => (
            <div key={s.label}>
              <div className={`h-2.5 rounded-full ${['bg-sage-200', 'bg-sage-400', 'bg-sage-700', 'bg-sage-950'][i]}`} />
              <p className="mt-3 text-sm font-medium">{s.label}</p>
              <p className="text-sm tabular-nums text-sage-700">{s.range}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 max-w-2xl text-sm leading-relaxed text-sage-800">
          The Beck Hopelessness Scale is a screening tool, not a diagnosis. Whatever your score, the helplines
          below are free to call.
        </p>
      </div>
    </Section>
  )
}

function Privacy() {
  return (
    <Section id="privacy">
      <div className="grid gap-12 md:grid-cols-[1fr_1.5fr] md:gap-16">
        <SectionTitle
          eyebrow="Privacy"
          title="Private by default."
          intro="How you’re feeling is yours. You decide when anything leaves your phone, and who sees it."
        />
        <ul className="divide-y divide-sage-950/15 self-start border-y border-sage-950/15">
          {privacy.map((item) => (
            <li key={item.title} className="grid gap-1 py-6 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <h3 className="font-semibold">{item.title}</h3>
              <p className="leading-relaxed text-sage-800">{item.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  )
}

function Download() {
  return (
    <Section id="download">
      <div className="rounded-[2rem] bg-sage-50 p-7 md:p-12">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <SectionTitle
              eyebrow="Download"
              title="Get Positive Campus on your phone."
              intro="It isn’t on the Play Store yet. Download the APK in Chrome and install it like any other app."
            />
            <div className="mt-8 flex flex-wrap items-center gap-2">
              <DownloadButton />
              {site.playStore ? (
                <ButtonLink href={site.playStore} variant="secondary">
                  Google Play
                </ButtonLink>
              ) : null}
              {site.appStore ? (
                <ButtonLink href={site.appStore} variant="secondary">
                  App Store
                </ButtonLink>
              ) : null}
            </div>
            <p className="mt-4 text-sm text-sage-700">{apkMeta({ updated: true })}</p>

            <div className="mt-10 flex items-center gap-5 border-t border-sage-950/10 pt-8">
              <div className="shrink-0 rounded-2xl border border-sage-950/10 bg-white p-2.5">
                <QRCodeSVG
                  value={absoluteApkUrl()}
                  size={104}
                  level="M"
                  fgColor="#1c251b"
                  bgColor="#ffffff"
                  title="QR code to download the Positive Campus APK"
                />
              </div>
              <p className="text-sm leading-relaxed text-sage-800">
                <span className="font-medium text-sage-950">On a laptop?</span> Scan this with your phone to
                download it there.
                <br />
                <span className="font-medium text-sage-950">On an iPhone?</span>{' '}
                <a href={site.web.home} className="underline underline-offset-4 hover:text-sage-950">
                  Use the web app
                </a>
                .
              </p>
            </div>
          </div>

          <div className="lg:pt-2">
            <p className="text-sm font-medium text-sage-700">Installing from Chrome</p>
            <ol className="mt-5 space-y-3">
              {installSteps.map((step, i) => (
                <li key={step} className="flex gap-4 rounded-2xl bg-sage-100 p-4">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sage-950 text-xs font-semibold tabular-nums text-sage-50">
                    {i + 1}
                  </span>
                  <p className="leading-relaxed">{step}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </Section>
  )
}

function Counselors() {
  return (
    <section id="counselors" className="pb-24 md:pb-32">
      <Container>
        <div className="rounded-[2rem] bg-sage-950 px-7 py-12 text-sage-50 md:px-14 md:py-16">
          <div className="grid gap-12 md:grid-cols-2 md:gap-16">
            <div>
              <Eyebrow className="text-sage-400">For counselors</Eyebrow>
              <h2 className="mt-4 text-3xl font-bold tracking-[-0.025em] md:text-4xl">
                Meet the students who need you most.
              </h2>
              <p className="mt-4 leading-relaxed text-sage-300">
                Join as a campus or independent counselor. Students book you after their check-in, and
                Positive Campus handles the scheduling.
              </p>
              <div className="mt-8">
                <ButtonLink href={site.web.counselorSignUp} variant="light">
                  Join as a counselor
                  <Icon name="arrow" className="size-4" strokeWidth={2} />
                </ButtonLink>
              </div>
            </div>
            <ul className="space-y-5 self-center">
              {counselorFeatures.map((feature) => (
                <li key={feature} className="flex gap-4">
                  <svg
                    viewBox="0 0 20 20"
                    className="mt-0.5 size-5 shrink-0 text-sage-400"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4.5 10.5l3.5 3.5 7.5-8" />
                  </svg>
                  <span className="leading-relaxed text-sage-100">{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  )
}

function Helplines() {
  return (
    <Section id="helplines">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionTitle
          eyebrow="Helplines"
          title="Need to talk right now?"
          intro="Free, confidential helplines across India. You don’t need to take the check-in first."
        />
        <a
          href="tel:112"
          className="inline-flex items-center gap-3 rounded-full border border-sage-950 px-5 py-3 text-sm font-medium transition-colors hover:bg-sage-950 hover:text-sage-50"
        >
          In immediate danger? Call 112
        </a>
      </div>
      <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {helplines.map((h) => (
          <li key={h.name} className="rounded-2xl bg-sage-50 p-6">
            <h3 className="font-semibold">{h.name}</h3>
            {h.note ? <p className="mt-0.5 text-sm text-sage-700">{h.note}</p> : null}
            <div className="mt-4 flex flex-col items-start gap-1">
              {h.numbers.map((n) => (
                <a
                  key={n.tel}
                  href={`tel:${n.tel}`}
                  className="text-lg font-medium tabular-nums underline decoration-sage-950/25 underline-offset-4 transition-colors hover:decoration-sage-950"
                >
                  {n.display}
                </a>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Faq() {
  return (
    <Section id="faq">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-4 text-3xl font-bold tracking-[-0.025em] md:text-[2.75rem]">You might be wondering.</h2>
        </div>
        <div className="mt-12 space-y-3">
          {faq.map((item) => (
            <details key={item.q} className="group rounded-2xl bg-sage-50 px-6 open:pb-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <Icon
                  name="plus"
                  className="size-5 shrink-0 text-sage-700 transition-transform group-open:rotate-45"
                />
              </summary>
              <p className="-mt-1 pb-5 leading-relaxed text-sage-800">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  )
}

function Footer() {
  const social = [
    site.contactEmail && { href: `mailto:${site.contactEmail}`, label: 'Email' },
    site.instagram && { href: site.instagram, label: 'Instagram' },
    site.linkedin && { href: site.linkedin, label: 'LinkedIn' },
  ].filter(Boolean) as { href: string; label: string }[]

  return (
    <footer className="border-t border-sage-950/15">
      <div className="flex justify-center pb-16 pt-24 text-sage-950">
        <Logo size={40} />
      </div>
      <Container className="flex flex-col gap-6 border-t border-sage-950/15 py-10 text-sm text-sage-800 md:flex-row md:items-center md:justify-between">
        <span>Positive Campus</span>
        <p className="max-w-md leading-relaxed">
          A screening tool, not a diagnosis. If you or someone else is in immediate danger, call{' '}
          <a href="tel:112" className="font-medium text-sage-950 underline underline-offset-4">
            112
          </a>
          .
        </p>
        <div className="flex flex-wrap items-center gap-5">
          {social.map((s) => (
            <a key={s.label} href={s.href} className="hover:text-sage-950">
              {s.label}
            </a>
          ))}
          <span>© {YEAR} Positive Campus</span>
        </div>
      </Container>
    </footer>
  )
}

export default function App() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-20 focus:rounded-full focus:bg-sage-950 focus:px-4 focus:py-2 focus:text-sage-50"
      >
        Skip to content
      </a>
      <Splash />
      <Header />
      <main id="main">
        <Hero />
        <Features />
        <HowItWorks />
        <Privacy />
        <Download />
        <Counselors />
        <Helplines />
        <Faq />
      </main>
      <Footer />
    </>
  )
}
