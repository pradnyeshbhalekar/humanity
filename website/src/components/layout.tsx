import type { ReactNode } from 'react'

import { site } from '../site'
import { Icon } from './icons'
import { Logo } from './logo'

const YEAR = new Date().getFullYear()

// Links start with "/" so they also work from the privacy and terms pages.
const NAV = [
  { href: '/#features', label: 'Features' },
  { href: '/#how', label: 'How it works' },
  { href: '/#counselors', label: 'Counselors' },
  { href: '/#helplines', label: 'Helplines' },
  { href: '/#faq', label: 'FAQ' },
]

export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-6 ${className}`}>{children}</div>
}

export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-20 focus:rounded-full focus:bg-sage-950 focus:px-4 focus:py-2 focus:text-sage-50"
    >
      Skip to content
    </a>
  )
}

export function Header() {
  return (
    <header className="sticky top-0 z-10 bg-sage">
      <Container className="flex h-20 items-center justify-between">
        <a href="/#top" aria-label="Positive Campus, home" className="text-sage-950">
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
            href="/#download"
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

export function Footer() {
  const links = [
    { href: '/privacy', label: 'Privacy' },
    { href: '/terms', label: 'Terms' },
    site.contactEmail && { href: `mailto:${site.contactEmail}`, label: 'Contact' },
    site.instagram && { href: site.instagram, label: 'Instagram' },
    site.linkedin && { href: site.linkedin, label: 'LinkedIn' },
  ].filter(Boolean) as { href: string; label: string }[]

  return (
    <footer className="border-t border-sage-950/15">
      <div className="flex justify-center pb-16 pt-24 text-sage-950">
        <Logo size={40} />
      </div>
      <Container className="flex flex-col gap-6 border-t border-sage-950/15 py-10 text-sm text-sage-800 md:flex-row md:items-center md:justify-between">
        <span>© {YEAR} Positive Campus</span>
        <p className="max-w-md leading-relaxed">
          A screening tool, not a diagnosis. If you or someone else is in immediate danger, call{' '}
          <a href="tel:112" className="font-medium text-sage-950 underline underline-offset-4">
            112
          </a>
          .
        </p>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-5">
          {links.map((l) => (
            <a key={l.label} href={l.href} className="hover:text-sage-950">
              {l.label}
            </a>
          ))}
        </nav>
      </Container>
    </footer>
  )
}
