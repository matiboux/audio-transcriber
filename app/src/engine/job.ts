import { atom } from 'nanostores'

/** Identifies the recording being transcribed, one at a time */
export const activeJob = atom<string | null>(null)
