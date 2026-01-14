import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type Language = 'de' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// German translations (default)
const de: Record<string, string> = {
  // Navigation & Common
  'nav.home': 'Startseite',
  'nav.marketplace': 'Marktplatz',
  'nav.wallet': 'Wallet',
  'nav.orders': 'Bestellungen',
  'nav.messages': 'Nachrichten',
  'nav.settings': 'Einstellungen',
  'nav.admin': 'Admin Panel',
  'nav.moderator': 'Moderator Panel',
  'nav.seller': 'Verkäufer Dashboard',
  'nav.reports': 'Meine Meldungen',
  'nav.back': 'Zurück',
  'nav.logout': 'Abmelden',
  
  // Auth
  'auth.login': 'Anmelden',
  'auth.register': 'Registrieren',
  'auth.username': 'Benutzername',
  'auth.password': 'Passwort',
  'auth.confirmPassword': 'Passwort bestätigen',
  'auth.email': 'E-Mail',
  'auth.dateOfBirth': 'Geburtsdatum',
  'auth.forgotPassword': 'Passwort vergessen?',
  'auth.noAccount': 'Noch kein Konto?',
  'auth.hasAccount': 'Bereits ein Konto?',
  'auth.loginSuccess': 'Erfolgreich angemeldet',
  'auth.registerSuccess': 'Erfolgreich registriert',
  'auth.loginError': 'Anmeldung fehlgeschlagen',
  'auth.registerError': 'Registrierung fehlgeschlagen',
  'auth.referralCode': 'Empfehlungscode (optional)',
  'auth.welcome': 'Willkommen zurück',
  'auth.welcomeNew': 'Konto erstellen',
  'auth.enterCredentials': 'Gib deine Anmeldedaten ein',
  'auth.createAccount': 'Erstelle ein neues Konto',
  'auth.ageVerification': 'Ich bestätige, dass ich mindestens 18 Jahre alt bin',
  'auth.termsAccept': 'Ich akzeptiere die Nutzungsbedingungen',
  
  // Marketplace
  'marketplace.search': 'Suchen...',
  'marketplace.searchPlaceholder': 'Produkte suchen...',
  'marketplace.allCategories': 'Alle Kategorien',
  'marketplace.products': 'Produkte',
  'marketplace.digital': 'Digital',
  'marketplace.forum': 'Forum',
  'marketplace.noProducts': 'Keine Produkte gefunden',
  'marketplace.loadMore': 'Mehr laden',
  'marketplace.filters': 'Filter',
  'marketplace.sortBy': 'Sortieren nach',
  'marketplace.priceRange': 'Preisbereich',
  'marketplace.category': 'Kategorie',
  'marketplace.subcategory': 'Unterkategorie',
  
  // Product
  'product.addToCart': 'In den Warenkorb',
  'product.buyNow': 'Jetzt kaufen',
  'product.outOfStock': 'Ausverkauft',
  'product.inStock': 'Auf Lager',
  'product.description': 'Beschreibung',
  'product.reviews': 'Bewertungen',
  'product.seller': 'Verkäufer',
  'product.price': 'Preis',
  'product.quantity': 'Menge',
  'product.stock': 'Bestand',
  'product.category': 'Kategorie',
  'product.variants': 'Varianten',
  'product.addons': 'Zusatzoptionen',
  
  // Cart & Checkout
  'cart.title': 'Warenkorb',
  'cart.empty': 'Dein Warenkorb ist leer',
  'cart.total': 'Gesamt',
  'cart.checkout': 'Zur Kasse',
  'cart.remove': 'Entfernen',
  'cart.clear': 'Warenkorb leeren',
  'cart.continueShopping': 'Weiter einkaufen',
  'checkout.title': 'Kasse',
  'checkout.shipping': 'Lieferadresse',
  'checkout.payment': 'Zahlung',
  'checkout.confirm': 'Bestellung bestätigen',
  'checkout.firstName': 'Vorname',
  'checkout.lastName': 'Nachname',
  'checkout.street': 'Straße',
  'checkout.houseNumber': 'Hausnummer',
  'checkout.postalCode': 'Postleitzahl',
  'checkout.city': 'Stadt',
  'checkout.country': 'Land',
  'checkout.notes': 'Anmerkungen',
  
  // Wallet
  'wallet.title': 'Wallet',
  'wallet.balance': 'Guthaben',
  'wallet.deposit': 'Einzahlen',
  'wallet.withdraw': 'Abheben',
  'wallet.history': 'Transaktionsverlauf',
  'wallet.manageBalance': 'Verwalte dein Guthaben, zahle ein und hebe Kryptowährungen ab',
  'wallet.depositAddress': 'Einzahlungsadresse',
  'wallet.withdrawAddress': 'Auszahlungsadresse',
  'wallet.amount': 'Betrag',
  'wallet.fee': 'Gebühr',
  'wallet.pending': 'Ausstehend',
  'wallet.completed': 'Abgeschlossen',
  'wallet.failed': 'Fehlgeschlagen',
  
  // Orders
  'orders.title': 'Bestellungen',
  'orders.myOrders': 'Meine Bestellungen',
  'orders.status': 'Status',
  'orders.date': 'Datum',
  'orders.total': 'Gesamt',
  'orders.details': 'Details',
  'orders.tracking': 'Sendungsverfolgung',
  'orders.noOrders': 'Keine Bestellungen gefunden',
  'orders.pending': 'Ausstehend',
  'orders.confirmed': 'Bestätigt',
  'orders.processing': 'In Bearbeitung',
  'orders.shipped': 'Versendet',
  'orders.delivered': 'Geliefert',
  'orders.cancelled': 'Storniert',
  'orders.confirmReceipt': 'Erhalt bestätigen',
  'orders.openDispute': 'Streit eröffnen',
  
  // Seller
  'seller.dashboard': 'Verkäufer Dashboard',
  'seller.products': 'Produkte',
  'seller.orders': 'Bestellungen',
  'seller.analytics': 'Analysen',
  'seller.addProduct': 'Produkt hinzufügen',
  'seller.editProduct': 'Produkt bearbeiten',
  'seller.deleteProduct': 'Produkt löschen',
  'seller.newOrders': 'Neue Bestellungen',
  'seller.revenue': 'Umsatz',
  'seller.rating': 'Bewertung',
  
  // Admin
  'admin.panel': 'Admin Panel',
  'admin.users': 'Benutzer',
  'admin.products': 'Produkte',
  'admin.orders': 'Bestellungen',
  'admin.reports': 'Meldungen',
  'admin.settings': 'Einstellungen',
  'admin.deposits': 'Einzahlungen',
  'admin.withdrawals': 'Auszahlungen',
  'admin.disputes': 'Streitigkeiten',
  'admin.createUser': 'Benutzer erstellen',
  'admin.deleteUser': 'Benutzer löschen',
  'admin.banUser': 'Benutzer sperren',
  'admin.verifyUser': 'Benutzer verifizieren',
  
  // Forum
  'forum.title': 'Forum',
  'forum.newPost': 'Neuer Beitrag',
  'forum.createPost': 'Beitrag erstellen',
  'forum.reply': 'Antworten',
  'forum.comments': 'Kommentare',
  'forum.views': 'Aufrufe',
  'forum.upvote': 'Hochwählen',
  'forum.downvote': 'Runterwählen',
  'forum.save': 'Speichern',
  'forum.share': 'Teilen',
  'forum.report': 'Melden',
  
  // Escrow
  'escrow.status': 'Escrow Status',
  'escrow.held': 'Im Escrow gehalten',
  'escrow.released': 'Freigegeben',
  'escrow.refunded': 'Erstattet',
  'escrow.autoRelease': 'Automatische Freigabe',
  'escrow.confirmRelease': 'Freigabe bestätigen',
  'escrow.dispute': 'Streit eröffnen',
  
  // Messages & Chat
  'chat.title': 'Nachrichten',
  'chat.newMessage': 'Neue Nachricht',
  'chat.sendMessage': 'Nachricht senden',
  'chat.typeMessage': 'Nachricht eingeben...',
  'chat.noMessages': 'Keine Nachrichten',
  'chat.conversation': 'Konversation',
  
  // Reviews
  'reviews.title': 'Bewertungen',
  'reviews.write': 'Bewertung schreiben',
  'reviews.rating': 'Bewertung',
  'reviews.comment': 'Kommentar',
  'reviews.submit': 'Absenden',
  'reviews.noReviews': 'Keine Bewertungen',
  
  // Common Actions
  'action.save': 'Speichern',
  'action.cancel': 'Abbrechen',
  'action.delete': 'Löschen',
  'action.edit': 'Bearbeiten',
  'action.create': 'Erstellen',
  'action.update': 'Aktualisieren',
  'action.confirm': 'Bestätigen',
  'action.close': 'Schließen',
  'action.submit': 'Absenden',
  'action.loading': 'Lädt...',
  'action.success': 'Erfolgreich',
  'action.error': 'Fehler',
  'action.copy': 'Kopieren',
  'action.copied': 'Kopiert!',
  'action.refresh': 'Aktualisieren',
  'action.viewAll': 'Alle anzeigen',
  'action.showMore': 'Mehr anzeigen',
  'action.showLess': 'Weniger anzeigen',
  
  // Time & Dates
  'time.today': 'Heute',
  'time.yesterday': 'Gestern',
  'time.daysAgo': 'vor {n} Tagen',
  'time.hoursAgo': 'vor {n} Stunden',
  'time.minutesAgo': 'vor {n} Minuten',
  'time.justNow': 'Gerade eben',
  
  // Status
  'status.online': 'Online',
  'status.offline': 'Offline',
  'status.active': 'Aktiv',
  'status.inactive': 'Inaktiv',
  'status.verified': 'Verifiziert',
  'status.unverified': 'Nicht verifiziert',
  
  // Errors
  'error.generic': 'Ein Fehler ist aufgetreten',
  'error.notFound': 'Nicht gefunden',
  'error.unauthorized': 'Nicht autorisiert',
  'error.forbidden': 'Zugriff verweigert',
  'error.validation': 'Validierungsfehler',
  'error.network': 'Netzwerkfehler',
  'error.server': 'Serverfehler',
  
  // Settings
  'settings.title': 'Einstellungen',
  'settings.profile': 'Profil',
  'settings.account': 'Konto',
  'settings.security': 'Sicherheit',
  'settings.notifications': 'Benachrichtigungen',
  'settings.theme': 'Erscheinungsbild',
  'settings.language': 'Sprache',
  'settings.darkMode': 'Dunkelmodus',
  'settings.lightMode': 'Hellmodus',
  
  // Language toggle
  'language.switch': 'Sprache wechseln',
  'language.german': 'Deutsch',
  'language.english': 'English',
};

// English translations
const en: Record<string, string> = {
  // Navigation & Common
  'nav.home': 'Home',
  'nav.marketplace': 'Marketplace',
  'nav.wallet': 'Wallet',
  'nav.orders': 'Orders',
  'nav.messages': 'Messages',
  'nav.settings': 'Settings',
  'nav.admin': 'Admin Panel',
  'nav.moderator': 'Moderator Panel',
  'nav.seller': 'Seller Dashboard',
  'nav.reports': 'My Reports',
  'nav.back': 'Back',
  'nav.logout': 'Sign Out',
  
  // Auth
  'auth.login': 'Sign In',
  'auth.register': 'Sign Up',
  'auth.username': 'Username',
  'auth.password': 'Password',
  'auth.confirmPassword': 'Confirm Password',
  'auth.email': 'Email',
  'auth.dateOfBirth': 'Date of Birth',
  'auth.forgotPassword': 'Forgot Password?',
  'auth.noAccount': "Don't have an account?",
  'auth.hasAccount': 'Already have an account?',
  'auth.loginSuccess': 'Successfully signed in',
  'auth.registerSuccess': 'Successfully registered',
  'auth.loginError': 'Sign in failed',
  'auth.registerError': 'Registration failed',
  'auth.referralCode': 'Referral Code (optional)',
  'auth.welcome': 'Welcome back',
  'auth.welcomeNew': 'Create Account',
  'auth.enterCredentials': 'Enter your credentials',
  'auth.createAccount': 'Create a new account',
  'auth.ageVerification': 'I confirm that I am at least 18 years old',
  'auth.termsAccept': 'I accept the terms of service',
  
  // Marketplace
  'marketplace.search': 'Search...',
  'marketplace.searchPlaceholder': 'Search products...',
  'marketplace.allCategories': 'All Categories',
  'marketplace.products': 'Products',
  'marketplace.digital': 'Digital',
  'marketplace.forum': 'Forum',
  'marketplace.noProducts': 'No products found',
  'marketplace.loadMore': 'Load More',
  'marketplace.filters': 'Filters',
  'marketplace.sortBy': 'Sort by',
  'marketplace.priceRange': 'Price Range',
  'marketplace.category': 'Category',
  'marketplace.subcategory': 'Subcategory',
  
  // Product
  'product.addToCart': 'Add to Cart',
  'product.buyNow': 'Buy Now',
  'product.outOfStock': 'Out of Stock',
  'product.inStock': 'In Stock',
  'product.description': 'Description',
  'product.reviews': 'Reviews',
  'product.seller': 'Seller',
  'product.price': 'Price',
  'product.quantity': 'Quantity',
  'product.stock': 'Stock',
  'product.category': 'Category',
  'product.variants': 'Variants',
  'product.addons': 'Add-ons',
  
  // Cart & Checkout
  'cart.title': 'Shopping Cart',
  'cart.empty': 'Your cart is empty',
  'cart.total': 'Total',
  'cart.checkout': 'Checkout',
  'cart.remove': 'Remove',
  'cart.clear': 'Clear Cart',
  'cart.continueShopping': 'Continue Shopping',
  'checkout.title': 'Checkout',
  'checkout.shipping': 'Shipping Address',
  'checkout.payment': 'Payment',
  'checkout.confirm': 'Confirm Order',
  'checkout.firstName': 'First Name',
  'checkout.lastName': 'Last Name',
  'checkout.street': 'Street',
  'checkout.houseNumber': 'House Number',
  'checkout.postalCode': 'Postal Code',
  'checkout.city': 'City',
  'checkout.country': 'Country',
  'checkout.notes': 'Notes',
  
  // Wallet
  'wallet.title': 'Wallet',
  'wallet.balance': 'Balance',
  'wallet.deposit': 'Deposit',
  'wallet.withdraw': 'Withdraw',
  'wallet.history': 'Transaction History',
  'wallet.manageBalance': 'Manage your balance, deposit and withdraw cryptocurrencies',
  'wallet.depositAddress': 'Deposit Address',
  'wallet.withdrawAddress': 'Withdrawal Address',
  'wallet.amount': 'Amount',
  'wallet.fee': 'Fee',
  'wallet.pending': 'Pending',
  'wallet.completed': 'Completed',
  'wallet.failed': 'Failed',
  
  // Orders
  'orders.title': 'Orders',
  'orders.myOrders': 'My Orders',
  'orders.status': 'Status',
  'orders.date': 'Date',
  'orders.total': 'Total',
  'orders.details': 'Details',
  'orders.tracking': 'Track Order',
  'orders.noOrders': 'No orders found',
  'orders.pending': 'Pending',
  'orders.confirmed': 'Confirmed',
  'orders.processing': 'Processing',
  'orders.shipped': 'Shipped',
  'orders.delivered': 'Delivered',
  'orders.cancelled': 'Cancelled',
  'orders.confirmReceipt': 'Confirm Receipt',
  'orders.openDispute': 'Open Dispute',
  
  // Seller
  'seller.dashboard': 'Seller Dashboard',
  'seller.products': 'Products',
  'seller.orders': 'Orders',
  'seller.analytics': 'Analytics',
  'seller.addProduct': 'Add Product',
  'seller.editProduct': 'Edit Product',
  'seller.deleteProduct': 'Delete Product',
  'seller.newOrders': 'New Orders',
  'seller.revenue': 'Revenue',
  'seller.rating': 'Rating',
  
  // Admin
  'admin.panel': 'Admin Panel',
  'admin.users': 'Users',
  'admin.products': 'Products',
  'admin.orders': 'Orders',
  'admin.reports': 'Reports',
  'admin.settings': 'Settings',
  'admin.deposits': 'Deposits',
  'admin.withdrawals': 'Withdrawals',
  'admin.disputes': 'Disputes',
  'admin.createUser': 'Create User',
  'admin.deleteUser': 'Delete User',
  'admin.banUser': 'Ban User',
  'admin.verifyUser': 'Verify User',
  
  // Forum
  'forum.title': 'Forum',
  'forum.newPost': 'New Post',
  'forum.createPost': 'Create Post',
  'forum.reply': 'Reply',
  'forum.comments': 'Comments',
  'forum.views': 'Views',
  'forum.upvote': 'Upvote',
  'forum.downvote': 'Downvote',
  'forum.save': 'Save',
  'forum.share': 'Share',
  'forum.report': 'Report',
  
  // Escrow
  'escrow.status': 'Escrow Status',
  'escrow.held': 'Held in Escrow',
  'escrow.released': 'Released',
  'escrow.refunded': 'Refunded',
  'escrow.autoRelease': 'Auto Release',
  'escrow.confirmRelease': 'Confirm Release',
  'escrow.dispute': 'Open Dispute',
  
  // Messages & Chat
  'chat.title': 'Messages',
  'chat.newMessage': 'New Message',
  'chat.sendMessage': 'Send Message',
  'chat.typeMessage': 'Type a message...',
  'chat.noMessages': 'No messages',
  'chat.conversation': 'Conversation',
  
  // Reviews
  'reviews.title': 'Reviews',
  'reviews.write': 'Write Review',
  'reviews.rating': 'Rating',
  'reviews.comment': 'Comment',
  'reviews.submit': 'Submit',
  'reviews.noReviews': 'No reviews yet',
  
  // Common Actions
  'action.save': 'Save',
  'action.cancel': 'Cancel',
  'action.delete': 'Delete',
  'action.edit': 'Edit',
  'action.create': 'Create',
  'action.update': 'Update',
  'action.confirm': 'Confirm',
  'action.close': 'Close',
  'action.submit': 'Submit',
  'action.loading': 'Loading...',
  'action.success': 'Success',
  'action.error': 'Error',
  'action.copy': 'Copy',
  'action.copied': 'Copied!',
  'action.refresh': 'Refresh',
  'action.viewAll': 'View All',
  'action.showMore': 'Show More',
  'action.showLess': 'Show Less',
  
  // Time & Dates
  'time.today': 'Today',
  'time.yesterday': 'Yesterday',
  'time.daysAgo': '{n} days ago',
  'time.hoursAgo': '{n} hours ago',
  'time.minutesAgo': '{n} minutes ago',
  'time.justNow': 'Just now',
  
  // Status
  'status.online': 'Online',
  'status.offline': 'Offline',
  'status.active': 'Active',
  'status.inactive': 'Inactive',
  'status.verified': 'Verified',
  'status.unverified': 'Unverified',
  
  // Errors
  'error.generic': 'An error occurred',
  'error.notFound': 'Not found',
  'error.unauthorized': 'Unauthorized',
  'error.forbidden': 'Access denied',
  'error.validation': 'Validation error',
  'error.network': 'Network error',
  'error.server': 'Server error',
  
  // Settings
  'settings.title': 'Settings',
  'settings.profile': 'Profile',
  'settings.account': 'Account',
  'settings.security': 'Security',
  'settings.notifications': 'Notifications',
  'settings.theme': 'Appearance',
  'settings.language': 'Language',
  'settings.darkMode': 'Dark Mode',
  'settings.lightMode': 'Light Mode',
  
  // Language toggle
  'language.switch': 'Switch Language',
  'language.german': 'Deutsch',
  'language.english': 'English',
};

const translations: Record<Language, Record<string, string>> = { de, en };

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('app-language');
    return (saved === 'en' || saved === 'de') ? saved : 'de';
  });

  useEffect(() => {
    localStorage.setItem('app-language', language);
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
  };

  const toggleLanguage = () => {
    setLanguageState(prev => prev === 'de' ? 'en' : 'de');
  };

  const t = (key: string): string => {
    return translations[language][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

export default LanguageContext;
