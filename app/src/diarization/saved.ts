import { atom } from 'nanostores'

/** Speaker counts for which the speakers of the current recording are saved, 0 being the guessed one */
export const savedSpeakerCounts = atom<number[]>([])
