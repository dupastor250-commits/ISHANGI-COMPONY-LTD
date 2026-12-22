import type {
  AdminRole,
  AppointmentStatus,
  Branch,
  Currency,
  CustomerType,
  GalleryItem,
  GroupActivityItem,
  Inquiry,
  Language,
  LocalizedText,
  OrderStatus,
  OrderType,
  PaymentMethod,
  Promotion,
  TrainingTrackKey,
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
      'Ubuvuzi bwizewe, imiti yemewe n’ubufasha bw’abaganga mu Rwanda.',
    heroShopCta: 'Reba imiti',
    heroOrderCta: 'Tumiza imiti',
    heroDoctorCta: 'Bonana na muganga',
    heroConsultCta: 'Twandikire & Inama',
    heroHqNote: 'Icyicaro gikuru i Ruhango',
    featuredTitle: 'Imiti Yatoranyijwe',
    featuredSubtitle:
      'Imiti y’ibimera n’iyisanzwe ifite ibisobanuro n’ibiciro.',
    viewAllProducts: 'Reba Imiti Yose',
    categoriesTitle: 'Ibyiciro by’Imiti',
    categoriesSubtitle:
      'Ku barwayi, amafarumasi n’amavuriro.',
    servicesTitle: "Serivisi z'Ubuvuzi n'Ikwirakwiza",
    servicesSubtitle:
      'Inama z’abaganga, imiti no kuyikwirakwiza.',
    srv1Title: 'Gusuzuma no Kugira Inama',
    srv1Desc: 'Kwakira abarwayi no kubagira inama z’ubuvuzi.',
    srv2Title: 'Gahunda ya Muganga',
    srv2Desc: 'Hitamo muganga n’isaha bikubereye.',
    srv3Title: 'Inama ku Miti',
    srv3Desc: 'Uko imiti ikoreshwa n’ingano ikwiye.',
    srv4Title: 'Gucuruza Imiti',
    srv4Desc: 'Imiti y’ibimera n’iyisanzwe yizewe.',
    srv5Title: 'Gukwirakwiza Imiti',
    srv5Desc: 'Kugeza imiti ku mafarumasi n’amavuriro.',
    srv6Title: 'Kurangura mu Bwinshi',
    srv6Desc: 'Ibiciro byihariye ku bigo by’ubuzima.',
    doctorsTitle: 'Abaganga & Gahunda',
    doctorsSubtitle: 'Hitamo muganga wa ISHANGI ufate gahunda.',
    bookAppointment: 'Fata Gahunda',
    trackAppointmentTitle: 'Kurikirana Gahunda ya Muganga',
    trackAppointmentPlaceholder: 'Shyiramo nimero (urugero: APT-20261121-A1B2)',
    aboutTitle: 'ISHANGI COMPANY LTD — Ubuvuzi bufite ireme.',
    aboutDirectorLabel: 'Umuyobozi Mukuru',
    missionLabel: 'Intego Yacu',
    visionLabel: 'Icyerekezo Cyacu',
    valuesLabel: 'Indangagaciro Zacu',
    qualityLabel: 'Ubuziranenge & Ireme',
    whyChooseTitle: 'Impamvu Bahitamo ISHANGI',
    why1Title: 'Ubuvuzi bw’Ireme',
    why1Desc: 'Imiti yizewe n’ubuvuzi bukurikiza amabwiriza.',
    why2Title: 'Abaganga b’Inzobere',
    why2Desc: 'Ikipe iyobowe na Dr. Tugirimana Victor.',
    why3Title: 'Imiti y’Ibimera & Rusange',
    why3Desc: 'Imiti y’umwimerere, iyisanzwe n’inyunganirangingo.',
    why4Title: 'Kugeza Imiti Hose',
    why4Desc: 'I Ruhango no mu mashami mu gihugu hose.',
    wholesaleTitle: 'Abafatanyabikorwa & Kurangura',
    wholesaleSubtitle:
      'Igabanyirizwa ku mafarumasi, amavuriro n’ibitaro.',
    wholesaleFormTitle: 'Iyandikishe nk’Umufatanyabikorwa',
    customerTypeLabel: 'Icyiciro cy’Umukiriya',
    typeRetail: 'Umuguzi ku Giti Cye',
    typeWholesale: 'Umuranguzi',
    typeDistributor: 'Ukora Ikwirakwiza',
    typePharmacy: 'Farumasi / Ivuriro / Ibitaro',
    typeIndividual: 'Ushaka Amakuru Gusa',
    openWholesaleOrder: 'Tegura Ikomandishi y’Ubucuruzi',
    locationsTitle: 'Amashami & Aho Dukorera',
    locationsSubtitle: 'Icyicaro i Ruhango n’amafarumasi dukorana.',
    searchBranchesPlaceholder: 'Shakisha izina, akarere cyangwa intara...',
    allDistricts: 'Uturere Twose',
    allProvinces: 'Intara Zose',
    allLocationTypes: 'Ubwoko Bwose',
    hqBadge: 'Icyicaro Gikuru',
    getDirections: 'Inzira kuri GPS',
    testimonialsTitle: 'Ubuhamya bw’Abakiriya',
    testimonialsSubtitle: 'Ibyo abakiriya bavuga kuri ISHANGI.',
    newsVideosTitle: 'ISHANGI News & Amashusho',
    newsVideosSubtitle:
      'Amakuru ku bimera bivura, ibiganiro by’abaganga n’ibikorwa byacu.',
    videoStoriesTitle: 'Amashusho y’Ubuzima',
    ctaBannerTitle: 'Ukeneye ubuvuzi cyangwa imiti?',
    ctaBannerDesc: 'Tumiza imiti cyangwa ufate gahunda ubu.',
    faqTitle: 'Ibibazo Bikunze Kubazwa',
    contactTitle: 'Twandikire & Ubufasha',
    contactSubtitle: 'Vugana natwe i Ruhango kuri telefoni cyangwa WhatsApp.',
    callUs: 'Duhamagare',
    whatsappUs: 'WhatsApp',
    sendInquiry: 'Ohereza Ubutumwa',
    requestConsultation: 'Saba Inama y’Ubuvuzi',
    newsletterTitle: 'Menya Amakuru Mashya',
    newsletterSubtitle: 'Akira amakuru ku miti n’inyigisho z’ubuzima.',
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
    priceNotSet: "Igiciro gishyirwaho n'ubuyobozi",
    quoteOrderNote: "Igiciro kizemezwa n'ubuyobozi",
    descriptionLabel: 'Ibisobanuro',
    notSpecifiedPdf: 'Ntibyanditswe muri broshire',
    medicalUseLabel: 'Icyo uvura / Akamaro mu Buvuzi (ICYO UVURA)',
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
    navVirtualCare: 'Inama kuri Interineti',
    navResources: 'Inyigisho z’Abarwayi',
    navLogin: 'Injira',
    navRegister: 'Iyandikishe',
    navBookApt: 'Fata Gahunda',
    navFindDoctor: 'Shaka Muganga',
    aboutPlatformKicker: 'Urubuga rw’Ubuvuzi',
    aboutPlatformTitle: 'Ubuvuzi bwizewe n’imiti yemewe hafi yawe.',
    aboutPlatformDesc:
      'ISHANGI COMPANY LTD ihuza abaganga b’inzobere, imiti yizewe n’ubuvuzi bworoshye i Ruhango no mu Rwanda.',
    aboutLearnMore: 'Menya Byinshi Kuri Twe',
    virtualKicker: 'Ikoranabuhanga mu Buvuzi',
    virtualTitle: 'Vugana na Muganga kuri Interineti',
    virtualSubtitle:
      'Saba inama y’ubuvuzi cyangwa utegure gahunda ya muganga ako kanya.',
    virtualStep1Title: 'Hitamo Muganga n’Isaha',
    virtualStep1Desc: 'Hitamo muganga n’umwanya uboneka.',
    virtualStep2Title: 'Ikiganiro mu Ibanga',
    virtualStep2Desc: 'Vugana na muganga kuri videwo, telefoni cyangwa WhatsApp.',
    virtualStep3Title: 'Imiti Igezwa Aho Uri',
    virtualStep3Desc: 'Akira inama kandi utumize imiti mu bwitonzi.',
    virtualCta: 'Fungura Inama kuri Interineti',
    statsKicker: 'Ibyagezweho',
    statsTitle: 'Ubuzima Bwiza Bwubakiye ku Cyizere',
    stat1Label: 'Imiti mu Bubiko',
    stat2Label: 'Uturere Dushyikirizamo',
    stat3Label: 'Ubufasha bw’Ubuvuzi',
    stat4Label: 'Ubuziranenge',
    partnersKicker: 'Abafatanyabikorwa',
    partnersTitle: 'Dukorana n’Amafarumasi, Amavuriro n’Ibitaro',
    partnersSubtitle:
      'Gukwirakwiza imiti ku gihe mu ntara zose z’u Rwanda.',
    partnerType1: 'Amafarumasi yo mu Turere',
    partnerType2: 'Amavuriro Yigenga',
    partnerType3: 'Ibitaro by’Uturere',
    partnerType4: 'Ibigo by’Ikwirakwiza',
    partnerType5: 'Abajyanama b’Ubuzima',
    patientPortalTitle: 'Ikibuga cy’Umukiriya',
    patientPortalDesc: 'Reba ibyo watumije, gahunda za muganga n’ibiciro.',
    servicesPageIntro:
      'Serivisi zacu zitanga ubufasha bwuzuye ku barwayi n’ibigo by’ubuzima.',
    bookPageTitle: 'Fata Gahunda na Muganga',
    bookPageSubtitle: 'Hitamo muganga usabe isuzuma mu buryo bwihuse.',
    navPharmacy: 'Farumasi',
    otcLabel: 'Umuti Utangwa Bisanzwe (OTC)',
    rxRequiredLabel: 'Umuti wa Muganga (Rx)',
    rxBadgeShort: 'Rx · Umuti wa Muganga',
    otcBadgeShort: 'OTC · Utangwa Bisanzwe',
    rxSafetyBanner:
      'Imiti ya Rx isaba urwandiko rwa muganga. Imiti ya OTC itumizwa ako kanya.',
    rxCheckoutHeading: 'Igenzura ry’Urwandiko rwa Muganga (Rx)',
    rxPrescriberName: 'Amazina ya Muganga Wanditse Umuti *',
    rxClinicName: 'Ikigo cy’Ubuvuzi / Ibitaro',
    rxReferenceCode: 'Nimero y’Urwandiko rwa Muganga',
    rxUploadSlip: 'Shyiraho Ifoto y’Urwandiko rwa Muganga',
    rxUploadingSlip: 'Birimo koherezwa...',
    rxSlipUploaded: 'Urwandiko rwamaze gushyirwaho',
    rxCheckoutMissingError:
      'Shyiramo amazina ya muganga hamwe na nimero cyangwa ifoto y’urwandiko mbere yo kwemeza.',
    consultPharmacist: 'Vugana n’Umuhanga mu Miti',
    demoPricesNotice: 'Ibiciro bisanzwe n’iby’abaranguzi mu mafaranga y’u Rwanda (RWF)',
    rxFilterAll: 'Imiti Yose',
    rxFilterOtc: 'Itangwa Bisanzwe (OTC)',
    rxFilterRx: 'Iya Muganga (Rx)',
    qtyLabel: 'Ingano',
    noImageUploaded: 'Nta foto yashyizweho',
    showcaseTabPopular: 'Imiti Ikunzwe',
    showcaseTabNew: 'Inyunganirimirire za ISHANGI',
    galleryKicker: 'Amafoto y’Umwimerere',
    galleryTitle: 'Broshire n’Imiti ya ISHANGI',
    gallerySubtitle: 'Kanda ku ifoto usome ibiwugize n’uko ukoreshwa.',
    statCategoriesLabel: 'Ibyiciro by’Imiti',
    statPdfFormulasLabel: 'Imiti ya ISHANGI',
    statBranchesLabel: 'Amashami',
    statDoctorsLabel: 'Abaganga',
    navPromotions: 'Poromosiyo',
    navTraining: 'Ibikorwa & Amahugurwa',
    navCertificates: 'Impamyabumenyi',
    navGroup: 'ISHANGI GROUP',
    buyOnlineTab: '1. Gura Kuri Interineti',
    meetDoctorTab: '2. Bonana na Muganga',
    expressOrderBtn: 'Emeza Komandishi Ako Kanya',
    expressOrderHint: 'Gura ako kanya cyangwa wongere mu gikapu.',
    meetDoctorHint: 'Hitamo muganga n’isaha kugira ngo akugire inama.',
    paymentMethodLabel: 'Uburyo bwo Kwishyura',
    payMtnMomo: 'MTN Mobile Money (MoMo)',
    payAirtelMoney: 'Airtel Money',
    payCashOnDelivery: 'Kwishyura Uhawe Imiti (Cash)',
    payBankTransfer: 'Kohereza kuri Banki',
    selectDoctorLabel: 'Hitamo Muganga',
    preferredDateLabel: 'Itariki Wifuza',
    preferredTimeLabel: 'Isaha Wifuza',
    consultationReasonLabel: 'Impamvu y’Inama / Uburwayi',
    bookWithDoctorBtn: 'Emeza Gahunda na Muganga',
    appointmentConfirmedTitle: 'Gahunda ya Muganga Yemejwe',
    promotionsTitle: 'Poromosiyo & Amatangazo',
    promotionsSubtitle: 'Igabanyirizwa n’amatangazo y’abaganga ba ISHANGI.',
    viewRelatedMedicine: 'Reba Umuti Bijyanye',
    trainingHeroTitle: 'Ibikorwa & Amahugurwa Ngirakamaro',
    trainingHeroSubtitle: 'Amasomo yo gukora isabune, guhinga ibihumyo no gukora umutobe.',
    trainingFeeNotice: 'Kwiyandikisha: 30,000 RWF ku masomo 3. Impamyabumenyi itangwa uyarangije yose.',
    registerTrainingBtn: 'Iyandikishe (30,000 RWF)',
    certificatePortalTitle: 'Impamyabumenyi & Igenzura',
    certificatePortalSubtitle: 'Reba aho ugeze wiga cyangwa ugenzure impamyabumenyi yawe.',
    verifyCertificateBtn: 'Genzura Impamyabumenyi',
    downloadPdfCertBtn: 'Kuramo Impamyabumenyi (PDF)',
    printCertBtn: 'Sohora Impamyabumenyi',
    groupSubtitleTag: 'ISHANGI GROUP — Ikigo Gishamikiye kuri ISHANGI COMPANY LTD',
    backToParentCompany: 'Subira kuri ISHANGI COMPANY LTD',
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
      'Trusted healthcare, quality medicines, and certified doctors in Rwanda.',
    heroShopCta: 'View Medicines',
    heroOrderCta: 'Place an Order',
    heroDoctorCta: 'Book a Doctor',
    heroConsultCta: 'Contact & Consultation',
    heroHqNote: 'Head Office · Ruhango',
    featuredTitle: 'Featured Medicines',
    featuredSubtitle:
      'Medicinal plants, herbal remedies, and pharmacy products.',
    viewAllProducts: 'Browse All Medicines',
    categoriesTitle: 'Medicine Categories',
    categoriesSubtitle: 'For patients, pharmacies, clinics, and hospitals.',
    servicesTitle: 'Medical & Supply Services',
    servicesSubtitle:
      'Doctor consultations, pharmacy advice, and wholesale delivery.',
    srv1Title: 'Medical Consultations',
    srv1Desc: 'Patient evaluations and clinical guidance.',
    srv2Title: 'Doctor Appointments',
    srv2Desc: 'Book a specialist at your preferred time.',
    srv3Title: 'Medicine Guidance',
    srv3Desc: 'Clear dosing, storage, and safety advice.',
    srv4Title: 'Herbal & General Sales',
    srv4Desc: 'Verified herbal remedies and general medicines.',
    srv5Title: 'Nationwide Distribution',
    srv5Desc: 'Reliable supply for pharmacies and hospitals.',
    srv6Title: 'Wholesale Supply',
    srv6Desc: 'Volume pricing for clinics and pharmacies.',
    doctorsTitle: 'Doctors & Appointments',
    doctorsSubtitle: 'Meet ISHANGI specialists or book online.',
    bookAppointment: 'Book Appointment',
    trackAppointmentTitle: 'Track Appointment',
    trackAppointmentPlaceholder: 'Enter reference (e.g. APT-20261121-A1B2)',
    aboutTitle: 'ISHANGI COMPANY LTD — Quality Healthcare You Can Trust.',
    aboutDirectorLabel: 'Company Director',
    missionLabel: 'Our Mission',
    visionLabel: 'Our Vision',
    valuesLabel: 'Core Values',
    qualityLabel: 'Commitment to Quality',
    whyChooseTitle: 'Why Choose ISHANGI',
    why1Title: 'Quality Care',
    why1Desc: 'Reliable medicines and strict storage standards.',
    why2Title: 'Medical Leadership',
    why2Desc: 'Led by Dr. Tugirimana Victor with fast access.',
    why3Title: 'Herbal & General Range',
    why3Desc: 'Verified botanical formulas and daily medicines.',
    why4Title: 'Nationwide Access',
    why4Desc: 'Ruhango HQ and partner locations across Rwanda.',
    wholesaleTitle: 'Wholesale & Partners',
    wholesaleSubtitle:
      'Bulk discounts and quotes for clinics, hospitals, and pharmacies.',
    wholesaleFormTitle: 'Partner Registration & Quote',
    customerTypeLabel: 'Customer Profile',
    typeRetail: 'Retail Customer',
    typeWholesale: 'Wholesale Partner',
    typeDistributor: 'Distributor',
    typePharmacy: 'Pharmacy / Clinic / Hospital',
    typeIndividual: 'Product Inquiry',
    openWholesaleOrder: 'Build Wholesale Order',
    locationsTitle: 'Locations & Branches',
    locationsSubtitle: 'Ruhango HQ and regional partner pharmacies.',
    searchBranchesPlaceholder: 'Search location, district, or province...',
    allDistricts: 'All Districts',
    allProvinces: 'All Provinces',
    allLocationTypes: 'All Types',
    hqBadge: 'HQ',
    getDirections: 'GPS Directions',
    testimonialsTitle: 'Patient Testimonials',
    testimonialsSubtitle: 'Feedback from patients and partners.',
    newsVideosTitle: 'ISHANGI News & Videos',
    newsVideosSubtitle:
      'Medicinal plant updates, doctor talks, and company news.',
    videoStoriesTitle: 'Health & Education Videos',
    ctaBannerTitle: 'Need medicines or medical care?',
    ctaBannerDesc: 'Order online or book a doctor today.',
    faqTitle: 'Frequently Asked Questions',
    contactTitle: 'Contact Us',
    contactSubtitle: 'Reach our Ruhango team by phone, WhatsApp, or message.',
    callUs: 'Call Us',
    whatsappUs: 'WhatsApp Us',
    sendInquiry: 'Send Message',
    requestConsultation: 'Request Medical Advice',
    newsletterTitle: 'Health & Stock Updates',
    newsletterSubtitle: 'Get updates on medicines and healthcare education.',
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
    priceNotSet: 'Price set by Admin',
    quoteOrderNote: 'Price confirmed upon Admin review',
    descriptionLabel: 'Description',
    notSpecifiedPdf: 'Not specified in brochure',
    medicalUseLabel: 'Medical Use / Purpose (ICYO UVURA)',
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
    navVirtualCare: 'Virtual Consultation',
    navResources: 'Patient Resources',
    navLogin: 'Login',
    navRegister: 'Register',
    navBookApt: 'Book Appointment',
    navFindDoctor: 'Find a Doctor',
    aboutPlatformKicker: 'Modern Healthcare Platform',
    aboutPlatformTitle: 'Compassionate care, trusted medicines, and direct guidance.',
    aboutPlatformDesc:
      'ISHANGI COMPANY LTD connects medical specialists and verified medicines from Ruhango HQ across Rwanda.',
    aboutLearnMore: 'About Our Platform',
    virtualKicker: 'Healthcare & Telecare',
    virtualTitle: 'Virtual Consultations',
    virtualSubtitle:
      'Connect with qualified doctors from home for timely advice and care.',
    virtualStep1Title: 'Choose Specialist',
    virtualStep1Desc: 'Pick an available doctor and time slot.',
    virtualStep2Title: 'Private Consultation',
    virtualStep2Desc: 'Consult confidentially via video, call, or WhatsApp.',
    virtualStep3Title: 'Safe Delivery',
    virtualStep3Desc: 'Get clear dosing guidance and reliable delivery.',
    virtualCta: 'Start Virtual Consultation',
    statsKicker: 'Clinical Reach',
    statsTitle: 'Built Around Access & Safety',
    stat1Label: 'Medicines in Stock',
    stat2Label: 'Districts Reached',
    stat3Label: 'Patient Support',
    stat4Label: 'Quality Compliance',
    partnersKicker: 'Healthcare Network',
    partnersTitle: 'Trusted by Pharmacies, Clinics & Hospitals',
    partnersSubtitle:
      'Consistent wholesale supply supporting medical facilities across Rwanda.',
    partnerType1: 'Regional Pharmacies',
    partnerType2: 'Community Clinics',
    partnerType3: 'District Hospitals',
    partnerType4: 'Medical Distributors',
    partnerType5: 'Public Health Programs',
    patientPortalTitle: 'Patient & Partner Portal',
    patientPortalDesc: 'View order history, partner rates, and medical records.',
    servicesPageIntro:
      'Clear clinical care and dependable supply for patients and health facilities.',
    bookPageTitle: 'Book an Appointment',
    bookPageSubtitle: 'Choose a medical specialist below to schedule your visit.',
    navPharmacy: 'Online Pharmacy',
    otcLabel: 'Over-the-Counter (OTC)',
    rxRequiredLabel: 'Prescription Required (Rx)',
    rxBadgeShort: 'Rx · Prescription Only',
    otcBadgeShort: 'OTC · Direct Purchase',
    rxSafetyBanner:
      'Rx medicines require a valid prescription before checkout. OTC items can be ordered directly.',
    rxCheckoutHeading: 'Prescription Verification (Rx)',
    rxPrescriberName: 'Prescribing Doctor Full Name *',
    rxClinicName: 'Clinic / Hospital Name',
    rxReferenceCode: 'Prescription Reference Code',
    rxUploadSlip: 'Upload Prescription Photo / Scan',
    rxUploadingSlip: 'Uploading slip...',
    rxSlipUploaded: 'Prescription image uploaded',
    rxCheckoutMissingError:
      'Provide the prescribing doctor name and a reference code or slip photo for Rx medicines.',
    consultPharmacist: 'Consult a Pharmacist',
    demoPricesNotice: 'Official retail & wholesale prices in RWF · Editable in Admin',
    rxFilterAll: 'All Medicines',
    rxFilterOtc: 'Over-the-Counter (OTC)',
    rxFilterRx: 'Prescription Only (Rx)',
    qtyLabel: 'Qty',
    noImageUploaded: 'No image uploaded',
    showcaseTabPopular: 'Featured & Popular',
    showcaseTabNew: 'ISHANGI Formulas',
    galleryKicker: 'Product Brochures',
    galleryTitle: 'Original ISHANGI Formulation Posters',
    gallerySubtitle: 'Select any brochure to inspect ingredients, usage, and pricing.',
    statCategoriesLabel: 'Medicine Categories',
    statPdfFormulasLabel: 'ISHANGI Formulas',
    statBranchesLabel: 'Active Locations',
    statDoctorsLabel: 'Medical Specialists',
    navPromotions: 'Promotions',
    navTraining: 'Products & Training',
    navCertificates: 'Certificates',
    navGroup: 'ISHANGI GROUP',
    buyOnlineTab: '1. Buy Online',
    meetDoctorTab: '2. Meet a Doctor',
    expressOrderBtn: 'Submit Express Order',
    expressOrderHint: 'Order directly here or add to cart.',
    meetDoctorHint: 'Pick an ISHANGI doctor and time slot for guidance.',
    paymentMethodLabel: 'Payment Method',
    payMtnMomo: 'MTN Mobile Money (MoMo)',
    payAirtelMoney: 'Airtel Money',
    payCashOnDelivery: 'Cash on Delivery / Pickup',
    payBankTransfer: 'Bank Transfer',
    selectDoctorLabel: 'Select Doctor',
    preferredDateLabel: 'Preferred Date',
    preferredTimeLabel: 'Preferred Time',
    consultationReasonLabel: 'Reason / Health Question',
    bookWithDoctorBtn: 'Confirm Appointment',
    appointmentConfirmedTitle: 'Appointment Confirmed',
    promotionsTitle: 'Promotions & Announcements',
    promotionsSubtitle: 'Seasonal discounts and doctor announcements from ISHANGI.',
    viewRelatedMedicine: 'View Medicine',
    trainingHeroTitle: 'Products & Practical Training',
    trainingHeroSubtitle: 'Hands-on courses in Soap Making, Mushroom Cultivation, and Juice Making.',
    trainingFeeNotice: 'Fee: 30,000 RWF for all 3 tracks. Certificates require completing all 3 courses.',
    registerTrainingBtn: 'Register for Training (30,000 RWF)',
    certificatePortalTitle: 'Certificates & Progress Portal',
    certificatePortalSubtitle: 'Track course progress, download your certificate PDF, or verify an ID.',
    verifyCertificateBtn: 'Verify Certificate',
    downloadPdfCertBtn: 'Download Certificate PDF',
    printCertBtn: 'Print Certificate',
    groupSubtitleTag: 'ISHANGI GROUP — Subsidiary Operating Under ISHANGI COMPANY LTD',
    backToParentCompany: 'Back to ISHANGI COMPANY LTD',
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
      'Soins médicaux fiables, médicaments certifiés et suivi médical au Rwanda.',
    heroShopCta: 'Voir les Médicaments',
    heroOrderCta: 'Passer Commande',
    heroDoctorCta: 'Prendre Rendez-vous',
    heroConsultCta: 'Contact & Consultation',
    heroHqNote: 'Siège Social · Ruhango',
    featuredTitle: 'Médicaments en Vedette',
    featuredSubtitle: 'Remèdes à base de plantes et médicaments généraux.',
    viewAllProducts: 'Voir Tout le Catalogue',
    categoriesTitle: 'Catégories de Santé',
    categoriesSubtitle: 'Pour patients, pharmacies, cliniques et hôpitaux.',
    servicesTitle: 'Services Médicaux & Distribution',
    servicesSubtitle: 'Consultations, rendez-vous et fourniture en gros.',
    srv1Title: 'Consultations Médicales',
    srv1Desc: 'Écoute clinique et orientation personnalisée.',
    srv2Title: 'Rendez-vous Médicaux',
    srv2Desc: 'Réservez avec nos médecins disponibles.',
    srv3Title: 'Conseils Pharmaceutiques',
    srv3Desc: 'Posologie, conservation et précautions claires.',
    srv4Title: 'Médicaments & Phytothérapie',
    srv4Desc: 'Produits de santé contrôlés et certifiés.',
    srv5Title: 'Distribution Nationale',
    srv5Desc: 'Livraison structurée aux pharmacies et hôpitaux.',
    srv6Title: 'Fourniture en Gros',
    srv6Desc: 'Remises sur volume et devis professionnels.',
    doctorsTitle: 'Médecins & Rendez-vous',
    doctorsSubtitle: 'Consultez nos médecins ou réservez en ligne.',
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
    why1Desc: 'Médicaments fiables et suivi responsable.',
    why2Title: 'Direction Médicale',
    why2Desc: 'Dirigée par Dr Tugirimana Victor au plus près des patients.',
    why3Title: 'Gamme Complète',
    why3Desc: 'Phytothérapie, médicaments généraux et suppléments.',
    why4Title: 'Réseau National',
    why4Desc: 'Siège à Ruhango et distribution au Rwanda.',
    wholesaleTitle: 'Partenaires & Tarifs Grossistes',
    wholesaleSubtitle: 'Remises et devis pour pharmacies, cliniques et hôpitaux.',
    wholesaleFormTitle: 'Inscription Partenaire & Devis',
    customerTypeLabel: 'Profil Client',
    typeRetail: 'Client Détail',
    typeWholesale: 'Partenaire Grossiste',
    typeDistributor: 'Distributeur',
    typePharmacy: 'Pharmacie / Clinique / Hôpital',
    typeIndividual: 'Demande d’Information',
    openWholesaleOrder: 'Créer Commande Professionnelle',
    locationsTitle: 'Agences & Distribution',
    locationsSubtitle: 'Siège à Ruhango et partenaires régionaux.',
    searchBranchesPlaceholder: 'Rechercher district, province ou agence...',
    allDistricts: 'Tous les Districts',
    allProvinces: 'Toutes les Provinces',
    allLocationTypes: 'Tous les Types de Points',
    hqBadge: 'Siège',
    getDirections: 'Itinéraire GPS',
    testimonialsTitle: 'Témoignages Clients',
    testimonialsSubtitle: 'Retours de patients et partenaires.',
    newsVideosTitle: 'ISHANGI News & Vidéos',
    newsVideosSubtitle: 'Actualités sur nos plantes, conseils médicaux et activités.',
    videoStoriesTitle: 'Vidéos Santé',
    ctaBannerTitle: 'Besoin de soins ou de médicaments ?',
    ctaBannerDesc: 'Commandez ou prenez rendez-vous maintenant.',
    faqTitle: 'Questions Fréquentes',
    contactTitle: 'Contactez-Nous',
    contactSubtitle: 'Joignez notre équipe à Ruhango par téléphone ou WhatsApp.',
    callUs: 'Appeler',
    whatsappUs: 'WhatsApp',
    sendInquiry: 'Envoyer',
    requestConsultation: 'Demander Conseil',
    newsletterTitle: 'Actualités Santé & Stock',
    newsletterSubtitle: 'Annonces de disponibilités et conseils.',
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
    priceNotSet: "Tarif défini par l'admin",
    quoteOrderNote: "Tarif confirmé par l'administration",
    descriptionLabel: 'Description',
    notSpecifiedPdf: 'Non précisé dans la brochure',
    medicalUseLabel: 'Indication Médicale (ICYO UVURA)',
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
    navVirtualCare: 'Téléconsultation',
    navResources: 'Ressources Patients',
    navLogin: 'Connexion',
    navRegister: 'Inscription',
    navBookApt: 'Prendre Rendez-vous',
    navFindDoctor: 'Trouver un Médecin',
    aboutPlatformKicker: 'Plateforme Médicale Moderne',
    aboutPlatformTitle: 'Des soins attentifs et des médicaments certifiés partout au Rwanda.',
    aboutPlatformDesc:
      'ISHANGI COMPANY LTD réunit médecins qualifiés et médicaments sélectionnés depuis Ruhango.',
    aboutLearnMore: 'Découvrir la Plateforme',
    virtualKicker: 'Télésoins Médicaux',
    virtualTitle: 'Téléconsultations',
    virtualSubtitle:
      'Échangez avec nos médecins depuis chez vous pour des conseils rapides.',
    virtualStep1Title: 'Choisir un Spécialiste',
    virtualStep1Desc: 'Sélectionnez un médecin et votre créneau.',
    virtualStep2Title: 'Échange Confidentiel',
    virtualStep2Desc: 'Consultez par vidéo, téléphone ou WhatsApp.',
    virtualStep3Title: 'Livraison Sûre',
    virtualStep3Desc: 'Conseils posologiques clairs et livraison fiable.',
    virtualCta: 'Démarrer une Téléconsultation',
    statsKicker: 'Couverture Nationale',
    statsTitle: 'Accessibilité et Sécurité des Soins',
    stat1Label: 'Médicaments Disponibles',
    stat2Label: 'Districts Couverts',
    stat3Label: 'Support Médical',
    stat4Label: 'Conformité Qualité',
    partnersKicker: 'Réseau de Confiance',
    partnersTitle: 'Partenariat avec Pharmacies, Cliniques et Hôpitaux',
    partnersSubtitle:
      'Approvisionnement médical fiable dans tout le Rwanda.',
    partnerType1: 'Pharmacies Régionales',
    partnerType2: 'Cliniques Communautaires',
    partnerType3: 'Hôpitaux de District',
    partnerType4: 'Distributeurs Médicaux',
    partnerType5: 'Programmes de Santé',
    patientPortalTitle: 'Espace Patient & Partenaire',
    patientPortalDesc: 'Historique de commandes, tarifs et demandes médicales.',
    servicesPageIntro:
      'Des soins cliniques accessibles et une distribution fiable.',
    bookPageTitle: 'Prendre un Rendez-vous Médical',
    bookPageSubtitle: 'Choisissez un spécialiste ci-dessous pour réserver.',
    navPharmacy: 'Pharmacie',
    otcLabel: 'Sans Ordonnance (OTC)',
    rxRequiredLabel: 'Ordonnance Requise (Rx)',
    rxBadgeShort: 'Rx · Sur Ordonnance',
    otcBadgeShort: 'OTC · Vente Libre',
    rxSafetyBanner:
      'Les médicaments Rx exigent une ordonnance. Les produits OTC se commandent directement.',
    rxCheckoutHeading: 'Vérification d’Ordonnance (Rx)',
    rxPrescriberName: 'Nom du Médecin Prescripteur *',
    rxClinicName: 'Clinique / Hôpital',
    rxReferenceCode: 'Numéro de Référence d’Ordonnance',
    rxUploadSlip: 'Téléverser Photo de l’Ordonnance',
    rxUploadingSlip: 'Téléversement...',
    rxSlipUploaded: 'Ordonnance téléversée',
    rxCheckoutMissingError:
      'Indiquez le nom du médecin et la référence ou photo de l’ordonnance.',
    consultPharmacist: 'Consulter un Pharmacien',
    demoPricesNotice: 'Prix officiels détail & gros en RWF · Modifiables en Administration',
    rxFilterAll: 'Tous les Médicaments',
    rxFilterOtc: 'Sans Ordonnance (OTC)',
    rxFilterRx: 'Sur Ordonnance (Rx)',
    qtyLabel: 'Qté',
    noImageUploaded: 'Aucune image téléversée',
    showcaseTabPopular: 'Sélection & Populaires',
    showcaseTabNew: 'Formules ISHANGI',
    galleryKicker: 'Brochures Produits',
    galleryTitle: 'Fiches Originales ISHANGI',
    gallerySubtitle: 'Cliquez sur une fiche pour voir sa composition et son tarif.',
    statCategoriesLabel: 'Catégories de Santé',
    statPdfFormulasLabel: 'Formules ISHANGI',
    statBranchesLabel: 'Points d’Accueil',
    statDoctorsLabel: 'Médecins Spécialistes',
    navPromotions: 'Promotions',
    navTraining: 'Produits & Formations',
    navCertificates: 'Certificats',
    navGroup: 'ISHANGI GROUP',
    buyOnlineTab: '1. Acheter en Ligne',
    meetDoctorTab: '2. Consulter un Médecin',
    expressOrderBtn: 'Valider la Commande Directe',
    expressOrderHint: 'Commandez ici ou ajoutez au panier.',
    meetDoctorHint: 'Choisissez un médecin ISHANGI et votre créneau.',
    paymentMethodLabel: 'Mode de Paiement',
    payMtnMomo: 'MTN Mobile Money (MoMo)',
    payAirtelMoney: 'Airtel Money',
    payCashOnDelivery: 'Paiement à la Livraison / Retrait',
    payBankTransfer: 'Virement Bancaire',
    selectDoctorLabel: 'Choisir un Médecin',
    preferredDateLabel: 'Date Souhaitée',
    preferredTimeLabel: 'Heure Souhaitée',
    consultationReasonLabel: 'Motif de Consultation',
    bookWithDoctorBtn: 'Confirmer le Rendez-vous',
    appointmentConfirmedTitle: 'Rendez-vous Confirmé',
    promotionsTitle: 'Promotions & Annonces',
    promotionsSubtitle: 'Offres et annonces officielles des médecins ISHANGI.',
    viewRelatedMedicine: 'Voir le Médicament',
    trainingHeroTitle: 'Produits & Formations Pratiques',
    trainingHeroSubtitle: 'Formations en Fabrication de Savon, Champignons et Jus.',
    trainingFeeNotice: 'Inscription : 30 000 RWF pour les 3 cours. Certificat délivré après validation des 3.',
    registerTrainingBtn: 'S’inscrire (30 000 RWF)',
    certificatePortalTitle: 'Portail des Certificats',
    certificatePortalSubtitle: 'Suivez votre progression, téléchargez votre PDF ou vérifiez un ID.',
    verifyCertificateBtn: 'Vérifier un Certificat',
    downloadPdfCertBtn: 'Télécharger Certificat (PDF)',
    printCertBtn: 'Imprimer le Certificat',
    groupSubtitleTag: 'ISHANGI GROUP — Filiale d’ISHANGI COMPANY LTD',
    backToParentCompany: 'Retour à ISHANGI COMPANY LTD',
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
    training: { rw: 'Amahugurwa & Impamyabumenyi', en: 'Training & Certificates', fr: 'Formations & Certificats' },
    ishangi_group: { rw: 'ISHANGI GROUP', en: 'ISHANGI GROUP Inquiry', fr: 'Demande ISHANGI GROUP' },
  };
  return map[cat]?.[language] ?? cat;
}

export function localizeAdminRole(role: AdminRole | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    'Super Administrator': { rw: 'Umuyobozi Mukuru w’Urubuga', en: 'Super Administrator', fr: 'Super Administrateur' },
    Administrator: { rw: 'Umuyobozi', en: 'Administrator', fr: 'Administrateur' },
    'Company Admin': { rw: 'Admin wa ISHANGI COMPANY LTD', en: 'Company Admin (ISHANGI COMPANY LTD)', fr: 'Admin ISHANGI COMPANY LTD' },
    'Group Admin': { rw: 'Admin wa ISHANGI GROUP', en: 'Group Admin (ISHANGI GROUP)', fr: 'Admin ISHANGI GROUP' },
    Staff: { rw: 'Umukozi', en: 'Staff', fr: 'Personnel' },
    Doctor: { rw: 'Muganga', en: 'Doctor', fr: 'Médecin' },
    Pharmacist: { rw: 'Umuhanga mu Miti (Pharmacist)', en: 'Pharmacist', fr: 'Pharmacien' },
    Trainer: { rw: 'Umwarimu w’Amahugurwa', en: 'Trainer', fr: 'Formateur' },
    'Media Manager': { rw: 'Ushinzwe Itangazamakuru', en: 'Media Manager', fr: 'Responsable Média' },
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

  if (
    lower.includes('unable to connect') ||
    lower.includes('connect to server') ||
    lower.includes('connect to the server') ||
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('unable to load') ||
    lower.includes('request failed (404)') ||
    lower.includes('request failed (5')
  ) {
    return {
      rw: 'Ntibishobotse guhuza na seriveri. Ongera ugerageze.',
      en: 'Unable to connect to server. Please try again.',
      fr: 'Impossible de se connecter au serveur. Veuillez réessayer.',
    }[language];
  }
  if (lower.includes('not found') || lower.includes('404')) {
    return {
      rw: 'Amakuru ushakisha ntiyabonetse. Suzuma nimero washyizemo.',
      en: 'Requested record was not found. Please check your reference.',
      fr: 'Élément introuvable. Veuillez vérifier votre référence.',
    }[language];
  }
  if (lower.includes('ishangi group admin tab')) {
    return {
      rw: 'Iyi konti ni iy’Umuyobozi wa ISHANGI GROUP. Hitamo igice cya "ISHANGI GROUP Admin" kugira ngo winjire.',
      en: 'This account belongs to ISHANGI GROUP Admin. Please select the "ISHANGI GROUP Admin" tab to sign in.',
      fr: 'Ce compte appartient à l’administrateur ISHANGI GROUP. Sélectionnez l’onglet « ISHANGI GROUP Admin » pour vous connecter.',
    }[language];
  }
  if (lower.includes('super admin tab') || lower.includes('ishangi company ltd (super admin)')) {
    return {
      rw: 'Iyi konti ni iya Super Admin. Hitamo igice cya "ISHANGI COMPANY LTD (Super Admin)" kugira ngo winjire.',
      en: 'This account is a Super Admin account. Please select the "ISHANGI COMPANY LTD (Super Admin)" tab to sign in.',
      fr: 'Ce compte est un compte Super Admin. Sélectionnez l’onglet « ISHANGI COMPANY LTD (Super Admin) » pour vous connecter.',
    }[language];
  }
  if (lower.includes('administrator role') || lower.includes('admin_users')) {
    return {
      rw: 'Iyi konti ntifite uburenganzira bwa Admin mu table ya admin_users.',
      en: 'This account does not have an administrator role assigned in admin_users.',
      fr: 'Ce compte ne dispose pas d’un rôle administrateur dans admin_users.',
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
  if (lower.includes('prescription')) {
    return TRANSLATIONS[language].rxCheckoutMissingError;
  }
  if (lower.includes('required') || lower.includes('missing')) {
    return {
      rw: 'Uzuza amakuru yose akenewe mbere yo kohereza.',
      en: 'Please fill in all required fields before submitting.',
      fr: 'Veuillez remplir tous les champs obligatoires.',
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

export function localizePaymentMethod(method: PaymentMethod | string | undefined, language: Language): string {
  const map: Record<string, LocalizedText> = {
    mtn_momo: { rw: 'MTN Mobile Money (MoMo)', en: 'MTN Mobile Money (MoMo)', fr: 'MTN Mobile Money (MoMo)' },
    airtel_money: { rw: 'Airtel Money', en: 'Airtel Money', fr: 'Airtel Money' },
    cash_on_delivery: {
      rw: 'Kwishyura Uhawe Imiti (Cash)',
      en: 'Cash on Delivery / Pickup',
      fr: 'Paiement à la Livraison',
    },
    cash: { rw: 'Amafaranga mu Ntoki (Cash)', en: 'Cash', fr: 'Espèces' },
    bank_transfer: { rw: 'Kohereza kuri Banki', en: 'Bank Transfer', fr: 'Virement Bancaire' },
  };
  return map[method || 'mtn_momo']?.[language] ?? (method || 'MTN MoMo');
}

export function localizePromotionStatus(status: Promotion['status'] | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    active: { rw: 'Iriho Ubu', en: 'Active', fr: 'En Cours' },
    upcoming: { rw: 'Igiye Gutangira', en: 'Upcoming', fr: 'À Venir' },
    ended: { rw: 'Yarangiye', en: 'Ended', fr: 'Terminée' },
    draft: { rw: 'Inyandiko y’Ibanze', en: 'Draft', fr: 'Brouillon' },
  };
  return map[status]?.[language] ?? status;
}

export function localizeTrainingTrack(track: TrainingTrackKey | 'all_programs' | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    soap_making: { rw: 'Gukora Isabune', en: 'Soap Making', fr: 'Fabrication de Savon' },
    mushroom_cultivation: { rw: 'Guhinga Ibihumyo', en: 'Mushroom Cultivation', fr: 'Culture de Champignons' },
    juice_making: { rw: 'Gukora Umutobe w’Umwimerere', en: 'Juice Making', fr: 'Fabrication de Jus' },
    all_programs: {
      rw: 'Amasomo Yose Uko Ari 3',
      en: 'All 3 Training Programs',
      fr: 'Les 3 Programmes Complets',
    },
  };
  return map[track]?.[language] ?? track;
}

export function localizeCertificateStatus(status: 'valid' | 'revoked' | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    valid: { rw: 'Yemewe kandi Iriho', en: 'Valid & Authentic', fr: 'Valide & Authentique' },
    revoked: { rw: 'Yahagaritswe', en: 'Revoked', fr: 'Révoqué' },
  };
  return map[status]?.[language] ?? status;
}

export function localizeGroupSection(section: GroupActivityItem['section'] | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    entertainment: { rw: 'Imyidagaduro', en: 'Entertainment', fr: 'Divertissement' },
    sports: { rw: 'Siporo (Umupira w’Amaguru)', en: 'Sports (Football)', fr: 'Sport (Football)' },
    talent_show: { rw: 'Amarushanwa y’Impano', en: 'Talent Shows', fr: 'Concours de Talents' },
    film: { rw: 'Filime & Ikinamico', en: 'Films & Movies', fr: 'Films & Cinéma' },
    outreach: { rw: 'Gufasha Abaturage', en: 'Outreach / Community Support', fr: 'Actions Sociales' },
  };
  return map[section]?.[language] ?? section;
}

export function localizeGalleryCategory(category: GalleryItem['category'] | 'all' | string, language: Language): string {
  const map: Record<string, LocalizedText> = {
    all: { rw: 'Byose', en: 'All Media', fr: 'Tout Voir' },
    entertainment: { rw: 'Imyidagaduro', en: 'Entertainment', fr: 'Divertissement' },
    football: { rw: 'Umupira w’Amaguru', en: 'Football', fr: 'Football' },
    talent_shows: { rw: 'Impano', en: 'Talent Shows', fr: 'Talents' },
    films: { rw: 'Filime', en: 'Films & Movies', fr: 'Films' },
    outreach: { rw: 'Gufasha Abaturage', en: 'Outreach', fr: 'Solidarité' },
    events: { rw: 'Ibirori & Inama', en: 'Events', fr: 'Événements' },
    other: { rw: 'Ibindi', en: 'Other', fr: 'Autres' },
  };
  return map[category]?.[language] ?? category;
}

