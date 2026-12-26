import type { Progress } from '../lib/progress.ts'

/** A made-up student early in their second year, for people trying the app. */
export const EXAMPLE: Progress = {
  grades: {
    'CMPT 105W': 'A-',
    'CMPT 120': 'A',
    'CMPT 125': 'A-',
    'CMPT 225': 'B+',
    'MACM 101': 'B+',
    'MATH 151': 'B',
    'MATH 152': 'B-',
    'MATH 232': 'B+',
  },
  otherMet: [
    'Computing experience',
    'One W course, with a minimum grade of C-',
    'Pre-Calculus 12 (or equivalent) with a grade of at least A',
  ],
  excluded: [],
  included: ['CMPT 310', 'CMPT 354', 'CMPT 361', 'CMPT 371', 'CMPT 405', 'CMPT 410', 'CMPT 431', 'CMPT 454'],
  program: '2027/spring/computing-science/major/bachelor-of-science-or-bachelor-of-arts',
  metByHand: [],
  maxPerTerm: 4,
  startTerm: null,
  summers: false,
}
