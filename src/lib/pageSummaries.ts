import type { Language } from '../types.ts';

export interface PageSummaryCopy {
  summary: string;
  bullets: [string, string, string];
}

export type PageSummaryKey =
  | 'home'
  | 'catalog'
  | 'news'
  | 'about'
  | 'services'
  | 'doctors'
  | 'virtualCare'
  | 'promotions'
  | 'training'
  | 'certificates'
  | 'wholesale'
  | 'locations'
  | 'track'
  | 'contact'
  | 'groupHome'
  | 'groupAbout'
  | 'groupRadio'
  | 'groupEntertainment'
  | 'groupSports'
  | 'groupFootball'
  | 'groupTalent'
  | 'groupFilms'
  | 'groupOutreach'
  | 'groupGallery'
  | 'groupNews'
  | 'groupContact';

export const PAGE_SUMMARIES: Record<Language, Record<PageSummaryKey, PageSummaryCopy>> = {
  en: {
    home: {
      summary: 'Trusted herbal medicines, specialist care, and practical training from Ruhango across Rwanda.',
      bullets: [
        'Verified herbal & general medicines',
        'Direct doctor consultations & telecare',
        'Ruhango HQ & nationwide delivery',
      ],
    },
    catalog: {
      summary: 'Browse our medicinal plants, herbal formulas, and pharmacy products with clear usage and pricing.',
      bullets: [
        'Filter by category, stock, or Rx/OTC',
        'Inspect ingredients, dosage & live prices',
        'Order online or ask a pharmacist on WhatsApp',
      ],
    },
    news: {
      summary: 'Latest updates on our medicinal plants, doctor talks, health guides, and company activities.',
      bullets: [
        'Health tips & herbal plant education',
        'Recorded videos from ISHANGI doctors',
        'Company news & frequently asked questions',
      ],
    },
    about: {
      summary: 'A Rwandan healthcare and natural medicine company headquartered in Ruhango, led by Dr. Tugirimana Victor.',
      bullets: [
        'Quality-controlled herbal & general care',
        'Ethical clinical guidance & patient safety',
        'Serving families, clinics & partners nationwide',
      ],
    },
    services: {
      summary: 'Complete medical consultations, pharmacy guidance, and wholesale supply for patients and health facilities.',
      bullets: [
        'In-person & online doctor consultations',
        'Safe medicine dispensing & dosage advice',
        'Nationwide pharmacy & hospital distribution',
      ],
    },
    doctors: {
      summary: 'Meet our medical specialists and book an in-person or virtual appointment in minutes.',
      bullets: [
        'View specialties, fees & open schedules',
        'Book directly online with instant confirmation',
        'Follow-up support by phone or WhatsApp',
      ],
    },
    virtualCare: {
      summary: 'Consult an ISHANGI doctor privately from home via video, phone, or WhatsApp.',
      bullets: [
        'Choose your doctor and preferred time',
        'Receive confidential clinical guidance',
        'Order recommended medicines for delivery',
      ],
    },
    promotions: {
      summary: 'Current medicine discounts, seasonal health offers, and official announcements from our doctors.',
      bullets: [
        'Verified seasonal & bulk discounts',
        'Direct links to featured medicines',
        'Official doctor & clinic announcements',
      ],
    },
    training: {
      summary: 'Hands-on vocational courses in Soap Making, Mushroom Cultivation, and Juice Making.',
      bullets: [
        '3 practical courses for 30,000 RWF total',
        'Upcoming schedules & easy online enrollment',
        'Official certificate after all 3 tracks',
      ],
    },
    certificates: {
      summary: 'Track your training progress, download completed certificates, or verify any official ID.',
      bullets: [
        'Check completed courses in real time',
        'Download or print your official PDF',
        'Instant public certificate ID verification',
      ],
    },
    wholesale: {
      summary: 'Volume pricing, supply quotes, and partner registration for pharmacies, clinics, and hospitals.',
      bullets: [
        'Calculate live wholesale discounts',
        'Register as an official supply partner',
        'Reliable stock delivery across Rwanda',
      ],
    },
    locations: {
      summary: 'Find our Ruhango Head Office, regional branches, and partner pharmacies on the map.',
      bullets: [
        'Filter by province, district, or type',
        'Direct phone numbers for every location',
        'One-click GPS driving directions',
      ],
    },
    track: {
      summary: 'Check the live status of your medicine order or doctor appointment using your reference number.',
      bullets: [
        'Enter an order code (ISH-...)',
        'Or an appointment code (APT-...)',
        'View real-time confirmation & progress',
      ],
    },
    contact: {
      summary: 'Reach our Ruhango team directly by phone, WhatsApp, or message for fast support.',
      bullets: [
        'Call or WhatsApp: +250 785 408 252',
        'Email: info@ishangicompany.com',
        'Mon–Sat, 08:00 – 19:00 · Ruhango HQ',
      ],
    },
    groupHome: {
      summary: 'The media, sports, talent, film, and community outreach subsidiary of ISHANGI COMPANY LTD.',
      bullets: [
        'Ishangi Radio & TV Online broadcasts',
        'Youth sports, football & talent shows',
        'Local films & community outreach programs',
      ],
    },
    groupAbout: {
      summary: 'Our mission, vision, and community impact under parent company ISHANGI COMPANY LTD.',
      bullets: [
        'Community-first broadcasting & culture',
        'Youth empowerment through sports & arts',
        'Operated by ISHANGI COMPANY LTD',
      ],
    },
    groupRadio: {
      summary: 'Watch Ishangi TV Online, listen to live Radio streams, and browse recorded shows.',
      bullets: [
        'Live TV & Radio online streams',
        'Daily program schedule & hosts',
        'On-demand interviews & video library',
      ],
    },
    groupEntertainment: {
      summary: 'Concerts, cultural shows, and community entertainment events organized by ISHANGI GROUP.',
      bullets: [
        'Upcoming live shows & festivals',
        'Event dates, venues & highlights',
        'Family-friendly community programs',
      ],
    },
    groupSports: {
      summary: 'Community sports tournaments, team schedules, and youth athletic initiatives.',
      bullets: [
        'Regional tournaments & competitions',
        'Direct link to Football fixtures & scores',
        'Youth fitness & teamwork programs',
      ],
    },
    groupFootball: {
      summary: 'Follow upcoming football fixtures, match scores, and pitch highlights.',
      bullets: [
        'Upcoming match schedules & venues',
        'Verified final match results',
        'Matchday photos & team gallery',
      ],
    },
    groupTalent: {
      summary: 'Competitions discovering and celebrating local youth talent across music, arts, and performance.',
      bullets: [
        'Open auditions & show dates',
        'Featured contestants & winners',
        'Youth mentorship & exposure',
      ],
    },
    groupFilms: {
      summary: 'Original Rwandan films, short movies, trailers, and cast profiles produced by ISHANGI GROUP.',
      bullets: [
        'Original film releases & synopses',
        'Trailers, posters & cast details',
        'Inspiring local storytelling',
      ],
    },
    groupOutreach: {
      summary: 'Social support projects uplifting families, youth, and vulnerable communities.',
      bullets: [
        'Direct community assistance drives',
        'Health & youth empowerment outreach',
        'Transparent impact stories & photos',
      ],
    },
    groupGallery: {
      summary: 'Browse official photos and videos from our events, matches, films, and outreach.',
      bullets: [
        'Filter by sports, films, or events',
        'Full-screen photo & video viewer',
        'Updated from live field activities',
      ],
    },
    groupNews: {
      summary: 'Official announcements, event recaps, and stories from ISHANGI GROUP.',
      bullets: [
        'Latest program & event announcements',
        'Match recaps & media updates',
        'Community highlights & milestones',
      ],
    },
    groupContact: {
      summary: 'Connect with ISHANGI GROUP for media inquiries, event partnerships, or community collaboration.',
      bullets: [
        'Direct phone & WhatsApp support',
        'Event, sports & sponsorship inquiries',
        'Based in Ruhango, Southern Province',
      ],
    },
  },
  rw: {
    home: {
      summary: 'Imiti y’ibimera yizewe, ubuvuzi bw’inzobere n’amahugurwa ngirakamaro kuva i Ruhango mu Rwanda hose.',
      bullets: [
        'Imiti y’ibimera n’iyisanzwe yizewe',
        'Abaganga b’inzobere & inama kuri interineti',
        'Icyicaro i Ruhango no kugeza imiti hose',
      ],
    },
    catalog: {
      summary: 'Menya ibimera bivura n’imiti iboneka hamwe n’uko ikoreshwa n’ibiciro byayo.',
      bullets: [
        'Shungura ku cyiciro, ububiko cyangwa Rx/OTC',
        'Soma ibigize umuti, ingano n’igiciro',
        'Tumiza ako kanya cyangwa ubaze kuri WhatsApp',
      ],
    },
    news: {
      summary: 'Amakuru mashya, inyigisho ku bimera bivura, ibiganiro by’abaganga n’ibikorwa bya ISHANGI.',
      bullets: [
        'Inyigisho ku buzima n’ibimera bivura',
        'Amashusho n’ibiganiro by’abaganga bacu',
        'Amakuru ya ISHANGI n’ibibazo bikunze kubazwa',
      ],
    },
    about: {
      summary: 'Ikigo nyarwanda cy’ubuvuzi n’imiti y’ibimera gikorera i Ruhango, kiyobowe na Dr. Tugirimana Victor.',
      bullets: [
        'Imiti y’ibimera n’iyisanzwe ifite ubuziranenge',
        'Ubuvuzi burangwa n’ubunyamwuga n’ibanga',
        'Dukorana n’imiryango, amavuriro n’amafarumasi',
      ],
    },
    services: {
      summary: 'Inama z’ubuvuzi, gucuruza imiti no kuyikwirakwiza ku barwayi n’ibigo by’ubuzima.',
      bullets: [
        'Gusuzuma no kugira inama abarwayi',
        'Inama ku mikoreshereze myiza y’imiti',
        'Gukwirakwiza imiti mu gihugu hose',
      ],
    },
    doctors: {
      summary: 'Menya abaganga ba ISHANGI kandi ufate gahunda yo kubonana mu buryo bwihuse.',
      bullets: [
        'Reba inzobere, ibiciro n’amasaha baboneka',
        'Fata gahunda kuri interineti ako kanya',
        'Ubufasha kuri telefoni cyangwa WhatsApp',
      ],
    },
    virtualCare: {
      summary: 'Vugana na muganga wa ISHANGI mu ibanga uri iwawe kuri videwo, telefoni cyangwa WhatsApp.',
      bullets: [
        'Hitamo muganga n’isaha bikubereye',
        'Akira inama z’ubuvuzi mu ibanga',
        'Tumiza imiti ikakugeraho aho uri',
      ],
    },
    promotions: {
      summary: 'Igabanyirizwa ry’ibiciro ku miti n’amatangazo mashya atangwa n’abaganga ba ISHANGI.',
      bullets: [
        'Poromosiyo n’igabanyirizwa rihari ubu',
        'Gukanda ugahita ureba umuti bijyanye',
        'Amatangazo yemewe y’ikigo n’abaganga',
      ],
    },
    training: {
      summary: 'Amahugurwa ngirakamaro yo gukora isabune, guhinga ibihumyo no gukora umutobe.',
      bullets: [
        'Amasomo 3 ku mafaranga 30,000 RWF yose',
        'Gahunda z’amasomo no kwiyandikisha online',
        'Impamyabumenyi itangwa uyarangije yose',
      ],
    },
    certificates: {
      summary: 'Kurikirana aho ugeze wiga, kuramo impamyabumenyi yawe cyangwa ugenzure nimero yayo.',
      bullets: [
        'Reba amasomo warangije ako kanya',
        'Kuramo cyangwa usohore kopi ya PDF',
        'Genzura ukuri kw’impamyabumenyi ku karubanda',
      ],
    },
    wholesale: {
      summary: 'Ibiciro byo kurangura n’ubufatanye ku mafarumasi, amavuriro n’ibitaro mu Rwanda.',
      bullets: [
        'Bara igabanyirizwa ku ngano utumiza',
        'Iyandikishe nk’umufatanyabikorwa wemewe',
        'Kugezwaho imiti ku gihe mu gihugu hose',
      ],
    },
    locations: {
      summary: 'Shaka icyicaro gikuru i Ruhango, amashami yacu n’amafarumasi dukorana ku ikarita.',
      bullets: [
        'Shungura ku ntara, akarere cyangwa ubwoko',
        'Nimero za telefoni kuri buri shami',
        'Inzira y’ikarita ya GPS ako kanya',
      ],
    },
    track: {
      summary: 'Reba aho ikomandishi y’imiti cyangwa gahunda ya muganga igeze ukoresheje nimero yayo.',
      bullets: [
        'Shyiramo nimero y’ikomandishi (ISH-...)',
        'Cyangwa nimero ya gahunda (APT-...)',
        'Menya imiterere n’icyiciro bigezeho',
      ],
    },
    contact: {
      summary: 'Vugana n’ikipe yacu i Ruhango kuri telefoni, WhatsApp cyangwa ubutumwa bwo ku rubuga.',
      bullets: [
        'Telefoni & WhatsApp: +250 785 408 252',
        'Imeri: info@ishangicompany.com',
        'Kuwa 1–6, 08:00 – 19:00 · Icyicaro i Ruhango',
      ],
    },
    groupHome: {
      summary: 'Ishami rya ISHANGI COMPANY LTD rishinzwe itangazamakuru, siporo, impano, filime no gufasha abaturage.',
      bullets: [
        'Ishangi Radio & TV Online amasaha yose',
        'Siporo, umupira w’amaguru n’impano z’urubyiruko',
        'Filime nyarwanda n’ibikorwa byo gufasha',
      ],
    },
    groupAbout: {
      summary: 'Intego, icyerekezo n’uruhare rwa ISHANGI GROUP mu iterambere ry’abaturage.',
      bullets: [
        'Itangazamakuru ryigisha kandi risetsa',
        'Guteza imbere impano na siporo y’urubyiruko',
        'Rishamikiye kuri ISHANGI COMPANY LTD',
      ],
    },
    groupRadio: {
      summary: 'Reba Ishangi TV Online, umve Radiyo imbonankubone kandi urebe ibiganiro byafashwe.',
      bullets: [
        'TV na Radiyo bikorera kuri interineti',
        'Gahunda y’ibiganiro n’abanyamakuru',
        'Ibiganiro byafashwe n’amashusho',
      ],
    },
    groupEntertainment: {
      summary: 'Ibitaramo, ibirori n’ibikorwa by’imyidagaduro bitegurwa na ISHANGI GROUP.',
      bullets: [
        'Ibitaramo n’ibirori biri imbere',
        'Amatariki, aho bibera n’ibikubiyemo',
        'Imyidagaduro ibereye imiryango yose',
      ],
    },
    groupSports: {
      summary: 'Amarushanwa ya siporo, gahunda z’amakipe n’ibikorwa biteza imbere urubyiruko.',
      bullets: [
        'Amarushanwa n’imikino yo mu turere',
        'Gahunda n’ibisubizo by’umupira w’amaguru',
        'Guteza imbere impano muri siporo',
      ],
    },
    groupFootball: {
      summary: 'Kurikirana imikino y’umupira w’amaguru iteganijwe, ibisubizo n’amafoto.',
      bullets: [
        'Imikino iteganijwe n’ibibuga',
        'Ibisubizo by’imikino byemejwe',
        'Amafoto n’ibihe by’ingenzi ku kibuga',
      ],
    },
    groupTalent: {
      summary: 'Amarushanwa agaragaza kandi agateza imbere impano z’urubyiruko mu muziki n’ubuhanzi.',
      bullets: [
        'Gahunda zo guhitamo abafite impano',
        'Abahatana n’ababaye aba mbere',
        'Gushyigikira no kumenyekanisha urubyiruko',
      ],
    },
    groupFilms: {
      summary: 'Filime nyarwanda, amashusho mato (trailers) n’abakinnyi ba ISHANGI GROUP.',
      bullets: [
        'Filime nshya n’incamake zazo',
        'Amashusho mato n’amazina y’abakinnyi',
        'Inkuru zigisha kandi zisusurutsa',
      ],
    },
    groupOutreach: {
      summary: 'Ibikorwa byo gufasha imiryango, urubyiruko n’abatishoboye mu bice bitandukanye.',
      bullets: [
        'Ubufasha bugenerwa abaturage',
        'Ibikorwa by’ubuzima n’urubyiruko',
        'Inkuru n’amafoto y’ibyagezweho',
      ],
    },
    groupGallery: {
      summary: 'Reba amafoto n’amashusho y’ibitaramo, imikino, filime n’ibikorwa byo gufasha.',
      bullets: [
        'Shungura ku cyiciro wifuza',
        'Fungura amafoto n’amashusho mu bunini',
        'Amashusho mashya y’ibikorwa byacu',
      ],
    },
    groupNews: {
      summary: 'Amakuru mashya, amatangazo n’inkuru z’ibikorwa bya ISHANGI GROUP.',
      bullets: [
        'Amatangazo mashya y’ibitaramo n’imikino',
        'Incamake z’ibyabaye n’ibiganiro',
        'Inkuru z’iterambere mu muryango',
      ],
    },
    groupContact: {
      summary: 'Vugana na ISHANGI GROUP ku bibazo by’itangazamakuru, ibitaramo cyangwa ubufatanye.',
      bullets: [
        'Ubufasha bwihuse kuri telefoni na WhatsApp',
        'Ubufatanye mu bitaramo, siporo n’ibiganiro',
        'Dukorera i Ruhango mu Ntara y’Amajyepfo',
      ],
    },
  },
  fr: {
    home: {
      summary: 'Phytothérapie fiable, soins médicaux et formations pratiques depuis Ruhango partout au Rwanda.',
      bullets: [
        'Médicaments naturels et généraux certifiés',
        'Consultations médicales en clinique et en ligne',
        'Siège à Ruhango et livraison nationale',
      ],
    },
    catalog: {
      summary: 'Découvrez nos plantes médicinales et produits disponibles avec posologie et tarifs clairs.',
      bullets: [
        'Filtrez par catégorie, stock ou Rx/OTC',
        'Consultez composition, usage et prix',
        'Commandez en ligne ou via WhatsApp',
      ],
    },
    news: {
      summary: 'Dernières actualités sur nos plantes médicinales, conseils médicaux et activités de l’entreprise.',
      bullets: [
        'Guides santé et phytothérapie',
        'Vidéos et conseils de nos médecins',
        'Actualités ISHANGI et questions fréquentes',
      ],
    },
    about: {
      summary: 'Entreprise rwandaise de santé et phytothérapie basée à Ruhango, dirigée par Dr. Tugirimana Victor.',
      bullets: [
        'Normes strictes de qualité et d’hygiène',
        'Accompagnement clinique éthique et attentif',
        'Au service des familles et établissements de santé',
      ],
    },
    services: {
      summary: 'Consultations médicales, conseils pharmaceutiques et distribution en gros dans tout le Rwanda.',
      bullets: [
        'Consultations en clinique et à distance',
        'Délivrance sûre et conseils posologiques',
        'Approvisionnement des pharmacies et hôpitaux',
      ],
    },
    doctors: {
      summary: 'Découvrez nos médecins spécialistes et réservez votre consultation en quelques clics.',
      bullets: [
        'Spécialités, tarifs et créneaux disponibles',
        'Réservation directe avec confirmation',
        'Suivi rapide par téléphone ou WhatsApp',
      ],
    },
    virtualCare: {
      summary: 'Consultez un médecin ISHANGI en toute confidentialité depuis chez vous par vidéo, appel ou WhatsApp.',
      bullets: [
        'Choisissez votre médecin et votre horaire',
        'Échange confidentiel et conseils précis',
        'Commande et livraison de vos produits',
      ],
    },
    promotions: {
      summary: 'Offres spéciales, remises saisonnières et annonces officielles de nos médecins.',
      bullets: [
        'Réductions vérifiées et offres en cours',
        'Accès direct aux produits concernés',
        'Annonces médicales et campagnes santé',
      ],
    },
    training: {
      summary: 'Formations pratiques en Fabrication de Savon, Culture de Champignons et Fabrication de Jus.',
      bullets: [
        '3 formations pratiques pour 30 000 RWF',
        'Calendrier ouvert et inscription en ligne',
        'Certificat officiel après les 3 modules',
      ],
    },
    certificates: {
      summary: 'Suivez votre progression, téléchargez votre certificat PDF ou vérifiez un identifiant.',
      bullets: [
        'Suivi en temps réel des modules validés',
        'Téléchargement et impression PDF officiel',
        'Vérification publique instantanée par ID',
      ],
    },
    wholesale: {
      summary: 'Tarifs grossistes, devis rapides et inscription partenaire pour pharmacies, cliniques et hôpitaux.',
      bullets: [
        'Simulateur de remises sur volume',
        'Inscription simple comme partenaire',
        'Livraison fiable à travers le Rwanda',
      ],
    },
    locations: {
      summary: 'Localisez notre siège de Ruhango, nos agences et nos pharmacies partenaires sur la carte.',
      bullets: [
        'Filtrez par province, district ou type',
        'Numéros directs pour chaque point',
        'Itinéraire GPS en un clic',
      ],
    },
    track: {
      summary: 'Vérifiez en direct le statut de votre commande de médicaments ou de votre rendez-vous médical.',
      bullets: [
        'Saisissez une référence commande (ISH-...)',
        'Ou une référence rendez-vous (APT-...)',
        'Consultez la confirmation et l’avancement',
      ],
    },
    contact: {
      summary: 'Contactez directement notre équipe à Ruhango par téléphone, WhatsApp ou formulaire.',
      bullets: [
        'Téléphone & WhatsApp : +250 785 408 252',
        'E-mail : info@ishangicompany.com',
        'Lun–Sam, 08:00 – 19:00 · Siège Ruhango',
      ],
    },
    groupHome: {
      summary: 'La filiale médias, sport, talents, cinéma et actions communautaires de ISHANGI COMPANY LTD.',
      bullets: [
        'Ishangi Radio & TV en direct',
        'Sport, football et concours de talents',
        'Cinéma local et actions solidaires',
      ],
    },
    groupAbout: {
      summary: 'Notre mission, notre vision et notre impact communautaire au sein de ISHANGI COMPANY LTD.',
      bullets: [
        'Médias de proximité et culture positive',
        'Promotion des jeunes par le sport et l’art',
        'Filiale officielle de ISHANGI COMPANY LTD',
      ],
    },
    groupRadio: {
      summary: 'Regardez Ishangi TV, écoutez la Radio en direct et retrouvez nos émissions enregistrées.',
      bullets: [
        'Flux TV et Radio en ligne',
        'Grille des programmes et animateurs',
        'Interviews et vidéothèque à la demande',
      ],
    },
    groupEntertainment: {
      summary: 'Concerts, spectacles culturels et événements de divertissement organisés par ISHANGI GROUP.',
      bullets: [
        'Spectacles et festivals à venir',
        'Dates, lieux et temps forts',
        'Programmes ouverts à toute la famille',
      ],
    },
    groupSports: {
      summary: 'Tournois sportifs, calendriers d’équipes et initiatives pour la jeunesse.',
      bullets: [
        'Compétitions et tournois régionaux',
        'Accès direct aux matchs de Football',
        'Encouragement du sport communautaire',
      ],
    },
    groupFootball: {
      summary: 'Suivez les prochains matchs de football, les résultats officiels et les photos.',
      bullets: [
        'Calendrier des prochains matchs',
        'Scores et résultats validés',
        'Galerie photo des rencontres',
      ],
    },
    groupTalent: {
      summary: 'Concours mettant en lumière les jeunes talents en musique, art et scène.',
      bullets: [
        'Auditions et dates des éditions',
        'Candidats et lauréats mis en avant',
        'Accompagnement des jeunes artistes',
      ],
    },
    groupFilms: {
      summary: 'Films rwandais originaux, bandes-annonces et distributions produits par ISHANGI GROUP.',
      bullets: [
        'Sorties de films et résumés',
        'Affiches, bandes-annonces et casting',
        'Créations locales inspirantes',
      ],
    },
    groupOutreach: {
      summary: 'Actions solidaires soutenant les familles, les jeunes et les communautés locales.',
      bullets: [
        'Campagnes d’aide directe sur le terrain',
        'Initiatives santé et jeunesse',
        'Bilans et témoignages en images',
      ],
    },
    groupGallery: {
      summary: 'Parcourez nos photos et vidéos d’événements, de matchs, de tournages et d’actions sociales.',
      bullets: [
        'Filtrez par sport, cinéma ou événements',
        'Visionneuse photo et vidéo plein écran',
        'Mise à jour continue sur le terrain',
      ],
    },
    groupNews: {
      summary: 'Annonces officielles, comptes rendus d’événements et actualités de ISHANGI GROUP.',
      bullets: [
        'Dernières annonces et programmes',
        'Résumés sportifs et médiatiques',
        'Temps forts de la communauté',
      ],
    },
    groupContact: {
      summary: 'Contactez ISHANGI GROUP pour les médias, partenariats d’événements ou projets communautaires.',
      bullets: [
        'Réponse rapide par téléphone et WhatsApp',
        'Demandes médias, sport et sponsoring',
        'Basé à Ruhango, Province du Sud',
      ],
    },
  },
};
