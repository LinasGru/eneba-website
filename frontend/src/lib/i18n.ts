/**
 * UI translations (English / Lithuanian). A typed dictionary instead of an i18n library:
 * the UI has ~100 strings, and TypeScript guarantees every key exists in both languages.
 * Product data (titles, descriptions) comes from the API and stays in English.
 *
 * Placeholders: "{name}" is replaced by vars.name in t().
 */

export type Lang = 'en' | 'lt'

export const LANGS: { code: Lang; label: string; locale: string }[] = [
  { code: 'en', label: 'English', locale: 'en-IE' },
  { code: 'lt', label: 'Lietuvių', locale: 'lt-LT' },
]

const en = {
  'header.search': 'Search games, gift cards and more',
  'header.searchLabel': 'Search products',
  'header.language': 'Language',
  'footer.text': 'KeyBay — demo marketplace. No real keys or payments.',

  'nav.categories': 'Categories',
  'nav.all': 'All products',
  'nav.deals': 'Deals',
  'nav.newest': 'Newest',
  'nav.byType': 'By type',
  'nav.byPlatform': 'By platform',
  'nav.close': 'Close menu',

  'type.game': 'Games',
  'type.dlc': 'DLC',
  'type.gift_card': 'Gift cards',
  'type.subscription': 'Subscriptions',

  'region.GLOBAL': 'Global',
  'region.EUROPE': 'Europe',
  'region.NORTH AMERICA': 'North America',

  'store.heading.all': 'All products – best prices',
  'store.heading.game': 'Game keys – best prices',
  'store.heading.dlc': 'DLC – expand your games',
  'store.heading.gift_card': 'Gift cards – top up any wallet',
  'store.heading.subscription': 'Subscriptions – Game Pass, PS Plus and more',
  'store.results': 'Results:',
  'store.sortBy': 'Sort by',
  'store.clearAll': 'Clear all',
  'store.removeFilter': 'Remove filter {label}',
  'store.noResults': 'No products match these filters.',
  'store.clearAllFilters': 'Clear all filters',

  'sort.relevance': 'Most popular',
  'sort.relevanceSearch': 'Best match',
  'sort.price_asc': 'Price: low to high',
  'sort.price_desc': 'Price: high to low',
  'sort.discount': 'Biggest discount',
  'sort.newest': 'Newest',

  'filters.price': 'Price range (EUR)',
  'filters.apply': 'Apply',
  'filters.type': 'Type',
  'filters.platform': 'Platform',
  'filters.region': 'Region',
  'filters.min': 'Minimum price in euro',
  'filters.max': 'Maximum price in euro',

  'card.from': 'From',
  'card.outOfStock': 'Out of stock',

  'pagination.label': 'Pagination',
  'pagination.prev': '‹ Prev',
  'pagination.next': 'Next ›',

  'product.notFound': 'Product not found',
  'product.browse': 'Browse the store',
  'product.store': 'Store',
  'product.platform': 'Platform',
  'product.type': 'Type',
  'product.genre': 'Genre',
  'product.released': 'Release date',
  'product.bestOffer': 'Best offer from',
  'product.addToCart': 'Add to cart',
  'product.addToCartLabel': 'Add to cart: {seller}, {price}',
  'product.cartSoon': 'Cart coming soon',
  'product.instant': 'Digital key, delivered instantly after payment',
  'product.sellerStock': '{n} in stock from this seller',
  'product.allOut': 'Out of stock from every seller.',
  'product.offers': 'Offers from sellers',
  'product.inStock': '{n} in stock',
  'product.outOfStock': 'Out of stock',
  'product.sales': '{n} sales',

  'search.heading': 'Results for “{q}”',
  'search.noResults': 'Nothing found for “{q}”. Check the spelling or try a shorter name.',
  'search.seeAll': 'See all results for “{q}”',
  'search.noSuggestions': 'No matches',
  'search.searching': 'Searching…',

  'error.unavailable': 'API unavailable',
  'error.unavailableHint': 'The server may be waking up. Please retry in a minute.',
  'error.generic': 'Something went wrong',
  'error.unexpected': 'Unexpected error.',
  'error.retry': 'Retry',
  'error.retrying': 'Retrying…',
  'error.crashed': 'This page crashed unexpectedly.',
  'error.reload': 'Reload',
  'error.home': 'Back to home',

  'notFound.text': 'This page does not exist.',

  'home.shopNow': 'Shop now',
  'home.showAll': 'Show all',
  'home.prevSlide': 'Previous slide',
  'home.nextSlide': 'Next slide',
  'home.goToSlide': 'Go to slide {n}',
  'home.blockError': 'This section could not be displayed.',

  'header.login': 'Log in',
  'header.logout': 'Log out',

  'auth.loginTitle': 'Log in',
  'auth.registerTitle': 'Create an account',
  'auth.loginRequired': 'Please log in to continue.',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.passwordHint': 'At least 8 characters.',
  'auth.loginSubmit': 'Log in',
  'auth.registerSubmit': 'Create account',
  'auth.submitting': 'Please wait…',
  'auth.noAccount': 'New to KeyBay?',
  'auth.createAccount': 'Create an account',
  'auth.haveAccount': 'Already have an account?',
  'auth.logIn': 'Log in',
  'auth.invalidCredentials': 'Invalid email or password.',
  'auth.tooManyAttempts': 'Too many failed attempts. Please wait a minute and try again.',
  'auth.emailTaken': 'An account with this email already exists.',
  'auth.checkFields': 'Please check the highlighted fields.',
} as const

export type MessageKey = keyof typeof en

const lt: Record<MessageKey, string> = {
  'header.search': 'Ieškokite žaidimų, dovanų kortelių ir daugiau',
  'header.searchLabel': 'Ieškoti produktų',
  'header.language': 'Kalba',
  'footer.text': 'KeyBay — demonstracinė prekyvietė. Jokių tikrų raktų ar mokėjimų.',

  'nav.categories': 'Kategorijos',
  'nav.all': 'Visi produktai',
  'nav.deals': 'Pasiūlymai',
  'nav.newest': 'Naujausi',
  'nav.byType': 'Pagal tipą',
  'nav.byPlatform': 'Pagal platformą',
  'nav.close': 'Uždaryti meniu',

  'type.game': 'Žaidimai',
  'type.dlc': 'Papildymai (DLC)',
  'type.gift_card': 'Dovanų kortelės',
  'type.subscription': 'Prenumeratos',

  'region.GLOBAL': 'Visas pasaulis',
  'region.EUROPE': 'Europa',
  'region.NORTH AMERICA': 'Šiaurės Amerika',

  'store.heading.all': 'Visi produktai – geriausios kainos',
  'store.heading.game': 'Žaidimų raktai – geriausios kainos',
  'store.heading.dlc': 'Papildymai – praplėskite savo žaidimus',
  'store.heading.gift_card': 'Dovanų kortelės – papildykite bet kurią piniginę',
  'store.heading.subscription': 'Prenumeratos – Game Pass, PS Plus ir kitos',
  'store.results': 'Rezultatai:',
  'store.sortBy': 'Rikiuoti pagal',
  'store.clearAll': 'Išvalyti viską',
  'store.removeFilter': 'Pašalinti filtrą {label}',
  'store.noResults': 'Pagal šiuos filtrus produktų nerasta.',
  'store.clearAllFilters': 'Išvalyti visus filtrus',

  'sort.relevance': 'Populiariausi',
  'sort.relevanceSearch': 'Tinkamiausi',
  'sort.price_asc': 'Kaina: nuo mažiausios',
  'sort.price_desc': 'Kaina: nuo didžiausios',
  'sort.discount': 'Didžiausia nuolaida',
  'sort.newest': 'Naujausi',

  'filters.price': 'Kainos intervalas (EUR)',
  'filters.apply': 'Taikyti',
  'filters.type': 'Tipas',
  'filters.platform': 'Platforma',
  'filters.region': 'Regionas',
  'filters.min': 'Mažiausia kaina eurais',
  'filters.max': 'Didžiausia kaina eurais',

  'card.from': 'Nuo',
  'card.outOfStock': 'Išparduota',

  'pagination.label': 'Puslapiai',
  'pagination.prev': '‹ Ankstesnis',
  'pagination.next': 'Kitas ›',

  'product.notFound': 'Produktas nerastas',
  'product.browse': 'Naršyti parduotuvę',
  'product.store': 'Parduotuvė',
  'product.platform': 'Platforma',
  'product.type': 'Tipas',
  'product.genre': 'Žanras',
  'product.released': 'Išleidimo data',
  'product.bestOffer': 'Geriausias pasiūlymas –',
  'product.addToCart': 'Į krepšelį',
  'product.addToCartLabel': 'Į krepšelį: {seller}, {price}',
  'product.cartSoon': 'Krepšelis netrukus',
  'product.instant': 'Skaitmeninis raktas, pristatomas iškart po apmokėjimo',
  'product.sellerStock': 'Šis pardavėjas turi: {n} vnt.',
  'product.allOut': 'Visi pardavėjai išparduoti.',
  'product.offers': 'Pardavėjų pasiūlymai',
  'product.inStock': 'Turima: {n} vnt.',
  'product.outOfStock': 'Išparduota',
  'product.sales': 'Pardavimų: {n}',

  'search.heading': 'Paieškos rezultatai: „{q}“',
  'search.noResults': 'Pagal „{q}“ nieko nerasta. Patikrinkite rašybą arba įveskite trumpesnį pavadinimą.',
  'search.seeAll': 'Visi rezultatai pagal „{q}“',
  'search.noSuggestions': 'Atitikmenų nėra',
  'search.searching': 'Ieškoma…',

  'error.unavailable': 'API nepasiekiama',
  'error.unavailableHint': 'Serveris gali būti žadinamas. Pabandykite po minutės.',
  'error.generic': 'Kažkas nutiko ne taip',
  'error.unexpected': 'Netikėta klaida.',
  'error.retry': 'Bandyti dar kartą',
  'error.retrying': 'Bandoma…',
  'error.crashed': 'Šis puslapis netikėtai sugedo.',
  'error.reload': 'Perkrauti',
  'error.home': 'Į pradžią',

  'notFound.text': 'Tokio puslapio nėra.',

  'home.shopNow': 'Pirkti dabar',
  'home.showAll': 'Rodyti viską',
  'home.prevSlide': 'Ankstesnė skaidrė',
  'home.nextSlide': 'Kita skaidrė',
  'home.goToSlide': 'Eiti į skaidrę {n}',
  'home.blockError': 'Šios skilties nepavyko parodyti.',

  'header.login': 'Prisijungti',
  'header.logout': 'Atsijungti',

  'auth.loginTitle': 'Prisijungimas',
  'auth.registerTitle': 'Sukurti paskyrą',
  'auth.loginRequired': 'Norėdami tęsti, prisijunkite.',
  'auth.email': 'El. paštas',
  'auth.password': 'Slaptažodis',
  'auth.passwordHint': 'Bent 8 simboliai.',
  'auth.loginSubmit': 'Prisijungti',
  'auth.registerSubmit': 'Sukurti paskyrą',
  'auth.submitting': 'Palaukite…',
  'auth.noAccount': 'Pirmą kartą KeyBay?',
  'auth.createAccount': 'Sukurti paskyrą',
  'auth.haveAccount': 'Jau turite paskyrą?',
  'auth.logIn': 'Prisijungti',
  'auth.invalidCredentials': 'Neteisingas el. paštas arba slaptažodis.',
  'auth.tooManyAttempts': 'Per daug nesėkmingų bandymų. Palaukite minutę ir bandykite dar kartą.',
  'auth.emailTaken': 'Paskyra su šiuo el. paštu jau yra.',
  'auth.checkFields': 'Patikrinkite pažymėtus laukus.',
}

export const dictionaries: Record<Lang, Record<MessageKey, string>> = { en, lt }

/** Runtime check for keys built from API values (e.g. "region." + region), which may be untranslated. */
export function hasKey(key: string): key is MessageKey {
  return key in en
}

export function translate(lang: Lang, key: MessageKey, vars?: Record<string, string | number>): string {
  let text: string = dictionaries[lang][key]
  if (vars) for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value))
  return text
}
