/*
 * Texts and links of the « Nous contacter » page (`/contact`). The only place to edit them.
 * No form, no data collected: each button opens the visitor's mail app.
 */
import { OFFICIAL_SITE_URL } from '@/lib/official-site'

export const CONTACT_EMAIL = 'contact@futurcitoyen.fr'

export const CONTACT_INTRO =
  'Futur Citoyen est un site indépendant. Une question, une idée, une erreur repérée ? Écrivez-nous : nous lisons chaque message.'

export interface ContactTopic {
  title: string
  description: string
  button: string
  subject: string
}

export const CONTACT_TOPICS: ContactTopic[] = [
  {
    title: 'Vous accompagnez des candidats',
    description:
      'Formateurs, bénévoles, associations : vous utilisez Futur Citoyen avec des apprenants ? Écrivez-nous pour une présentation, des affichettes à imprimer ou pour partager vos retours.',
    button: 'Écrire pour mon atelier',
    subject: 'Formateur / association',
  },
  {
    title: 'Vous avez repéré une erreur',
    description:
      "Une réponse vous semble fausse, ou une explication peu claire ? Recopiez le début de la question et, si vous l'avez, la source officielle qui dit autre chose.",
    button: 'Signaler une erreur',
    subject: 'Erreur dans une question',
  },
  {
    title: 'Une idée, un retour',
    description:
      'Ce qui vous aide, ce qui vous gêne, ce qui manque : chaque retour nous aide à améliorer le site.',
    button: 'Envoyer un retour',
    subject: 'Retour sur le site',
  },
]

export const FILE_QUESTION = {
  title: 'Une question sur votre dossier ?',
  description:
    "Futur Citoyen n'est pas un service officiel : nous ne pouvons pas répondre aux questions sur votre dossier, votre titre de séjour ou votre convocation. Les réponses officielles sont ici :",
  links: [
    { label: 'Service-public.gouv.fr', url: 'https://www.service-public.gouv.fr' },
    { label: "Site officiel de l'examen civique", url: OFFICIAL_SITE_URL },
  ],
}

export const CONTACT_ADDRESS_LABEL = 'Notre adresse :'
export const CONTACT_REPLY = 'Nous répondons dès que possible.'

export function mailtoFor(subject: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`
}
