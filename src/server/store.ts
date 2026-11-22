import fs from 'node:fs/promises';
import path from 'node:path';
import type { StoreData } from '../types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'ishangi-store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function createInitialStoreData(): StoreData {
  const now = new Date().toISOString();
  const ruhangoBranchId = 'branch-ruhango-hq';

  return {
    categories: [
      {
        id: 'cat-herbal-wellness',
        slug: 'herbal-wellness',
        name: {
          en: 'Herbal Wellness',
          rw: 'Ubuzima Bwiza mu Bimera',
          fr: 'Bien-être par les Plantes',
        },
        description: {
          en: 'Botanical tonics and liquid formulations prepared for daily natural wellness support.',
          rw: 'Ibinyobwa n’imiti y’ibimera itegurirwa gufasha ubuzima bwa buri munsi.',
          fr: 'Toniques botaniques et formulations liquides préparées pour le bien-être quotidien.',
        },
        sortOrder: 1,
      },
      {
        id: 'cat-herbal-teas',
        slug: 'herbal-teas',
        name: {
          en: 'Herbal Teas',
          rw: 'Icyayi cy’Ibyatsi',
          fr: 'Tisanes & Infusions',
        },
        description: {
          en: 'Whole-leaf dried botanical infusions crafted from selected Rwandan and regional herbs.',
          rw: 'Icyayi gitunganyijwe mu mababi y’ibimera byatoranyijwe.',
          fr: 'Infusions de feuilles séchées issues de plantes sélectionnées au Rwanda et dans la région.',
        },
        sortOrder: 2,
      },
      {
        id: 'cat-natural-oils',
        slug: 'natural-oils',
        name: {
          en: 'Natural Oils',
          rw: 'Amavuta y’Umwimerere',
          fr: 'Huiles Naturelles',
        },
        description: {
          en: 'Concentrated botanical and aromatic oil blends for external wellness and relaxation care.',
          rw: 'Amavuta y’ibimera y’umwimerere yo kwisiga no kuruhura umubiri.',
          fr: 'Mélanges d’huiles botaniques concentrées pour les soins externes et la relaxation.',
        },
        sortOrder: 3,
      },
      {
        id: 'cat-herbal-supplements',
        slug: 'herbal-supplements',
        name: {
          en: 'Herbal Supplements',
          rw: 'Inyongeramirire z’Ibyatsi',
          fr: 'Compléments à Base de Plantes',
        },
        description: {
          en: 'Nutrient-dense plant powders and botanical supplements designed for balanced nutrition.',
          rw: 'Ifu y’ibimera ikungahaye ku ntungamubiri zifasha umubiri.',
          fr: 'Poudres végétales et compléments botaniques conçus pour soutenir l’équilibre nutritionnel.',
        },
        sortOrder: 4,
      },
      {
        id: 'cat-traditional-herbal',
        slug: 'traditional-herbal-products',
        name: {
          en: 'Traditional Herbal Products',
          rw: 'Imiti Gakondo y’Ibimera',
          fr: 'Produits Botaniques Traditionnels',
        },
        description: {
          en: 'Heritage Rwandan botanical preparations packaged with modern hygiene and labeling standards.',
          rw: 'Ibimera gakondo biteguwe mu buryo bunoze kandi bufite isuku.',
          fr: 'Préparations botaniques rwandaises conditionnées selon des normes d’hygiène modernes.',
        },
        sortOrder: 5,
      },
      {
        id: 'cat-general-wellness',
        slug: 'general-wellness',
        name: {
          en: 'General Wellness',
          rw: 'Ubuzima Rusange',
          fr: 'Bien-être Général',
        },
        description: {
          en: 'Everyday natural care essentials for households, clinics, and wholesale partners.',
          rw: 'Ibikoresho by’ubuzima rusange bigenewe imiryango n’abaranguzi.',
          fr: 'Essentiels naturels quotidiens pour les foyers et nos partenaires distributeurs.',
        },
        sortOrder: 6,
      },
    ],
    products: [
      {
        id: 'prod-botanical-tonic',
        slug: 'ishangi-botanical-daily-tonic',
        sku: 'ISH-HW-001',
        name: {
          en: 'Ishangi Botanical Daily Tonic',
          rw: 'Ishangi Ikinyobwa cy’Ubuzima',
          fr: 'Tonique Botanique Quotidien Ishangi',
        },
        categoryId: 'cat-herbal-wellness',
        shortSummary: {
          en: 'Sample catalog entry: amber-bottled botanical infusion formulated for daily vitality and general wellness.',
          rw: 'Urugero rw’igicuruzwa: ikinyobwa cy’ibimera mu icupa ririnda urumuri gifasha imbaraga za buri munsi.',
          fr: 'Article de démonstration : infusion botanique en flacon ambré pour le tonus quotidien.',
        },
        description: {
          en: 'Demonstration product entry for ISHANGI COMPANY LTD. Administrators can replace this description with company-approved formulation details, batch documentation, and local guidance.',
          rw: 'Iki ni icyitegererezo mu bubiko. Umuyobozi ashobora guhindura ibisobanuro agashyiramo amakuru yemejwe na ISHANGI COMPANY LTD.',
          fr: 'Fiche produit de démonstration pour ISHANGI COMPANY LTD. L’administrateur peut la mettre à jour avec les informations officielles approuvées par l’entreprise.',
        },
        retailPriceRwf: 8500,
        wholesalePriceRwf: 6200,
        packaging: {
          en: 'UV-protected amber glass bottle with tamper-evident seal',
          rw: 'Icupa ry’ikirahuri ririnda izuba rifite umufuniko wizewe',
          fr: 'Flacon en verre ambré anti-UV avec bague d’inviolabilité',
        },
        packageSize: '200 ml',
        ingredients: {
          en: 'Pending company-approved botanical specification (Editable in Admin Dashboard).',
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          fr: 'Composition botanique à valider par l’entreprise (modifiable dans l’administration).',
        },
        usageInfo: {
          en: 'Follow the usage directions printed on the official ISHANGI package label or guidance given during customer consultation.',
          rw: 'Kurikiza amabwiriza ari ku gakarito cyangwa inama uhabwa n’abashinzwe kwakira abakiriya.',
          fr: 'Suivez les instructions figurant sur l’étiquette officielle ou les conseils reçus lors d’une consultation.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD RWANDA — Ruhango Head Office',
        registrationInfo: 'Company-verified documentation field (editable by administrator)',
        warnings: {
          en: 'Not intended to diagnose, treat, cure, or prevent any disease. Consult a qualified healthcare professional before use if pregnant, nursing, or taking medication.',
          rw: 'Ntabwo ari umuti usimbura ubuvuzi bwo kwa muganga. Baza muganga mbere yo gukoresha niba utwite, wonsa cyangwa ufata indi miti.',
          fr: 'Ne remplace pas un avis médical. Consultez un professionnel de santé en cas de grossesse, allaitement ou traitement en cours.',
        },
        storageInstructions: {
          en: 'Store in a cool, dry place away from direct sunlight. Keep out of reach of children.',
          rw: 'Bika ahantu hafutse kandi humutse, kure y’izuba n’abana.',
          fr: 'Conserver dans un endroit frais et sec, à l’abri du soleil et hors de portée des enfants.',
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
        sku: 'ISH-HT-002',
        name: {
          en: 'Ruhango Highland Herbal Infusion',
          rw: 'Icyayi cy’Imisozi ya Ruhango',
          fr: 'Infusion Botanique des Hauts Plateaux',
        },
        categoryId: 'cat-herbal-teas',
        shortSummary: {
          en: 'Sample catalog entry: aromatic loose-leaf herbal tea packed in an airtight canister.',
          rw: 'Urugero rw’igicuruzwa: icyayi cy’amababi y’ibimera gifunze neza mu kigega kidapfumura umwuka.',
          fr: 'Article de démonstration : tisane aromatique en feuilles entières en boîte hermétique.',
        },
        description: {
          en: 'Demonstration herbal tea entry for the ISHANGI catalog. Update ingredients, steeping guidance, and wholesale specifications directly from the Product Manager.',
          rw: 'Icyitegererezo cy’icyayi mu bubiko bwa ISHANGI. Umuyobozi ashobora guhindura ibisobanuro n’ibikigize.',
          fr: 'Article de démonstration pour le catalogue ISHANGI. Mettez à jour la fiche depuis le panneau d’administration.',
        },
        retailPriceRwf: 6000,
        wholesalePriceRwf: 4300,
        packaging: {
          en: 'Airtight matte forest-green metal canister',
          rw: 'Agasanduku k’icyuma gafunze neza',
          fr: 'Boîte métallique hermétique vert forêt',
        },
        packageSize: '100 g',
        ingredients: {
          en: 'Pending company-approved herbal blend specification (Editable in Admin Dashboard).',
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          fr: 'Mélange botanique à valider par l’entreprise (modifiable dans l’administration).',
        },
        usageInfo: {
          en: 'Steep in hot water as directed on the approved product packaging.',
          rw: 'Teka mu mazi ashyushye ukurikije amabwiriza ari ku gicuruzwa.',
          fr: 'Infuser dans l’eau chaude selon les indications de l’emballage officiel.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD RWANDA — Ruhango Head Office',
        registrationInfo: 'Company-verified documentation field (editable by administrator)',
        warnings: {
          en: 'General wellness beverage. Discontinue use and consult a professional if sensitivity occurs.',
          rw: 'Ni ikinyobwa cy’ubuzima rusange. Hagarika kugikoresha nugira ubwivumbure ubaze muganga.',
          fr: 'Infusion de bien-être général. Cessez l’utilisation en cas de sensibilité particulière.',
        },
        storageInstructions: {
          en: 'Keep tightly sealed in a dry cupboard away from moisture.',
          rw: 'Funga neza nyuma yo gukoresha, ubike ahantu humutse.',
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
        sku: 'ISH-NO-003',
        name: {
          en: 'Botanical Aromatic Body Oil',
          rw: 'Amavuta y’Ibimera yo Kwisiga',
          fr: 'Huile Botanique Aromatique',
        },
        categoryId: 'cat-natural-oils',
        shortSummary: {
          en: 'Sample catalog entry: emerald glass dropper oil for external massage and soothing skin care.',
          rw: 'Urugero rw’igicuruzwa: amavuta y’ibimera yo gusiga ku ruhu no kunanura imitsi.',
          fr: 'Article de démonstration : huile en flacon compte-gouttes pour massage et soin externe.',
        },
        description: {
          en: 'Demonstration natural oil listing. Editable by ISHANGI administrators with verified plant oil composition, carrier ratios, and batch records.',
          rw: 'Icyitegererezo cy’amavuta y’ibimera. Ashobora guhindurwa n’ubuyobozi bw’ikigo.',
          fr: 'Fiche produit de démonstration modifiable par les administrateurs ISHANGI.',
        },
        retailPriceRwf: 12000,
        wholesalePriceRwf: 8800,
        packaging: {
          en: 'Emerald glass bottle with precision glass dropper',
          rw: 'Icupa ry’icyatsi rifite agapipette',
          fr: 'Flacon en verre émeraude avec pipette compte-gouttes',
        },
        packageSize: '30 ml',
        ingredients: {
          en: 'Pending company-approved oil formulation (Editable in Admin Dashboard).',
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          fr: 'Formulation huileuse à valider par l’entreprise (modifiable dans l’administration).',
        },
        usageInfo: {
          en: 'For external use only. Apply a few drops cleanly to the desired area as instructed.',
          rw: 'Yo gukoreshwa inyuma ku ruhu gusa. Siga utonyanga duke aho bikenewe.',
          fr: 'Usage externe uniquement. Appliquer quelques gouttes selon les recommandations.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD RWANDA — Ruhango Head Office',
        registrationInfo: 'Company-verified documentation field (editable by administrator)',
        warnings: {
          en: 'External use only. Avoid contact with eyes and mucous membranes. Perform a patch test before first use.',
          rw: 'Koresha inyuma ku ruhu gusa. Irinde ko bigera mu maso.',
          fr: 'Usage externe uniquement. Éviter le contact avec les yeux.',
        },
        storageInstructions: {
          en: 'Store upright below 25°C away from direct light.',
          rw: 'Bika ahantu hafutse hatari izuba.',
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
        sku: 'ISH-HS-004',
        name: {
          en: 'Botanical Nutrition Powder Blend',
          rw: 'Ifu y’Ibimera y’Intungamubiri',
          fr: 'Poudre Nutritionnelle Botanique',
        },
        categoryId: 'cat-herbal-supplements',
        shortSummary: {
          en: 'Sample catalog entry: finely milled herbal nutrition supplement for daily household wellness.',
          rw: 'Urugero rw’igicuruzwa: ifu y’ibimera ishyirwa mu biribwa cyangwa ibinyobwa.',
          fr: 'Article de démonstration : poudre végétale finement moulue pour le bien-être quotidien.',
        },
        description: {
          en: 'Demonstration herbal supplement entry. All nutrition facts, ingredient percentages, and usage directions are editable in the Admin Dashboard.',
          rw: 'Icyitegererezo cy’inyongeramirire. Amakuru yose ahindurwa n’ubuyobozi.',
          fr: 'Fiche de démonstration pour les compléments botaniques, modifiable dans l’administration.',
        },
        retailPriceRwf: 9500,
        wholesalePriceRwf: 6800,
        packaging: {
          en: 'Sealed apothecary glass jar with protective liner',
          rw: 'Ikirahuri gifunze neza kirinda ubuhehere',
          fr: 'Pot en verre scellé avec opercule de protection',
        },
        packageSize: '150 g',
        ingredients: {
          en: 'Pending company-approved plant powder specification (Editable in Admin Dashboard).',
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          fr: 'Spécification de poudre végétale à valider par l’entreprise.',
        },
        usageInfo: {
          en: 'Follow official label serving instructions.',
          rw: 'Kurikiza igipimo cyanditse ku gakarito.',
          fr: 'Suivre le dosage indiqué sur l’étiquette officielle.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD RWANDA — Ruhango Head Office',
        registrationInfo: 'Company-verified documentation field (editable by administrator)',
        warnings: {
          en: 'Dietary wellness supplement. Do not exceed recommended serving without consulting a healthcare professional.',
          rw: 'Ni inyongeramirire, ntukarenze igipimo cyateganijwe utabajije muganga.',
          fr: 'Complément bien-être. Ne pas dépasser la portion recommandée sans avis médical.',
        },
        storageInstructions: {
          en: 'Keep tightly closed in a cool, dry place.',
          rw: 'Funga neza ubike ahantu humutse.',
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
        id: 'prod-traditional-infusion',
        slug: 'heritage-botanical-root-preparation',
        sku: 'ISH-TH-005',
        name: {
          en: 'Heritage Botanical Root Preparation',
          rw: 'Imiti Gakondo y’Imizi Itunganyije',
          fr: 'Préparation Botanique Traditionnelle',
        },
        categoryId: 'cat-traditional-herbal',
        shortSummary: {
          en: 'Sample catalog entry: traditional Rwandan herbal preparation in hygienic commercial packaging.',
          rw: 'Urugero rw’igicuruzwa: ibimera gakondo biteguwe mu isuku no mu macupa yizewe.',
          fr: 'Article de démonstration : préparation traditionnelle conditionnée avec rigueur.',
        },
        description: {
          en: 'Demonstration traditional herbal product. Company administrators manage official formulation notes, usage instructions, and regulatory disclosures.',
          rw: 'Icyitegererezo cy’ibicuruzwa gakondo mu bubiko bwa ISHANGI.',
          fr: 'Article de démonstration modifiable par l’équipe dirigeante d’ISHANGI.',
        },
        retailPriceRwf: 7500,
        wholesalePriceRwf: 5400,
        packaging: {
          en: 'Protective 250ml amber bottle',
          rw: 'Icupa ririnda urumuri rwa 250ml',
          fr: 'Flacon ambré protecteur 250 ml',
        },
        packageSize: '250 ml',
        ingredients: {
          en: 'Pending company-approved botanical specification (Editable in Admin Dashboard).',
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          fr: 'Composition botanique à valider par l’entreprise.',
        },
        usageInfo: {
          en: 'Use according to company-approved label instructions.',
          rw: 'Koresha ukurikije amabwiriza yemejwe ku gicuruzwa.',
          fr: 'Utiliser conformément aux instructions de l’étiquette approuvée.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD RWANDA — Ruhango Head Office',
        registrationInfo: 'Company-verified documentation field (editable by administrator)',
        warnings: {
          en: 'Not a substitute for clinical diagnosis or prescribed medical treatment.',
          rw: 'Ntigasimbura isuzuma n’imiti byo kwa muganga.',
          fr: 'Ne remplace pas un diagnostic clinique ni un traitement prescrit.',
        },
        storageInstructions: {
          en: 'Store away from heat and sunlight.',
          rw: 'Bika kure y’ubushyuhe n’izuba.',
          fr: 'Conserver à l’abri de la chaleur et de la lumière.',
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
        sku: 'ISH-GW-006',
        name: {
          en: 'Evening Relaxation Herbal Tea',
          rw: 'Icyayi cy’Umutuzo mu Mugoroba',
          fr: 'Tisane Détente du Soir',
        },
        categoryId: 'cat-general-wellness',
        shortSummary: {
          en: 'Sample catalog entry: caffeine-free botanical blend crafted for calm evening routines.',
          rw: 'Urugero rw’igicuruzwa: icyayi kitarimo kafeyine gifasha kuruhuka nimugoroba.',
          fr: 'Article de démonstration : infusion sans caféine idéale pour la détente du soir.',
        },
        description: {
          en: 'Demonstration general wellness tea entry. Update pricing, stock, and approved product specifications from the Admin Dashboard.',
          rw: 'Icyitegererezo cy’icyayi cyo kuruhuka nimugoroba mu bubiko bwa ISHANGI.',
          fr: 'Article de démonstration pour les tisanes bien-être général.',
        },
        retailPriceRwf: 5500,
        wholesalePriceRwf: 3950,
        packaging: {
          en: 'Reusable 80g botanical tin',
          rw: 'Agasanduku ka 80g kafungwa neza',
          fr: 'Boîte réutilisable de 80 g',
        },
        packageSize: '80 g',
        ingredients: {
          en: 'Pending company-approved botanical specification (Editable in Admin Dashboard).',
          rw: 'Ibikigize bizashyirwaho byemejwe n’ubuyobozi bw’ikigo.',
          fr: 'Composition botanique à valider par l’entreprise.',
        },
        usageInfo: {
          en: 'Steep 1 teaspoon per cup of hot water for 5–7 minutes.',
          rw: 'Shyira akayiko kamwe mu itasi y’amazi ashyushye mu minota 5–7.',
          fr: 'Infuser 1 cuillère à café par tasse d’eau chaude pendant 5 à 7 minutes.',
        },
        manufacturerInfo: 'ISHANGI COMPANY LTD RWANDA — Ruhango Head Office',
        registrationInfo: 'Company-verified documentation field (editable by administrator)',
        warnings: {
          en: 'General wellness infusion. Consult a professional if you have known plant allergies.',
          rw: 'Icyayi cy’ubuzima rusange. Baza muganga niba ugira ubwivumbure ku bimera.',
          fr: 'Infusion de bien-être. Consultez en cas d’allergie connue aux plantes.',
        },
        storageInstructions: {
          en: 'Keep dry and sealed after opening.',
          rw: 'Bika ahantu humutse hafunze neza.',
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
          en: 'Volume Saver (5–9 Packages)',
          rw: 'Igabanyirizwa ry’Ubunini (Amakarito 5–9)',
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
          en: 'Standard Wholesale 10-Pack (30% Off)',
          rw: 'Igiciro cy’Abaranguzi ku Makarito 10 (30%)',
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
          en: 'Distributor Bulk Tier (11+ Packages)',
          rw: 'Igabanyirizwa ry’Abakwirakwiza (11+)',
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
        district: 'Ruhango',
        sector: 'Ruhango',
        addressDescription: 'Head Office & Main Herbal Wellness Center, Ruhango, Southern Province, Rwanda',
        latitude: -2.2356,
        longitude: 29.7805,
        phone: '+250 785 402 252',
        managerName: 'Tugirimana Victor',
        openingHours: 'Mon – Sat: 08:00 – 18:00',
        description: {
          en: 'Official Head Office of ISHANGI COMPANY LTD RWANDA in Ruhango, serving retail customers, wholesale buyers, regional distributors, and product consultations.',
          rw: 'Icyicaro gikuru cya ISHANGI COMPANY LTD RWANDA i Ruhango, gitanga serivisi zo kugura ku giti cyabo, kurangura, gukwirakwiza n’inama ku bakiriya.',
          fr: 'Siège social officiel d’ISHANGI COMPANY LTD RWANDA à Ruhango, assurant la vente au détail, en gros, la distribution régionale et le conseil client.',
        },
        image: '/src/assets/images/about_botanical_craft_1795306366548.jpg',
        status: 'active',
        services: ['Retail Counter', 'Wholesale & Distribution', 'Customer Consultation', 'Order Pickup'],
        isHeadquarters: true,
        createdAt: now,
      },
    ],
    inventory: [
      { id: 'inv-1', branchId: ruhangoBranchId, productId: 'prod-botanical-tonic', quantity: 120, updatedAt: now },
      { id: 'inv-2', branchId: ruhangoBranchId, productId: 'prod-highland-tea', quantity: 95, updatedAt: now },
      { id: 'inv-3', branchId: ruhangoBranchId, productId: 'prod-botanical-oil', quantity: 60, updatedAt: now },
      { id: 'inv-4', branchId: ruhangoBranchId, productId: 'prod-moringa-blend', quantity: 75, updatedAt: now },
      { id: 'inv-5', branchId: ruhangoBranchId, productId: 'prod-traditional-infusion', quantity: 84, updatedAt: now },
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
        note: 'Initial Ruhango HQ demonstration catalog stock',
        targetBranchId: null,
        actorName: 'System Seed',
        createdAt: now,
      },
    ],
    orders: [],
    inquiries: [],
    testimonials: [
      {
        id: 'test-demo-1',
        customerName: 'Demo Story — Retail Customer (Ruhango)',
        title: {
          en: 'Consistent Packaging & Responsive Consultation',
          rw: 'Ibikoresho bifunze neza n’ubufasha bwihuse',
          fr: 'Emballage soigné et accompagnement attentif',
        },
        content: {
          en: 'Demonstration placeholder testimonial. Replace with verified, consented customer stories directly from the Admin Testimonials workspace.',
          rw: 'Iki ni icyitegererezo cy’ubuhamya. Umuyobozi ashyiraho ubuhamya bw’ukuri bwemejwe n’abakiriya.',
          fr: 'Témoignage de démonstration. Remplacez-le par des récits clients vérifiés et approuvés depuis l’administration.',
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
      {
        id: 'test-demo-2',
        customerName: 'Demo Story — Wholesale Pharmacy Partner',
        title: {
          en: 'Clear Volume Pricing & Reliable Ruhango Dispatch',
          rw: 'Ibiciro by’abaranguzi bisobanutse no gutanga ibicuruzwa ku gihe',
          fr: 'Tarifs de gros transparents et expédition fiable',
        },
        content: {
          en: 'Demonstration placeholder video story showcasing how ISHANGI COMPANY LTD supports wholesale buyers and regional partners across Rwanda.',
          rw: 'Icyitegererezo cy’amashusho yerekana uko ISHANGI COMPANY LTD ifasha abaranguzi n’abafatanyabikorwa.',
          fr: 'Histoire vidéo de démonstration illustrant le partenariat grossiste avec ISHANGI COMPANY LTD.',
        },
        type: 'video',
        videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
        imageUrl: '/src/assets/images/hero_botanical_wellness_1795306366749.jpg',
        location: 'Southern Province, Rwanda',
        date: '2026-11-15',
        status: 'published',
        consentVerified: true,
        isDemoEntry: true,
        createdAt: now,
      },
    ],
    siteContent: {
      announcementEnabled: true,
      announcement: {
        en: 'Head Office in Ruhango, Rwanda · Wholesale & Retail Orders Available · Direct Support: +250 785 402 252',
        rw: 'Icyicaro gikuru i Ruhango, Rwanda · Tugurisha ku baranguzi no ku giti cyabo · Telefoni: +250 785 402 252',
        fr: 'Siège à Ruhango, Rwanda · Commandes au détail et en gros · Assistance directe : +250 785 402 252',
      },
      heroHeadline: {
        en: 'Discover Natural Wellness Through Trusted Herbal Solutions.',
        rw: 'Menya Ubuzima Bwiza bw’Umwimerere Binyuze mu Bimera Byizewe.',
        fr: 'Découvrez le Bien-être Naturel Grâce à des Solutions Botaniques de Confiance.',
      },
      heroSubheadline: {
        en: 'ISHANGI COMPANY LTD is committed to providing accessible herbal wellness products and connecting communities with natural health solutions.',
        rw: 'ISHANGI COMPANY LTD yiyemeje kugeza ku bantu ibicuruzwa by’ubuzima bikomoka ku bimera kandi byizewe, ihereye i Ruhango mu Rwanda.',
        fr: 'ISHANGI COMPANY LTD s’engage à rendre accessibles des produits de bien-être à base de plantes et à accompagner les communautés avec intégrité.',
      },
      heroImage: '/src/assets/images/hero_botanical_wellness_1795306366749.jpg',
      aboutHistory: {
        en: 'Founded and directed by Tugirimana Victor in Ruhango, Rwanda, ISHANGI COMPANY LTD RWANDA was established to bridge traditional botanical stewardship with structured retail, wholesale distribution, and attentive customer care.',
        rw: 'Yashinzwe kandi iyoborwa na Tugirimana Victor i Ruhango mu Rwanda, ISHANGI COMPANY LTD RWANDA ihuza ubumenyi bw’ibimera n’ubucuruzi bufite gahunda, ubugenzuzi bw’isuku n’ubufasha ku bakiriya.',
        fr: 'Fondée et dirigée par Tugirimana Victor à Ruhango, au Rwanda, ISHANGI COMPANY LTD RWANDA réunit savoir-faire botanique, distribution structurée et accompagnement client.',
      },
      aboutMission: {
        en: 'To deliver accessible, responsibly packaged herbal wellness products and transparent customer guidance across Rwanda and international markets.',
        rw: 'Kugeza ku baturarwanda n’amahanga ibicuruzwa by’ibimera bifunze neza, byizewe kandi biherekejwe n’amakuru asobanutse.',
        fr: 'Offrir des produits de bien-être botaniques accessibles, soigneusement conditionnés et accompagnés d’une information transparente.',
      },
      aboutVision: {
        en: 'To grow from our Ruhango headquarters into a trusted regional leader in natural herbal wellness, ethical wholesale partnerships, and community health education.',
        rw: 'Kuba ikigo cy’icyitegererezo mu karere mu bucuruzi bw’ibimera by’ubuzima no gukorana n’abafatanyabikorwa binyuze mu cyicaro cya Ruhango.',
        fr: 'Devenir, depuis notre siège de Ruhango, une référence régionale reconnue pour la qualité botanique et les partenariats durables.',
      },
      aboutValues: {
        en: 'Trust, Botanical Integrity, Hygiene & Quality Control, Transparent Pricing, and Community Care.',
        rw: 'Icyizere, Ukuri ku Bimera, Isuku n’Ubwiza, Ibiciro Bisobanutse, no Kwita ku Bakiriya.',
        fr: 'Confiance, Intégrité Botanique, Hygiène & Qualité, Transparence Tarifaire et Écoute.',
      },
      qualityCommitment: {
        en: 'Every product profile includes transparent packaging, storage instructions, warnings, and administrator-verified ingredient disclosures.',
        rw: 'Buri gicuruzwa kigira amakuru asobanutse ku bipfunyika, uburyo bwo kukibika, n’inama z’umutekano.',
        fr: 'Chaque fiche produit détaille le conditionnement, la conservation, les précautions et les mentions validées par l’entreprise.',
      },
      herbalApproach: {
        en: 'We prioritize responsible botanical sourcing, clean preparation, and clear distinction between general wellness support and clinical medical care.',
        rw: 'Dushyira imbere gutoranya ibimera neza, isuku mu itegurwa, no gusobanura neza uruhare rw’ibimera mu buzima rusange.',
        fr: 'Nous privilégions la sélection rigoureuse des plantes, une préparation propre et une communication responsable sans allégations médicales infondées.',
      },
      distributionNetwork: {
        en: 'Headquartered in Ruhango with scalable branch inventory management, wholesale tiers, and direct dispatch across Rwandan districts.',
        rw: 'Dukorera i Ruhango tukagira uburyo bunoze bwo kugeza ibicuruzwa mu turere dutandukanye tw’u Rwanda no ku baranguzi.',
        fr: 'Basés à Ruhango avec une logistique évolutive par succursales, tarifs de gros et expédition vers les districts du Rwanda.',
      },
      companyProfile: {
        en: 'ISHANGI COMPANY LTD RWANDA · Slogan: RING POWER CHANGE HEALTH · Director: Tugirimana Victor · Ruhango, Rwanda.',
        rw: 'ISHANGI COMPANY LTD RWANDA · Intego: RING POWER CHANGE HEALTH · Umuyobozi: Tugirimana Victor · Ruhango, Rwanda.',
        fr: 'ISHANGI COMPANY LTD RWANDA · Slogan : RING POWER CHANGE HEALTH · Directeur : Tugirimana Victor · Ruhango, Rwanda.',
      },
      directorName: 'Tugirimana Victor',
      directorRole: {
        en: 'Company Owner & Managing Director',
        rw: 'Nyir’Ikigo akaba n’Umuyobozi Mukuru',
        fr: 'Propriétaire & Directeur Général',
      },
      phone: '+250 785 402 252',
      whatsapp: '+250785402252',
      email: 'ishangicompony@gmail.com',
      headOfficeAddress: {
        en: 'Ruhango, Southern Province, Rwanda',
        rw: 'Ruhango, Intara y’Amajyepfo, Rwanda',
        fr: 'Ruhango, Province du Sud, Rwanda',
      },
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
            en: 'Do I need an account to place an online or wholesale order?',
            rw: 'Mbese birasaba gufungura konti kugira ngo ntumize ibicuruzwa?',
            fr: 'Dois-je créer un compte pour commander en ligne ou en gros ?',
          },
          answer: {
            en: 'No. Both retail customers and wholesale partners can submit orders directly without creating an account and receive an instant order reference number for tracking or WhatsApp follow-up.',
            rw: 'Oya. Abaguzi ku giti cyabo n’abaranguzi bashobora gutumiza batabifite konti bagahabwa nimero yo gukurikirana itumizwa ryabo.',
            fr: 'Non. Les clients particuliers et les grossistes peuvent commander directement sans compte et recevoir immédiatement un numéro de suivi.',
          },
          sortOrder: 1,
        },
        {
          id: 'faq-2',
          question: {
            en: 'How are wholesale and volume discounts calculated?',
            rw: 'Ibiciro n’igabanyirizwa ku baranguzi bibarwa bite?',
            fr: 'Comment les remises grossistes et de volume sont-elles calculées ?',
          },
          answer: {
            en: 'Discounts are automatically calculated in your order summary based on configurable company tiers (for example, 5–9 packages, 10 packages at 30% off, and 11+ packages).',
            rw: 'Igabanyirizwa ribarwa ako kanya ukurikije umubare w’ibicuruzwa (urugero: amakarito 5–9, amakarito 10 kuri 30%, cyangwa arenze 11).',
            fr: 'Les remises s’appliquent automatiquement dans votre panier selon les paliers configurés par l’entreprise (ex. 5–9 unités, 10 unités à -30 %, 11+ unités).',
          },
          sortOrder: 2,
        },
        {
          id: 'faq-3',
          question: {
            en: 'Where is ISHANGI COMPANY LTD located and how do I request a consultation?',
            rw: 'ISHANGI COMPANY LTD ikorera he kandi nasaba inama nte?',
            fr: 'Où se situe ISHANGI COMPANY LTD et comment demander un conseil ?',
          },
          answer: {
            en: 'Our Head Office is located in Ruhango, Rwanda. You can visit us, call +250 785 402 252, message us on WhatsApp, or submit a consultation request through our Contact form.',
            rw: 'Icyicaro cyacu gikuru kiri i Ruhango mu Rwanda. Ushobora kudusura, guhamagara +250 785 402 252, kwandika kuri WhatsApp, cyangwa ukohereza ubutumwa hano ku rubuga.',
            fr: 'Notre siège se trouve à Ruhango, au Rwanda. Vous pouvez nous appeler au +250 785 402 252, nous écrire sur WhatsApp ou remplir le formulaire de contact.',
          },
          sortOrder: 3,
        },
        {
          id: 'faq-4',
          question: {
            en: 'Are herbal wellness products a substitute for medical diagnosis or treatment?',
            rw: 'Ibikoresho by’ibimera bisimbura ubuvuzi bwo kwa muganga?',
            fr: 'Les produits botaniques remplacent-ils un diagnostic ou un traitement médical ?',
          },
          answer: {
            en: 'No. Herbal wellness products are not a substitute for professional medical advice, clinical diagnosis, or prescribed treatment. Always consult a qualified healthcare provider regarding medical conditions.',
            rw: 'Oya. Ibicuruzwa by’ibimera ntibisimbura inama za muganga, isuzuma cyangwa imiti yanditswe kwa muganga.',
            fr: 'Non. Nos produits de bien-être ne remplacent pas un avis médical professionnel, un diagnostic clinique ou un traitement prescrit.',
          },
          sortOrder: 4,
        },
      ],
      policies: {
        privacy: {
          en: 'ISHANGI COMPANY LTD RWANDA collects customer contact and delivery details solely to process orders, respond to inquiries, and coordinate consultations. We do not sell customer data to third parties.',
          rw: 'ISHANGI COMPANY LTD RWANDA ikoresha amakuru y’abakiriya gusa mu gutunganya amakomandishi, gusubiza ibibazo no gutanga ubufasha.',
          fr: 'ISHANGI COMPANY LTD RWANDA collecte vos coordonnées uniquement pour traiter vos commandes, demandes d’information et consultations.',
        },
        terms: {
          en: 'Orders are confirmed upon verification by our Ruhango dispatch team. Wholesale rates apply strictly according to active company discount rules and available stock.',
          rw: 'Amakomandishi yemezwa nyuma yo kugenzurwa n’ikipe yacu i Ruhango. Ibiciro by’abaranguzi bikurikiza amategeko y’igabanyirizwa ariho.',
          fr: 'Les commandes sont confirmées après vérification par notre équipe de Ruhango. Les tarifs de gros s’appliquent selon les règles actives et les stocks.',
        },
        shipping: {
          en: 'Orders can be picked up at our Ruhango Head Office or dispatched across districts in Rwanda via coordinated courier or regional transport.',
          rw: 'Ibicuruzwa bishobora gufatirwa ku cyicaro i Ruhango cyangwa bikoherezwa mu turere twose tw’u Rwanda.',
          fr: 'Retrait possible au siège de Ruhango ou expédition coordonnée vers les différents districts du Rwanda.',
        },
        returns: {
          en: 'Unopened, sealed packages with tamper-evident seals intact may be reviewed for return or exchange within 7 days of receipt by contacting +250 785 402 252.',
          rw: 'Ibicuruzwa bitafunguwe kandi bifite umufuniko utangiritse bishobora gusubizwa mu minsi 7 nyuma yo kuvugana natwe kuri +250 785 402 252.',
          fr: 'Les articles non ouverts avec sceau intact peuvent faire l’objet d’un retour ou échange sous 7 jours en contactant le +250 785 402 252.',
        },
        medicalDisclaimer: {
          en: 'IMPORTANT MEDICAL & REGULATORY DISCLAIMER: Information on this platform is provided for general wellness and informational purposes only and is not a substitute for professional medical advice, diagnosis, or treatment. Product descriptions, ingredients, and regulatory authorizations are managed by ISHANGI COMPANY LTD in compliance with applicable Rwandan regulations. Customer testimonials reflect personal experiences only and are not scientific evidence of disease cure.',
          rw: 'ITANGAZO RY’UMUTEKANO W’UBUZIMA: Amakuru ari kuri uru rubuga agamije ubuzima rusange gusa kandi ntasimbura inama za muganga. Ubuhamya bw’abakiriya bugaragaza ibyababayeho ku giti cyabo, ntabwo ari ubushakashatsi bwa siyansi buvura indwara.',
          fr: 'AVERTISSEMENT MÉDICAL ET RÉGLEMENTAIRE : Les informations présentées ont un caractère informatif et de bien-être général. Elles ne remplacent ni un avis médical ni un traitement prescrit. Les témoignages clients reflètent des expériences personnelles et ne constituent pas une preuve scientifique.',
        },
      },
    },
    users: [],
    auditLogs: [],
    newsletter: [],
  };
}

let writeQueue: Promise<void> = Promise.resolve();
let memoryCache: StoreData | null = null;

async function ensureDirectories(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

export async function readStore(): Promise<StoreData> {
  if (memoryCache) return memoryCache;
  await ensureDirectories();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreData;
    memoryCache = parsed;
    return parsed;
  } catch {
    const initial = createInitialStoreData();
    await persistStore(initial);
    return initial;
  }
}

async function persistStore(data: StoreData): Promise<void> {
  await ensureDirectories();
  const tmpPath = `${STORE_PATH}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, STORE_PATH);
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
