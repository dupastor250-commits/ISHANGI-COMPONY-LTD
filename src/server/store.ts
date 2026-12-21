import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Branch, BranchInventory, Product, StoreData, TrainingProgram } from '../types.ts';
import {
  checkSupabaseSchemaReady,
  getSupabaseAdminClient,
  readStoreFromSupabase,
  writeStoreToSupabase,
} from './supabase.ts';
import { ISHANGI_CATEGORIES_SEED, buildIshangiCatalogSeed } from './ishangiCatalogSeed.ts';

const IS_SERVERLESS = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const BUNDLED_DATA_DIR = path.resolve(process.cwd(), 'data');
const BUNDLED_STORE_PATH = path.join(BUNDLED_DATA_DIR, 'ishangi-store.json');
export const BUNDLED_UPLOADS_DIR = path.join(BUNDLED_DATA_DIR, 'uploads');
export const BUNDLED_VIDEO_UPLOADS_DIR = path.join(BUNDLED_DATA_DIR, 'videos');

const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), 'ishangi-data')
  : BUNDLED_DATA_DIR;
const STORE_PATH = path.join(DATA_DIR, 'ishangi-store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const VIDEO_UPLOADS_DIR = path.join(DATA_DIR, 'videos');

export function isAuthorizedImagePath(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/videos/')) return false;
  return (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/pdf-products/') ||
    trimmed.startsWith('/assets/aistudio/') ||
    trimmed.startsWith('/assets/generated/')
  );
}

export const OFFICIAL_COMPANY_LOGO = '/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg';
export const UPLOADED_CEO_HERO_IMAGE = OFFICIAL_COMPANY_LOGO;
const LEGACY_CEO_BANNER_IMAGE = '/assets/aistudio/Ishangi_Company_Rwanda_Corporate_Banner_21aa1439.png';
const PREVIOUS_CEO_SCREENSHOT = '/assets/aistudio/Screenshot_2026-11-25_171935_cc522dc8.png';

export function sanitizeAuthorizedImage(value: unknown): string {
  return isAuthorizedImagePath(value) ? value.trim() : '';
}

function fixLegacyDirectorString(value: string): string {
  return value.replace(/Twiringiyimana\s+Victor/gi, 'Tugirimana Victor');
}

function normalizeDirectorName(value?: string | null): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return 'Dr. Tugirimana Victor';
  if (/^Tugirimana\s+Victor$/i.test(trimmed)) return 'Dr. Tugirimana Victor';
  return fixLegacyDirectorString(trimmed);
}

function createInitialStoreData(): StoreData {
  const now = new Date().toISOString();
  const ruhangoBranchId = 'branch-ruhango-hq';
  const seededCatalog = buildIshangiCatalogSeed(now, ruhangoBranchId);

  return {
    categories: ISHANGI_CATEGORIES_SEED,
    products: seededCatalog.products,
    discountRules: [
      {
        id: 'rule-tier-5-9',
        name: {
          rw: 'Igabanyirizwa ry’Ubunini (Amakarito 5–9)',
          en: 'Volume Saver (5–9 Packages)',
          fr: 'Remise Volume (5–9 Unités)',
        },
        active: true,
        minQuantity: 5,
        maxQuantity: 9,
        discountPercent: 15,
        productId: null,
        categoryId: null,
        customerType: 'all',
        minOrderAmountRwf: 0,
        startDate: null,
        endDate: null,
        priority: 10,
      },
      {
        id: 'rule-tier-10',
        name: {
          rw: 'Igiciro cy’Abaranguzi ku Makarito 10 (30%)',
          en: 'Standard Wholesale 10-Pack (30% Off)',
          fr: 'Tarif Grossiste 10 Unités (-30%)',
        },
        active: true,
        minQuantity: 10,
        maxQuantity: 10,
        discountPercent: 30,
        productId: null,
        categoryId: null,
        customerType: 'all',
        minOrderAmountRwf: 0,
        startDate: null,
        endDate: null,
        priority: 20,
      },
      {
        id: 'rule-tier-11-plus',
        name: {
          rw: 'Igabanyirizwa ry’Abafatanyabikorwa (11+)',
          en: 'Distributor & Pharmacy Bulk Tier (11+)',
          fr: 'Tarif Distributeur Grand Volume (11+)',
        },
        active: true,
        minQuantity: 11,
        maxQuantity: null,
        discountPercent: 35,
        productId: null,
        categoryId: null,
        customerType: 'all',
        minOrderAmountRwf: 0,
        startDate: null,
        endDate: null,
        priority: 30,
      },
    ],
    branches: [
      {
        id: ruhangoBranchId,
        name: 'ISHANGI Head Office — Rurango / Ruhango',
        locationName: 'Rurango / Ruhango Headquarters',
        province: 'Southern Province',
        district: 'Ruhango',
        sector: 'Rurango',
        addressDescription: 'Headquarters (Rurango) — Contact office for exact directions',
        locationType: 'branch',
        latitude: -2.2356,
        longitude: 29.7805,
        phone: '+250 785 408 252',
        managerName: 'Dr. Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 18:00',
        description: {
          rw: 'Icyicaro gikuru cya ISHANGI COMPANY LTD (Rurango / Ruhango), gitanga serivisi z’ubuvuzi, farumasi, amahugurwa yo gukora isabune, ibihumyo n’umutobe, n’ibikorwa bya ISHANGI GROUP.',
          en: 'Headquarters of ISHANGI COMPANY LTD (Rurango / Ruhango), housing medical consultations, online & retail pharmacy, production training center, and ISHANGI GROUP coordination.',
          fr: 'Siège social d’ISHANGI COMPANY LTD (Rurango / Ruhango) : consultations médicales, pharmacie, centre de formation et coordination d’ISHANGI GROUP.',
        },
        image: '',
        status: 'active',
        services: ['Medical Consultations', 'Doctor Appointments', 'Retail & Wholesale Pharmacy', 'Training & Certification Center'],
        isHeadquarters: true,
        createdAt: now,
      },
      {
        id: 'branch-bugesera-gashora',
        name: 'ISHANGI — Bugesera – Gashora',
        locationName: 'Bugesera – Gashora',
        province: 'Eastern Province',
        district: 'Bugesera',
        sector: 'Gashora',
        addressDescription: 'Bugesera – Gashora operational area (contact office for exact directions)',
        locationType: 'branch',
        latitude: -2.203,
        longitude: 30.228,
        phone: '+250 781 968 980',
        managerName: 'Dr. Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 17:30',
        description: {
          rw: 'Ishami rya ISHANGI COMPANY LTD muri Bugesera – Gashora ritanga ubuvuzi, imiti yizewe, n’ubufasha mu buhinzi bw’ibihumyo n’amahugurwa.',
          en: 'ISHANGI COMPANY LTD operational center in Bugesera – Gashora providing pharmacy access, community health support, and local product distribution.',
          fr: 'Centre opérationnel ISHANGI COMPANY LTD à Bugesera – Gashora pour la pharmacie et la distribution locale.',
        },
        image: '',
        status: 'active',
        services: ['Pharmacy Counter', 'Community Outreach', 'Order Pickup'],
        isHeadquarters: false,
        createdAt: now,
      },
      {
        id: 'branch-ngororero-gatega',
        name: 'ISHANGI — Ngororero – Gatega',
        locationName: 'Ngororero – Gatega',
        province: 'Western Province',
        district: 'Ngororero',
        sector: 'Gatega',
        addressDescription: 'Ngororero – Gatega operational area (contact office for exact directions)',
        locationType: 'branch',
        latitude: -1.867,
        longitude: 29.625,
        phone: '+250 722 508 252',
        managerName: 'Dr. Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 17:30',
        description: {
          rw: 'Ishami rya Ngororero – Gatega ritanga serivisi za farumasi, kugura imiti no kwakira abifuza amahugurwa ya ISHANGI.',
          en: 'ISHANGI COMPANY LTD branch in Ngororero – Gatega supporting regional medicine access, consultation referrals, and training outreach.',
          fr: 'Antenne d’ISHANGI COMPANY LTD à Ngororero – Gatega pour l’accès aux médicaments et les formations.',
        },
        image: '',
        status: 'active',
        services: ['Pharmacy Access', 'Training Registration Desk', 'Order Pickup'],
        isHeadquarters: false,
        createdAt: now,
      },
      {
        id: 'branch-nyamagabe-gasarenda',
        name: 'ISHANGI — Nyamagabe – Gasarenda',
        locationName: 'Nyamagabe – Gasarenda',
        province: 'Southern Province',
        district: 'Nyamagabe',
        sector: 'Gasarenda',
        addressDescription: 'Nyamagabe – Gasarenda operational area (contact office for exact directions)',
        locationType: 'distribution',
        latitude: -2.468,
        longitude: 29.471,
        phone: '+250 736 406 274',
        managerName: 'Dr. Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 17:30',
        description: {
          rw: 'Ikigo cya ISHANGI i Nyamagabe – Gasarenda gishinzwe ikwirakwiza ry’imiti, umusaruro n’ubufasha ku baturage.',
          en: 'ISHANGI operational presence in Nyamagabe – Gasarenda supporting medicine distribution, herbal supply, and community workshops.',
          fr: 'Présence opérationnelle à Nyamagabe – Gasarenda pour la distribution médicale et les ateliers communautaires.',
        },
        image: '',
        status: 'active',
        services: ['Regional Distribution', 'Medicine Supply', 'Production Coordination'],
        isHeadquarters: false,
        createdAt: now,
      },
      {
        id: 'branch-burera',
        name: 'ISHANGI — Burera',
        locationName: 'Burera',
        province: 'Northern Province',
        district: 'Burera',
        sector: '',
        addressDescription: 'Burera operational area (contact office for exact directions)',
        locationType: 'distribution',
        latitude: -1.483,
        longitude: 29.833,
        phone: '+250 785 408 252',
        managerName: 'Dr. Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 17:30',
        description: {
          rw: 'Ibikorwa bya ISHANGI COMPANY LTD mu Karere ka Burera byibanda ku ikwirakwiza ry’imiti n’ubukangurambaga ku buzima.',
          en: 'ISHANGI COMPANY LTD operations in Burera serving Northern Province communities with trusted medicines and health outreach.',
          fr: 'Opérations d’ISHANGI COMPANY LTD dans le district de Burera au service de la Province du Nord.',
        },
        image: '',
        status: 'active',
        services: ['Regional Medicine Supply', 'Community Support', 'Wholesale Delivery'],
        isHeadquarters: false,
        createdAt: now,
      },
      {
        id: 'branch-nagasabo',
        name: 'ISHANGI — Gasabo',
        locationName: 'Gasabo',
        province: 'Kigali City',
        district: 'Gasabo',
        sector: '',
        addressDescription: 'Gasabo operational area (contact office for exact directions)',
        locationType: 'distribution',
        latitude: -1.944,
        longitude: 30.088,
        phone: '+250 725 787 468',
        managerName: 'Dr. Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 18:00',
        description: {
          rw: 'Ibikorwa bya ISHANGI i Gasabo bifasha mu kugeza imiti ku bakiriya n’ibikorwa bya ISHANGI GROUP.',
          en: 'ISHANGI operational presence in Gasabo supporting product distribution, customer pickups, and ISHANGI GROUP media coordination.',
          fr: 'Présence d’ISHANGI à Gasabo pour la distribution et la coordination d’ISHANGI GROUP.',
        },
        image: '',
        status: 'active',
        services: ['Distribution Hub', 'Order Pickup', 'ISHANGI GROUP Desk'],
        isHeadquarters: false,
        createdAt: now,
      },
      {
        id: 'branch-rusizi',
        name: 'ISHANGI — Rusizi',
        locationName: 'Rusizi',
        province: 'Western Province',
        district: 'Rusizi',
        sector: '',
        addressDescription: 'Rusizi operational area (contact office for exact directions)',
        locationType: 'branch',
        latitude: -2.4846,
        longitude: 28.9075,
        phone: '+250 729 627 702',
        managerName: 'Dr. Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 17:30',
        description: {
          rw: 'Ishami rya ISHANGI COMPANY LTD mu Karere ka Rusizi ritanga imiti yizewe, inama z’ubuzima n’ubufasha ku bakiriya.',
          en: 'ISHANGI COMPANY LTD branch in Rusizi supporting medicine access, customer orders, and community health outreach.',
          fr: 'Antenne d’ISHANGI COMPANY LTD à Rusizi pour l’accès aux médicaments et le suivi des commandes.',
        },
        image: '',
        status: 'active',
        services: ['Pharmacy Counter', 'Order Pickup', 'Community Outreach'],
        isHeadquarters: false,
        createdAt: now,
      },
      {
        id: 'branch-huye',
        name: 'ISHANGI — Huye',
        locationName: 'Huye',
        province: 'Southern Province',
        district: 'Huye',
        sector: '',
        addressDescription: 'Huye operational area (contact office for exact directions)',
        locationType: 'branch',
        latitude: -2.5967,
        longitude: 29.7394,
        phone: '+250 785 408 252',
        managerName: 'Dr. Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 17:30',
        description: {
          rw: 'Ishami rya ISHANGI COMPANY LTD mu Karere ka Huye ritanga serivisi za farumasi, kugura imiti n’ubufasha bw’ubuzima.',
          en: 'ISHANGI COMPANY LTD branch in Huye serving Southern Province customers with medicines and health guidance.',
          fr: 'Antenne d’ISHANGI COMPANY LTD à Huye pour les médicaments et l’accompagnement santé.',
        },
        image: '',
        status: 'active',
        services: ['Pharmacy Counter', 'Order Pickup', 'Consultation Support'],
        isHeadquarters: false,
        createdAt: now,
      },
    ],
    inventory: seededCatalog.inventory,
    stockMovements: [
      {
        id: 'mov-init-1',
        branchId: ruhangoBranchId,
        productId: seededCatalog.products[0].id,
        type: 'addition',
        quantityDelta: seededCatalog.inventory[0].quantity,
        previousQty: 0,
        newQty: seededCatalog.inventory[0].quantity,
        note: 'Initial Ruhango HQ stock',
        targetBranchId: null,
        actorName: 'System Seed',
        createdAt: now,
      },
    ],
    orders: [],
    doctors: [
      {
        id: 'doc-victor',
        fullName: 'Dr. Tugirimana Victor',
        specialty: {
          rw: 'Umuyobozi w’Ikigo & Inzobere mu Buvuzi bw’Ibimera n’Ubuvuzi Rusange',
          en: 'Company Director & Medical / Herbal Healthcare Specialist',
          fr: 'Directeur & Spécialiste en Soins et Médecine par les Plantes',
        },
        qualifications: 'Administrator-managed qualifications',
        bio: {
          rw: 'Umuyobozi wa ISHANGI COMPANY LTD i Ruhango. Uyobora serivisi z’ubuvuzi, inama z’ubuzima n’ikwirakwiza ry’imiti yizewe mu Rwanda.',
          en: 'Director of ISHANGI COMPANY LTD in Ruhango, overseeing clinical consultations, patient guidance, and quality medicine distribution.',
          fr: 'Directeur d’ISHANGI COMPANY LTD à Ruhango, supervisant les consultations et la distribution médicale.',
        },
        services: ['Medical Consultations', 'Herbal Medicine Guidance', 'Healthcare Advice'],
        consultationFeeRwf: 5000,
        availability: 'Mon – Sat · 08:30 – 17:00',
        phone: '+250 785 408 252',
        email: 'ishangicompony@gmail.com',
        photoUrl: '/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg',
        status: 'active',
        featured: true,
        isDemoEntry: false,
        createdAt: now,
      },
    ],
    appointments: [],
    promotions: [
      {
        id: 'promo-seasonal-wellness',
        title: {
          rw: 'Gahunda y’Ubuvuzi n’Igabanyirizwa ry’Imiti y’Ibimera',
          en: 'Seasonal Natural Wellness & Consultation Promotion',
          fr: 'Offre Santé Naturelle & Accompagnement Médical',
        },
        description: {
          rw: 'Abakiriya n’amafarumasi babona inama za muganga w’ibimera ndetse n’igabanyirizwa ku makarito 5+ yo mu bubiko bwa ISHANGI.',
          en: 'Patients and partner clinics benefit from volume savings (from 15% on 5+ packages) and priority pharmacist guidance across ISHANGI herbal formulas.',
          fr: 'Patients et cliniques partenaires bénéficient de remises de volume dès 5 unités et de conseils pharmaceutiques personnalisés.',
        },
        discountText: '15% – 35% Volume Savings',
        startDate: now.slice(0, 10),
        endDate: '2026-12-31',
        relatedProductId: seededCatalog.products[0]?.id ?? null,
        relatedService: 'Pharmacy & Medical Consultation',
        announcedBy: 'Dr. Tugirimana Victor',
        imageUrl: '',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ],
    trainingPrograms: [
      {
        id: 'trn-prog-soap',
        key: 'soap_making',
        title: {
          rw: 'Gukora Isabune (Soap Making)',
          en: 'Soap Making',
          fr: 'Fabrication de Savon',
        },
        shortSummary: {
          rw: 'Kwiga gukora isabune y’isuku n’iy’ubuvuzi mu buryo bw’umwimerere n’ubuziranenge.',
          en: 'Practical training in formulating natural, hygienic liquid and bar soaps using safe production standards.',
          fr: 'Formation pratique à la formulation de savons naturels et hygiéniques selon les normes de qualité.',
        },
        description: {
          rw: 'Iki cyiciro cyigisha intambwe ku ntambwe uko bapima ibikoresho, uburyo bwo kuvanga amavuta n’ibimera bikora isabune ifite isuku, kuyifunga no kuyigeza ku isoko.',
          en: 'Participants learn raw material measurement, saponification safety, botanical infusion, curing, packaging, and small-enterprise hygiene standards.',
          fr: 'Les participants apprennent le dosage des matières premières, la saponification sécurisée, l’infusion botanique et le conditionnement.',
        },
        benefits: {
          rw: 'Ubumenyi ngiro bwo kwihangira imirimo, kugabanya ibishingwe n’ubushobozi bwo gukora ibicuruzwa bikenewe buri munsi.',
          en: 'Hands-on entrepreneurship skill, local market readiness, and foundational hygiene formulation knowledge.',
          fr: 'Compétence entrepreneuriale pratique, maîtrise de l’hygiène et autonomie de production locale.',
        },
        trainingProcess: {
          rw: '1. Amasomo y’ubuziranenge n’umutekano · 2. Gupima no kuvanga ibikoresho · 3. Kuyitunganya no kuyifunga neza.',
          en: '1. Safety & hygiene orientation · 2. Ingredient measurement & mixing · 3. Molding, curing, and commercial packaging.',
          fr: '1. Sécurité et hygiène · 2. Dosage et mélange · 3. Moulage, séchage et emballage.',
        },
        requirements: {
          rw: 'Kwiyandikisha mu mahugurwa ya ISHANGI (30,000 RWF ku mahugurwa yose uko ari atatu) no kwitabira imyitozo ngiro.',
          en: 'Active ISHANGI training registration (30,000 RWF covers all three certification tracks) and full practical attendance.',
          fr: 'Inscription active au programme ISHANGI (30 000 RWF couvrant les 3 volets) et présence aux travaux pratiques.',
        },
        announcement: {
          rw: 'Amatariki y’icyiciro gishya atangazwa n’abarimu ba ISHANGI nyuma yo kwiyandikisha.',
          en: 'Upcoming cohort dates and workshop instructions are published by ISHANGI trainers in the schedule below.',
          fr: 'Les dates de session sont publiées par nos formateurs ci-dessous.',
        },
        durationText: 'Module 1 of 3',
        images: [],
        status: 'active',
        updatedAt: now,
      },
      {
        id: 'trn-prog-mushroom',
        key: 'mushroom_cultivation',
        title: {
          rw: 'Guhinga Ibihumyo (Mushroom Cultivation)',
          en: 'Mushroom Cultivation',
          fr: 'Culture des Champignons',
        },
        shortSummary: {
          rw: 'Amahugurwa yo guhinga ibihumyo bitanga umusaruro mwiza mu mwanya muto.',
          en: 'Comprehensive practical instruction in substrate preparation, spawning, humidity control, and harvesting.',
          fr: 'Formation pratique à la préparation des substrats, l’ensemencement, la gestion de l’humidité et la récolte.',
        },
        description: {
          rw: 'Abanyeshuri biga gutegura imifuka y’ibihumyo, gukoresha imbuto nziza, kugenzura ubuhehere n’umwuka, kurwanya indwara n’uburyo bwo gusarura no kubika ibihumyo.',
          en: 'Trainees master clean substrate sterilization, spawn inoculation, fruiting house climate care, contamination prevention, and post-harvest handling.',
          fr: 'Maîtrise de la stérilisation des substrats, de l’inoculation, du contrôle climatique et de la récolte.',
        },
        benefits: {
          rw: 'Umusaruro wihuse wuzuye intungamubiri n’amahirwe y’ubucuruzi mu miryango n’amasoko y’akarere.',
          en: 'High-nutrition crop production on compact space with fast turnaround and reliable household income potential.',
          fr: 'Production rapide à haute valeur nutritive sur surface réduite avec débouchés locaux.',
        },
        trainingProcess: {
          rw: '1. Gutegura ibikoresho n’imifuka · 2. Gutera imbuto mu isuku · 3. Kwita ku kazu k’ibihumyo no gusarura.',
          en: '1. Substrate prep & sterilization · 2. Clean inoculation & incubation · 3. Fruiting management & clean harvest.',
          fr: '1. Préparation des substrats · 2. Ensemencement propre · 3. Gestion de fructification et récolte.',
        },
        requirements: {
          rw: 'Kuba wariyandikishije muri gahunda ya ISHANGI (30,000 RWF) no gukora umukoro ngiro.',
          en: 'Registered participant in the ISHANGI 3-track certification program and completion of practical farm assessment.',
          fr: 'Participant inscrit au programme ISHANGI et validation pratique.',
        },
        announcement: {
          rw: 'Imyitozo ikorerwa mu mabwiriza y’isuku mu kigo cy’amahugurwa.',
          en: 'Trainers announce practical lab and greenhouse sessions directly in your participant portal.',
          fr: 'Les séances pratiques sont annoncées par les formateurs dans l’espace participant.',
        },
        durationText: 'Module 2 of 3',
        images: [],
        status: 'active',
        updatedAt: now,
      },
      {
        id: 'trn-prog-juice',
        key: 'juice_making',
        title: {
          rw: 'Gukora Umutobe (Juice Making)',
          en: 'Juice Making',
          fr: 'Production de Jus Naturels',
        },
        shortSummary: {
          rw: 'Kwiga gutunganya imitobe y’imbuto z’umwimerere mu isuku n’ubuziranenge.',
          en: 'Practical beverage processing covering fruit selection, hygienic extraction, preservation, and bottling.',
          fr: 'Transformation des fruits : sélection, extraction hygiénique, conservation et mise en bouteille.',
        },
        description: {
          rw: 'Amahugurwa yigisha gutoranya imbuto nziza, isuku y’ibikoresho, gukora umutobe utangiza ubuzima, kuwubika igihe kirekire mu buryo bwizewe no kuwufunga neza.',
          en: 'Learners practice safe fruit sorting, food-grade sanitization, natural extraction, pasteurization and preservation methods, labeling, and shelf-life quality.',
          fr: 'Tri des fruits, désinfection alimentaire, extraction naturelle, pasteurisation et mise en bouteille.',
        },
        benefits: {
          rw: 'Kugabanya kwangirika kw’imbuto no guhanga ibinyobwa bifite agaciro n’ubuziranenge.',
          en: 'Value addition to local Rwandan fruit harvests and safe production skills for food & beverage entrepreneurs.',
          fr: 'Valorisation des récoltes locales et compétences professionnelles en transformation alimentaire.',
        },
        trainingProcess: {
          rw: '1. Isuku n’amabwiriza y’ibiribwa · 2. Gutoranya no gukamura imbuto · 3. Guteka, gupfunyika no kuringaniza igiciro.',
          en: '1. Food safety & hygiene · 2. Extraction & blending · 3. Safe preservation, bottling & quality check.',
          fr: '1. Hygiène alimentaire · 2. Extraction · 3. Conservation et mise en bouteille.',
        },
        requirements: {
          rw: 'Kwitabira amasomo yose n’isuzuma ngiro kugira ngo uhabwe impamyabumenyi ya ISHANGI.',
          en: 'Full attendance and practical demonstration; completion alongside Soap Making and Mushroom Cultivation unlocks certification.',
          fr: 'Présence complète et validation pratique pour l’obtention du certificat ISHANGI.',
        },
        announcement: {
          rw: 'Urangije ibyiciro byose uko ari bitatu ni we uhabwa Impamyabumenyi yemewe ya ISHANGI COMPANY LTD.',
          en: 'Completing all three modules (Soap Making, Mushroom Cultivation, and Juice Making) qualifies you for the official ISHANGI Certificate.',
          fr: 'La réussite des trois modules donne droit au certificat officiel ISHANGI COMPANY LTD.',
        },
        durationText: 'Module 3 of 3',
        images: [],
        status: 'active',
        updatedAt: now,
      },
    ] as TrainingProgram[],
    trainingSchedules: [
      {
        id: 'trn-sched-next',
        programKey: 'all_programs',
        title: {
          rw: 'Icyiciro Gishya cy’Amahugurwa Yuzuye (Ibice 3)',
          en: 'Upcoming Complete 3-Program Certification Intake',
          fr: 'Prochaine Session Complète (3 Programmes)',
        },
        startDate: '2027-01-15',
        endDate: '2027-02-15',
        location: 'Rurango / Ruhango Headquarters',
        trainerName: 'ISHANGI Training Department',
        announcement: {
          rw: 'Kwiyandikisha birakinguye (30,000 RWF). Abarimu bazamenyesha abiyandikishije igihe amasomo atangira.',
          en: 'Registration is open (30,000 RWF fee). Registered participants receive exact session timetables from ISHANGI trainers.',
          fr: 'Les inscriptions sont ouvertes (30 000 RWF). Les formateurs confirmeront l’horaire exact aux inscrits.',
        },
        capacity: 30,
        status: 'upcoming',
        createdAt: now,
      },
    ],
    trainingRegistrations: [],
    certificates: [],
    groupMediaPrograms: [],
    groupActivities: [],
    galleryItems: [],
    wholesalePartners: [],
    videos: [
      {
        id: 'vid-sample-1',
        title: {
          rw: 'Uko ISHANGI COMPANY LTD Itanga Ubuvuzi Bufite Ireme',
          en: 'How ISHANGI COMPANY LTD Delivers Quality Healthcare & Trusted Medicines',
          fr: 'Comment ISHANGI COMPANY LTD Offre des Soins de Qualité',
        },
        description: {
          rw: 'Icyitegererezo cy’amashusho: umuyobozi ashobora kongeramo amashusho menshi avuye kuri YouTube, Vimeo cyangwa akohereza dosiye ya video.',
          en: 'Sample video item: administrators can add unlimited videos from YouTube, Vimeo, or upload video files directly from the Admin Dashboard.',
          fr: 'Vidéo de démonstration : ajoutez un nombre illimité de vidéos via YouTube, Vimeo ou téléversement direct.',
        },
        category: 'healthcare_education',
        sourceType: 'youtube',
        videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
        thumbnailUrl: '',
        featured: true,
        status: 'published',
        publishedAt: now.slice(0, 10),
        createdAt: now,
      },
    ],
    news: [
      {
        id: 'news-sample-1',
        title: {
          rw: 'ISHANGI COMPANY LTD Ikomeje Serivisi z’Ubuvuzi n’Imiti i Ruhango',
          en: 'ISHANGI COMPANY LTD Expands Healthcare Consultations & Wholesale Supply from Ruhango',
          fr: 'ISHANGI COMPANY LTD Développe ses Consultations et son Approvisionnement depuis Ruhango',
        },
        summary: {
          rw: 'Abakiriya ku giti cyabo, amafarumasi n’amavuriro bashobora gutumiza imiti cyangwa gusaba gahunda yo kubonana na muganga.',
          en: 'Patients, pharmacies, clinics, and hospitals can now order medicines online, apply as wholesale partners, and book doctor appointments.',
          fr: 'Commandes en ligne, partenariats grossistes et prise de rendez-vous médicaux désormais disponibles.',
        },
        content: {
          rw: 'Iri tangazo ry’icyitegererezo rishobora guhindurwa cyangwa kongerwaho andi makuru menshi mu buyobozi bwa ISHANGI COMPANY LTD.',
          en: 'Sample announcement article editable in the Admin Dashboard News & Videos manager.',
          fr: 'Article de démonstration modifiable depuis le panneau d’administration.',
        },
        category: 'Company News',
        imageUrl: '',
        status: 'published',
        publishedAt: now.slice(0, 10),
        createdAt: now,
      },
    ],
    inquiries: [],
    testimonials: [
      {
        id: 'test-demo-1',
        customerName: 'Umukiriya i Ruhango',
        title: {
          rw: 'Serivisi Yihuse n’Imiti Ifunze Neza',
          en: 'Responsive Healthcare Guidance & Reliable Packaging',
          fr: 'Accompagnement attentif et emballage soigné',
        },
        content: {
          rw: 'Iki ni icyitegererezo cy’ubuhamya. Umuyobozi ashyiraho ubuhamya bw’ukuri bwemejwe n’abakiriya.',
          en: 'Demonstration placeholder testimonial. Replace with verified, consented customer feedback in the Admin Dashboard.',
          fr: 'Témoignage de démonstration modifiable depuis l’administration.',
        },
        type: 'written',
        videoUrl: '',
        imageUrl: '',
        location: 'Ruhango, Rwanda',
        date: '2026-11-10',
        status: 'published',
        consentVerified: true,
        isDemoEntry: true,
        createdAt: now,
      },
    ],
    siteContent: {
      slogan: {
        rw: 'Ubuvuzi bufite ireme.',
        en: 'Quality Healthcare You Can Trust.',
        fr: 'Des soins de santé de qualité.',
      },
      announcementEnabled: true,
      announcement: {
        rw: 'Icyicaro gikuru i Ruhango, Rwanda · Serivisi z’ubuvuzi, imiti n’ubufasha bw’abaganga · Telefoni: +250 785 408 252',
        en: 'Head Office in Ruhango, Rwanda · Healthcare Services, Medicines & Wholesale Supply · Phone: +250 785 408 252',
        fr: 'Siège à Ruhango, Rwanda · Soins de santé, médicaments et vente en gros · Tél : +250 785 408 252',
      },
      heroHeadline: {
        rw: 'Ubuvuzi bufite ireme.',
        en: 'Quality Healthcare & Trusted Medicines.',
        fr: 'Des Soins de Qualité et des Médicaments Fiables.',
      },
      heroSubheadline: {
        rw: 'Turaguha serivisi z’ubuvuzi, imiti yizewe, n’ubufasha bw’abaganga. Tugufasha kubona ubuvuzi n’imiti bikwiye mu buryo bworoshye kandi bwizewe.',
        en: 'We provide healthcare services, reliable herbal and general medicines, wholesale distribution, and doctor consultation support across Rwanda.',
        fr: 'Nous offrons des services de santé, des médicaments fiables, une distribution en gros et un accompagnement médical au Rwanda.',
      },
      heroImage: UPLOADED_CEO_HERO_IMAGE,
      aboutHistory: {
        rw: 'ISHANGI COMPANY LTD iyoborwa na Dr. Tugirimana Victor i Ruhango mu Rwanda. Ikigo gitanga serivisi z’ubuvuzi, imiti y’ibimera n’imiti rusange, ubufasha bw’abaganga, n’ikwirakwiza ry’imiti ku mafarumasi, amavuriro n’abakiriya ku giti cyabo.',
        en: 'Led by Dr. Tugirimana Victor in Ruhango, Rwanda, ISHANGI COMPANY LTD delivers healthcare services, herbal and general medicines, medical consultations, and reliable distribution to pharmacies, clinics, hospitals, and individuals.',
        fr: 'Dirigée par le Dr Tugirimana Victor à Ruhango au Rwanda, ISHANGI COMPANY LTD fournit des services médicaux, des médicaments et une distribution fiable.',
      },
      aboutMission: {
        rw: 'Kugeza ku baturarwanda ubuvuzi bufite ireme, imiti yizewe n’ubufasha bw’abaganga mu buryo bworoshye, bwubaha ubuzima kandi bufite isuku.',
        en: 'To deliver accessible, quality healthcare services, reliable medicines, and professional medical consultations across Rwanda.',
        fr: 'Offrir des services de santé accessibles et de qualité ainsi que des médicaments fiables partout au Rwanda.',
      },
      aboutVision: {
        rw: 'Kuba ikigo cy’icyitegererezo mu Rwanda mu gutanga ubuvuzi bufite ireme, imiti yizewe n’imikoranire ihamye n’amavuriro n’amafarumasi.',
        en: 'To be a trusted national leader in accessible healthcare services, natural and general medicines, and institutional medical distribution.',
        fr: 'Devenir une référence nationale reconnue pour la qualité des soins et la distribution médicale.',
      },
      aboutValues: {
        rw: 'Icyizere, Ubuziranenge mu Buvuzi, Ubunyamwuga, Ubudahemuka, no Kwita ku Bakiriya.',
        en: 'Trust, Clinical Integrity, Quality Assurance, Accessibility, and Patient Care.',
        fr: 'Confiance, Intégrité Clinique, Assurance Qualité, Accessibilité et Écoute.',
      },
      qualityCommitment: {
        rw: 'Buri muti ugaragaza uburyo bwo kuwukoresha, uko ubikwa, icyitonderwa n’amakuru yemejwe n’ubuyobozi bw’ikigo.',
        en: 'Every medicine entry maintains administrator-verified composition, storage guidance, warnings, and clear supply availability.',
        fr: 'Chaque fiche médicament présente des informations vérifiées, des conseils de conservation et des précautions d’emploi.',
      },
      herbalApproach: {
        rw: 'Duhuza ubumenyi bw’ibimera gakondo n’amabwiriza y’isuku n’ubuziranenge mu buvuzi bwa none.',
        en: 'We unite responsible herbal preparation with structured medical consultation and modern hygiene oversight.',
        fr: 'Nous associons préparation botanique rigoureuse et encadrement médical moderne.',
      },
      distributionNetwork: {
        rw: 'Dutanga imiti ku giti cyabo no mu buryo bw’abaranguzi ku mafarumasi, amavuriro, ibitaro n’ibigo mu turere twose tw’u Rwanda.',
        en: 'Supplying individuals, pharmacies, clinics, hospitals, and medical organizations across Rwanda from our Ruhango headquarters.',
        fr: 'Approvisionnement des particuliers, pharmacies, cliniques et hôpitaux dans tout le Rwanda depuis Ruhango.',
      },
      companyProfile: {
        rw: 'ISHANGI COMPANY LTD · Intego: Ubuvuzi bufite ireme. · Umuyobozi: Dr. Tugirimana Victor · Ruhango, Rwanda.',
        en: 'ISHANGI COMPANY LTD · Quality Healthcare You Can Trust. · Director: Dr. Tugirimana Victor · Ruhango, Rwanda.',
        fr: 'ISHANGI COMPANY LTD · Des soins de santé de qualité. · Directeur : Dr Tugirimana Victor · Ruhango, Rwanda.',
      },
      directorName: 'Dr. Tugirimana Victor',
      directorRole: {
        rw: 'Umuyobozi Mukuru wa ISHANGI COMPANY LTD',
        en: 'Company Director',
        fr: 'Directeur Général',
      },
      phone: '+250 785 408 252',
      whatsapp: '+250785408252',
      email: 'ishangicompony@gmail.com',
      headOfficeAddress: {
        rw: 'Ruhango, Intara y’Amajyepfo, Rwanda',
        en: 'Ruhango, Southern Province, Rwanda',
        fr: 'Ruhango, Province du Sud, Rwanda',
      },
      openingHours: 'Mon – Sat: 08:00 – 18:00',
      socialLinks: {
        facebook: '',
        instagram: '',
        youtube: '',
        x: '',
        linkedin: '',
      },
      faqs: [
        {
          id: 'faq-1',
          question: {
            rw: 'Nashobora gutumiza imiti cyangwa gusaba gahunda ya muganga ntafite konti?',
            en: 'Can I order medicines or book a doctor appointment without creating an account?',
            fr: 'Puis-je commander des médicaments ou prendre rendez-vous sans compte ?',
          },
          answer: {
            rw: 'Yego. Ushobora gutumiza imiti cyangwa gusaba kubonana na muganga ako kanya ugahabwa nimero yo gukurikirana. Abakiriya n’abaranguzi bashobora no gufungura konti kugira ngo barebe amateka y’ibyo batumije.',
            en: 'Yes. You can place retail/wholesale orders or request a doctor appointment immediately and receive a tracking reference, or optionally sign in to manage your account history.',
            fr: 'Oui. Vous pouvez commander ou réserver une consultation immédiatement avec un numéro de suivi, ou créer un compte pour consulter votre historique.',
          },
          sortOrder: 1,
        },
        {
          id: 'faq-2',
          question: {
            rw: 'Amafarumasi, amavuriro n’ibitaro babona bate igiciro cy’abaranguzi?',
            en: 'How do pharmacies, clinics, and hospitals apply for wholesale pricing?',
            fr: 'Comment les pharmacies, cliniques et hôpitaux obtiennent-ils les tarifs grossistes ?',
          },
          answer: {
            rw: 'Jya mu gice cy’Abafatanyabikorwa wuzuze urupapuro rwo kwiyandikisha nk’umuranguzi cyangwa usabe devis. Ubuyobozi bwa ISHANGI buhita bugenzura ubusabe bwawe.',
            en: 'Visit the Partners & Wholesale section to submit your business registration and quotation request. Our Ruhango team reviews and approves custom wholesale pricing.',
            fr: 'Rendez-vous dans la section Partenaires pour soumettre votre inscription professionnelle et demander un devis.',
          },
          sortOrder: 2,
        },
      ],
      policies: {
        privacy: {
          rw: 'ISHANGI COMPANY LTD ikoresha amakuru y’abakiriya n’abarwayi mu ibanga rikomeye hagamijwe gutanga serivisi z’ubuvuzi, gahunda z’abaganga n’amakomandishi gusa.',
          en: 'ISHANGI COMPANY LTD safeguards patient and customer details strictly for healthcare coordination, appointments, and medicine fulfillment.',
          fr: 'ISHANGI COMPANY LTD protège les données des patients et clients exclusivement pour les soins et commandes.',
        },
        terms: {
          rw: 'Amakomandishi n’amasezerano y’abaranguzi yemezwa nyuma yo kugenzurwa n’ikipe ya ISHANGI COMPANY LTD i Ruhango.',
          en: 'Orders and wholesale allocations are confirmed subject to stock verification and company guidelines.',
          fr: 'Les commandes sont confirmées sous réserve de disponibilité et des conditions de l’entreprise.',
        },
        shipping: {
          rw: 'Imiti ishobora gufatirwa ku mashami cyangwa ikagezwa mu turere twose tw’u Rwanda.',
          en: 'Medicines can be picked up at active ISHANGI branches or dispatched nationwide across Rwanda.',
          fr: 'Retrait en agence ou livraison coordonnée dans tous les districts du Rwanda.',
        },
        returns: {
          rw: 'Imiti itafunguwe kandi ifite umufuniko utangiritse igenzurwa mu minsi 7 hifashishijwe +250 785 408 252.',
          en: 'Unopened medicines with intact tamper-evident seals may be reviewed within 7 days via +250 785 408 252.',
          fr: 'Les produits non ouverts avec sceau intact peuvent être examinés sous 7 jours au +250 785 408 252.',
        },
        medicalDisclaimer: {
          rw: 'ITANGAZO RY’UMUTEKANO W’UBUZIMA: Amakuru yo ku rubuga ntasimbura isuzuma rya muganga. Buri muti utangwa hakurikijwe amabwiriza yemejwe n’ubuyobozi bw’ikigo kandi ubuhamya bw’abakiriya bugaragaza ibyababayeho ku giti cyabo gusa.',
          en: 'MEDICAL NOTICE: Website content does not replace an in-person clinical diagnosis. Medicine information is verified by ISHANGI administrators, and customer testimonials represent individual experiences only.',
          fr: 'AVERTISSEMENT MÉDICAL : Le contenu informatif ne remplace pas un diagnostic clinique en personne.',
        },
      },
      aboutObjectives: {
        rw: '1. Gutanga serivisi z’ubuvuzi n’imiti yizewe ku barwayi n’ibigo by’ubuzima. 2. Guteza imbere ubumenyi ngiro mu gukora isabune, guhinga ibihumyo no gutunganya umutobe. 3. Gushyigikira urubyiruko n’umuryango binyuze muri ISHANGI GROUP.',
        en: '1. Deliver trustworthy healthcare consultations and reliable retail/wholesale medicines. 2. Equip citizens with certified practical skills in soap making, mushroom cultivation, and juice processing. 3. Advance youth media, sports, arts, and community outreach through ISHANGI GROUP.',
        fr: '1. Fournir des soins de santé fiables et des médicaments de qualité. 2. Former aux métiers pratiques (savon, champignons, jus). 3. Promouvoir les médias, le sport et l’action sociale via ISHANGI GROUP.',
      },
      groupIntro: {
        rw: 'ISHANGI GROUP ni ishami rikorera munsi ya ISHANGI COMPANY LTD ryita ku itangazamakuru (Ishangi Radio & TV Online), imyidagaduro, siporo, amarushanwa y’impano, sinema n’ibikorwa byo gufasha abaturage.',
        en: 'ISHANGI GROUP is the creative, media, sports, and social-impact subsidiary department operating under ISHANGI COMPANY LTD—uniting Ishangi Radio & TV Online, entertainment, football, talent discovery, film production, and community outreach.',
        fr: 'ISHANGI GROUP est la filiale de médias, sport, culture et impact social opérant sous ISHANGI COMPANY LTD.',
      },
      groupHistory: {
        rw: 'ISHANGI GROUP yashinzwe na ISHANGI COMPANY LTD kugira ngo igire uruhare mu guteza imbere imyidagaduro, impano z’urubyiruko, umupira w’amaguru no kugeza amakuru meza ku baturage.',
        en: 'Established as a subsidiary of ISHANGI COMPANY LTD to extend community connection beyond healthcare—supporting youth talent, community sports, broadcasting, and social outreach.',
        fr: 'Créée en tant que filiale d’ISHANGI COMPANY LTD pour soutenir la jeunesse, le sport, la diffusion médiatique et l’action sociale.',
      },
      groupMission: {
        rw: 'Guhanga udushya mu itangazamakuru, gufasha impano z’urubyiruko, guteza imbere siporo no gushyigikira imibereho myiza y’abaturage.',
        en: 'To inform, inspire, and unite communities through broadcasting, cultural arts, youth football, film, and transparent community support.',
        fr: 'Informer, inspirer et rassembler les communautés par les médias, les arts, le sport et l’entraide.',
      },
      groupVision: {
        rw: 'Kuba urubuga rw’icyitegererezo mu myidagaduro ifite indangagaciro, itangazamakuru ryubaka n’iterambere ry’impano mu Rwanda.',
        en: 'To become a respected regional platform for uplifting media, sports development, talent cultivation, and meaningful social impact under ISHANGI COMPANY LTD.',
        fr: 'Devenir une référence régionale en médias positifs, développement sportif et soutien communautaire.',
      },
      groupObjectives: {
        rw: 'Gukora ibiganiro byubaka kuri Radio & TV Online, gutegura amarushanwa y’umupira w’amaguru n’impano, gukina no gutunganya filime, no gufasha imiryango ikeneye ubufasha.',
        en: 'Operate Ishangi Radio & TV Online programs, organize structured football and talent events, produce inspiring cinema, and coordinate community outreach.',
        fr: 'Animer Ishangi Radio & TV Online, organiser des tournois et concours de talents, produire des films et soutenir la communauté.',
      },
      groupImpact: {
        rw: 'Ibikorwa byose bya ISHANGI GROUP bitangazwa n’ubuyobozi nyuma y’ibikorwa nyakuri byabaye mu baturage.',
        en: 'Published outreach activities, media broadcasts, sports events, and talent milestones are documented directly by ISHANGI administrators.',
        fr: 'Les activités, diffusions et initiatives communautaires sont documentées directement par l’équipe ISHANGI.',
      },
      radioStreamUrl: '',
      radioShowTitle: 'Ishangi Radio Online',
      tvStreamUrl: '',
      tvShowTitle: 'Ishangi TV Online',
      trainingRegistrationFeeRwf: 30000,
      companyDomain: process.env.COMPANY_DOMAIN || 'www.ishangicompany.com',
      groupDomain: process.env.GROUP_DOMAIN || 'group.ishangicompany.com',
      useExternalDomainLinks: false,
      announcementTarget: 'both',
    },
    users: [],
    auditLogs: [],
    newsletter: [],
  };
}

const LEGACY_INVENTED_PRICES: Record<string, number> = {
  'ISH-HW-001': 15000,
  'ISH-HS-002': 18000,
  'ISH-HW-003': 14000,
  'ISH-TH-004': 12000,
  'ISH-GW-005': 10000,
  'ISH-HS-006': 15000,
  'ISH-HW-007': 13500,
  'ISH-HW-008': 16000,
  'ISH-GW-009': 12500,
  'ISH-HS-010': 16500,
  'ISH-HS-011': 20000,
  'ISH-TH-012': 13000,
  'ISH-TH-013': 14500,
  'ISH-HS-014': 17500,
  'ISH-HS-015': 16000,
};

const OFFICIAL_ISHANGI_PRICE_LIST: Record<
  string,
  { name: string; retailPriceRwf: number; wholesalePriceRwf: number }
> = {
  'ISH-TH-004': { name: 'Umunyagasozi', retailPriceRwf: 8500, wholesalePriceRwf: 6000 },
  'ISH-TH-013': { name: 'Mudahusha', retailPriceRwf: 8500, wholesalePriceRwf: 6000 },
  'ISH-HW-007': { name: 'Sinamoni', retailPriceRwf: 5000, wholesalePriceRwf: 3000 },
  'ISH-TH-012': { name: 'Habatunemu', retailPriceRwf: 5000, wholesalePriceRwf: 3000 },
  'ISH-HS-014': { name: 'Lion Seragati', retailPriceRwf: 5000, wholesalePriceRwf: 3000 },
  'ISH-HW-003': { name: 'Rusendina', retailPriceRwf: 5000, wholesalePriceRwf: 3500 },
  'ISH-HW-008': { name: 'Ineza', retailPriceRwf: 5000, wholesalePriceRwf: 3000 },
  'ISH-HS-002': { name: 'Tongakati CPS', retailPriceRwf: 15000, wholesalePriceRwf: 11500 },
  'ISH-HS-016': { name: 'Green CPS', retailPriceRwf: 15000, wholesalePriceRwf: 13500 },
  'ISH-HW-001': { name: 'Ishangi Rowaga', retailPriceRwf: 5000, wholesalePriceRwf: 3000 },
  'ISH-HS-015': { name: 'Gisenge CPS', retailPriceRwf: 30000, wholesalePriceRwf: 26000 },
  'ISH-HS-017': { name: 'Redical', retailPriceRwf: 30000, wholesalePriceRwf: 26000 },
  'ISH-GW-018': { name: 'Totolpest', retailPriceRwf: 5000, wholesalePriceRwf: 3000 },
  'ISH-HW-019': { name: 'Terimbere Mugabo', retailPriceRwf: 5000, wholesalePriceRwf: 3000 },
  'ISH-HS-010': { name: 'Detocs', retailPriceRwf: 7000, wholesalePriceRwf: 4600 },
  'ISH-HS-006': { name: 'Ishangi Product', retailPriceRwf: 9500, wholesalePriceRwf: 7000 },
  'ISH-HS-011': { name: 'Colodey Combine', retailPriceRwf: 5000, wholesalePriceRwf: 3000 },
};

function hydrateStoreData(raw: Partial<StoreData>, localFallback?: StoreData): StoreData {
  const initial = createInitialStoreData();

  const existingCategories =
    raw.categories && raw.categories.length > 0 ? [...raw.categories] : [...initial.categories];
  const existingCatIds = new Set(existingCategories.map((c) => c.id));
  for (const seedCat of initial.categories) {
    if (!existingCatIds.has(seedCat.id)) {
      existingCategories.push(seedCat);
    }
  }

  const localProductsById = new Map((localFallback?.products ?? []).map((p) => [p.id, p]));
  const localProductsBySku = new Map((localFallback?.products ?? []).map((p) => [p.sku, p]));
  const seedProductsById = new Map(initial.products.map((p) => [p.id, p]));
  const seedProductsBySku = new Map(initial.products.map((p) => [p.sku, p]));
  const rawInventory = raw.inventory && raw.inventory.length > 0 ? [...raw.inventory] : [...initial.inventory];

  const mappedBaseProducts = (raw.products && raw.products.length > 0 ? raw.products : initial.products).map((p: any) => {
    const localMatch = localProductsById.get(p.id) ?? localProductsBySku.get(p.sku);
    const seedMatch = seedProductsById.get(p.id) ?? seedProductsBySku.get(p.sku);
    const currentImages: string[] = Array.isArray(p.images)
      ? p.images.filter((img: unknown): img is string => isAuthorizedImagePath(img))
      : [];
    const shouldUpgradePdf = Boolean(
      seedMatch &&
        seedMatch.images?.[0]?.startsWith('/assets/pdf-products/') &&
        !currentImages[0]?.startsWith('/assets/pdf-products/')
    );

    const legacyPrice = LEGACY_INVENTED_PRICES[p.sku];
    const shouldResetLegacyPrice =
      shouldUpgradePdf && typeof legacyPrice === 'number' && p.retailPriceRwf === legacyPrice;

    const officialEntry = OFFICIAL_ISHANGI_PRICE_LIST[p.sku];
    const isUnpricedLegacy =
      !p.retailPriceRwf ||
      p.retailPriceRwf <= 0 ||
      p.wholesalePriceRwf === null ||
      p.wholesalePriceRwf === undefined ||
      shouldResetLegacyPrice;
    const shouldApplyOfficialPrice = Boolean(officialEntry && isUnpricedLegacy);

    const hasPlaceholderName =
      typeof p.name?.en === 'string' && p.name.en.includes('Name Unclear');
    const resolvedName =
      shouldApplyOfficialPrice && officialEntry
        ? {
            en: officialEntry.name,
            rw: officialEntry.name,
            fr: officialEntry.name,
          }
        : shouldUpgradePdf && seedMatch
          ? seedMatch.name
          : {
              ...(p.name || { en: '', rw: '', fr: '' }),
              en: hasPlaceholderName && officialEntry ? officialEntry.name : (p.name?.en ?? ''),
              fr: hasPlaceholderName && officialEntry ? officialEntry.name : (p.name?.fr ?? ''),
              rw:
                hasPlaceholderName && officialEntry
                  ? officialEntry.name
                  : p.name?.rw === 'Igipfunyika cy’Imiti Rusange (Clinic/Pharmacy)'
                    ? 'Igipfunyika cy’Imiti Rusange y’Amavuriro n’Amafarumasi'
                    : (p.name?.rw ?? ''),
            };

    return {
      ...p,
      name: resolvedName,
      shortSummary: shouldUpgradePdf && seedMatch ? seedMatch.shortSummary : p.shortSummary,
      description: shouldUpgradePdf && seedMatch ? seedMatch.description : p.description,
      medicalUse:
        shouldUpgradePdf && seedMatch
          ? seedMatch.medicalUse
          : (p.medicalUse ?? { en: '', rw: '', fr: '' }),
      packaging: shouldUpgradePdf && seedMatch ? seedMatch.packaging : p.packaging,
      packageSize: shouldUpgradePdf && seedMatch ? seedMatch.packageSize : p.packageSize,
      ingredients: shouldUpgradePdf && seedMatch ? seedMatch.ingredients : p.ingredients,
      usageInfo: shouldUpgradePdf && seedMatch ? seedMatch.usageInfo : p.usageInfo,
      manufacturerInfo: shouldUpgradePdf && seedMatch ? seedMatch.manufacturerInfo : p.manufacturerInfo,
      registrationInfo: shouldUpgradePdf && seedMatch ? seedMatch.registrationInfo : p.registrationInfo,
      warnings: shouldUpgradePdf && seedMatch ? seedMatch.warnings : p.warnings,
      storageInstructions: shouldUpgradePdf && seedMatch ? seedMatch.storageInstructions : p.storageInstructions,
      images:
        shouldUpgradePdf && seedMatch
          ? seedMatch.images
          : currentImages.length === 0 && seedMatch && seedMatch.images.length > 0
            ? seedMatch.images
            : currentImages,
      retailPriceRwf:
        shouldApplyOfficialPrice && officialEntry
          ? officialEntry.retailPriceRwf
          : shouldResetLegacyPrice
            ? 0
            : p.retailPriceRwf,
      wholesalePriceRwf:
        shouldApplyOfficialPrice && officialEntry
          ? officialEntry.wholesalePriceRwf
          : shouldResetLegacyPrice
            ? null
            : p.wholesalePriceRwf,
      featured: shouldUpgradePdf ? true : p.featured,
      productOrigin: p.productOrigin ?? 'Rwanda',
      requiresPrescription:
        typeof p.requiresPrescription === 'boolean'
          ? p.requiresPrescription
          : Boolean(localMatch?.requiresPrescription ?? seedMatch?.requiresPrescription),
    };
  });

  // Deduplicate products that share the same SKU (keeping the entry with existing inventory/custom UUID)
  const keptBySku = new Map<string, Product>();
  const idRemap = new Map<string, string>();
  const invCountByProd = new Map<string, number>();
  for (const inv of rawInventory) {
    invCountByProd.set(inv.productId, (invCountByProd.get(inv.productId) ?? 0) + 1);
  }

  for (const prod of mappedBaseProducts) {
    const skuKey = (prod.sku || prod.id).trim();
    const existing = keptBySku.get(skuKey);
    if (!existing) {
      keptBySku.set(skuKey, prod);
    } else {
      const existingHasInv = (invCountByProd.get(existing.id) ?? 0) > 0;
      const candidateHasInv = (invCountByProd.get(prod.id) ?? 0) > 0;
      const candidatePreferLocal = !existingHasInv && candidateHasInv;
      if (candidatePreferLocal) {
        idRemap.set(existing.id, prod.id);
        keptBySku.set(skuKey, {
          ...prod,
          requiresPrescription: prod.requiresPrescription || existing.requiresPrescription,
          images: prod.images.length >= existing.images.length ? prod.images : existing.images,
        });
      } else {
        idRemap.set(prod.id, existing.id);
        keptBySku.set(skuKey, {
          ...existing,
          requiresPrescription: existing.requiresPrescription || prod.requiresPrescription,
          images: existing.images.length >= prod.images.length ? existing.images : prod.images,
        });
      }
    }
  }

  const baseProducts = Array.from(keptBySku.values());
  const existingProdIds = new Set(baseProducts.map((p) => p.id));
  const existingProdSkus = new Set(baseProducts.map((p) => p.sku));
  const mergedProducts = [...baseProducts];

  // Remap inventory and collapse duplicate (branchId, productId) rows
  const invMap = new Map<string, BranchInventory>();
  for (const inv of rawInventory) {
    const targetProductId = idRemap.get(inv.productId) ?? inv.productId;
    const key = `${inv.branchId}::${targetProductId}`;
    const prev = invMap.get(key);
    if (!prev) {
      invMap.set(key, { ...inv, productId: targetProductId });
    } else {
      invMap.set(key, {
        ...prev,
        quantity: Math.max(prev.quantity, inv.quantity),
      });
    }
  }
  const existingInventory = Array.from(invMap.values());

  for (const seedProd of initial.products) {
    if (!existingProdIds.has(seedProd.id) && !existingProdSkus.has(seedProd.sku)) {
      mergedProducts.push(seedProd);
      const seedInv = initial.inventory.find((i) => i.productId === seedProd.id);
      if (seedInv) {
        const targetBranchId =
          raw.branches?.find((b) => b.isHeadquarters)?.id ??
          raw.branches?.[0]?.id ??
          seedInv.branchId;
        existingInventory.push({
          ...seedInv,
          branchId: targetBranchId,
        });
      }
    }
  }

  const officialBranchPhoneById = new Map<string, string>([
    ['branch-ruhango-hq', '+250 785 408 252'],
    ['branch-bugesera-gashora', '+250 781 968 980'],
    ['branch-ngororero-gatega', '+250 722 508 252'],
    ['branch-nyamagabe-gasarenda', '+250 736 406 274'],
    ['branch-nagasabo', '+250 725 787 468'],
    ['branch-rusizi', '+250 729 627 702'],
    ['branch-huye', '+250 785 408 252'],
    ['branch-burera', '+250 785 408 252'],
  ]);
  const existingBranches = (raw.branches && raw.branches.length > 0 ? raw.branches : initial.branches).map((b: any) => {
    const rawPhone = typeof b.phone === 'string' ? b.phone.trim() : '';
    const isLegacyPhone = !rawPhone || rawPhone.replace(/\s+/g, '') === '+250785402252';
    const resolvedPhone = isLegacyPhone ? (officialBranchPhoneById.get(b.id) ?? rawPhone) : rawPhone;
    const isGasabo = b.id === 'branch-nagasabo';
    return {
      ...b,
      name: isGasabo && typeof b.name === 'string' ? b.name.replace(/Nagasabo/gi, 'Gasabo') : b.name,
      locationName: isGasabo && typeof b.locationName === 'string' ? b.locationName.replace(/Nagasabo/gi, 'Gasabo') : b.locationName,
      district: isGasabo && typeof b.district === 'string' ? b.district.replace(/Nagasabo/gi, 'Gasabo') : b.district,
      addressDescription: isGasabo && typeof b.addressDescription === 'string' ? b.addressDescription.replace(/Nagasabo/gi, 'Gasabo') : b.addressDescription,
      phone: resolvedPhone,
      image: sanitizeAuthorizedImage(b.image),
      province: b.province ?? 'Southern Province',
      locationType: b.locationType ?? 'branch',
      managerName: normalizeDirectorName(b.managerName),
    };
  });
  const existingBranchIds = new Set(existingBranches.map((b) => b.id));
  const branches: Branch[] = [...existingBranches];
  for (const seedBranch of initial.branches) {
    if (!existingBranchIds.has(seedBranch.id)) {
      branches.push(seedBranch);
    }
  }
  const rawSlogan = raw.siteContent?.slogan ?? initial.siteContent.slogan;
  const normalizedSlogan = {
    rw: rawSlogan.rw || initial.siteContent.slogan.rw,
    en:
      rawSlogan.en === 'Ubuvuzi bufite ireme. — Quality Healthcare You Can Trust.'
        ? 'Quality Healthcare You Can Trust.'
        : (rawSlogan.en ?? ''),
    fr:
      rawSlogan.fr === 'Ubuvuzi bufite ireme. — Des soins de santé de qualité.'
        ? 'Des soins de santé de qualité.'
        : (rawSlogan.fr ?? ''),
  };
  const rawProfile = raw.siteContent?.companyProfile ?? initial.siteContent.companyProfile;
  const normalizedProfile = {
    rw: fixLegacyDirectorString(rawProfile.rw || initial.siteContent.companyProfile.rw),
    en: fixLegacyDirectorString(
      rawProfile.en?.includes('Slogan: Ubuvuzi bufite ireme.')
        ? initial.siteContent.companyProfile.en
        : (rawProfile.en ?? '')
    ),
    fr: fixLegacyDirectorString(
      rawProfile.fr?.includes('Slogan : Ubuvuzi bufite ireme.')
        ? initial.siteContent.companyProfile.fr
        : (rawProfile.fr ?? '')
    ),
  };
  const rawAboutHistory = raw.siteContent?.aboutHistory ?? initial.siteContent.aboutHistory;
  const normalizedAboutHistory = {
    rw: fixLegacyDirectorString(rawAboutHistory.rw || initial.siteContent.aboutHistory.rw),
    en: fixLegacyDirectorString(rawAboutHistory.en || initial.siteContent.aboutHistory.en),
    fr: fixLegacyDirectorString(rawAboutHistory.fr || initial.siteContent.aboutHistory.fr),
  };

  const hasLegacyDirectorError = Boolean(
    raw.siteContent?.directorName && /Twiringiyimana/i.test(raw.siteContent.directorName)
  );
  const rawHero = sanitizeAuthorizedImage(raw.siteContent?.heroImage);
  const normalizedHeroImage =
    raw.siteContent?.heroImage === undefined ||
    (!rawHero && hasLegacyDirectorError) ||
    rawHero === PREVIOUS_CEO_SCREENSHOT ||
    rawHero === LEGACY_CEO_BANNER_IMAGE
      ? OFFICIAL_COMPANY_LOGO
      : rawHero;

  const fixLegacyPhoneText = (text: string): string =>
    text.replace(/\+250\s*785\s*402\s*252/g, '+250 785 408 252');
  const rawMainPhone = typeof raw.siteContent?.phone === 'string' ? raw.siteContent.phone.trim() : '';
  const normalizedPhone =
    !rawMainPhone || rawMainPhone.replace(/\s+/g, '') === '+250785402252'
      ? initial.siteContent.phone
      : rawMainPhone;
  const rawWhatsapp = typeof raw.siteContent?.whatsapp === 'string' ? raw.siteContent.whatsapp.trim() : '';
  const normalizedWhatsapp =
    !rawWhatsapp || rawWhatsapp.replace(/\s+/g, '') === '+250785402252'
      ? initial.siteContent.whatsapp
      : rawWhatsapp;
  const rawPolicies = {
    ...initial.siteContent.policies,
    ...(raw.siteContent?.policies || {}),
  };
  const normalizedPolicies = Object.fromEntries(
    Object.entries(rawPolicies).map(([k, val]) => [
      k,
      val && typeof val === 'object'
        ? {
            rw: fixLegacyPhoneText((val as any).rw || ''),
            en: fixLegacyPhoneText((val as any).en || ''),
            fr: fixLegacyPhoneText((val as any).fr || ''),
          }
        : val,
    ])
  ) as typeof initial.siteContent.policies;
  const normalizedFaqs = (raw.siteContent?.faqs ?? initial.siteContent.faqs).map((faq: any) => ({
    ...faq,
    answer: faq.answer
      ? {
          rw: fixLegacyPhoneText(faq.answer.rw || ''),
          en: fixLegacyPhoneText(faq.answer.en || ''),
          fr: fixLegacyPhoneText(faq.answer.fr || ''),
        }
      : faq.answer,
  }));
  const rawAnnouncement = raw.siteContent?.announcement ?? initial.siteContent.announcement;
  const normalizedAnnouncement = rawAnnouncement
    ? {
        rw: fixLegacyPhoneText(rawAnnouncement.rw || ''),
        en: fixLegacyPhoneText(rawAnnouncement.en || ''),
        fr: fixLegacyPhoneText(rawAnnouncement.fr || ''),
      }
    : rawAnnouncement;

  const siteContent = {
    ...initial.siteContent,
    ...(raw.siteContent || {}),
    phone: normalizedPhone,
    whatsapp: normalizedWhatsapp,
    announcement: normalizedAnnouncement,
    faqs: normalizedFaqs,
    heroImage: normalizedHeroImage,
    slogan: normalizedSlogan,
    aboutHistory: normalizedAboutHistory,
    companyProfile: normalizedProfile,
    openingHours: raw.siteContent?.openingHours ?? initial.siteContent.openingHours,
    directorName: normalizeDirectorName(raw.siteContent?.directorName),
    socialLinks: {
      ...initial.siteContent.socialLinks,
      ...(raw.siteContent?.socialLinks || {}),
    },
    policies: normalizedPolicies,
  };
  const testimonials = (raw.testimonials && raw.testimonials.length > 0 ? raw.testimonials : initial.testimonials).map(
    (t: any) => ({
      ...t,
      imageUrl: sanitizeAuthorizedImage(t.imageUrl),
      customerName: t.customerName === 'Demo — Umukiriya i Ruhango' ? 'Umukiriya i Ruhango' : t.customerName,
    })
  );

  const doctors = (raw.doctors && raw.doctors.length > 0 ? raw.doctors : initial.doctors).map((d: any) => ({
    ...d,
    fullName: fixLegacyDirectorString(d.fullName ?? ''),
    phone:
      typeof d.phone === 'string' && d.phone.replace(/\s+/g, '') === '+250785402252'
        ? '+250 785 408 252'
        : d.phone,
    photoUrl: sanitizeAuthorizedImage(d.photoUrl),
  }));

  const videos = (raw.videos && raw.videos.length > 0 ? raw.videos : initial.videos).map((v: any) => ({
    ...v,
    thumbnailUrl: sanitizeAuthorizedImage(v.thumbnailUrl),
    targetSite: v.targetSite === 'group' || v.targetSite === 'both' ? v.targetSite : 'company',
  }));

  const news = (raw.news && raw.news.length > 0 ? raw.news : initial.news).map((n: any) => ({
    ...n,
    imageUrl: sanitizeAuthorizedImage(n.imageUrl),
    targetSite: n.targetSite === 'group' || n.targetSite === 'both' ? n.targetSite : 'company',
  }));

  const localOrdersById = new Map((localFallback?.orders ?? []).map((o) => [o.id, o]));
  const orders = (raw.orders ?? []).map((o) => ({
    ...o,
    paymentMethod: o.paymentMethod ?? localOrdersById.get(o.id)?.paymentMethod,
    prescriptionVerified:
      o.prescriptionVerified ?? localOrdersById.get(o.id)?.prescriptionVerified,
    prescriptionVerifiedBy:
      o.prescriptionVerifiedBy ?? localOrdersById.get(o.id)?.prescriptionVerifiedBy,
    prescriptionVerifiedAt:
      o.prescriptionVerifiedAt ?? localOrdersById.get(o.id)?.prescriptionVerifiedAt,
    prescriptionInfo: o.prescriptionInfo ?? localOrdersById.get(o.id)?.prescriptionInfo,
  }));

  const stockMovements = (raw.stockMovements ?? initial.stockMovements).map((m) => ({
    ...m,
    productId: idRemap.get(m.productId) ?? m.productId,
    actorName: fixLegacyDirectorString(m.actorName ?? ''),
  }));

  const rawPromotions =
    raw.promotions && raw.promotions.length > 0
      ? raw.promotions
      : localFallback?.promotions && localFallback.promotions.length > 0
        ? localFallback.promotions
        : initial.promotions;
  const promotions = rawPromotions.map((p: any) => ({
    ...p,
    imageUrl: sanitizeAuthorizedImage(p.imageUrl),
    targetSite: p.targetSite === 'group' || p.targetSite === 'both' ? p.targetSite : 'company',
  }));

  const rawTrainingPrograms =
    raw.trainingPrograms && raw.trainingPrograms.length > 0
      ? raw.trainingPrograms
      : localFallback?.trainingPrograms && localFallback.trainingPrograms.length > 0
        ? localFallback.trainingPrograms
        : initial.trainingPrograms;
  const trainingPrograms = rawTrainingPrograms.map((tp: any) => ({
    ...tp,
    images: Array.isArray(tp.images)
      ? tp.images.filter((img: unknown): img is string => isAuthorizedImagePath(img))
      : [],
  }));

  const trainingSchedules =
    raw.trainingSchedules && raw.trainingSchedules.length > 0
      ? raw.trainingSchedules
      : localFallback?.trainingSchedules && localFallback.trainingSchedules.length > 0
        ? localFallback.trainingSchedules
        : initial.trainingSchedules;

  const trainingRegistrations =
    raw.trainingRegistrations ?? localFallback?.trainingRegistrations ?? [];
  const certificates = raw.certificates ?? localFallback?.certificates ?? [];

  const groupMediaPrograms = (
    raw.groupMediaPrograms ?? localFallback?.groupMediaPrograms ?? []
  ).map((gm: any) => ({
    ...gm,
    thumbnailUrl: sanitizeAuthorizedImage(gm.thumbnailUrl),
  }));

  const groupActivities = (
    raw.groupActivities ?? localFallback?.groupActivities ?? []
  ).map((ga: any) => ({
    ...ga,
    imageUrl: sanitizeAuthorizedImage(ga.imageUrl),
  }));

  const galleryItems = (raw.galleryItems ?? localFallback?.galleryItems ?? []).map((g: any) => ({
    ...g,
    mediaUrl:
      g.mediaType === 'photo'
        ? sanitizeAuthorizedImage(g.mediaUrl)
        : typeof g.mediaUrl === 'string'
          ? g.mediaUrl.trim()
          : '',
    thumbnailUrl: sanitizeAuthorizedImage(g.thumbnailUrl),
  }));

  return {
    categories: existingCategories,
    products: mergedProducts,
    discountRules: raw.discountRules && raw.discountRules.length > 0 ? raw.discountRules : initial.discountRules,
    branches,
    inventory: existingInventory,
    stockMovements,
    orders,
    doctors,
    appointments: raw.appointments ?? [],
    promotions,
    trainingPrograms,
    trainingSchedules,
    trainingRegistrations,
    certificates,
    groupMediaPrograms,
    groupActivities,
    galleryItems,
    wholesalePartners: raw.wholesalePartners ?? [],
    videos,
    news,
    inquiries: raw.inquiries ?? [],
    testimonials,
    siteContent,
    users: (raw.users ?? []).map((u) => ({
      ...u,
      name: fixLegacyDirectorString(u.name ?? ''),
    })),
    auditLogs: (raw.auditLogs ?? []).map((l) => ({
      ...l,
      actorName: fixLegacyDirectorString(l.actorName ?? ''),
    })),
    newsletter: raw.newsletter ?? [],
  };
}

let writeQueue: Promise<void> = Promise.resolve();
let memoryCache: StoreData | null = null;
let supabaseActive = false;

async function ensureDirectories(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(VIDEO_UPLOADS_DIR, { recursive: true });
}

export async function getStorageStatus(): Promise<{
  configured: boolean;
  schemaReady: boolean;
  engine: 'supabase' | 'local-file';
}> {
  const configured = Boolean(getSupabaseAdminClient());
  const schemaReady = configured ? await checkSupabaseSchemaReady() : false;
  return {
    configured,
    schemaReady,
    engine: schemaReady ? 'supabase' : 'local-file',
  };
}

async function readStoreFileIfExists(filePath: string): Promise<Partial<StoreData> | null> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as Partial<StoreData>;
  } catch {
    return null;
  }
}

async function readLocalStoreFallback(): Promise<StoreData> {
  try {
    await ensureDirectories();
  } catch (err) {
    if (!IS_SERVERLESS) throw err;
  }

  let parsed = await readStoreFileIfExists(STORE_PATH);
  let loadedFromBundled = false;

  if (!parsed && IS_SERVERLESS && BUNDLED_STORE_PATH !== STORE_PATH) {
    parsed = await readStoreFileIfExists(BUNDLED_STORE_PATH);
    loadedFromBundled = Boolean(parsed);
  }

  if (parsed) {
    const hydrated = hydrateStoreData(parsed);
    const changed =
      loadedFromBundled ||
      (parsed.products?.length ?? 0) !== hydrated.products.length ||
      JSON.stringify(parsed.products) !== JSON.stringify(hydrated.products) ||
      JSON.stringify(parsed.branches) !== JSON.stringify(hydrated.branches) ||
      JSON.stringify(parsed.doctors) !== JSON.stringify(hydrated.doctors) ||
      JSON.stringify(parsed.promotions) !== JSON.stringify(hydrated.promotions) ||
      JSON.stringify(parsed.trainingPrograms) !== JSON.stringify(hydrated.trainingPrograms) ||
      JSON.stringify(parsed.trainingSchedules) !== JSON.stringify(hydrated.trainingSchedules) ||
      JSON.stringify(parsed.videos) !== JSON.stringify(hydrated.videos) ||
      JSON.stringify(parsed.news) !== JSON.stringify(hydrated.news) ||
      JSON.stringify(parsed.testimonials) !== JSON.stringify(hydrated.testimonials) ||
      JSON.stringify(parsed.siteContent) !== JSON.stringify(hydrated.siteContent) ||
      JSON.stringify(parsed.stockMovements) !== JSON.stringify(hydrated.stockMovements) ||
      JSON.stringify(parsed.users) !== JSON.stringify(hydrated.users) ||
      JSON.stringify(parsed.auditLogs) !== JSON.stringify(hydrated.auditLogs);
    if (changed) {
      await persistLocalStore(hydrated);
    }
    return hydrated;
  }

  const initial = createInitialStoreData();
  await persistLocalStore(initial);
  return initial;
}

async function persistLocalStore(data: StoreData): Promise<void> {
  try {
    await ensureDirectories();
    const tmpPath = `${STORE_PATH}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    await fs.rename(tmpPath, STORE_PATH);
  } catch (err) {
    if (IS_SERVERLESS) {
      console.warn('Serverless local cache write skipped:', err);
      return;
    }
    throw err;
  }
}

export async function readStore(): Promise<StoreData> {
  if (memoryCache && (supabaseActive || IS_SERVERLESS)) return memoryCache;

  const localOrSeed = await readLocalStoreFallback();
  try {
    const supa = await readStoreFromSupabase(localOrSeed);
    if (supa) {
      const hydrated = hydrateStoreData(supa, localOrSeed);
      const needsSync =
        hydrated.products.length !== supa.products.length ||
        JSON.stringify(hydrated.siteContent) !== JSON.stringify(supa.siteContent) ||
        JSON.stringify(hydrated.branches) !== JSON.stringify(supa.branches) ||
        JSON.stringify(hydrated.doctors) !== JSON.stringify(supa.doctors) ||
        JSON.stringify(hydrated.videos) !== JSON.stringify(supa.videos) ||
        JSON.stringify(hydrated.news) !== JSON.stringify(supa.news) ||
        JSON.stringify(hydrated.testimonials) !== JSON.stringify(supa.testimonials) ||
        JSON.stringify(hydrated.stockMovements) !== JSON.stringify(supa.stockMovements) ||
        JSON.stringify(hydrated.users) !== JSON.stringify(supa.users) ||
        JSON.stringify(hydrated.auditLogs) !== JSON.stringify(supa.auditLogs) ||
        hydrated.products.some((p) => {
          const orig = supa.products.find((sp) => sp.id === p.id);
          return (
            !orig ||
            JSON.stringify(orig.images) !== JSON.stringify(p.images) ||
            orig.retailPriceRwf !== p.retailPriceRwf ||
            orig.wholesalePriceRwf !== p.wholesalePriceRwf ||
            JSON.stringify(orig.name) !== JSON.stringify(p.name)
          );
        });
      if (needsSync) {
        await persistLocalStore(hydrated);
        await writeStoreToSupabase(hydrated).catch((err) =>
          console.error('Migration sync to Supabase failed:', err)
        );
      }
      supabaseActive = true;
      memoryCache = hydrated;
      return hydrated;
    }
  } catch (err) {
    console.error('Supabase read fallback to local store:', err);
  }

  supabaseActive = false;
  memoryCache = localOrSeed;
  return localOrSeed;
}

async function persistStore(data: StoreData): Promise<void> {
  await persistLocalStore(data);
  try {
    const synced = await writeStoreToSupabase(data);
    supabaseActive = synced;
  } catch (err) {
    console.error('Supabase write failed (kept local copy):', err);
  }
  memoryCache = data;
}

export async function updateStore<T>(
  mutator: (draft: StoreData) => T | Promise<T>
): Promise<T> {
  let result!: T;
  const task = writeQueue.then(async () => {
    const current = await readStore();
    const cloned = structuredClone(current);
    result = await mutator(cloned);
    await persistStore(cloned);
  });
  writeQueue = task.catch(() => {});
  await task;
  return result;
}

export async function syncToSupabaseNow(): Promise<{
  configured: boolean;
  schemaReady: boolean;
  synced: boolean;
}> {
  const configured = Boolean(getSupabaseAdminClient());
  if (!configured) {
    return { configured: false, schemaReady: false, synced: false };
  }
  const schemaReady = await checkSupabaseSchemaReady();
  if (!schemaReady) {
    return { configured: true, schemaReady: false, synced: false };
  }
  const current = memoryCache ?? (await readLocalStoreFallback());
  const synced = await writeStoreToSupabase(current);
  supabaseActive = synced;
  memoryCache = current;
  return { configured: true, schemaReady, synced };
}
