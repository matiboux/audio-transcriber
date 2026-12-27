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
	// Recorder
	'This browser cannot record audio. You can still upload a file.': 'Ce navigateur ne peut pas enregistrer l’audio. Vous pouvez tout de même importer un fichier.',
	'Could not access the microphone. Check the browser permissions.': 'Impossible d’accéder au microphone. Vérifiez les autorisations du navigateur.',
	'Screen sharing was cancelled or refused.': 'Le partage d’écran a été annulé ou refusé.',
	'No audio was shared. Enable audio sharing in the screen sharing dialog.': 'Aucun son n’a été partagé. Activez le partage audio dans la fenêtre de partage d’écran.',
	'Audio capture failed.': 'La capture audio a échoué.',
	'This file is not an audio file.': 'Ce fichier n’est pas un fichier audio.',
	'Microphone': 'Microphone',
	'Screen audio': 'Son de l’écran',
	'Both': 'Les deux',
	'Audio capture source': 'Source de la capture audio',
	'Microphone Recording': 'Enregistrement du microphone',
	'Screen Audio Recording': 'Enregistrement du son de l’écran',
	'Combined Audio Recording': 'Enregistrement combiné',
	'Uploaded file': 'Fichier importé',
	'Transcription model': 'Modèle de transcription',
	'Change model': 'Changer de modèle',
	'Transcription is not available yet. Your choice is saved for later.': 'La transcription n’est pas encore disponible. Votre choix est enregistré pour plus tard.',
	'Audio input': 'Entrée audio',
	'Also keep individual recordings': 'Conserver aussi les enregistrements individuels',
	'Stop Capture': 'Arrêter la capture',
	'Start Capture': 'Démarrer la capture',
	'Waiting for permission…': 'En attente d’autorisation…',
	'Upload Recording': 'Importer un enregistrement',
	'Input level': 'Niveau d’entrée',
	'or drop an audio file here': 'ou déposez un fichier audio ici',
	'Recordings': 'Enregistrements',
	'Reset': 'Réinitialiser',
	'Download': 'Télécharger',
	// Footer
	'Open source project': 'Projet open source',
	'See the source code on': 'Voir le code source sur',
	'Built with': 'Construit avec',
	'served by': 'servi par',
	'Made with love by': 'Créé avec amour par',
	'and': 'et',
	'Data privacy': 'Confidentialité des données',
	'No data is collected or processed over the network or on any server.': 'Aucune donnée n’est collectée ni traitée sur le réseau ou sur un serveur.',
	'All data is processed locally in your browser, and stays on your own device.': 'Toutes les données sont traitées localement dans votre navigateur et restent sur votre appareil.',
	'This website uses no cookies and does no tracking.': 'Ce site n’utilise aucun cookie et ne fait aucun suivi.',
} as const

export default locale satisfies
	// Static type check for missing keys
	Readonly<Record<Diff<DefaultLocaleKeys, keyof typeof locale>, string>> &
	// Static type check for extra keys
	Readonly<Record<Diff<keyof typeof locale, DefaultLocaleKeys>, never>>
