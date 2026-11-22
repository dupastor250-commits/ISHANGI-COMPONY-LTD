import fs from 'node:fs/promises';
import path from 'node:path';
import type { StoreData } from '../types.ts';
import {
  checkSupabaseSchemaReady,
  getSupabaseAdminClient,
  readStoreFromSupabase,
  writeStoreToSupabase,
} from './supabase.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'ishangi-store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const VIDEO_UPLOADS_DIR = path.join(DATA_DIR, 'videos');

function createInitialStoreData(): StoreData {
  const now = new Date().toISOString();
  const ruhangoBranchId = 'branch-ruhango-hq';

  return {
    categories: [
      {
        id: 'cat-herbal-medicines',
        slug: 'herbal-medicines',
        name: {
          rw: 'Imiti y’Ibimera',
          en: 'Herbal Medicines',
          fr: 'Médecines à Base de Plantes',
        },
        description: {
          rw: 'Imiti y’ibimera n’ibinyobwa by’ubuzima biteguwe mu isuku n’ubugenzuzi bw’ikigo.',
          en: 'Botanical tonics and herbal medicine preparations crafted under company quality oversight.',
          fr: 'Toniques botaniques et préparations à base de plantes médicinales.',
        },
        sortOrder: 1,
      },
      {
        id: 'cat-general-medicines',
        slug: 'general-medicines',
        name: {
          rw: 'Imiti Rusange',
          en: 'General Medicines',
          fr: 'Médicaments Généraux',
        },
        description: {
          rw: 'Imiti rusange yemewe ikenewe mu mavuriro, amafarumasi no mu ngo.',
          en: 'Standard medicines distributed to pharmacies, clinics, hospitals, and households.',
          fr: 'Médicaments généraux distribués aux pharmacies, cliniques et patients.',
        },
        sortOrder: 2,
      },
      {
        id: 'cat-supplements',
        slug: 'supplements',
        name: {
          rw: 'Inyongeramirire',
          en: 'Supplements',
          fr: 'Compléments Nutritionnels',
        },
        description: {
          rw: 'Inyongeramirire z’ibimera n’intungamubiri zifasha imibereho myiza ya buri munsi.',
          en: 'Botanical nutrition powders and wellness supplements for balanced daily intake.',
          fr: 'Poudres végétales et compléments nutritionnels pour l’équilibre quotidien.',
        },
        sortOrder: 3,
      },
      {
        id: 'cat-healthcare-products',
        slug: 'healthcare-products',
        name: {
          rw: 'Ibikoresho by’Ubuvuzi',
          en: 'Healthcare Products',
          fr: 'Produits de Santé',
        },
        description: {
          rw: 'Amavuta y’ibimera, ibikoresho by’isuku n’ibindi bikoresho by’ubuzima.',
          en: 'Topical botanical oils, care kits, and healthcare essentials for retail and wholesale.',
          fr: 'Huiles botaniques externes et essentiels de santé pour particuliers et professionnels.',
        },
        sortOrder: 4,
      },
    ],
    products: [
      {
        id: 'prod-botanical-tonic',
        slug: 'ishangi-botanical-daily-tonic',
        sku: 'ISH-HM-001',
        name: {
          rw: 'Ishangi Ikinyobwa cy’Ibimera',
          en: 'Ishangi Botanical Daily Tonic',
          fr: 'Tonique Botanique Quotidien Ishangi',
        },
        categoryId: 'cat-herbal-medicines',
        shortSummary: {
          rw: 'Urugero rw’umuti mu bubiko: ikinyobwa cy’ibimera mu icupa ririnda urumuri gifasha imbaraga n’ubuzima rusange.',
          en: 'Sample catalog entry: amber-bottled botanical infusion formulated for daily vitality and general wellness.',
          fr: 'Article de démonstration : infusion botanique en flacon ambré pour le tonus quotidien.',
        },
        description: {
          rw: 'Iki ni icyitegererezo mu bubiko. Umuyobozi w’ikigo cyangwa umuganga wemewe ashyiramo ibisobanuro n’ibyangombwa byemejwe na ISHANGI COMPANY LTD.',
          en: 'Demonstration product entry for ISHANGI COMPANY LTD. Administrators can update this description with company-approved formulation details and batch guidance.',
          fr: 'Fiche produit de démonstration pour ISHANGI COMPANY LTD, modifiable par l’administrateur.',
        },
        medicalUse: {
          rw: 'Ubuzima rusange — amakuru arambuye y’ubuvuzi yemezwa n’ubuyobozi bw’ikigo.',
          en: 'General daily wellness support — specific clinical use entered by company administrators.',
          fr: 'Soutien du bien-être général — indications validées par l’administration.',
        },
        retailPriceRwf: 8500,
        wholesalePriceRwf: 6200,
        packaging: {
          rw: 'Icupa ry’ikirahuri ririnda izuba rifite umufuniko wizewe',
          en: 'UV-protected amber glass bottle with tamper-evident seal',
          fr: 'Flacon en verre ambré anti-UV avec bague d’inviolabilité',
        },
        packageSize: '200 ml',
        ingredients: {
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo (Bihindurwa mu buyobozi).',
          en: 'Pending company-approved botanical specification (Editable in Admin Dashboard).',
          fr: 'Composition botanique à valider par l’entreprise (modifiable dans l’administration).',
        },
        usageInfo: {
          rw: 'Kurikiza amabwiriza ari ku gicuruzwa cyangwa inama uhabwa na muganga w’ikigo.',
          en: 'Follow official package label instructions or guidance from an ISHANGI healthcare professional.',
          fr: 'Suivez les instructions de l’étiquette officielle ou les conseils de nos médecins.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD — Ruhango Head Office',
        productOrigin: 'Rwanda',
        registrationInfo: 'Administrator-managed company authorization field',
        warnings: {
          rw: 'Baza muganga mbere yo gukoresha niba utwite, wonsa cyangwa ufata indi miti.',
          en: 'Consult a qualified healthcare professional before use if pregnant, nursing, or taking prescription medication.',
          fr: 'Consultez un professionnel de santé en cas de grossesse, allaitement ou traitement en cours.',
        },
        storageInstructions: {
          rw: 'Bika ahantu hafutse kandi humutse, kure y’izuba n’abana.',
          en: 'Store in a cool, dry place away from direct sunlight. Keep out of reach of children.',
          fr: 'Conserver dans un endroit frais et sec, hors de portée des enfants.',
        },
        images: ['/src/assets/images/product_herbal_tonic_1795306366198.jpg'],
        status: 'published',
        featured: true,
        available: true,
        lowStockThreshold: 15,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-highland-tea',
        slug: 'ruhango-highland-herbal-infusion',
        sku: 'ISH-HM-002',
        name: {
          rw: 'Icyayi cy’Ibimera cya Ruhango',
          en: 'Ruhango Highland Herbal Infusion',
          fr: 'Infusion Botanique des Hauts Plateaux',
        },
        categoryId: 'cat-herbal-medicines',
        shortSummary: {
          rw: 'Urugero rw’igicuruzwa: icyayi cy’amababi y’ibimera gifunze neza mu kigega kidapfumura umwuka.',
          en: 'Sample catalog entry: aromatic loose-leaf herbal infusion packed in an airtight canister.',
          fr: 'Article de démonstration : tisane aromatique en feuilles entières en boîte hermétique.',
        },
        description: {
          rw: 'Icyitegererezo cy’icyayi cy’ibimera mu bubiko bwa ISHANGI. Umuyobozi ashobora guhindura ibisobanuro n’ibikigize.',
          en: 'Demonstration herbal infusion entry for the ISHANGI catalog. Update ingredients, steeping guidance, and wholesale specifications directly from the Admin Dashboard.',
          fr: 'Article de démonstration pour le catalogue ISHANGI.',
        },
        medicalUse: {
          rw: 'Ikinyobwa gifasha umubiri kuruhuka no kugubwa neza (Amakuru yemejwe n’ikigo).',
          en: 'Calming daily botanical hydration support (Editable by administrator).',
          fr: 'Infusion botanique quotidienne pour la détente.',
        },
        retailPriceRwf: 6000,
        wholesalePriceRwf: 4300,
        packaging: {
          rw: 'Agasanduku k’icyuma gafunze neza',
          en: 'Airtight matte forest-green metal canister',
          fr: 'Boîte métallique hermétique vert forêt',
        },
        packageSize: '100 g',
        ingredients: {
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          en: 'Pending company-approved herbal blend specification (Editable in Admin Dashboard).',
          fr: 'Mélange botanique à valider par l’entreprise.',
        },
        usageInfo: {
          rw: 'Teka mu mazi ashyushye ukurikije amabwiriza ari ku gicuruzwa.',
          en: 'Steep in hot water as directed on the approved product packaging.',
          fr: 'Infuser dans l’eau chaude selon les indications de l’emballage officiel.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD — Ruhango Head Office',
        productOrigin: 'Rwanda',
        registrationInfo: 'Administrator-managed company authorization field',
        warnings: {
          rw: 'Hagarika kugikoresha nugira ubwivumbure ubaze muganga.',
          en: 'Discontinue use and consult a healthcare professional if sensitivity occurs.',
          fr: 'Cessez l’utilisation en cas de sensibilité particulière.',
        },
        storageInstructions: {
          rw: 'Funga neza nyuma yo gukoresha, ubike ahantu humutse.',
          en: 'Keep tightly sealed in a dry cupboard away from moisture.',
          fr: 'Refermer hermétiquement et conserver au sec.',
        },
        images: ['/src/assets/images/product_herbal_tea_1795306366392.jpg'],
        status: 'published',
        featured: true,
        available: true,
        lowStockThreshold: 20,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-botanical-oil',
        slug: 'eucalyptus-rosemary-botanical-oil',
        sku: 'ISH-HC-003',
        name: {
          rw: 'Amavuta y’Ibimera yo Kwisiga',
          en: 'Botanical Aromatic Care Oil',
          fr: 'Huile Botanique Aromatique',
        },
        categoryId: 'cat-healthcare-products',
        shortSummary: {
          rw: 'Urugero rw’igicuruzwa: amavuta y’ibimera yo gusiga ku ruhu no kunanura imitsi.',
          en: 'Sample catalog entry: emerald glass dropper oil for external massage and soothing skin care.',
          fr: 'Article de démonstration : huile en flacon compte-gouttes pour massage et soin externe.',
        },
        description: {
          rw: 'Icyitegererezo cy’amavuta y’ibimera. Ashobora guhindurwa n’ubuyobozi bw’ikigo.',
          en: 'Demonstration natural oil listing. Editable by ISHANGI administrators with verified plant oil composition and batch records.',
          fr: 'Fiche produit de démonstration modifiable par les administrateurs ISHANGI.',
        },
        medicalUse: {
          rw: 'Gukoreshwa inyuma ku ruhu mu gusiga no kunanura umubiri.',
          en: 'External topical care and soothing massage (Administrator controlled).',
          fr: 'Soin externe et massage apaisant.',
        },
        retailPriceRwf: 12000,
        wholesalePriceRwf: 8800,
        packaging: {
          rw: 'Icupa ry’icyatsi rifite agapipette',
          en: 'Emerald glass bottle with precision glass dropper',
          fr: 'Flacon en verre émeraude avec pipette compte-gouttes',
        },
        packageSize: '30 ml',
        ingredients: {
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          en: 'Pending company-approved oil formulation (Editable in Admin Dashboard).',
          fr: 'Formulation huileuse à valider par l’entreprise.',
        },
        usageInfo: {
          rw: 'Yo gukoreshwa inyuma ku ruhu gusa. Siga utonyanga duke aho bikenewe.',
          en: 'For external use only. Apply a few drops cleanly to the desired area as instructed.',
          fr: 'Usage externe uniquement. Appliquer quelques gouttes selon les recommandations.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD — Ruhango Head Office',
        productOrigin: 'Rwanda',
        registrationInfo: 'Administrator-managed company authorization field',
        warnings: {
          rw: 'Koresha inyuma ku ruhu gusa. Irinde ko bigera mu maso.',
          en: 'External use only. Avoid contact with eyes and mucous membranes.',
          fr: 'Usage externe uniquement. Éviter le contact avec les yeux.',
        },
        storageInstructions: {
          rw: 'Bika ahantu hafutse hatari izuba.',
          en: 'Store upright below 25°C away from direct light.',
          fr: 'Conserver debout à moins de 25°C et à l’abri de la lumière.',
        },
        images: ['/src/assets/images/product_natural_oil_1795306366132.jpg'],
        status: 'published',
        featured: true,
        available: true,
        lowStockThreshold: 12,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-moringa-blend',
        slug: 'botanical-nutrition-powder-blend',
        sku: 'ISH-SP-004',
        name: {
          rw: 'Ifu y’Ibimera y’Intungamubiri',
          en: 'Botanical Nutrition Powder Blend',
          fr: 'Poudre Nutritionnelle Botanique',
        },
        categoryId: 'cat-supplements',
        shortSummary: {
          rw: 'Urugero rw’igicuruzwa: ifu y’ibimera ishyirwa mu biribwa cyangwa ibinyobwa.',
          en: 'Sample catalog entry: finely milled herbal nutrition supplement for daily household wellness.',
          fr: 'Article de démonstration : poudre végétale finement moulue pour le bien-être quotidien.',
        },
        description: {
          rw: 'Icyitegererezo cy’inyongeramirire. Amakuru yose ahindurwa n’ubuyobozi.',
          en: 'Demonstration supplement entry. Nutrition facts, ingredients, and usage directions are editable in the Admin Dashboard.',
          fr: 'Fiche de démonstration pour les compléments botaniques.',
        },
        medicalUse: {
          rw: 'Inyongeramirire ifasha kunoza indyo yuzuye.',
          en: 'Nutritional supplementation support (Editable in Admin).',
          fr: 'Complément nutritionnel quotidien.',
        },
        retailPriceRwf: 9500,
        wholesalePriceRwf: 6800,
        packaging: {
          rw: 'Ikirahuri gifunze neza kirinda ubuhehere',
          en: 'Sealed apothecary glass jar with protective liner',
          fr: 'Pot en verre scellé avec opercule de protection',
        },
        packageSize: '150 g',
        ingredients: {
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          en: 'Pending company-approved plant powder specification (Editable in Admin Dashboard).',
          fr: 'Spécification de poudre végétale à valider par l’entreprise.',
        },
        usageInfo: {
          rw: 'Kurikiza igipimo cyanditse ku gakarito.',
          en: 'Follow official label serving instructions.',
          fr: 'Suivre le dosage indiqué sur l’étiquette officielle.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD — Ruhango Head Office',
        productOrigin: 'Rwanda',
        registrationInfo: 'Administrator-managed company authorization field',
        warnings: {
          rw: 'Ntukarenze igipimo cyateganijwe utabajije muganga.',
          en: 'Do not exceed recommended serving without consulting a healthcare professional.',
          fr: 'Ne pas dépasser la portion recommandée sans avis médical.',
        },
        storageInstructions: {
          rw: 'Funga neza ubike ahantu humutse.',
          en: 'Keep tightly closed in a cool, dry place.',
          fr: 'Garder bien fermé dans un endroit frais et sec.',
        },
        images: ['/src/assets/images/about_botanical_craft_1795306366548.jpg'],
        status: 'published',
        featured: false,
        available: true,
        lowStockThreshold: 10,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-pharmacy-supply-pack',
        slug: 'clinic-pharmacy-essential-pack',
        sku: 'ISH-GM-005',
        name: {
          rw: 'Igipfunyika cy’Imiti Rusange y’Amavuriro n’Amafarumasi',
          en: 'General Medicine Supply Pack (Demo)',
          fr: 'Lot de Médicaments Généraux (Démo)',
        },
        categoryId: 'cat-general-medicines',
        shortSummary: {
          rw: 'Urugero rw’igicuruzwa cy’imiti rusange gishyirwaho n’ubuyobozi bw’ikigo ku mafarumasi n’amavuriro.',
          en: 'Sample general medicine wholesale/retail listing managed by ISHANGI pharmacists and administrators.',
          fr: 'Article de démonstration pour médicaments généraux destinés aux pharmacies et cliniques.',
        },
        description: {
          rw: 'Icyitegererezo cy’imiti rusange mu bubiko bwa ISHANGI. Umuyobozi ashyiraho izina nyaryo, ibigize, n’ibyangombwa byemewe.',
          en: 'Demonstration general medicine listing. Replace with authorized general medicines, dosage instructions, and regulatory registration details in Admin.',
          fr: 'Fiche médicament général modifiable par les administrateurs ISHANGI.',
        },
        medicalUse: {
          rw: 'Bigenwa na muganga n’ubuyobozi bw’ikigo.',
          en: 'Entered and approved by ISHANGI clinical & pharmacy administrators.',
          fr: 'Indications renseignées par l’équipe médicale ISHANGI.',
        },
        retailPriceRwf: 7500,
        wholesalePriceRwf: 5400,
        packaging: {
          rw: 'Agakarito gafunze mu isuku',
          en: 'Tamper-evident medical pack',
          fr: 'Boîte scellée de sécurité',
        },
        packageSize: '1 Box',
        ingredients: {
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          en: 'Pending company-approved active & excipient specification (Editable in Admin).',
          fr: 'Principes actifs à renseigner par l’administrateur.',
        },
        usageInfo: {
          rw: 'Koresha ukurikije amabwiriza ya muganga.',
          en: 'Use strictly as directed by a licensed clinician or pharmacist.',
          fr: 'Utiliser conformément aux indications d’un professionnel de santé.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD — Distribution Partner',
        productOrigin: 'Rwanda',
        registrationInfo: 'Administrator-managed regulatory field',
        warnings: {
          rw: 'Koresha ukurikije amabwiriza ya muganga gusa.',
          en: 'Consult a doctor or pharmacist before use.',
          fr: 'Consultez un médecin ou un pharmacien avant utilisation.',
        },
        storageInstructions: {
          rw: 'Bika munsi ya 25°C kure y’abana.',
          en: 'Store below 25°C out of reach of children.',
          fr: 'Conserver en dessous de 25°C hors de portée des enfants.',
        },
        images: ['/src/assets/images/product_herbal_tonic_1795306366198.jpg'],
        status: 'published',
        featured: false,
        available: true,
        lowStockThreshold: 10,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-evening-wellness-tea',
        slug: 'chamomile-lemongrass-evening-tea',
        sku: 'ISH-HC-006',
        name: {
          rw: 'Icyayi cy’Umutuzo mu Mugoroba',
          en: 'Evening Relaxation Care Pack',
          fr: 'Tisane Détente du Soir',
        },
        categoryId: 'cat-healthcare-products',
        shortSummary: {
          rw: 'Urugero rw’igicuruzwa: icyayi kitarimo kafeyine gifasha kuruhuka nimugoroba.',
          en: 'Sample catalog entry: caffeine-free botanical care blend crafted for calm evening routines.',
          fr: 'Article de démonstration : infusion sans caféine idéale pour la détente du soir.',
        },
        description: {
          rw: 'Icyitegererezo cy’icyayi cyo kuruhuka nimugoroba mu bubiko bwa ISHANGI.',
          en: 'Demonstration healthcare tea entry. Update pricing, stock, and approved specifications from the Admin Dashboard.',
          fr: 'Article de démonstration pour les soins bien-être général.',
        },
        medicalUse: {
          rw: 'Gufasha kuruhuka neza no kugubwa neza nimugoroba.',
          en: 'Evening relaxation support (Administrator controlled).',
          fr: 'Soutien de relaxation en soirée.',
        },
        retailPriceRwf: 5500,
        wholesalePriceRwf: 3950,
        packaging: {
          rw: 'Agasanduku ka 80g kafungwa neza',
          en: 'Reusable 80g botanical tin',
          fr: 'Boîte réutilisable de 80 g',
        },
        packageSize: '80 g',
        ingredients: {
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          en: 'Pending company-approved botanical specification (Editable in Admin Dashboard).',
          fr: 'Composition botanique à valider par l’entreprise.',
        },
        usageInfo: {
          rw: 'Shyira akayiko kamwe mu itasi y’amazi ashyushye mu minota 5–7.',
          en: 'Steep 1 teaspoon per cup of hot water for 5–7 minutes.',
          fr: 'Infuser 1 cuillère à café par tasse d’eau chaude pendant 5 à 7 minutes.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD — Ruhango Head Office',
        productOrigin: 'Rwanda',
        registrationInfo: 'Administrator-managed company authorization field',
        warnings: {
          rw: 'Baza muganga niba ugira ubwivumbure ku bimera.',
          en: 'Consult a healthcare professional if you have known plant allergies.',
          fr: 'Consultez en cas d’allergie connue aux plantes.',
        },
        storageInstructions: {
          rw: 'Bika ahantu humutse hafunze neza.',
          en: 'Keep dry and sealed after opening.',
          fr: 'Conserver au sec et bien refermer après ouverture.',
        },
        images: ['/src/assets/images/product_herbal_tea_1795306366392.jpg'],
        status: 'published',
        featured: false,
        available: true,
        lowStockThreshold: 15,
        isDemoEntry: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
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
        name: 'ISHANGI Head Office — Ruhango',
        locationName: 'Ruhango Town Center',
        province: 'Southern Province',
        district: 'Ruhango',
        sector: 'Ruhango',
        addressDescription: 'Head Office, Medical Consultation & Main Distribution Center, Ruhango, Rwanda',
        locationType: 'branch',
        latitude: -2.2356,
        longitude: 29.7805,
        phone: '+250 785 402 252',
        managerName: 'Dr. Twiringiyimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 18:00',
        description: {
          rw: 'Icyicaro gikuru cya ISHANGI COMPANY LTD i Ruhango, gitanga serivisi z’ubuvuzi, kugura imiti, kurangura no kwakira abakiriya.',
          en: 'Official Head Office of ISHANGI COMPANY LTD in Ruhango, offering medical consultations, retail/wholesale medicines, and regional distribution.',
          fr: 'Siège social officiel d’ISHANGI COMPANY LTD à Ruhango : consultations, vente au détail et en gros, distribution régionale.',
        },
        image: '/src/assets/images/about_botanical_craft_1795306366548.jpg',
        status: 'active',
        services: ['Medical Consultations', 'Doctor Appointments', 'Retail Pharmacy', 'Wholesale & Distribution'],
        isHeadquarters: true,
        createdAt: now,
      },
    ],
    inventory: [
      { id: 'inv-1', branchId: ruhangoBranchId, productId: 'prod-botanical-tonic', quantity: 120, updatedAt: now },
      { id: 'inv-2', branchId: ruhangoBranchId, productId: 'prod-highland-tea', quantity: 95, updatedAt: now },
      { id: 'inv-3', branchId: ruhangoBranchId, productId: 'prod-botanical-oil', quantity: 60, updatedAt: now },
      { id: 'inv-4', branchId: ruhangoBranchId, productId: 'prod-moringa-blend', quantity: 75, updatedAt: now },
      { id: 'inv-5', branchId: ruhangoBranchId, productId: 'prod-pharmacy-supply-pack', quantity: 84, updatedAt: now },
      { id: 'inv-6', branchId: ruhangoBranchId, productId: 'prod-evening-wellness-tea', quantity: 110, updatedAt: now },
    ],
    stockMovements: [
      {
        id: 'mov-init-1',
        branchId: ruhangoBranchId,
        productId: 'prod-botanical-tonic',
        type: 'addition',
        quantityDelta: 120,
        previousQty: 0,
        newQty: 120,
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
        fullName: 'Dr. Twiringiyimana Victor',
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
        phone: '+250 785 402 252',
        email: 'ishangicompony@gmail.com',
        photoUrl: '/assets/aistudio/WhatsApp_Image_2026-11-22_at_02.05.11_3f97b15d.jpeg',
        status: 'active',
        featured: true,
        isDemoEntry: false,
        createdAt: now,
      },
    ],
    appointments: [],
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
        thumbnailUrl: '/src/assets/images/hero_botanical_wellness_1795306366749.jpg',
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
        imageUrl: '/src/assets/images/about_botanical_craft_1795306366548.jpg',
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
        rw: 'Icyicaro gikuru i Ruhango, Rwanda · Serivisi z’ubuvuzi, imiti n’ubufasha bw’abaganga · Telefoni: +250 785 402 252',
        en: 'Head Office in Ruhango, Rwanda · Healthcare Services, Medicines & Wholesale Supply · Phone: +250 785 402 252',
        fr: 'Siège à Ruhango, Rwanda · Soins de santé, médicaments et vente en gros · Tél : +250 785 402 252',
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
      heroImage: '/src/assets/images/hero_botanical_wellness_1795306366749.jpg',
      aboutHistory: {
        rw: 'ISHANGI COMPANY LTD iyoborwa na Dr. Twiringiyimana Victor i Ruhango mu Rwanda. Ikigo gitanga serivisi z’ubuvuzi, imiti y’ibimera n’imiti rusange, ubufasha bw’abaganga, n’ikwirakwiza ry’imiti ku mafarumasi, amavuriro n’abakiriya ku giti cyabo.',
        en: 'Led by Dr. Twiringiyimana Victor in Ruhango, Rwanda, ISHANGI COMPANY LTD delivers healthcare services, herbal and general medicines, medical consultations, and reliable distribution to pharmacies, clinics, hospitals, and individuals.',
        fr: 'Dirigée par le Dr Twiringiyimana Victor à Ruhango au Rwanda, ISHANGI COMPANY LTD fournit des services médicaux, des médicaments et une distribution fiable.',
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
        rw: 'ISHANGI COMPANY LTD · Intego: Ubuvuzi bufite ireme. · Umuyobozi: Dr. Twiringiyimana Victor · Ruhango, Rwanda.',
        en: 'ISHANGI COMPANY LTD · Quality Healthcare You Can Trust. · Director: Dr. Twiringiyimana Victor · Ruhango, Rwanda.',
        fr: 'ISHANGI COMPANY LTD · Des soins de santé de qualité. · Directeur : Dr Twiringiyimana Victor · Ruhango, Rwanda.',
      },
      directorName: 'Dr. Twiringiyimana Victor',
      directorRole: {
        rw: 'Umuyobozi Mukuru wa ISHANGI COMPANY LTD',
        en: 'Company Director',
        fr: 'Directeur Général',
      },
      phone: '+250 785 402 252',
      whatsapp: '+250785402252',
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
          rw: 'Imiti itafunguwe kandi ifite umufuniko utangiritse igenzurwa mu minsi 7 hifashishijwe +250 785 402 252.',
          en: 'Unopened medicines with intact tamper-evident seals may be reviewed within 7 days via +250 785 402 252.',
          fr: 'Les produits non ouverts avec sceau intact peuvent être examinés sous 7 jours au +250 785 402 252.',
        },
        medicalDisclaimer: {
          rw: 'ITANGAZO RY’UMUTEKANO W’UBUZIMA: Amakuru yo ku rubuga ntasimbura isuzuma rya muganga. Buri muti utangwa hakurikijwe amabwiriza yemejwe n’ubuyobozi bw’ikigo kandi ubuhamya bw’abakiriya bugaragaza ibyababayeho ku giti cyabo gusa.',
          en: 'MEDICAL NOTICE: Website content does not replace an in-person clinical diagnosis. Medicine information is verified by ISHANGI administrators, and customer testimonials represent individual experiences only.',
          fr: 'AVERTISSEMENT MÉDICAL : Le contenu informatif ne remplace pas un diagnostic clinique en personne.',
        },
      },
    },
    users: [],
    auditLogs: [],
    newsletter: [],
  };
}

function hydrateStoreData(raw: Partial<StoreData>): StoreData {
  const initial = createInitialStoreData();
  const products = (raw.products && raw.products.length > 0 ? raw.products : initial.products).map((p: any) => ({
    ...p,
    name: {
      ...(p.name || { en: '', rw: '', fr: '' }),
      rw:
        p.name?.rw === 'Igipfunyika cy’Imiti Rusange (Clinic/Pharmacy)'
          ? 'Igipfunyika cy’Imiti Rusange y’Amavuriro n’Amafarumasi'
          : (p.name?.rw ?? ''),
    },
    medicalUse: p.medicalUse ?? { en: '', rw: '', fr: '' },
    productOrigin: p.productOrigin ?? 'Rwanda',
  }));
  const branches = (raw.branches && raw.branches.length > 0 ? raw.branches : initial.branches).map((b: any) => ({
    ...b,
    province: b.province ?? 'Southern Province',
    locationType: b.locationType ?? 'branch',
    managerName:
      b.managerName === 'Tugirimana Victor' ? 'Dr. Twiringiyimana Victor' : (b.managerName ?? 'Dr. Twiringiyimana Victor'),
  }));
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
    rw: rawProfile.rw || initial.siteContent.companyProfile.rw,
    en:
      rawProfile.en?.includes('Slogan: Ubuvuzi bufite ireme.')
        ? initial.siteContent.companyProfile.en
        : (rawProfile.en ?? ''),
    fr:
      rawProfile.fr?.includes('Slogan : Ubuvuzi bufite ireme.')
        ? initial.siteContent.companyProfile.fr
        : (rawProfile.fr ?? ''),
  };
  const siteContent = {
    ...initial.siteContent,
    ...(raw.siteContent || {}),
    slogan: normalizedSlogan,
    companyProfile: normalizedProfile,
    openingHours: raw.siteContent?.openingHours ?? initial.siteContent.openingHours,
    directorName:
      !raw.siteContent?.directorName || raw.siteContent.directorName === 'Tugirimana Victor'
        ? 'Dr. Twiringiyimana Victor'
        : raw.siteContent.directorName,
    socialLinks: {
      ...initial.siteContent.socialLinks,
      ...(raw.siteContent?.socialLinks || {}),
    },
    policies: {
      ...initial.siteContent.policies,
      ...(raw.siteContent?.policies || {}),
    },
  };
  const testimonials = (raw.testimonials && raw.testimonials.length > 0 ? raw.testimonials : initial.testimonials).map(
    (t: any) => ({
      ...t,
      customerName: t.customerName === 'Demo — Umukiriya i Ruhango' ? 'Umukiriya i Ruhango' : t.customerName,
    })
  );

  return {
    categories: raw.categories && raw.categories.length > 0 ? raw.categories : initial.categories,
    products,
    discountRules: raw.discountRules && raw.discountRules.length > 0 ? raw.discountRules : initial.discountRules,
    branches,
    inventory: raw.inventory && raw.inventory.length > 0 ? raw.inventory : initial.inventory,
    stockMovements: raw.stockMovements ?? initial.stockMovements,
    orders: raw.orders ?? [],
    doctors: raw.doctors && raw.doctors.length > 0 ? raw.doctors : initial.doctors,
    appointments: raw.appointments ?? [],
    wholesalePartners: raw.wholesalePartners ?? [],
    videos: raw.videos && raw.videos.length > 0 ? raw.videos : initial.videos,
    news: raw.news && raw.news.length > 0 ? raw.news : initial.news,
    inquiries: raw.inquiries ?? [],
    testimonials,
    siteContent,
    users: raw.users ?? [],
    auditLogs: raw.auditLogs ?? [],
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

async function readLocalStoreFallback(): Promise<StoreData> {
  await ensureDirectories();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    return hydrateStoreData(JSON.parse(raw) as Partial<StoreData>);
  } catch {
    const initial = createInitialStoreData();
    await persistLocalStore(initial);
    return initial;
  }
}

async function persistLocalStore(data: StoreData): Promise<void> {
  await ensureDirectories();
  const tmpPath = `${STORE_PATH}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, STORE_PATH);
}

export async function readStore(): Promise<StoreData> {
  if (memoryCache && supabaseActive) return memoryCache;

  const localOrSeed = await readLocalStoreFallback();
  try {
    const supa = await readStoreFromSupabase(localOrSeed);
    if (supa) {
      const hydrated = hydrateStoreData(supa);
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
