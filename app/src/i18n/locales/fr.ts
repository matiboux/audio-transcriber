import type { Diff } from '~/i18n/types.d.ts'

import type { DefaultLocaleKeys } from './types.d.ts'

const locale = {
	'Welcome!': 'Bienvenue !',
	// Index
	'Online audio transcription tool for recordings and meetings.': 'Outil de transcription audio en ligne pour les enregistrements et les réunions.',
	// Model catalog
	'Fastest option, for quick drafts and modest devices.': 'L’option la plus rapide, pour des brouillons et des appareils modestes.',
	'Good balance for most devices.': 'Bon équilibre pour la plupart des appareils.',
	'Noticeably more accurate, needs a recent computer.': 'Nettement plus précis, nécessite un ordinateur récent.',
	'Most accurate, for powerful computers with a graphics card.': 'Le plus précis, pour les ordinateurs puissants avec une carte graphique.',
	'Small and quick, English speech only.': 'Petit et rapide, pour l’anglais uniquement.',
	// Model picker
	'English only': 'Anglais uniquement',
	'Multilingual': 'Multilingue',
	'{0} download': '{0} à télécharger',
	'~{0} GB memory': '~{0} Go de mémoire',
	'Speed': 'Vitesse',
	'Accuracy': 'Précision',
	'Choose a model': 'Choisir un modèle',
	'Close': 'Fermer',
	'Selected': 'Sélectionné',
	'Use this model': 'Utiliser ce modèle',
} as const

export default locale satisfies
	// Static type check for missing keys
	Readonly<Record<Diff<DefaultLocaleKeys, keyof typeof locale>, string>> &
	// Static type check for extra keys
	Readonly<Record<Diff<keyof typeof locale, DefaultLocaleKeys>, never>>
