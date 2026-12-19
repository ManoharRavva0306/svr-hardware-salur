import type { Lang, OrderStatus } from '../types';

export const translations = {
  en: {
    appName: 'Sri Venkata Ramana Hardware & Plastic Ropes',
    shortName: 'SVR Hardware & Ropes',
    liveSynced: 'Live Synced',
    connecting: 'Connecting...',
    login: 'Login',
    logout: 'Logout',
    changeLang: 'తెలుగు',
    searchPlaceholder: 'Search products, User ID, bills, orders...',

    // Public Storefront
    showcaseTab: 'Shop & Products',
    loginPortal: 'Member Login',
    heroBadge: 'Trusted Family Hardware Store',
    heroTitle: 'Plastic Ropes, Farming Nets, Paints, Carpentry & Complete Hardware',
    heroSubtitle:
      'Browse our full product range, request items with live camera photos, track exact arrival dates without phone calls, and access your digital credit bills anytime.',
    featuredTitle: 'Featured & Fast-Moving Products',
    allCategories: 'All Categories',
    browseCatalog: 'Product Showcase & Catalog',
    noProductsFound: 'No products matched your search.',
    inStock: 'In Stock',
    outOfStock: 'Out of Stock',
    perKg: '/ kg',
    sizesAvailable: 'Available Sizes',
    requestThisItem: 'Request / Order This',
    shopHours: 'Shop Timings',
    callShop: 'Call Shop',
    whatsappShop: 'WhatsApp',

    // Auth & OTP
    userId: 'User ID',
    password: 'Password',
    signIn: 'Sign In',
    signingIn: 'Signing in...',
    forgotOrChangeOtp: 'Change / Reset Password via WhatsApp OTP',
    demoCredentials: 'Quick Demo Accounts',
    sendWhatsappOtp: 'Send WhatsApp OTP',
    verifyAndUpdatePassword: 'Verify OTP & Update Password',
    otpCode: '6-Digit WhatsApp OTP',
    registeredMobileVerify: 'Registered Mobile Number (optional check)',
    newPassword: 'New Password',
    backToLogin: 'Back to Login',
    serverConnection: 'Mobile Sync Server URL',

    // Nav Tabs
    navOverview: 'Dashboard',
    navCatalog: 'Products',
    navCustomers: 'Customers & Staff',
    navBilling: 'Auto Billing & Credit',
    navOrders: 'Product Orders',
    navAnnouncements: 'Announcements',
    navAttendance: 'Staff Attendance',
    navShopRequests: 'Shop Stock Requests',
    navMyBills: 'My Credit & Bills',
    navRequestProduct: 'Request Product',
    navStockBuyers: 'Stock Buyers',
    navOtpDesk: 'WhatsApp OTP Desk',

    // Roles
    ownerRole: 'Owner / Admin',
    staffRole: 'Shop Staff',
    customerRole: 'Customer',

    // Customer Types
    typeAll: 'All Types',
    typeCustomer: 'Customer',
    typeCarpenter: 'Carpenter',
    typeContractor: 'Contractor',
    typeFarmer: 'Farmer',
    typePlumber: 'Plumber',
    typePainter: 'Painter',
    typeWholesale: 'Wholesale',

    // Billing & Credits
    creditBalance: 'Outstanding Credit Balance',
    totalBilled: 'Total Billed',
    totalPaid: 'Total Paid',
    addDailyCredit: 'Add Daily Credit (by User ID)',
    autoBillingPos: 'Auto Billing (Itemized Bill)',
    recordPayment: 'Record Payment Received',
    personWhoTook: 'Person Who Took It',
    creditDescription: 'Additional Description / Items Taken',
    billDate: 'Bill Date',
    paymentMode: 'Payment Mode',
    printBill: 'Print / Save PDF',
    noBillingForStaff: 'Billing & credit financials are restricted to Owner & Customer.',

    // Order Statuses
    statusAll: 'All Statuses',
    statusOrdered: 'Ordered',
    statusArriving: 'By Date It Will Reach',
    statusReceived: 'Received (In Shop)',
    statusDispatched: 'Dispatched',
    expectedArrival: 'Expected Arrival Date',
    neededByDate: 'Needed By Date',
    transportDetails: 'Transportation / Vehicle / Driver Details',
    takeLivePhoto: 'Live Camera Capture',
    uploadFromDevice: 'Upload Images from Device',
    customCategoryHint: 'Category not listed? Type your own category below',

    // Staff
    wantingForShop: 'Wanting Products for Shop',
    markAttendanceEod: 'End-of-Day Staff Attendance',
    present: 'Present',
    absent: 'Absent',
    unmarked: 'Not Marked Yet',
    selectDate: 'Select Date',

    // Announcements
    commonAnnouncement: 'Common (Everyone)',
    customersOnly: 'All Customers',
    staffOnly: 'All Staff',
    specificUsers: 'Specific User IDs (1, 2 or more)',
    important: 'Important',
    normal: 'Normal',
  },
  te: {
    appName: 'శ్రీ వెంకటరమణ హార్డ్‌వేర్ & ప్లాస్టిక్ రోప్స్',
    shortName: 'SVR హార్డ్‌వేర్ & తాళ్లు',
    liveSynced: 'లైవ్ సింక్',
    connecting: 'కనెక్ట్ అవుతోంది...',
    login: 'లాగిన్',
    logout: 'లాగ్అవుట్',
    changeLang: 'English',
    searchPlaceholder: 'వస్తువులు, యూజర్ ఐడి, బిల్లులు, ఆర్డర్లు వెతకండి...',

    // Public Storefront
    showcaseTab: 'షాపు & వస్తువులు',
    loginPortal: 'సభ్యుల లాగిన్',
    heroBadge: 'నమ్మకమైన కుటుంబ హార్డ్‌వేర్ షాపు',
    heroTitle: 'ప్లాస్టిక్ తాళ్లు, వ్యవసాయ షేడ్ నెట్స్, పెయింట్స్, కార్పెంటరీ & పూర్తి హార్డ్‌వేర్',
    heroSubtitle:
      'మా షాపులోని అన్ని వస్తువులను చూడండి, ఫోటో తీసి కొత్త వస్తువులను ఆర్డర్ చేయండి, ఫోన్ చేయాల్సిన అవసరం లేకుండా మీ ఆర్డర్ ఎప్పుడు వస్తుందో లైవ్‌లో చూడండి మరియు మీ క్రెడిట్ బిల్లులను ఎప్పుడైనా తనిఖీ చేయండి.',
    featuredTitle: 'ప్రధాన & ఎక్కువగా అమ్ముడయ్యే వస్తువులు',
    allCategories: 'అన్ని విభాగాలు',
    browseCatalog: 'వస్తువుల ప్రదర్శన & కేటలాగ్',
    noProductsFound: 'మీరు వెతికిన వస్తువులు కనుగొనబడలేదు.',
    inStock: 'స్టాక్ ఉంది',
    outOfStock: 'స్టాక్ లేదు',
    perKg: '/ కిలో',
    sizesAvailable: 'అందుబాటులో ఉన్న సైజులు',
    requestThisItem: 'ఈ వస్తువును ఆర్డర్ చేయండి',
    shopHours: 'షాపు సమయాలు',
    callShop: 'ఫోన్ చేయండి',
    whatsappShop: 'వాట్సాప్',

    // Auth & OTP
    userId: 'యూజర్ ఐడి (User ID)',
    password: 'పాస్‌వర్డ్',
    signIn: 'లాగిన్ అవ్వండి',
    signingIn: 'లాగిన్ అవుతోంది...',
    forgotOrChangeOtp: 'WhatsApp OTP ద్వారా పాస్‌వర్డ్ మార్చండి',
    demoCredentials: 'డెమో ఖాతాలు (త్వరిత పరీక్ష)',
    sendWhatsappOtp: 'WhatsApp OTP పంపండి',
    verifyAndUpdatePassword: 'OTP ధృవీకరించి పాస్‌వర్డ్ మార్చండి',
    otpCode: '6 అంకెల WhatsApp OTP',
    registeredMobileVerify: 'షాపులో ఇచ్చిన మొబైల్ నంబర్ (ఐచ్ఛికం)',
    newPassword: 'కొత్త పాస్‌వర్డ్',
    backToLogin: 'తిరిగి లాగిన్ పేజీకి',
    serverConnection: 'మొబైల్ సింక్ సర్వర్ లింక్',

    // Nav Tabs
    navOverview: 'డాష్‌బోర్డ్',
    navCatalog: 'వస్తువులు & కేటలాగ్',
    navCustomers: 'కస్టమర్లు & సిబ్బంది',
    navBilling: 'ఆటో బిల్లింగ్ & క్రెడిట్',
    navOrders: 'వస్తువుల ఆర్డర్లు',
    navAnnouncements: 'ప్రకటనలు',
    navAttendance: 'సిబ్బంది హాజరు',
    navShopRequests: 'షాపుకు కావలసిన సరుకు',
    navMyBills: 'నా క్రెడిట్ & బిల్లులు',
    navRequestProduct: 'కొత్త వస్తువు అడగండి',
    navStockBuyers: 'స్టాక్ కొనుగోలు (సప్లయర్స్)',
    navOtpDesk: 'WhatsApp OTP డెస్క్',

    // Roles
    ownerRole: 'యజమాని / అడ్మిన్',
    staffRole: 'షాపు సిబ్బంది',
    customerRole: 'కస్టమర్',

    // Customer Types
    typeAll: 'అన్ని రకాలు',
    typeCustomer: 'సాధారణ కస్టమర్',
    typeCarpenter: 'కార్పెంటర్ (వడ్రంగి)',
    typeContractor: 'కాంట్రాక్టర్',
    typeFarmer: 'రైతు (ఫార్మర్)',
    typePlumber: 'ప్లంబర్',
    typePainter: 'పెయింటర్',
    typeWholesale: 'హోల్‌సేల్',

    // Billing & Credits
    creditBalance: 'మొత్తం బాకీ (క్రెడిట్)',
    totalBilled: 'మొత్తం బిల్లు',
    totalPaid: 'చెల్లించినది',
    addDailyCredit: 'రోజువారీ క్రెడిట్ నమోదు (User ID ద్వారా)',
    autoBillingPos: 'ఆటో బిల్లింగ్ (డిజిటల్ బిల్లు)',
    recordPayment: 'కస్టమర్ చెల్లింపు నమోదు',
    personWhoTook: 'సరుకు తీసుకున్న వ్యక్తి పేరు',
    creditDescription: 'అదనపు వివరాలు / తీసుకున్న సరుకు',
    billDate: 'బిల్లు తేదీ',
    paymentMode: 'చెల్లింపు విధానం',
    printBill: 'ప్రింట్ / PDF సేవ్',
    noBillingForStaff: 'బిల్లింగ్ & ఖాతా వివరాలు కేవలం యజమానికి మరియు కస్టమర్‌కు మాత్రమే.',

    // Order Statuses
    statusAll: 'అన్ని స్థితులు',
    statusOrdered: 'ఆర్డర్ చేయబడింది',
    statusArriving: 'షాపుకు చేరే తేదీ',
    statusReceived: 'షాపుకు వచ్చింది',
    statusDispatched: 'పంపబడింది (డిస్పాచ్)',
    expectedArrival: 'వచ్చే అంచనా తేదీ',
    neededByDate: 'మీకు కావలసిన తేదీ',
    transportDetails: 'రవాణా / ఆటో / డ్రైవర్ వివరాలు',
    takeLivePhoto: 'లైవ్ కెమెరాతో ఫోటో తీయండి',
    uploadFromDevice: 'ఫోన్ నుండి ఫోటో అప్‌లోడ్ చేయండి',
    customCategoryHint: 'కేటగిరీ జాబితాలో లేకపోతే మీరే టైప్ చేయండి',

    // Staff
    wantingForShop: 'షాపు కోసం కావలసిన వస్తువులు',
    markAttendanceEod: 'రోజు చివర సిబ్బంది హాజరు',
    present: 'హాజరు (Present)',
    absent: 'గైర్హాజరు (Absent)',
    unmarked: 'ఇంకా నమోదు కాలేదు',
    selectDate: 'తేదీ ఎంచుకోండి',

    // Announcements
    commonAnnouncement: 'అందరికీ ప్రకటన (కామన్)',
    customersOnly: 'కస్టమర్లందరికీ',
    staffOnly: 'సిబ్బంది అందరికీ',
    specificUsers: 'ప్రత్యేక యూజర్ ఐడిలకు (1, 2 లేదా ఎక్కువ)',
    important: 'ముఖ్యమైనది',
    normal: 'సాధారణం',
  },
};

export function useT(lang: Lang) {
  return translations[lang] || translations.en;
}

export function statusLabel(status: OrderStatus, lang: Lang): string {
  const t = translations[lang];
  switch (status) {
    case 'ordered':
      return t.statusOrdered;
    case 'arriving':
      return t.statusArriving;
    case 'received':
      return t.statusReceived;
    case 'dispatched':
      return t.statusDispatched;
    default:
      return status;
  }
}

export function customerTypeLabel(type: string, lang: Lang): string {
  const t = translations[lang];
  const lower = (type || '').toLowerCase();
  if (lower === 'carpenter') return t.typeCarpenter;
  if (lower === 'contractor') return t.typeContractor;
  if (lower === 'farmer') return t.typeFarmer;
  if (lower === 'plumber') return t.typePlumber;
  if (lower === 'painter') return t.typePainter;
  if (lower === 'wholesale') return t.typeWholesale;
  if (lower === 'customer') return t.typeCustomer;
  return type;
}
