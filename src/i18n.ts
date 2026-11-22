import type {
  AdminRole,
  AppointmentStatus,
  Branch,
  Currency,
  CustomerType,
  Inquiry,
  Language,
  LocalizedText,
  OrderStatus,
  OrderType,
  VideoItem,
  WholesalePartner,
} from './types.ts';

export const CURRENCY_RATES: Record<Currency, { symbol: string; rateFromRwf: number; decimals: number }> = {
  RWF: { symbol: 'RWF', rateFromRwf: 1, decimals: 0 },
  USD: { symbol: 'USD', rateFromRwf: 1 / 1380, decimals: 2 },
  EUR: { symbol: 'EUR', rateFromRwf: 1 / 1490, decimals: 2 },
};

export function formatMoney(amountRwf: number, currency: Currency): string {
  const cfg = CURRENCY_RATES[currency];
  const converted = amountRwf * cfg.rateFromRwf;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  }).format(converted);
  return currency === 'RWF' ? `${formatted} RWF` : `${cfg.symbol} ${formatted}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/**
 * Strictly reads text in the currently active language without falling back to any other language.
 * If the translation for the active language is missing, returns a clear active-language message.
 */
export function hasStrictText(text: LocalizedText | undefined | null, language: Language): boolean {
  return Boolean(text && typeof text[language] === 'string' && text[language].trim().length > 0);
}

export function getStrictText(
  text: LocalizedText | undefined | null,
  language: Language,
  compact = false
): string {
  const value = text?.[language]?.trim();
  if (value) return value;
  if (compact) {
    if (language === 'rw') return 'Ntibirasobanurwa mu Kinyarwanda';
    if (language === 'fr') return 'Indisponible en français';
    return 'Unavailable in English';
  }
  if (language === 'rw') return 'Ibisobanuro muri uru rurimi ntibirashyirwaho.';
  if (language === 'fr') return 'Traduction non disponible en français.';
  return 'Translation unavailable in English.';
}

export const TRANSLATIONS: Record<Language, Record<string, string>> = {
  rw: {
    brandName: 'ISHANGI COMPANY LTD',
    slogan: 'Ubuvuzi bufite ireme.',
    navHome: 'Ahabanza',
    navProducts: 'Imiti yacu',
    navServices: "Serivisi z'ubuvuzi",
    navDoctors: 'Abaganga',
    navOrders: 'Gutumiza imiti',
    navWholesale: 'Abafatanyabikorwa',
    navNews: 'Amakuru & Amashusho',
    navLocations: 'Amashami',
    navAbout: 'Abo turi bo',
    navContact: 'Twandikire',
    navTrack: 'Gukurikirana',
    navAdmin: 'Ubuyobozi',
    navAccount: 'Konti yanjye',
    orderBag: 'Igikapu',
    heroKicker: 'Ruhango, Rwanda · Ubuvuzi, Imiti n’Ubuzima Bwiza',
    heroHeadline: 'ISHANGI COMPANY LTD',
    heroSubheadline:
      "Turaguha serivisi z'ubuvuzi, imiti yizewe, n'ubufasha bw'abaganga. Tugufasha kubona ubuvuzi n'imiti bikwiye mu buryo bworoshye kandi bwizewe.",
    heroShopCta: 'Reba imiti',
    heroOrderCta: 'Tumiza imiti',
    heroDoctorCta: 'Bonana na muganga',
    heroConsultCta: 'Twandikire & Inama',
    heroHqNote: 'Icyicaro gikuru i Ruhango',
    featuredTitle: 'Imiti Yatoranyijwe',
    featuredSubtitle:
      'Imiti y’ibimera n’imiti rusange yizewe, igaragaza akamaro kayo mu buvuzi, ibiyigize, uko ikoreshwa n’ibiciro.',
    viewAllProducts: 'Reba Imiti Yose',
    categoriesTitle: 'Ibyiciro by’Imiti & Ibikoresho by’Ubuzima',
    categoriesSubtitle:
      'Byateguwe ku barwayi, abakiriya basanzwe, amafarumasi, amavuriro n’ibitaro.',
    servicesTitle: "Serivisi z'Ubuvuzi n'Ikwirakwiza",
    servicesSubtitle:
      'Dutanga ubuvuzi bwizewe, imiti, ubufasha bw’abaganga no kugeza imiti ku mavuriro n’amafarumasi mu Rwanda.',
    srv1Title: 'Gusuzuma no Kugira Inama',
    srv1Desc: 'Kwakira abarwayi no gutanga inama z’ubuvuzi zinoze zishingiye ku bupfura n’ubunararibonye.',
    srv2Title: 'Gufata Gahunda yo Kubonana na Muganga',
    srv2Desc: 'Hitamo muganga n’isaha bikubereye kugira ngo uhabwe serivisi y’ubuvuzi wihuse.',
    srv3Title: 'Ubufasha & Inama ku Mikoreshereze y’Imiti',
    srv3Desc: 'Abahanga bacu basobanura neza uburyo imiti ikoreshwa, ingano ikwiye n’ibyo kwirinda.',
    srv4Title: 'Gucuruza Imiti y’Ibimera n’Imiti Rusange',
    srv4Desc: 'Imiti y’ibimera n’iyisanzwe ibitswe neza ku bipimo byagenwe kugira ngo igere ku bayikeneye.',
    srv5Title: 'Gukwirakwiza mu Mafarumasi, Amavuriro n’Ibitaro',
    srv5Desc: 'Duteganya kandi tukageza imiti ku bafatanyabikorwa mu turere twose tw’u Rwanda.',
    srv6Title: 'Kurangura mu Bwinshi',
    srv6Desc: 'Ibiciro byihariye n’inyemezabuguzi z’ubucuruzi ku mafarumasi n’ibigo by’ubuzima.',
    doctorsTitle: 'Abaganga & Gahunda zo Kubonana',
    doctorsSubtitle: 'Vugana n’abaganga ba ISHANGI COMPANY LTD cyangwa ufate gahunda yo kubonana na muganga.',
    bookAppointment: 'Fata Gahunda',
    trackAppointmentTitle: 'Kurikirana Gahunda ya Muganga',
    trackAppointmentPlaceholder: 'Shyiramo nimero ya gahunda (urugero: APT-20261121-A1B2)',
    aboutTitle: 'ISHANGI COMPANY LTD — Ubuvuzi bufite ireme.',
    aboutDirectorLabel: 'Umuyobozi Mukuru',
    missionLabel: 'Intego Yacu',
    visionLabel: 'Icyerekezo Cyacu',
    valuesLabel: 'Indangagaciro Zacu',
    qualityLabel: 'Ubuziranenge & Ireme ry’Ubuvuzi',
    whyChooseTitle: 'Impamvu Abakiriya n’Amavuriro Bahitamo ISHANGI',
    why1Title: 'Ubuvuzi bw’Ireme n’Icyizere',
    why1Desc: 'Duharanira gutanga imiti n’ubuvuzi byizewe mu mucyo no kubahiriza amabwiriza y’ubuzima.',
    why2Title: 'Abaganga n’Abafasha b’Inzobere',
    why2Desc: 'Ikipe iyobowe na Dr. Twiringiyimana Victor ikwakira ku gihe kandi ikaguha inama zifatika.',
    why3Title: 'Imiti y’Ibimera & Imiti Rusange',
    why3Desc: 'Ubwoko bwinshi bw’imiti y’umwimerere, iyisanzwe, inyunganirangingo n’ibikoresho by’ubuzima.',
    why4Title: 'Kugeza Imiti Hose mu Rwanda',
    why4Desc: 'Dutanga serivisi ku cyicaro gikuru i Ruhango no mu mashami n’amafarumasi dukorana.',
    wholesaleTitle: 'Abafatanyabikorwa & Kurangura',
    wholesaleSubtitle:
      'Amafarumasi, amavuriro, ibitaro n’abacuruzi bashobora kubara igabanyirizwa no gusaba kuba abafatanyabikorwa.',
    wholesaleFormTitle: 'Iyandikishe nk’Umufatanyabikorwa / Saba Igiciro',
    customerTypeLabel: 'Icyiciro cy’Umukiriya',
    typeRetail: 'Umuguzi ku Giti Cye',
    typeWholesale: 'Umuranguzi',
    typeDistributor: 'Ukora Ikwirakwiza',
    typePharmacy: 'Farumasi / Ivuriro / Ibitaro',
    typeIndividual: 'Ushaka Amakuru Gusa',
    openWholesaleOrder: 'Tegura Ikomandishi y’Ubucuruzi',
    locationsTitle: 'Amashami & Aho Dukorera mu Rwanda',
    locationsSubtitle: 'Reba icyicaro gikuru i Ruhango, ibigo byo gukwirakwiza n’amafarumasi dukorana.',
    searchBranchesPlaceholder: 'Shakisha izina, akarere cyangwa intara...',
    allDistricts: 'Uturere Twose',
    allProvinces: 'Intara Zose',
    allLocationTypes: 'Ubwoko Bwose bw’Aho Dukorera',
    hqBadge: 'Icyicaro Gikuru',
    getDirections: 'Reba Inzira kuri GPS',
    testimonialsTitle: 'Ubuhamya bw’Abakiriya',
    testimonialsSubtitle: 'Ibyo abakiriya bavuga kuri serivisi n’imiti bya ISHANGI COMPANY LTD.',
    newsVideosTitle: 'Amakuru & Amashusho',
    newsVideosSubtitle:
      'Inyigisho ku buzima, ibiganiro by’abaganga, amakuru mashya ku miti n’ibikorwa bya ISHANGI.',
    videoStoriesTitle: 'Amashusho y’Ubuzima & Inyigisho',
    ctaBannerTitle: 'Ukeneye ubuvuzi cyangwa imiti? ISHANGI iragufasha.',
    ctaBannerDesc: 'Tumiza imiti ako kanya cyangwa ufate gahunda yo kubonana na muganga mu buryo bwihuse.',
    faqTitle: 'Ibibazo Bikunze Kubazwa',
    contactTitle: 'Twandikire & Usabe Inama',
    contactSubtitle: 'Vugana n’ikipe yacu i Ruhango kuri telefoni, WhatsApp cyangwa wohereze ubutumwa.',
    callUs: 'Duhamagare',
    whatsappUs: 'WhatsApp',
    sendInquiry: 'Ohereza Ubutumwa',
    requestConsultation: 'Saba Inama y’Ubuvuzi',
    newsletterTitle: 'Menya Amakuru Mashya ya ISHANGI',
    newsletterSubtitle: 'Akira amakuru ku miti mishya, inyigisho z’ubuzima n’ibiciro by’abaranguzi.',
    subscribeBtn: 'Iyandikishe',
    subscribedSuccess: 'Urakoze! Imeri yawe yanditswe mu bahabwa amakuru.',
    newsletterPlaceholder: 'izina@urugero.rw',
    searchProductsPlaceholder: 'Shakisha izina ry’umuti, akamaro cyangwa nimero...',
    allCategories: 'Ibyiciro Byose',
    inStockOnly: 'Ibiboneka mu Bubiko Gusa',
    sortFeatured: 'Ibyatoranyijwe Mbere',
    sortPriceAsc: 'Igiciro: Hasi uza Hejuru',
    sortPriceDesc: 'Igiciro: Hejuru uja Hasi',
    maxPriceLabel: 'Igiciro Ntirengwa',
    addToOrder: 'Tumiza Umuti',
    viewDetails: 'Reba Byinshi',
    compare: 'Gereranya',
    comparing: 'Bigereranywa',
    recentlyViewed: 'Ibyo Uherutse Kureba',
    downloadCatalog: 'Kopi ya Katalogi',
    inStock: 'Kirahari',
    outOfStock: 'Cyashize',
    demoNotice: 'Icyitegererezo · Gihindurwa n’Ubuyobozi',
    retailPrice: 'Igiciro Gisanzwe',
    wholesalePrice: 'Igiciro cy’Abaranguzi',
    medicalUseLabel: 'Akamaro mu Buvuzi',
    originLabel: 'Aho Umuti Ukomoka / Ikigo',
    packagingLabel: 'Igifuniko',
    sizeLabel: 'Ingano',
    ingredientsLabel: 'Ibikigize / Ibimera',
    usageLabel: 'Uko Umuti Ukoreshwa',
    warningsLabel: 'Icyitonderwa & Umutekano',
    storageLabel: 'Uko Umuti Ubikwa',
    manufacturerLabel: 'Uwagikoze',
    registrationLabel: 'Ibyangombwa / Uburenganzira',
    skuLabel: 'Nimero y’Igicuruzwa',
    relatedProducts: 'Indi Miti Bijyanye',
    askAboutProduct: 'Baza Muganga kuri Uyu Muti',
    orderFormTitle: 'Uzuza Ikomandishi y’Imiti',
    fulfillmentLabel: 'Uburyo bwo Kwakira Imiti',
    fulfillmentDelivery: 'Kugezwaho aho Uherereye',
    fulfillmentPickup: 'Gufatira ku Ishami',
    fullName: 'Amazina Yose',
    phone: 'Nimero ya Telefoni',
    emailOptional: 'Imeri (Si Ngombwa)',
    district: 'Akarere',
    sector: 'Umurenge',
    deliveryLocation: 'Aho Imiti Igezwa / Aho Uherereye',
    orderTypeLabel: 'Ubwoko bw’Ikomandishi',
    preferredContact: 'Uburyo Wahitamo Kuvugana Natwe',
    orderNotes: 'Icyifuzo cyangwa Ikibazo cya Muganga',
    submitOrder: 'Emeza Ikomandishi',
    completeViaWhatsapp: 'Ohereza kuri WhatsApp',
    orderConfirmedTitle: 'Ikomandishi Yawe Yabonetse',
    orderRefLabel: 'Nimero yo Gukurikirana',
    printInvoice: 'Sohora Inyemezabuguzi',
    originalPrice: 'Igiciro Mbere y’Igabanyirizwa',
    discount: 'Igabanyirizwa',
    finalTotal: 'Igiteranyo Cyose',
    trackOrderTitle: 'Kurikirana Ikomandishi & Gahunda',
    trackOrderPlaceholder: 'Shyiramo nimero (urugero: ISH-20261121-A1B2)',
    trackOrderHint: 'Shyiramo nimero y’ikomandishi (ISH-...) cyangwa iya gahunda ya muganga (APT-...).',
    trackBtn: 'Reba Aho Igeze',
    legalPrivacy: 'Amategeko y’Ibanga',
    legalTerms: 'Amabwiriza y’Imikoreshereze',
    legalShipping: 'Kugeza Imiti ku Bakiriya',
    legalReturns: 'Gusubiza Imiti',
    legalMedical: 'Itangazo ry’Ubuvuzi',
    cookieMessage: 'Dukoresha ububiko bw’ibanze kugira ngo tubike ururimi, ifaranga n’ibyo wahisemo mu gikapu.',
    cookieAccept: 'Emeza',
    footerRights: 'Uburenganzira bwose burarinzwe.',
    footerNavHeading: 'Ibice by’Urubuga',
    footerHeadOfficeHeading: 'Icyicaro Gikuru & Ubuyobozi',
    footerPoliciesHeading: 'Amategeko & Ubuziranenge',
    footerWhatsappSupport: 'Ubufasha kuri WhatsApp',
    locationLabelShort: 'Ruhango, Rwanda',
    statusLabel: 'Imiterere',
    doctorLabel: 'Muganga',
    serviceLabel: 'Serivisi',
    dateTimeLabel: 'Itariki n’Isaha',
    branchLabel: 'Ishami',
    totalLabel: 'Igiteranyo',
    unableToConnect: 'Ntibishobotse guhuza n’urubuga',
    retryLabel: 'Ongera ugerageze',
    closeLabel: 'Funga',
    dismissLabel: 'Funga itangazo',
    searchAria: 'Shakisha imiti',
    menuToggleAria: 'Fungura cyangwa funga ibikubiyemo',
    currencyAria: 'Ifaranga',
    whatsappGreeting: 'Muraho ISHANGI COMPANY LTD',
    consultationGreeting: 'Muraho ISHANGI COMPANY LTD, nifuza inama z’ubuvuzi no kubaza iby’umuti.',
  },
  en: {
    brandName: 'ISHANGI COMPANY LTD',
    slogan: 'Quality Healthcare You Can Trust.',
    navHome: 'Home',
    navProducts: 'Medicines',
    navServices: 'Medical Services',
    navDoctors: 'Doctors',
    navOrders: 'Orders',
    navWholesale: 'Partners',
    navNews: 'News & Videos',
    navLocations: 'Locations',
    navAbout: 'About Us',
    navContact: 'Contact',
    navTrack: 'Track Order',
    navAdmin: 'Admin Portal',
    navAccount: 'Account',
    orderBag: 'Cart',
    heroKicker: 'Ruhango, Rwanda · Healthcare, Medicines & Medical Services',
    heroHeadline: 'ISHANGI COMPANY LTD',
    heroSubheadline:
      'We provide reliable healthcare services, trusted medicines, and qualified medical doctor support—making proper treatment accessible and simple.',
    heroShopCta: 'View Medicines',
    heroOrderCta: 'Place an Order',
    heroDoctorCta: 'Book a Doctor',
    heroConsultCta: 'Contact & Consultation',
    heroHqNote: 'Head Office · Ruhango',
    featuredTitle: 'Featured Medicines',
    featuredSubtitle:
      'Herbal and general medicines clearly documented with medical uses, ingredients, instructions, and live stock availability.',
    viewAllProducts: 'Browse All Medicines',
    categoriesTitle: 'Medicine & Healthcare Categories',
    categoriesSubtitle: 'Organized for patients, households, pharmacies, clinics, and hospitals across Rwanda.',
    servicesTitle: 'Medical & Distribution Services',
    servicesSubtitle:
      'Comprehensive healthcare services including clinical consultations, doctor appointments, retail & wholesale medicine supply.',
    srv1Title: 'Medical Consultations',
    srv1Desc: 'Patient evaluations and clinical guidance led with compassion and professional accountability.',
    srv2Title: 'Doctor Appointments',
    srv2Desc: 'Select an available physician and preferred time slot for timely clinical attention.',
    srv3Title: 'Healthcare Advice & Medicine Guidance',
    srv3Desc: 'Clear guidance on proper dosing, interactions, storage, and safe medicine use.',
    srv4Title: 'Herbal & General Medicine Sales',
    srv4Desc: 'Quality-controlled herbal remedies, general medicines, supplements, and healthcare supplies.',
    srv5Title: 'Distribution to Pharmacies, Clinics & Hospitals',
    srv5Desc: 'Reliable regional medical supply chains reaching healthcare institutions across Rwanda.',
    srv6Title: 'Wholesale Medical Supply',
    srv6Desc: 'Volume discount pricing and dedicated partner onboarding for pharmacies and medical businesses.',
    doctorsTitle: 'Medical Doctors & Appointments',
    doctorsSubtitle: 'Consult with ISHANGI COMPANY LTD physicians or book an appointment online.',
    bookAppointment: 'Book Appointment',
    trackAppointmentTitle: 'Track Appointment Status',
    trackAppointmentPlaceholder: 'Enter reference (e.g. APT-20261121-A1B2)',
    aboutTitle: 'ISHANGI COMPANY LTD — Quality Healthcare You Can Trust.',
    aboutDirectorLabel: 'Company Director',
    missionLabel: 'Our Mission',
    visionLabel: 'Our Vision',
    valuesLabel: 'Core Values',
    qualityLabel: 'Commitment to Quality',
    whyChooseTitle: 'Why Patients & Pharmacies Trust ISHANGI',
    why1Title: 'Quality-Centered Healthcare',
    why1Desc: 'Committed to reliable medicines, ethical clinical care, and strict storage standards.',
    why2Title: 'Dedicated Medical Leadership',
    why2Desc: 'Guided by Director Dr. Twiringiyimana Victor with approachable doctor consultation access.',
    why3Title: 'Herbal & General Medicine Range',
    why3Desc: 'Carefully curated botanical formulations, general medicines, supplements, and care supplies.',
    why4Title: 'Nationwide Distribution Access',
    why4Desc: 'Serving communities from Ruhango Headquarters and active regional partner locations.',
    wholesaleTitle: 'Wholesale & Distribution Partners',
    wholesaleSubtitle:
      'Pharmacies, clinics, hospitals, and distributors receive automated volume discounts and dedicated quotations.',
    wholesaleFormTitle: 'Partner Registration & Wholesale Quotation',
    customerTypeLabel: 'Customer Profile',
    typeRetail: 'Retail Customer',
    typeWholesale: 'Wholesale Partner',
    typeDistributor: 'Distributor',
    typePharmacy: 'Pharmacy / Clinic / Hospital',
    typeIndividual: 'Individual Seeking Product Info',
    openWholesaleOrder: 'Build Wholesale Order',
    locationsTitle: 'Locations & Distribution Points Across Rwanda',
    locationsSubtitle: 'Visit our headquarters in Ruhango or locate regional distribution hubs and partner pharmacies.',
    searchBranchesPlaceholder: 'Search location name, district, or province...',
    allDistricts: 'All Districts',
    allProvinces: 'All Provinces',
    allLocationTypes: 'All Location Types',
    hqBadge: 'HQ',
    getDirections: 'Get GPS Directions',
    testimonialsTitle: 'Patient & Partner Testimonials',
    testimonialsSubtitle: 'Shared experiences from customers and healthcare partners across Rwanda.',
    newsVideosTitle: 'Healthcare News & Educational Videos',
    newsVideosSubtitle:
      'Medical advice, doctor interviews, medicine guidance, herbal information, and company updates.',
    videoStoriesTitle: 'Educational & Healthcare Videos',
    ctaBannerTitle: 'Need trusted healthcare services or medicines? ISHANGI is here to help.',
    ctaBannerDesc: 'Order online or schedule a doctor appointment with our healthcare team today.',
    faqTitle: 'Frequently Asked Questions',
    contactTitle: 'Contact & Medical Support',
    contactSubtitle: 'Reach our Ruhango medical & distribution desk directly by phone, WhatsApp, or message.',
    callUs: 'Call Us',
    whatsappUs: 'WhatsApp Us',
    sendInquiry: 'Send Message',
    requestConsultation: 'Request Medical Advice',
    newsletterTitle: 'Stay Informed on Stock & Health Updates',
    newsletterSubtitle: 'Receive occasional updates on medicine availability and healthcare education.',
    subscribeBtn: 'Subscribe',
    subscribedSuccess: 'Thank you. Your email has been registered for updates.',
    newsletterPlaceholder: 'you@example.com',
    searchProductsPlaceholder: 'Search medicine name, medical use, or SKU...',
    allCategories: 'All Categories',
    inStockOnly: 'In Stock Only',
    sortFeatured: 'Featured First',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    maxPriceLabel: 'Max Retail Price',
    addToOrder: 'Add to Order',
    viewDetails: 'View Details',
    compare: 'Compare',
    comparing: 'Comparing',
    recentlyViewed: 'Recently Viewed',
    downloadCatalog: 'Printable Catalog',
    inStock: 'In Stock',
    outOfStock: 'Out of Stock',
    demoNotice: 'Sample Catalog Entry · Editable in Admin',
    retailPrice: 'Retail Price',
    wholesalePrice: 'Wholesale Rate',
    medicalUseLabel: 'Medical Use / Purpose',
    originLabel: 'Origin / Manufacturer',
    packagingLabel: 'Packaging',
    sizeLabel: 'Package Size',
    ingredientsLabel: 'Ingredients',
    usageLabel: 'Usage Instructions',
    warningsLabel: 'Warnings & Precautions',
    storageLabel: 'Storage Instructions',
    manufacturerLabel: 'Manufacturer',
    registrationLabel: 'Registration / Authorization',
    skuLabel: 'SKU',
    relatedProducts: 'Related Medicines',
    askAboutProduct: 'Ask About This Medicine',
    orderFormTitle: 'Complete Medicine Order',
    fulfillmentLabel: 'Fulfillment Preference',
    fulfillmentDelivery: 'Delivery to Address',
    fulfillmentPickup: 'Branch Pickup',
    fullName: 'Full Name',
    phone: 'Phone Number',
    emailOptional: 'Email Address (Optional)',
    district: 'District',
    sector: 'Sector',
    deliveryLocation: 'Delivery Address / Landmark',
    orderTypeLabel: 'Order Type',
    preferredContact: 'Preferred Contact Method',
    orderNotes: 'Order Notes or Clinical Question',
    submitOrder: 'Confirm Order',
    completeViaWhatsapp: 'Send Order via WhatsApp',
    orderConfirmedTitle: 'Order Received & Reference Issued',
    orderRefLabel: 'Order Reference Number',
    printInvoice: 'Print Invoice',
    originalPrice: 'Original Price',
    discount: 'Discount',
    finalTotal: 'Total Amount',
    trackOrderTitle: 'Track Order or Appointment',
    trackOrderPlaceholder: 'Enter reference (e.g. ISH-20261121-A1B2)',
    trackOrderHint: 'Enter an order reference (ISH-...) or doctor appointment reference (APT-...).',
    trackBtn: 'Check Status',
    legalPrivacy: 'Privacy Policy',
    legalTerms: 'Terms & Conditions',
    legalShipping: 'Shipping & Delivery',
    legalReturns: 'Returns Policy',
    legalMedical: 'Medical Disclaimer',
    cookieMessage: 'We use essential browser storage to remember your language, currency, and cart items.',
    cookieAccept: 'Accept',
    footerRights: 'All rights reserved.',
    footerNavHeading: 'Navigation',
    footerHeadOfficeHeading: 'Head Office & Leadership',
    footerPoliciesHeading: 'Policies & Compliance',
    footerWhatsappSupport: 'WhatsApp Support',
    locationLabelShort: 'Ruhango, Rwanda',
    statusLabel: 'Status',
    doctorLabel: 'Doctor',
    serviceLabel: 'Service',
    dateTimeLabel: 'Date & Time',
    branchLabel: 'Branch',
    totalLabel: 'Total',
    unableToConnect: 'Unable to Connect',
    retryLabel: 'Retry',
    closeLabel: 'Close',
    dismissLabel: 'Dismiss announcement',
    searchAria: 'Search medicines',
    menuToggleAria: 'Toggle menu',
    currencyAria: 'Currency',
    whatsappGreeting: 'Hello ISHANGI COMPANY LTD',
    consultationGreeting: 'Hello ISHANGI COMPANY LTD, I would like to request a product consultation.',
  },
  fr: {
    brandName: 'ISHANGI COMPANY LTD',
    slogan: 'Des soins de santé de qualité.',
    navHome: 'Accueil',
    navProducts: 'Médicaments',
    navServices: 'Services Médicaux',
    navDoctors: 'Médecins',
    navOrders: 'Commandes',
    navWholesale: 'Partenaires',
    navNews: 'Actualités & Vidéos',
    navLocations: 'Agences',
    navAbout: 'À Propos',
    navContact: 'Contact',
    navTrack: 'Suivi',
    navAdmin: 'Administration',
    navAccount: 'Compte',
    orderBag: 'Panier',
    heroKicker: 'Ruhango, Rwanda · Soins de Santé & Médicaments',
    heroHeadline: 'ISHANGI COMPANY LTD',
    heroSubheadline:
      'Nous offrons des services médicaux fiables, des médicaments certifiés et l’accompagnement de nos médecins.',
    heroShopCta: 'Voir les Médicaments',
    heroOrderCta: 'Passer Commande',
    heroDoctorCta: 'Prendre Rendez-vous',
    heroConsultCta: 'Contact & Consultation',
    heroHqNote: 'Siège Social · Ruhango',
    featuredTitle: 'Médicaments en Vedette',
    featuredSubtitle: 'Remèdes à base de plantes et médicaments généraux avec notices détaillées et disponibilité.',
    viewAllProducts: 'Voir Tout le Catalogue',
    categoriesTitle: 'Catégories de Santé',
    categoriesSubtitle: 'Pour les patients, pharmacies, cliniques et hôpitaux au Rwanda.',
    servicesTitle: 'Services Médicaux & Distribution',
    servicesSubtitle: 'Consultations médicales, rendez-vous, vente au détail et approvisionnement en gros.',
    srv1Title: 'Consultations Médicales',
    srv1Desc: 'Écoute clinique et orientation médicale personnalisée.',
    srv2Title: 'Rendez-vous Médicaux',
    srv2Desc: 'Réservez votre créneau avec nos médecins disponibles.',
    srv3Title: 'Conseils Pharmaceutiques',
    srv3Desc: 'Indications claires de posologie, conservation et précautions.',
    srv4Title: 'Vente de Médicaments & Phytothérapie',
    srv4Desc: 'Produits de santé et plantes médicinales contrôlés.',
    srv5Title: 'Distribution aux Pharmacies & Hôpitaux',
    srv5Desc: 'Livraison structurée dans tout le Rwanda.',
    srv6Title: 'Fourniture en Gros',
    srv6Desc: 'Remises sur volume et facturation professionnelle.',
    doctorsTitle: 'Médecins & Rendez-vous',
    doctorsSubtitle: 'Consultez nos médecins ou planifiez votre visite médicale.',
    bookAppointment: 'Prendre Rendez-vous',
    trackAppointmentTitle: 'Suivre un Rendez-vous',
    trackAppointmentPlaceholder: 'Référence (ex : APT-20261121-A1B2)',
    aboutTitle: 'ISHANGI COMPANY LTD — Des soins de santé de qualité.',
    aboutDirectorLabel: 'Direction Médicale',
    missionLabel: 'Notre Mission',
    visionLabel: 'Notre Vision',
    valuesLabel: 'Valeurs Fondamentales',
    qualityLabel: 'Engagement Qualité',
    whyChooseTitle: 'Pourquoi Choisir ISHANGI',
    why1Title: 'Soins de Qualité',
    why1Desc: 'Médicaments fiables et suivi médical responsable.',
    why2Title: 'Équipe Dirigée par Dr Twiringiyimana Victor',
    why2Desc: 'Accompagnement clinique proche des communautés.',
    why3Title: 'Gamme Complète',
    why3Desc: 'Phytothérapie, médicaments généraux et suppléments.',
    why4Title: 'Réseau National',
    why4Desc: 'Siège à Ruhango et points de distribution au Rwanda.',
    wholesaleTitle: 'Partenaires & Tarifs Grossistes',
    wholesaleSubtitle: 'Simulez vos remises ou inscrivez votre pharmacie, clinique ou hôpital.',
    wholesaleFormTitle: 'Inscription Partenaire & Devis',
    customerTypeLabel: 'Profil Client',
    typeRetail: 'Client Détail',
    typeWholesale: 'Partenaire Grossiste',
    typeDistributor: 'Distributeur',
    typePharmacy: 'Pharmacie / Clinique / Hôpital',
    typeIndividual: 'Demande d’Information',
    openWholesaleOrder: 'Créer Commande Professionnelle',
    locationsTitle: 'Agences & Distribution au Rwanda',
    locationsSubtitle: 'Trouvez notre siège à Ruhango et nos partenaires régionaux.',
    searchBranchesPlaceholder: 'Rechercher district, province ou agence...',
    allDistricts: 'Tous les Districts',
    allProvinces: 'Toutes les Provinces',
    allLocationTypes: 'Tous les Types de Points',
    hqBadge: 'Siège',
    getDirections: 'Itinéraire GPS',
    testimonialsTitle: 'Témoignages Clients',
    testimonialsSubtitle: 'Retours de patients et partenaires de santé.',
    newsVideosTitle: 'Actualités Santé & Vidéos',
    newsVideosSubtitle: 'Conseils médicaux, interviews de médecins et actualités ISHANGI.',
    videoStoriesTitle: 'Vidéos Éducatives',
    ctaBannerTitle: 'Besoin de soins médicaux ou de médicaments ? ISHANGI vous accompagne.',
    ctaBannerDesc: 'Commandez vos médicaments ou prenez rendez-vous avec un médecin dès maintenant.',
    faqTitle: 'Questions Fréquentes',
    contactTitle: 'Contact & Support Médical',
    contactSubtitle: 'Joignez notre équipe à Ruhango par téléphone, WhatsApp ou formulaire.',
    callUs: 'Appeler',
    whatsappUs: 'WhatsApp',
    sendInquiry: 'Envoyer',
    requestConsultation: 'Demander Conseil',
    newsletterTitle: 'Actualités Santé & Stock',
    newsletterSubtitle: 'Recevez nos annonces de disponibilités et conseils.',
    subscribeBtn: 'S’inscrire',
    subscribedSuccess: 'Merci ! Adresse enregistrée.',
    newsletterPlaceholder: 'vous@exemple.com',
    searchProductsPlaceholder: 'Rechercher par nom, indication ou référence...',
    allCategories: 'Toutes Catégories',
    inStockOnly: 'En Stock Uniquement',
    sortFeatured: 'Mis en Avant',
    sortPriceAsc: 'Prix Croissant',
    sortPriceDesc: 'Prix Décroissant',
    maxPriceLabel: 'Prix Max',
    addToOrder: 'Commander',
    viewDetails: 'Voir Détails',
    compare: 'Comparer',
    comparing: 'Comparé',
    recentlyViewed: 'Consultés Récemment',
    downloadCatalog: 'Catalogue Imprimable',
    inStock: 'En Stock',
    outOfStock: 'Rupture',
    demoNotice: 'Article de démonstration · Modifiable en Administration',
    retailPrice: 'Prix Détail',
    wholesalePrice: 'Tarif Gros',
    medicalUseLabel: 'Indication Médicale',
    originLabel: 'Origine / Fabricant',
    packagingLabel: 'Conditionnement',
    sizeLabel: 'Format',
    ingredientsLabel: 'Ingrédients',
    usageLabel: 'Mode d’Emploi',
    warningsLabel: 'Précautions',
    storageLabel: 'Conservation',
    manufacturerLabel: 'Fabricant',
    registrationLabel: 'Autorisation',
    skuLabel: 'Référence',
    relatedProducts: 'Médicaments Associés',
    askAboutProduct: 'Question sur ce Produit',
    orderFormTitle: 'Finaliser la Commande',
    fulfillmentLabel: 'Mode de Réception',
    fulfillmentDelivery: 'Livraison à Domicile',
    fulfillmentPickup: 'Retrait en Agence',
    fullName: 'Nom Complet',
    phone: 'Téléphone',
    emailOptional: 'Courriel (Optionnel)',
    district: 'District',
    sector: 'Secteur',
    deliveryLocation: 'Adresse de Livraison',
    orderTypeLabel: 'Type de Commande',
    preferredContact: 'Moyen de Contact',
    orderNotes: 'Notes ou Question Médicale',
    submitOrder: 'Confirmer la Commande',
    completeViaWhatsapp: 'Envoyer via WhatsApp',
    orderConfirmedTitle: 'Commande Enregistrée',
    orderRefLabel: 'Référence de Suivi',
    printInvoice: 'Imprimer Facture',
    originalPrice: 'Prix Initial',
    discount: 'Remise',
    finalTotal: 'Total Net',
    trackOrderTitle: 'Suivi Commande & Rendez-vous',
    trackOrderPlaceholder: 'Entrez la référence (ex : ISH-20261121-A1B2)',
    trackOrderHint: 'Entrez une référence de commande (ISH-...) ou de rendez-vous médical (APT-...).',
    trackBtn: 'Vérifier',
    legalPrivacy: 'Confidentialité',
    legalTerms: 'Conditions Générales',
    legalShipping: 'Livraison',
    legalReturns: 'Retours',
    legalMedical: 'Avertissement Médical',
    cookieMessage: 'Stockage local essentiel utilisé pour langue, devise et panier.',
    cookieAccept: 'Accepter',
    footerRights: 'Tous droits réservés.',
    footerNavHeading: 'Navigation',
    footerHeadOfficeHeading: 'Siège Social & Direction',
    footerPoliciesHeading: 'Politiques & Conformité',
    footerWhatsappSupport: 'Support WhatsApp',
    locationLabelShort: 'Ruhango, Rwanda',
    statusLabel: 'Statut',
    doctorLabel: 'Médecin',
    serviceLabel: 'Service',
    dateTimeLabel: 'Date et Heure',
    branchLabel: 'Agence',
    totalLabel: 'Total',
    unableToConnect: 'Connexion Impossible',
    retryLabel: 'Réessayer',
    closeLabel: 'Fermer',
    dismissLabel: 'Fermer l’annonce',
    searchAria: 'Rechercher des médicaments',
    menuToggleAria: 'Ouvrir le menu',
    currencyAria: 'Devise',
    whatsappGreeting: 'Bonjour ISHANGI COMPANY LTD',
    consultationGreeting: 'Bonjour ISHANGI COMPANY LTD, je souhaite demander un conseil médical ou produit.',
  },
};

export function localizeOrderStatus(status: OrderStatus | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    Pending: { rw: 'Irategereje', en: 'Pending', fr: 'En attente' },
    Confirmed: { rw: 'Yemejwe', en: 'Confirmed', fr: 'Confirmée' },
    Processing: { rw: 'Iratunganywa', en: 'Processing', fr: 'En préparation' },
    Ready: { rw: 'Iriteguye', en: 'Ready', fr: 'Prête' },
    Dispatched: { rw: 'Yoherejwe', en: 'Dispatched', fr: 'Expédiée' },
    Delivered: { rw: 'Yagejejweho', en: 'Delivered', fr: 'Livrée' },
    Cancelled: { rw: 'Yahagaritswe', en: 'Cancelled', fr: 'Annulée' },
    'Ready for pickup': { rw: 'Iriteguye gufatwa', en: 'Ready for pickup', fr: 'Prête pour retrait' },
    'Out for delivery': { rw: 'Iri mu nzira igemurwa', en: 'Out for delivery', fr: 'En cours de livraison' },
    Completed: { rw: 'Yarangiye', en: 'Completed', fr: 'Terminée' },
  };
  return map[status]?.[language] ?? status;
}

export function localizeAppointmentStatus(status: AppointmentStatus | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    Pending: { rw: 'Irategereje', en: 'Pending', fr: 'En attente' },
    Approved: { rw: 'Yemejwe', en: 'Approved', fr: 'Approuvée' },
    Confirmed: { rw: 'Yashimangiwe', en: 'Confirmed', fr: 'Confirmée' },
    Completed: { rw: 'Yarangiye', en: 'Completed', fr: 'Terminée' },
    Cancelled: { rw: 'Yahagaritswe', en: 'Cancelled', fr: 'Annulée' },
  };
  return map[status]?.[language] ?? status;
}

export function localizePaymentStatus(status: string | undefined, language: Language): string {
  const map: Record<string, LocalizedText> = {
    pending: { rw: 'Kwishyura: Birategereje', en: 'Payment: Pending', fr: 'Paiement : En attente' },
    paid: { rw: 'Kwishyura: Byishyuwe', en: 'Payment: Paid', fr: 'Paiement : Payé' },
    unpaid: { rw: 'Kwishyura: Ntibirishyurwa', en: 'Payment: Unpaid', fr: 'Paiement : Impayé' },
  };
  return map[status || 'pending']?.[language] ?? (status || '');
}

export function localizeInquiryStatus(status: Inquiry['status'] | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    new: { rw: 'Bishya', en: 'New', fr: 'Nouveau' },
    in_review: { rw: 'Birimo Gusuzumwa', en: 'In Review', fr: 'En examen' },
    responded: { rw: 'Byashubijwe', en: 'Responded', fr: 'Répondu' },
    closed: { rw: 'Byafunzwe', en: 'Closed', fr: 'Clôturé' },
  };
  return map[status]?.[language] ?? status;
}

export function localizePartnerStatus(status: WholesalePartner['status'] | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    pending: { rw: 'Birategereje', en: 'Pending', fr: 'En attente' },
    approved: { rw: 'Byemejwe', en: 'Approved', fr: 'Approuvé' },
    suspended: { rw: 'Byahagaritswe', en: 'Suspended', fr: 'Suspendu' },
  };
  return map[status]?.[language] ?? status;
}

export function localizePublishStatus(status: string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    published: { rw: 'Cyatangajwe', en: 'Published', fr: 'Publié' },
    draft: { rw: 'Inyandiko y’ibanze', en: 'Draft', fr: 'Brouillon' },
    archived: { rw: 'Cyabitswe', en: 'Archived', fr: 'Archivé' },
    active: { rw: 'Kirakora', en: 'Active', fr: 'Actif' },
    inactive: { rw: 'Ntigikora', en: 'Inactive', fr: 'Inactif' },
  };
  return map[status]?.[language] ?? status;
}

export function localizeCustomerType(type: CustomerType | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    all: { rw: 'Abakiriya Bose', en: 'All Customer Types', fr: 'Tous les Clients' },
    retail: { rw: 'Umuguzi ku Giti Cye', en: 'Retail Customer', fr: 'Client Détail' },
    wholesale: { rw: 'Umuranguzi', en: 'Wholesale Partner', fr: 'Partenaire Grossiste' },
    distributor: { rw: 'Ukora Ikwirakwiza', en: 'Distributor', fr: 'Distributeur' },
    pharmacy: { rw: 'Farumasi / Ivuriro / Ibitaro', en: 'Pharmacy / Clinic / Hospital', fr: 'Pharmacie / Clinique / Hôpital' },
    individual: { rw: 'Ushaka Amakuru Gusa', en: 'Individual Inquiry', fr: 'Particulier' },
  };
  return map[type]?.[language] ?? type;
}

export function localizeOrderType(type: OrderType | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    retail: { rw: 'Ikomandishi y’Umuntu ku Giti Cye', en: 'Retail Order', fr: 'Commande Détail' },
    wholesale: { rw: 'Ikomandishi y’Abaranguzi', en: 'Wholesale Order', fr: 'Commande Grossiste' },
    distributor_inquiry: { rw: 'Ubusabe bw’Ikwirakwiza', en: 'Distributor Inquiry', fr: 'Demande Distributeur' },
    consultation_request: { rw: 'Gusaba Inama ku Muti', en: 'Product Consultation Request', fr: 'Demande de Conseil Produit' },
  };
  return map[type]?.[language] ?? type;
}

export function localizeContactMethod(method: 'whatsapp' | 'phone' | 'email' | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    whatsapp: { rw: 'WhatsApp', en: 'WhatsApp', fr: 'WhatsApp' },
    phone: { rw: 'Telefoni', en: 'Phone Call', fr: 'Appel Téléphonique' },
    email: { rw: 'Imeri', en: 'Email', fr: 'Courriel' },
  };
  return map[method]?.[language] ?? method;
}

export function localizeFulfillmentMethod(method: 'delivery' | 'pickup' | string | undefined, language: Language): string {
  if (method === 'pickup') {
    return TRANSLATIONS[language].fulfillmentPickup;
  }
  return TRANSLATIONS[language].fulfillmentDelivery;
}

export function localizeBusinessType(type: WholesalePartner['businessType'] | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    pharmacy: { rw: 'Farumasi', en: 'Pharmacy', fr: 'Pharmacie' },
    clinic: { rw: 'Ivuriro', en: 'Clinic', fr: 'Clinique' },
    hospital: { rw: 'Ibitaro', en: 'Hospital', fr: 'Hôpital' },
    medical_business: { rw: 'Ikigo Gikwirakwiza Imiti', en: 'Medical Distributor', fr: 'Distributeur Médical' },
    retailer: { rw: 'Iduka ry’Imiti n’Ubuzima', en: 'Retail Health Shop', fr: 'Point de Vente Santé' },
    organization: { rw: 'Umuryango w’Ubuzima', en: 'Healthcare Organization', fr: 'Organisation de Santé' },
    other: { rw: 'Ikindi Kigo', en: 'Other Business', fr: 'Autre Entreprise' },
  };
  return map[type]?.[language] ?? type;
}

export function localizeLocationType(type: Branch['locationType'] | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    branch: { rw: 'Ishami', en: 'Branch', fr: 'Agence' },
    distribution: { rw: 'Ikigo cy’Ikwirakwiza', en: 'Distribution Hub', fr: 'Centre de Distribution' },
    partner_pharmacy: { rw: 'Farumasi Dukorana', en: 'Partner Pharmacy', fr: 'Pharmacie Partenaire' },
  };
  return map[type]?.[language] ?? type;
}

export function localizeProvince(province: string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    'Southern Province': { rw: 'Intara y’Amajyepfo', en: 'Southern Province', fr: 'Province du Sud' },
    'Kigali City': { rw: 'Umujyi wa Kigali', en: 'Kigali City', fr: 'Ville de Kigali' },
    'Northern Province': { rw: 'Intara y’Amajyaruguru', en: 'Northern Province', fr: 'Province du Nord' },
    'Western Province': { rw: 'Intara y’Iburengerazuba', en: 'Western Province', fr: 'Province de l’Ouest' },
    'Eastern Province': { rw: 'Intara y’Iburasirazuba', en: 'Eastern Province', fr: 'Province de l’Est' },
  };
  return map[province]?.[language] ?? province;
}

export function localizeVideoCategory(cat: VideoItem['category'] | 'all' | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    all: { rw: 'Byose', en: 'All', fr: 'Toutes' },
    healthcare_education: { rw: 'Inyigisho z’Ubuzima', en: 'Healthcare Education', fr: 'Éducation Santé' },
    medicine_info: { rw: 'Amakuru ku Miti', en: 'Medicine Info', fr: 'Infos Médicaments' },
    doctor_interview: { rw: 'Ikiganiro n’Abaganga', en: 'Doctor Interview', fr: 'Entretien Médical' },
    medical_advice: { rw: 'Inama z’Ubuvuzi', en: 'Medical Advice', fr: 'Conseils Médicaux' },
    herbal_info: { rw: 'Imiti y’Ibimera', en: 'Herbal Medicine', fr: 'Phytothérapie' },
    company_activity: { rw: 'Ibikorwa bya ISHANGI', en: 'Company Activity', fr: 'Activités de l’Entreprise' },
    testimonial: { rw: 'Ubuhamya', en: 'Testimonial', fr: 'Témoignage' },
    demonstration: { rw: 'Imyigaragambyo y’Imikoreshereze', en: 'Demonstration', fr: 'Démonstration' },
    campaign: { rw: 'Ubukangurambaga', en: 'Campaign', fr: 'Campagne' },
  };
  return map[cat]?.[language] ?? cat;
}

export function localizeInquiryCategory(cat: Inquiry['category'] | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    product_question: { rw: 'Ikibazo ku Muti', en: 'Product Question', fr: 'Question sur un Produit' },
    health_inquiry: { rw: 'Inama y’Ubuvuzi ku Muti', en: 'Health-Related Product Consultation', fr: 'Conseil Médical Produit' },
    wholesale: { rw: 'Ikibazo cy’Abaranguzi', en: 'Wholesale Inquiry', fr: 'Demande Grossiste' },
    distributor: { rw: 'Ubufatanye mu Ikwirakwiza', en: 'Distributor Partnership', fr: 'Partenariat Distribution' },
    complaint: { rw: 'Ikibazo cyangwa Igitekerezo', en: 'Complaint / Feedback', fr: 'Réclamation / Avis' },
    general: { rw: 'Ubutumwa Rusange', en: 'General Message', fr: 'Message Général' },
  };
  return map[cat]?.[language] ?? cat;
}

export function localizeAdminRole(role: AdminRole | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    'Super Administrator': { rw: 'Umuyobozi Mukuru w’Urubuga', en: 'Super Administrator', fr: 'Super Administrateur' },
    Administrator: { rw: 'Umuyobozi', en: 'Administrator', fr: 'Administrateur' },
    Staff: { rw: 'Umukozi', en: 'Staff', fr: 'Personnel' },
    Doctor: { rw: 'Muganga', en: 'Doctor', fr: 'Médecin' },
    'Branch Manager': { rw: 'Umuyobozi w’Ishami', en: 'Branch Manager', fr: 'Responsable d’Agence' },
    'Sales Staff': { rw: 'Umukozi w’Ubucuruzi', en: 'Sales Staff', fr: 'Chargé Commercial' },
    'Inventory Manager': { rw: 'Ushinzwe Ububiko', en: 'Inventory Manager', fr: 'Gestionnaire de Stock' },
    Customer: { rw: 'Umukiriya', en: 'Customer', fr: 'Client' },
    'Wholesale Customer': { rw: 'Umuranguzi / Farumasi', en: 'Wholesale Customer', fr: 'Client Grossiste' },
  };
  return map[role]?.[language] ?? role;
}

export function localizeServiceName(service: string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    'Medical Consultations': { rw: 'Gusuzuma no Kugira Inama', en: 'Medical Consultations', fr: 'Consultations Médicales' },
    'Medical Consultation': { rw: 'Gusuzuma no Kugira Inama', en: 'Medical Consultation', fr: 'Consultation Médicale' },
    'Doctor Appointments': { rw: 'Gahunda yo Kubonana na Muganga', en: 'Doctor Appointments', fr: 'Rendez-vous Médicaux' },
    'Retail Pharmacy': { rw: 'Farumasi y’Umukiriya ku Giti Cye', en: 'Retail Pharmacy', fr: 'Pharmacie au Détail' },
    'Wholesale & Distribution': { rw: 'Kurangura & Gukwirakwiza', en: 'Wholesale & Distribution', fr: 'Gros et Distribution' },
    'Herbal Medicine Guidance': { rw: 'Inama ku Miti y’Ibimera', en: 'Herbal Medicine Guidance', fr: 'Conseils Phytothérapie' },
    'Herbal Guidance': { rw: 'Inama ku Miti y’Ibimera', en: 'Herbal Guidance', fr: 'Conseils Phytothérapie' },
    'Healthcare Advice': { rw: 'Inama z’Ubuzima', en: 'Healthcare Advice', fr: 'Conseils de Santé' },
    'Follow-up': { rw: 'Gukurikirana Uburwayi', en: 'Follow-up', fr: 'Suivi Médical' },
    'Retail Counter': { rw: 'Ahagurishirizwa ku Giti Cye', en: 'Retail Counter', fr: 'Comptoir Détail' },
    'Order Pickup': { rw: 'Gufata Ibyatumijwe', en: 'Order Pickup', fr: 'Retrait de Commande' },
  };
  return map[service]?.[language] ?? service;
}

export function localizeOpeningHours(hours: string, language: Language): string {
  if (!hours) return hours;
  if (language === 'rw') {
    return hours
      .replace(/Mon\s*[–-]\s*Sat/gi, 'Kuwa Mbere – Kuwa Gatandatu')
      .replace(/Mon\s*[–-]\s*Fri/gi, 'Kuwa Mbere – Kuwa Gatanu');
  }
  if (language === 'fr') {
    return hours
      .replace(/Mon\s*[–-]\s*Sat/gi, 'Lun – Sam')
      .replace(/Mon\s*[–-]\s*Fri/gi, 'Lun – Ven');
  }
  return hours;
}

export function localizeNewsCategory(category: string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    'Company News': { rw: 'Amakuru y’Ikigo', en: 'Company News', fr: 'Actualités de l’Entreprise' },
    Healthcare: { rw: 'Ubuzima & Ubuvuzi', en: 'Healthcare', fr: 'Santé' },
  };
  return map[category]?.[language] ?? category;
}

export function localizeCountry(origin: string, language: Language): string {
  if (!origin) return language === 'rw' ? 'U Rwanda' : 'Rwanda';
  if (origin.trim().toLowerCase() === 'rwanda') {
    return language === 'rw' ? 'U Rwanda' : 'Rwanda';
  }
  return origin;
}

export function localizeError(rawMessage: string | undefined | null, language: Language): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();

  const generic: LocalizedText = {
    rw: 'Habaye ikibazo mu gukora iki gikorwa. Ongera ugerageze.',
    en: 'Unable to complete this request. Please try again.',
    fr: 'Impossible de finaliser cette opération. Veuillez réessayer.',
  };

  if (!msg) return generic[language];

  if (lower.includes('not found') || lower.includes('404')) {
    return {
      rw: 'Amakuru ushakisha ntiyabonetse. Suzuma nimero washyizemo.',
      en: 'Requested record was not found. Please check your reference.',
      fr: 'Élément introuvable. Veuillez vérifier votre référence.',
    }[language];
  }
  if (lower.includes('invalid') && (lower.includes('credential') || lower.includes('password') || lower.includes('email'))) {
    return {
      rw: 'Imeri cyangwa ijambo ry’ibanga si byo.',
      en: 'Invalid email address or password.',
      fr: 'Adresse courriel ou mot de passe incorrect.',
    }[language];
  }
  if (lower.includes('unauthorized') || lower.includes('authentication') || lower.includes('session') || lower.includes('401')) {
    return {
      rw: 'Ukwemeza uburenganzira byanze. Ongera winjire muri konti yawe.',
      en: 'Authentication failed or session expired. Please sign in again.',
      fr: 'Échec de l’authentification ou session expirée. Veuillez vous reconnecter.',
    }[language];
  }
  if (lower.includes('already exists') || lower.includes('already registered')) {
    return {
      rw: 'Iyi meri isanzwe ifite konti kuri uru rubuga.',
      en: 'An account with this email already exists.',
      fr: 'Un compte avec cette adresse courriel existe déjà.',
    }[language];
  }
  if (lower.includes('required') || lower.includes('missing')) {
    return {
      rw: 'Uzuza amakuru yose akenewe mbere yo kohereza.',
      en: 'Please fill in all required fields before submitting.',
      fr: 'Veuillez remplir tous les champs obligatoires.',
    }[language];
  }
  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('unable to load')) {
    return {
      rw: 'Ntibishobotse guhuza na seriveri. Reba interineti yawe wongere ugerageze.',
      en: 'Unable to connect to the server. Check your connection and retry.',
      fr: 'Connexion au serveur impossible. Vérifiez votre réseau et réessayez.',
    }[language];
  }
  if (lower.includes('too large') || lower.includes('size')) {
    return {
      rw: 'Dosiye wohereje iraremereye cyane.',
      en: 'The uploaded file exceeds the allowed size limit.',
      fr: 'Le fichier envoyé dépasse la taille maximale autorisée.',
    }[language];
  }

  return language === 'en' ? msg : generic[language];
}
