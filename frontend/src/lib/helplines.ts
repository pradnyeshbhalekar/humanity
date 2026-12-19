import type { Helpline } from './api';

// Bundled so helplines show even when the server is unreachable (a crisis screen must not
// depend on the network). Keep in sync with backend/app/helplines.py.
export const FALLBACK_HELPLINES: Helpline[] = [
  {
    name: 'Tele-MANAS (Govt. of India)',
    numbers: [
      { display: '14416', tel: '14416' },
      { display: '1-800-891-4416', tel: '18008914416' },
    ],
    hours: '24x7',
    description: 'Free',
  },
  {
    name: 'Vandrevala Foundation',
    numbers: [{ display: '+91 9999 666 555', tel: '+919999666555' }],
    hours: '24x7',
    description: 'Free',
  },
  {
    name: 'AASRA',
    numbers: [
      { display: '+91 98204 66726', tel: '+919820466726' },
      { display: '022 2754 6669', tel: '+912227546669' },
    ],
    hours: '24x7',
    description: null,
  },
  {
    name: 'iCALL (TISS, Mumbai)',
    numbers: [{ display: '9152987821', tel: '+919152987821' }],
    hours: 'Mon to Sat, 8am to 9pm',
    description: 'Free',
  },
  {
    name: 'SNEHA (Chennai)',
    numbers: [{ display: '+91 44 2464 0050', tel: '+914424640050' }],
    hours: null,
    description: null,
  },
  {
    name: 'Sumaitri (Delhi)',
    numbers: [{ display: '011 2338 9090', tel: '+911123389090' }],
    hours: null,
    description: null,
  },
  {
    name: 'Childline',
    numbers: [{ display: '1098', tel: '1098' }],
    hours: null,
    description: 'For children below 18',
  },
  {
    name: 'Emergency',
    numbers: [{ display: '112', tel: '112' }],
    hours: '24x7',
    description: 'For immediate danger',
  },
];
