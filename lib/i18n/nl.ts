/**
 * All Dutch UI strings live here so they are easy to find and edit in one place.
 *
 * Convention: keys are English (so the code reads naturally), values are Dutch
 * (what the user sees). Keep table/column names and code identifiers in English.
 */
export const nl = {
  app: {
    name: "LabFlow",
    tagline: "Orderbeheer voor het tandtechnisch lab",
    lab: "Unique Metal",
  },
  nav: {
    board: "Bord",
    orders: "Orders",
    clients: "Klanten",
    portal: "Mijn orders",
    signOut: "Uitloggen",
    myAccount: "Mijn account",
  },
  auth: {
    loginTitle: "Inloggen",
    loginSubtitle: "Log in om verder te gaan",
    email: "E-mailadres",
    password: "Wachtwoord",
    login: "Inloggen",
    loggingIn: "Bezig met inloggen…",
    signup: "Account aanmaken",
    fullName: "Volledige naam",
    noAccount: "Nog geen account?",
    haveAccount: "Heb je al een account?",
    invalidCredentials: "Onjuist e-mailadres of wachtwoord.",
    genericError: "Er ging iets mis. Probeer het opnieuw.",
    signupSuccess: "Account aangemaakt. Je kunt nu inloggen.",
  },
  board: {
    title: "Orderbord",
    subtitle: "Live status van alle orders",
    empty: "Geen orders in deze status",
    liveOn: "Live",
    newOrder: "Nieuwe order",
    columnCount: (n: number) => `${n} ${n === 1 ? "order" : "orders"}`,
  },
  status: {
    changeTitle: "Status wijzigen",
    changed: "Status bijgewerkt",
    changeError: "Kon status niet wijzigen",
  },
  order: {
    number: "Ordernummer",
    client: "Klant",
    status: "Status",
    assignedTo: "Medewerker",
    unassigned: "Niet toegewezen",
    receivedDate: "Binnen",
    dueDate: "Retour",
    route: "Route",
    location: "Locatie",
    total: "Totaal",
    notes: "Notities",
    noNotes: "Geen notities",
    items: "Werkstukken",
    itemDescription: "Omschrijving",
    tariff: "Tarief",
    quantity: "Aantal",
    amount: "Bedrag",
    noItems: "Geen werkstukken",
    specialRequirements: "Bijzondere wensen (deze order)",
    noSpecialRequirements: "Geen bijzondere wensen voor deze order",
    backToBoard: "Terug naar bord",
    createdAt: "Aangemaakt",
    updatedAt: "Bijgewerkt",
  },
  preferences: {
    title: "Voorkeuren van de klant",
    subtitle: "Vaste afspraken — gelden voor elke order van deze klant",
    empty: "Nog geen vaste voorkeuren vastgelegd voor deze klant",
    add: "Voorkeur toevoegen",
    category: "Categorie",
    note: "Voorkeur",
    addedBy: "Toegevoegd door",
    save: "Opslaan",
    saving: "Opslaan…",
    placeholder: "Bijv. 'Lichte occlusale contacten', 'Marges iets supragingivaal'",
    categoryPlaceholder: "Bijv. contacten, occlusie, marge, kleur",
  },
  attachments: {
    title: "Bestanden",
    empty: "Nog geen bestanden",
    upload: "Bestand uploaden",
    uploading: "Uploaden…",
    view3d: "3D-weergave",
    download: "Download",
    type: {
      stl: "STL-model",
      dcm: "DICOM-scan",
      image: "Afbeelding",
      other: "Bestand",
    },
    viewerTitle: "STL-voorbeeld",
    viewerHint: "Sleep om te draaien · scroll om te zoomen",
    viewerLoading: "Model laden…",
    viewerError: "Kon het model niet laden",
  },
  chat: {
    title: "Berichten",
    empty: "Nog geen berichten. Start het gesprek.",
    placeholder: "Schrijf een bericht…",
    send: "Versturen",
    sending: "Versturen…",
  },
  portal: {
    title: "Mijn orders",
    subtitle: "Volg de status van uw orders en dien nieuwe aanvragen in",
    newRequest: "Nieuwe aanvraag",
    newRequestTitle: "Nieuwe order aanvragen",
    description: "Omschrijving",
    descriptionPlaceholder: "Beschrijf het werkstuk dat u wilt laten maken…",
    attachScan: "Scanbestand toevoegen (optioneel)",
    submit: "Aanvraag versturen",
    submitting: "Versturen…",
    submitted: "Uw aanvraag is verstuurd",
    noOrders: "U heeft nog geen orders",
    trackTitle: "Status van uw order",
  },
  common: {
    loading: "Laden…",
    save: "Opslaan",
    cancel: "Annuleren",
    close: "Sluiten",
    add: "Toevoegen",
    none: "—",
    you: "U",
    error: "Er ging iets mis",
    backHome: "Naar startpagina",
  },
  roles: {
    admin: "Beheerder",
    staff: "Medewerker",
    client: "Klant",
  },
} as const;

/** Format a number as euro currency in Dutch locale. */
export function formatEuro(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return nl.common.none;
  return new Intl.NumberFormat("nl-NL", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

/** Format an ISO date string as a short Dutch date (e.g. "24 mei 2026"). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return nl.common.none;
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

/** Format an ISO timestamp as date + time (for chat messages). */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return nl.common.none;
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
