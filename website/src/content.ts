// Copy shown on the site. Helplines and severity bands mirror the app: keep them in step with
// frontend/src/lib/helplines.ts (and backend/app/helplines.py) and frontend/src/lib/bhs.ts.

export const steps = [
  {
    title: 'Check in',
    body: 'Answer 20 true-or-false statements about how you’ve felt this past week. It takes about three minutes and needs no account.',
  },
  {
    title: 'See where you stand',
    body: 'Your score places you on the Beck Hopelessness Scale, from minimal to severe, with a plain explanation of what it means.',
  },
  {
    title: 'Talk to someone',
    body: 'If your result is moderate or severe, book a counselor on your campus or an independent one, online or in person.',
  },
]

export const severities = [
  { label: 'Minimal', range: '0–3', span: 4 },
  { label: 'Mild', range: '4–8', span: 5 },
  { label: 'Moderate', range: '9–14', span: 6 },
  { label: 'Severe', range: '15–20', span: 6 },
]

export const privacy = [
  {
    title: 'Stays on your device',
    body: 'Your answers aren’t sent anywhere until you choose to sign in and save them.',
  },
  {
    title: 'No passwords',
    body: 'You sign in with Google. We only receive your name and email address.',
  },
  {
    title: 'Shared when you book',
    body: 'A counselor sees your check-in result only when you request a session with them.',
  },
]

export const counselorFeatures = [
  'Bookings land in your Google Calendar, with a Google Meet link for online sessions.',
  'Requests from students in severe distress appear first in your queue.',
  'Accept or decline each request, and leave the student a note.',
  'Campus counselors are shown to students from their own institution.',
]

export type Helpline = {
  name: string
  numbers: { display: string; tel: string }[]
  note?: string
}

export const helplines: Helpline[] = [
  {
    name: 'Tele-MANAS',
    numbers: [
      { display: '14416', tel: '14416' },
      { display: '1-800-891-4416', tel: '18008914416' },
    ],
    note: 'Govt. of India · Free · 24x7',
  },
  {
    name: 'Vandrevala Foundation',
    numbers: [{ display: '+91 9999 666 555', tel: '+919999666555' }],
    note: 'Free · 24x7',
  },
  {
    name: 'AASRA',
    numbers: [
      { display: '+91 98204 66726', tel: '+919820466726' },
      { display: '022 2754 6669', tel: '+912227546669' },
    ],
    note: '24x7',
  },
  {
    name: 'iCALL',
    numbers: [{ display: '9152987821', tel: '+919152987821' }],
    note: 'TISS, Mumbai · Free · Mon to Sat, 8am to 9pm',
  },
  {
    name: 'SNEHA',
    numbers: [{ display: '+91 44 2464 0050', tel: '+914424640050' }],
    note: 'Chennai',
  },
  {
    name: 'Sumaitri',
    numbers: [{ display: '011 2338 9090', tel: '+911123389090' }],
    note: 'Delhi',
  },
]

export type IconName = 'clock' | 'gauge' | 'campus' | 'video' | 'calendar' | 'phone'

export const features: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'clock',
    title: 'A three-minute check-in',
    body: 'Twenty true-or-false statements from the Beck Hopelessness Scale, about how the past week has felt.',
  },
  {
    icon: 'gauge',
    title: 'A result you can read',
    body: 'See where you stand, from minimal to severe, with a plain explanation instead of a bare number.',
  },
  {
    icon: 'campus',
    title: 'Counselors on your campus',
    body: 'Find counselors at your own college, or independent ones near you if you’d rather talk to someone outside.',
  },
  {
    icon: 'video',
    title: 'Online or in person',
    body: 'Online sessions come with a Google Meet link. In-person ones show you where to go.',
  },
  {
    icon: 'calendar',
    title: 'In your Google Calendar',
    body: 'When you book, the invite lands in your calendar, so the session is never lost in a chat.',
  },
  {
    icon: 'phone',
    title: 'Help, any time',
    body: 'Free helplines across India are one tap away, and they show even when you’re offline.',
  },
]

export const installSteps = [
  'Open this page on your Android phone in Chrome and tap Download APK.',
  'Chrome may warn you because the app isn’t from the Play Store. Tap Download anyway.',
  'Open the downloaded file. If Android asks, allow Chrome to install unknown apps.',
  'Tap Install, open Positive Campus and sign in with Google.',
]

// Written for the person, not the product. Keep the tone calm and plain, and keep a helpline in every
// answer that touches on crisis (safe-messaging practice: no detail, always a way to get help).
export const faq: { q: string; a: string }[] = [
  {
    q: 'Do I have to be struggling to take the check-in?',
    a: 'No. Anyone can check in, on a hard week or an ordinary one. Sometimes it just helps to put a name to how you’ve been feeling.',
  },
  {
    q: 'What if my result worries me?',
    a: 'That’s an understandable reaction. Your result describes how the past week has felt, not who you are or how things will always be. Hopelessness can change, and talking to someone helps. If your result is moderate or severe, you can book a counselor right away.',
  },
  {
    q: 'Is this a diagnosis?',
    a: 'No. The Beck Hopelessness Scale is a screening tool. It can’t tell you what’s wrong, but it can tell you whether it might help to talk to someone.',
  },
  {
    q: 'Will my college or my family find out?',
    a: 'Positive Campus doesn’t tell your college or your family anything. Your result goes only to the counselor you choose to book. If you’re unsure what a counselor keeps confidential, it’s okay to ask them at the start of your first session.',
  },
  {
    q: 'I’ve never seen a counselor. What is a session like?',
    a: 'Mostly, it’s a conversation. You don’t need to prepare or have the right words. You can share as much or as little as you want, and it’s fine to say it’s your first time. Online or in person, the counselor is there to listen.',
  },
  {
    q: 'Can I take it again?',
    a: 'Yes, as often as you like. How you feel changes, and checking in again is a good way to notice it. If you’re signed in, each result is saved to your account.',
  },
  {
    q: 'What if a friend is struggling?',
    a: 'Listen without trying to fix everything, and let them know they’re not a burden. You can share this check-in or the helplines with them. If they talk about not wanting to live, take it seriously: stay with them and call Tele-MANAS on 14416, or 112 if they’re in immediate danger.',
  },
  {
    q: 'What if I need help right now?',
    a: 'Please don’t wait for an appointment. Call one of the helplines on this page; they’re free and confidential. If you or someone else is in immediate danger, call 112.',
  },
]
