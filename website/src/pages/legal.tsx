import type { ReactNode } from 'react'

import { Container, Footer, Header, SkipLink } from '../components/layout'
import { site } from '../site'

const UPDATED = '20 December 2026'

function H2({ children }: { children: ReactNode }) {
  return <h2 className="mt-12 text-xl font-bold tracking-[-0.01em]">{children}</h2>
}
function P({ children }: { children: ReactNode }) {
  return <p className="mt-4 leading-relaxed text-sage-900">{children}</p>
}
function UL({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-sage-900 marker:text-sage-600">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  )
}
function Mail() {
  return (
    <a href={`mailto:${site.contactEmail}`} className="font-medium underline underline-offset-4">
      {site.contactEmail}
    </a>
  )
}

function LegalPage({ title, summary, children }: { title: string; summary: ReactNode[]; children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <Header />
      <main id="main" className="pb-24 pt-12 md:pt-20">
        <Container className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-700">Legal</p>
          <h1 className="mt-4 text-4xl font-bold tracking-[-0.03em] md:text-5xl">{title}</h1>
          <p className="mt-3 text-sm text-sage-700">Last updated {UPDATED}</p>
          <div className="mt-10 rounded-3xl bg-sage-50 p-6 md:p-8">
            <p className="font-semibold">The short version</p>
            <UL items={summary} />
          </div>
          {children}
        </Container>
      </main>
      <Footer />
    </>
  )
}

export function PrivacyPolicy() {
  return (
    <LegalPage
      title="Privacy policy"
      summary={[
        'Before you sign in, your check-in answers stay on your device.',
        'We only get your name and email from Google. No passwords.',
        'A counselor sees your check-in only when you book a session with them.',
        'We don’t sell your data, show ads, or use analytics or tracking.',
        'You can ask us to delete your account and data at any time.',
      ]}
    >
      <H2>Who we are</H2>
      <P>
        Positive Campus is a mental-health check-in for college students in India, available at
        positivecampus.vercel.app, as a web app and as an Android app. This policy explains what we collect, why,
        and who can see it. Questions: <Mail />.
      </P>

      <H2>What we collect</H2>
      <UL
        items={[
          <>
            <strong>Check-in without an account.</strong> Your answers are scored on your device and kept there.
            They aren’t sent to us unless you sign in.
          </>,
          <>
            <strong>Your account.</strong> When you sign in with Google we receive your name, email address and a
            Google account ID. We never see your Google password.
          </>,
          <>
            <strong>Your profile.</strong> Students: college, degree, year of study and, if you add it, a phone
            number. Counselors: the professional profile you fill in (type, bio, qualifications, experience,
            languages, city, address, session types).
          </>,
          <>
            <strong>Check-ins.</strong> When you’re signed in: your answer to each statement, your score, the result
            and the date.
          </>,
          <>
            <strong>Bookings.</strong> The counselor, time, online or in person, your note, the counselor’s message,
            the meeting link or location, and the status of the session.
          </>,
          <>
            <strong>Counselors’ Google Calendar access.</strong> If a counselor connects Google Calendar, we store an
            access token, encrypted, and use it only to add, change or remove booked sessions in their calendar.
          </>,
          <>
            <strong>Technical data.</strong> Our hosting providers keep standard logs, such as IP addresses and
            request times, to run and protect the service. Sign-in uses a short-lived security cookie. The app
            checks for updates, which shares basic details like the app version and platform.
          </>,
        ]}
      />

      <H2>How we use it</H2>
      <UL
        items={[
          'To score your check-in and show your result.',
          'To show you counselors, including campus counselors from your own college.',
          'To request, confirm and manage sessions, and to put them in Google Calendar.',
          'To keep the service secure and working.',
        ]}
      />
      <P>We don’t sell your data, use it for advertising, or share it with your college or family.</P>

      <H2>Who can see it</H2>
      <UL
        items={[
          <>
            <strong>The counselor you book.</strong> Your name, email, phone (if given), college, degree and year,
            the check-in you book with (your answers and score) and your note.
          </>,
          <>
            <strong>Google.</strong> For sign-in, and, when the counselor uses Google Calendar, to create the session
            event. That event is in the counselor’s calendar and invites you; it holds your name, email, note and
            the meeting link, not your check-in result.
          </>,
          <>
            <strong>Our service providers</strong>, who store or deliver data on our behalf: Render (servers), Neon
            (database), Vercel (website and web app), Expo (app builds and updates) and GitHub (app downloads).
          </>,
          <>
            <strong>Authorities</strong>, only if the law requires it, or if we believe it’s needed to protect
            someone’s life or safety.
          </>,
        ]}
      />

      <H2>Storage and security</H2>
      <P>
        Data travels over encrypted connections (HTTPS) and is stored with our providers, whose servers may be
        outside India. Counselors’ Google tokens are encrypted at rest. No system is perfectly secure, but we
        collect only what the service needs.
      </P>

      <H2>How long we keep it</H2>
      <P>
        We keep your account and data while your account exists. Ask us to delete it and we’ll delete your
        account, check-ins and bookings within 30 days, except where the law requires us to keep something.
      </P>

      <H2>Your choices and rights</H2>
      <UL
        items={[
          'Use the check-in without an account.',
          'See and edit your profile in the app.',
          <>
            Ask for a copy of your data, a correction, or deletion of your account by emailing <Mail />.
          </>,
          'Counselors can remove Positive Campus’s calendar access at any time in their Google Account settings.',
          'Raise a complaint about how we handle your data with us first; we’ll reply within 30 days.',
        ]}
      />

      <H2>Age</H2>
      <P>Positive Campus is meant for college students aged 18 and over.</P>

      <H2>Not an emergency service</H2>
      <P>
        If you or someone else is in immediate danger, call 112. For free, confidential support, call Tele-MANAS on
        14416.
      </P>

      <H2>Changes</H2>
      <P>
        If we change this policy, we’ll update the date above, and tell you in the app if the change is
        significant.
      </P>

      <H2>Contact</H2>
      <P>
        Email <Mail /> with any question or request about your data.
      </P>
    </LegalPage>
  )
}

export function Terms() {
  return (
    <LegalPage
      title="Terms of service"
      summary={[
        'Positive Campus is a screening tool and a way to book counselors. It isn’t medical treatment or an emergency service.',
        'You need to be 18 or older and give accurate information.',
        'Counselors are independent and responsible for the sessions they give.',
        'Use it respectfully. We may suspend accounts that misuse it.',
      ]}
    >
      <H2>Agreeing to these terms</H2>
      <P>
        By using Positive Campus (the website, the web app or the Android app) you agree to these terms and to
        our <a href="/privacy" className="font-medium underline underline-offset-4">privacy policy</a>. If you
        don’t agree, please don’t use the service.
      </P>

      <H2>What Positive Campus is, and isn’t</H2>
      <P>
        Positive Campus offers a check-in based on the Beck Hopelessness Scale and a way to request sessions with
        counselors. The check-in is a screening tool, not a diagnosis, and nothing in the service is medical
        advice or treatment. It is not an emergency service: if you or someone else is in immediate danger, call
        112, or call Tele-MANAS on 14416 for free support.
      </P>

      <H2>Who can use it</H2>
      <P>
        You must be 18 or older. Students should be enrolled at a college or university. Counselors must hold
        the qualifications and any registration their work requires.
      </P>

      <H2>Your account</H2>
      <UL
        items={[
          'You sign in with Google and are responsible for activity on your account.',
          'Keep your profile accurate. Your role (student or counselor) is set when you sign up.',
          'Tell us if you think someone else is using your account.',
        ]}
      />

      <H2>Counselors</H2>
      <P>
        Counselors are independent professionals, or staff of their own college for campus counselors. They are
        not employed by Positive Campus, and they are responsible for the sessions they give, the advice they
        offer and keeping what students share confidential. Counselors agree to describe their qualifications
        honestly and to use student information only to provide the session. Positive Campus doesn’t handle
        payments; any fee is between the student and the counselor.
      </P>

      <H2>Bookings</H2>
      <P>
        A request holds the time slot until the counselor accepts or declines it. Either side can cancel in the
        app. Calendar invites and meeting links come from Google and depend on the counselor using Google
        Calendar.
      </P>

      <H2>Using it respectfully</H2>
      <UL
        items={[
          'Don’t give false information or pretend to be someone else.',
          'Don’t harass, threaten or harm other users.',
          'Don’t try to break, overload or get unauthorised access to the service, or copy it with automated tools.',
          'Don’t use it for anything illegal.',
        ]}
      />

      <H2>What you share</H2>
      <P>
        You keep ownership of what you write, such as notes and messages. You allow us to store and show it as
        needed to run the service, as described in the privacy policy.
      </P>

      <H2>The app and updates</H2>
      <P>
        The Android app is offered as a direct download and may update itself with improvements and fixes. We may
        change or stop features at any time.
      </P>

      <H2>Disclaimers and liability</H2>
      <P>
        The service is provided “as is”, without guarantees that it will always be available or error-free. To
        the extent the law allows, Positive Campus isn’t liable for indirect or consequential losses, or for the
        acts of counselors or other users. Nothing in these terms limits rights you have under law that can’t be
        limited.
      </P>

      <H2>Ending your use</H2>
      <P>
        You can stop using Positive Campus and ask us to delete your account at any time. We may suspend or
        close accounts that break these terms.
      </P>

      <H2>Changes and law</H2>
      <P>
        We may update these terms and will change the date above when we do. Continuing to use the service means
        you accept the updated terms. These terms are governed by the laws of India.
      </P>

      <H2>Contact</H2>
      <P>
        Questions about these terms: <Mail />.
      </P>
    </LegalPage>
  )
}
