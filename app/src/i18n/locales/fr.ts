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
	'English only': 'Anglais',
	'Multilingual': 'Multilingue',
	'{0} download': '{0} à télécharger',
	'~{0} GB RAM': '~{0} GB RAM',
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
	'Audio capture failed: {0}': 'La capture audio a échoué : {0}',
	'This file is not an audio file.': 'Ce fichier n’est pas un fichier audio.',
	'A recording was interrupted before it was saved.': 'Un enregistrement a été interrompu avant d’être sauvegardé.',
	'Recover': 'Récupérer',
	'Discard': 'Supprimer',
	'This is a long recording. Transcribing it needs a lot of memory and may crash the page on this device.': 'Cet enregistrement est long. Le transcrire demande beaucoup de mémoire et peut faire planter la page sur cet appareil.',
	'Microphone': 'Microphone',
	'Screen audio': 'Son de l’écran',
	'Both': 'Les deux',
	'Audio capture source': 'Source de la capture audio',
	'Microphone Recording': 'Enregistrement du microphone',
	'Screen Audio Recording': 'Enregistrement du son de l’écran',
	'Combined Audio Recording': 'Enregistrement combiné',
	'Uploaded file': 'Fichier importé',
	'Transcription model': 'Modèle de transcription',
	'Change model': 'Changer',
	'Audio input': 'Entrée audio',
	'Also keep individual recordings': 'Conserver aussi les enregistrements individuels',
	'Stop Capture': 'Arrêter la capture',
	'Start Capture': 'Démarrer la capture',
	'Waiting for permission…': 'En attente d’autorisation…',
	'Upload Recording': 'Importer un enregistrement',
	'Input level': 'Niveau d’entrée',
	'or drop an audio file here': 'ou déposez un fichier audio ici',
	'Download': 'Télécharger',
	// Footer
	'Open source project': 'Projet open source',
	'See the source code on': 'Voir le code source sur',
	'Built with': 'Construit avec',
	'served by': 'servi par',
	'Made with love by': 'Créé avec amour par',
	'and': 'et',
	'Data privacy': 'Confidentialité des données',
	'This website uses no cookies.': 'Ce site n’utilise aucun cookie.',
	'Anonymized usage statistics (Umami) and error and performance reports (GlitchTip) help us improve it. They never include your audio or transcriptions.': 'Des statistiques d’utilisation anonymisées (Umami) et des rapports d’erreurs et de performances (GlitchTip) nous aident à l’améliorer. Ils ne contiennent jamais votre audio ni vos transcriptions.',
	// Compatibility
	'This browser cannot run models (WebAssembly is missing).': 'Ce navigateur ne peut pas exécuter de modèles (WebAssembly est absent).',
	'Needs WebGPU, which this browser or device does not provide.': 'Nécessite WebGPU, que ce navigateur ou cet appareil ne fournit pas.',
	'Your device may not have enough memory.': 'Votre appareil n’a peut-être pas assez de mémoire.',
	'Probably too large for a phone or tablet.': 'Probablement trop gros pour un téléphone ou une tablette.',
	'There may not be enough free space to download it.': 'L’espace libre risque d’être insuffisant pour le télécharger.',
	'Will run on the processor, expect it to be slow.': 'S’exécutera sur le processeur, ce qui sera lent.',
	'Device RAM unknown: compatibility is estimated.': 'RAM de l’appareil inconnue : compatibilité estimée.',
	// Model loading and transcription
	'Compatible': 'Compatible',
	'Risky': 'Risqué',
	'Unsupported': 'Incompatible',
	'Downloaded': 'Téléchargé',
	'Load model': 'Charger le modèle',
	'Load anyway': 'Charger quand même',
	'Cancel': 'Annuler',
	'Unload': 'Décharger',
	'Loading model…': 'Chargement du modèle…',
	'Model ready, running on the graphics card.': 'Modèle prêt, exécuté sur la carte graphique.',
	'Model ready, running on the processor.': 'Modèle prêt, exécuté sur le processeur.',
	'The model could not be loaded: {0}': 'Impossible de charger le modèle : {0}',
	'Spoken language': 'Langue parlée',
	'Could not read this audio file.': 'Impossible de lire ce fichier audio.',
	'No speech was found.': 'Aucune parole détectée.',
	'Transcription failed: {0}': 'La transcription a échoué : {0}',
	'Transcribing (part {0} of {1})…': 'Transcription (partie {0} sur {1})…',
	'Transcribing (preparing)…': 'Transcription (préparation)…',
	'Transcribe': 'Transcrire',
	'Copied': 'Copié',
	'Copy': 'Copier',
	'Download text': 'Télécharger le texte',
	// Model search
	'Search models': 'Rechercher un modèle',
	'Models found: {0}': 'Modèles trouvés : {0}',
	'No model matches your search.': 'Aucun modèle ne correspond à votre recherche.',
	// Model family filter
	'Model family': 'Famille de modèles',
	// More models
	'A lighter Whisper Small, English speech only.': 'Un Whisper Small allégé, pour l’anglais uniquement.',
	'Near Large accuracy for English, at a higher speed.': 'Précision proche de Large en anglais, en plus rapide.',
	'The smallest download, English speech only.': 'Le plus petit téléchargement, pour l’anglais uniquement.',
	'Fast on English, in lowercase without punctuation.': 'Rapide en anglais, en minuscules et sans ponctuation.',
	'Accurate in 14 languages, in a mid-sized download.': 'Précis en 14 langues, avec un téléchargement moyen.',
	'Very large and accurate, in 14 languages.': 'Très gros et précis, en 14 langues.',
	'Tiny and very fast, in English, Russian and Ukrainian.': 'Minuscule et très rapide, en anglais, russe et ukrainien.',
	'Tiny and very fast, in French and German.': 'Minuscule et très rapide, en français et allemand.',
	'Tiny and very fast, in Spanish, Italian and Portuguese.': 'Minuscule et très rapide, en espagnol, italien et portugais.',
	'License: {0}': 'Licence : {0}',
	'Model by {0}, from {1} on Hugging Face': 'Modèle de {0}, depuis {1} sur Hugging Face',
	'Credits': 'Crédits',
	'The license and source of each model are on its card.': 'La licence et la source de chaque modèle sont sur sa fiche.',
	'by {0}': 'par {0}',
	'runs the models': 'exécute les modèles',
	'runs the TinyASR models': 'exécute les modèles TinyASR',
	'finds who speaks when': 'repère qui parle et quand',
	'compares voices': 'compare les voix',
	'Very large model, needs a powerful computer.': 'Très gros modèle, nécessite un ordinateur puissant.',
	// Model sorting
	'Score': 'Score',
	'Download size': 'Taille du téléchargement',
	'RAM': 'RAM',
	'Sort by': 'Trier par',
	'The score combines accuracy (50%), speed (25%), download size and RAM (12.5% each).': 'Le score combine précision (50 %), vitesse (25 %), taille du téléchargement et RAM (12,5 % chacune).',
	// Model filters
	'Filters': 'Filtres',
	'Filters ({0})': 'Filtres ({0})',
	'Language': 'Langue',
	'Any language': 'Toutes les langues',
	'Clear filters': 'Effacer les filtres',
	// Downloaded models
	'Downloaded only': 'Téléchargés uniquement',
	// Model grouping
	'Selected and downloaded first': 'Sélectionné et téléchargés d’abord',
	// Compact grouping label
	'Downloaded first': 'Téléchargés d’abord',
	// Delete downloads
	'Delete {0}? Using it again will download {1}.': 'Supprimer {0} ? Le réutiliser téléchargera {1}.',
	'Delete download': 'Supprimer le téléchargement',
	// Automatic deletion
	'Downloads unused for {0} days are deleted.': 'Les téléchargements inutilisés depuis {0} jours sont supprimés.',
	// Feature options
	// Screen audio support
	'Transcription can be much slower in Firefox. A Chromium browser, such as Chrome or Edge, is recommended.': 'La transcription peut être bien plus lente sur Firefox. Un navigateur Chromium, comme Chrome ou Edge, est recommandé.',
	'Firefox does not share screen audio yet.': 'Firefox ne partage pas encore le son de l’écran.',
	'Try anyway': 'Essayer quand même',
	'This browser cannot share the screen.': 'Ce navigateur ne peut pas partager l’écran.',
	'This browser still does not share screen audio.': 'Ce navigateur ne partage toujours pas le son de l’écran.',
	// Microphone errors
	'No microphone was found.': 'Aucun microphone trouvé.',
	'The microphone is unavailable. Check that no other app is using it and that your system allows the browser to use it.': 'Le microphone est indisponible. Vérifiez qu’aucune autre application ne l’utilise et que votre système autorise le navigateur à l’utiliser.',
	// Silent microphone
	'No sound from the microphone “{0}”. Check that it is not muted, or pick another one.': 'Aucun son du microphone « {0} ». Vérifiez qu’il n’est pas coupé, ou choisissez-en un autre.',
	// Microphone picker
	'Default microphone': 'Microphone par défaut',
	// Last recording
	'Last recording': 'Dernier enregistrement',
	'New recording': 'Nouvel enregistrement',
	'Show the last recording': 'Revoir le dernier enregistrement',
	'This recording could not be saved in the browser. Download it before leaving the page.': 'Cet enregistrement n’a pas pu être sauvegardé dans le navigateur. Téléchargez-le avant de quitter la page.',
	// Language detection
	'Auto': 'Auto',
	// Model download
	'Download model': 'Télécharger le modèle',
	'Cancel download ({0}%)': 'Annuler le téléchargement ({0} %)',
	'The download failed: {0}': 'Le téléchargement a échoué : {0}',
	// Privacy
	'Your audio and transcriptions are processed on your device and are never uploaded.': 'Votre audio et vos transcriptions sont traités sur votre appareil et ne sont jamais envoyés.',
	'Models are downloaded from Hugging Face, without sending it any audio or transcription.': 'Les modèles sont téléchargés depuis Hugging Face, sans lui envoyer d’audio ni de transcription.',
	'Your last recording, its transcript, your settings and the models are kept in this browser only.': 'Votre dernier enregistrement, sa transcription, vos réglages et les modèles sont conservés uniquement dans ce navigateur.',
	'The model is downloaded once from Hugging Face.': 'Le modèle est téléchargé une seule fois depuis Hugging Face.',
	// Audio player
	'Play': 'Lire',
	'Pause': 'Pause',
	'Playback position': 'Position de lecture',
	'Mute': 'Couper le son',
	// Volume
	'Volume': 'Volume',
	// Transcript options
	'Mode': 'Mode',
	'Verbatim': 'Mot à mot',
	'Clean': 'Épuré',
	'Clean removes hesitations and repetitions.': 'Épuré retire les hésitations et les répétitions.',
	'Timestamps': 'Horodatage',
	// Loaded indicator
	// Load beside transcribe
	'Load': 'Charger',
	// Capabilities
	'Capabilities': 'Fonctionnalités',
	'Language detection': 'Détection de langue',
	'Clean mode': 'Mode épuré',
	// Model
	'Downloading model…': 'Téléchargement du modèle…',
	// Confirmation
	'Delete': 'Supprimer',
	// Diarization
	'Diarization': 'Diarisation',
	'Speakers': 'Intervenants',
	'Speaker {0}': 'Intervenant {0}',
	'Identifying speakers…': 'Identification des intervenants…',
	// Saved speakers
	'Speakers already identified for this recording.': 'Intervenants déjà identifiés pour cet enregistrement.',
	// Time
	'~{0} left': 'reste ~{0}',
	'Transcribed in {0}': 'Transcrit en {0}',
	// Partial transcript
	'Copy partial text': 'Copier le texte partiel',
	'Download partial text': 'Télécharger le texte partiel',
	// Storage
	'Storage: {0} used, {1} free': 'Stockage : {0} utilisés, {1} libres',
	'The browser sets this limit, which can be lower than the free space on the disk.': 'Cette limite est fixée par le navigateur et peut être inférieure à l’espace libre du disque.',
	// Preparing
	'Preparing model…': 'Préparation du modèle…',
	// Speaker models
	'Speaker models loaded on {0}.': 'Modèles de diarisation chargés sur {0}.',
	'Speaker models downloaded.': 'Modèles de diarisation téléchargés.',
	'Diarization downloads two models ({0}).': 'La diarisation télécharge deux modèles ({0}).',
	// Funding
	'Support the project': 'Soutenez le projet',
	'Audio Transcriber is free and runs on your device. If it helps you, consider supporting its development.': 'Audio Transcriber est gratuit et fonctionne sur votre appareil. S’il vous est utile, pensez à soutenir son développement.',
	// Funding footer
	'Finding it useful?': 'Il vous est utile ?',
	// Funding link
	'!': '\u00a0!',
} as const

export default locale satisfies
	// Static type check for missing keys
	Readonly<Record<Diff<DefaultLocaleKeys, keyof typeof locale>, string>> &
	// Static type check for extra keys
	Readonly<Record<Diff<keyof typeof locale, DefaultLocaleKeys>, never>>
