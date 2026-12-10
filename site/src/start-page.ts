// Shared data of the English and German start page. Figures are read from the package and the
// error is rendered by it, so neither language version can drift; only the wording differs.
import { readdir, readFile } from 'node:fs/promises';
import type { AstroComponentFactory } from 'astro/runtime/server/index.js';
import { parseChangelog } from '@casoon/pages-theme/lib/changelog';
import config from 'virtual:casoon-pages/config';
import InvalidEvent from '../../examples/invalid-event.astro';
import { renderExample } from './render';

export type Lang = 'en' | 'de';

// ── Figures from the package ──────────────────────────────────────────────────────────────────
export const componentCount = (await readdir('../src/components')).filter((f) => f.endsWith('.astro')).length;
export const zodCount =
  (await readFile('../src/zod.ts', 'utf8')).match(/^export const \w+ZodSchema\b/gm)?.length ?? 0;
const pkg = JSON.parse(await readFile('../package.json', 'utf8'));
export const astroMajors = [...pkg.peerDependencies.astro.matchAll(/\^(\d+)/g)].map((m) => m[1]);

// Skip "Unreleased": it has no version to show as "New in v…" yet.
export const latestRelease = config.changelog
  ? parseChangelog(await readFile(config.changelog, 'utf8')).find(
      (r) => r.version.toLowerCase() !== 'unreleased'
    )
  : undefined;

// ── The real error examples/invalid-event.astro stops the build with ─────────────────────────
const invalid = await renderExample(InvalidEvent as AstroComponentFactory, '/events/meetup/');
if (invalid.ok) throw new Error('examples/invalid-event.astro is expected to fail validation');
export const invalidError = invalid.error;
export const invalidSource = `<EventSchema
  name="Tech Meetup Berlin"
  startDate="15.06.2026"
  attendanceMode="Offline"
  locationName="Hub Berlin"
  price={10}
  priceCurrency="euro"
/>`;

// ── Code snippets ─────────────────────────────────────────────────────────────────────────────
export const collectionCode = `// src/content.config.ts
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { eventZodSchema } from '@casoon/astro-structured-data/zod';

const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/events' }),
  schema: eventZodSchema,
});`;

export const pageCode = `---
import { ArticleSchema } from '@casoon/astro-structured-data/components';
const { post } = Astro.props;
---
<ArticleSchema
  title={post.data.title}
  description={post.data.description}
  datePublished={post.data.date}
  authorName={post.data.author}
  imageUrl={post.data.cover}
/>`;

export const configCode = `// astro.config.mjs
import { defineConfig } from 'astro/config';
import structuredData from '@casoon/astro-structured-data';

export default defineConfig({
  site: 'https://example.com',
  integrations: [
    structuredData({ generateMeta: true, siteName: 'Example Blog', timeZone: 'Europe/Berlin' }),
  ],
});`;

const layoutCode = (comment: string) => `---
// src/layouts/Base.astro – ${comment}
import { WebSiteSchema, OrganizationSchema, AutoBreadcrumbSchema }
  from '@casoon/astro-structured-data/components';
---
<WebSiteSchema name="Example Blog" />
<OrganizationSchema logoUrl="/logo.png" sameAs={['https://github.com/example']} />
<AutoBreadcrumbSchema />`;

// ── Structure shared by both languages ────────────────────────────────────────────────────────
const siteWide = [
  ['WebSiteSchema', 'website', 'WebSite'],
  ['OrganizationSchema', 'organization', 'Organization'],
  ['LocalBusinessSchema', 'local-business', 'LocalBusiness'],
  ['AutoBreadcrumbSchema', 'breadcrumbs', 'BreadcrumbList'],
] as const;
const pageTypes = [
  ['ArticleSchema', 'article'],
  ['ProductSchema', 'product'],
  ['CollectionPageSchema', 'collection-page'],
  ['EventSchema', 'event'],
  ['JobPostingSchema', 'job-posting'],
  ['RecipeSchema', 'recipe'],
  ['VideoSchema', 'video'],
  ['FAQSchema', 'faq'],
  ['SoftwareAppSchema', 'software-app'],
  ['ProfilePageSchema', 'profile-page'],
  ['WebPageSchema', 'webpage'],
  ['Schema', 'schema'],
] as const;
// The pages of examples/blog-post.astro, product.astro and online-event.astro; title and text are
// their data (translated on the German page).
const previews = [
  {
    component: 'ArticleSchema',
    type: 'BlogPosting',
    doc: 'docs/components/article/',
    path: 'example.com › blog',
  },
  {
    component: 'ProductSchema',
    type: 'Product',
    doc: 'docs/components/product/',
    path: 'example.com › shop',
  },
  {
    component: 'EventSchema',
    type: 'Event',
    doc: 'docs/components/event/',
    path: 'example.com › events',
  },
] as const;
const docsPath = [
  'docs/getting-started/installation/',
  'docs/getting-started/quickstart/',
  'docs/guides/site-setups/',
  'docs/reference/components/',
] as const;

const zip = <T, U>(a: readonly T[], b: readonly U[]) => a.map((x, i): [T, U] => [x, b[i]]);

// ── Wording ───────────────────────────────────────────────────────────────────────────────────
const majors = astroMajors.join(', ').replace(/, (\d+)$/, ' and $1');
const majorsDe = astroMajors.join(', ').replace(/, (\d+)$/, ' und $1');

const en = {
  description: undefined as string | undefined,
  docsSuffix: '',
  heroTitle: 'JSON-LD for every page of an Astro site, checked in the build.',
  heroLead:
    'Google, Bing and AI assistants read schema.org data to understand what a page is: an article and its author, a product and its price, a business and its opening hours. This Astro integration writes that data as JSON-LD from typed components, one per kind of page, and stops the build when a value is invalid.',
  heroAlt:
    "Terminal: a blog post page uses ArticleSchema with title 'Hello, Astro', description, datePublished 2026-10-01, author Ada Lovelace, an image and the publisher. astro build builds the page. The generated head contains canonical, description, author, og:title, og:description, og:url, og:image, og:site_name, og:type article, article:published_time, article:modified_time and the twitter tags with summary_large_image. The JSON-LD is a BlogPosting with headline, dates, mainEntityOfPage, author, publisher and image. With datePublished changed to 01.10.2026 the build stops: '<ArticleSchema> on /blog/hello-astro/ received invalid props: Must be an ISO 8601 date (YYYY-MM-DD) or date-time, or a Date, at datePublished'. On narrow screens the meta tags are left out.",
  installLabel: 'Package manager',
  noClientJs: '0 kB client JS',
  purposeHeading: 'What structured data is for',
  purpose: [
    {
      title: 'Rich results in Google',
      body: 'Prices, stock, ratings, event dates, recipe times, job details and breadcrumbs appear in search results only when the page describes them as schema.org data. Without it, the page is a plain blue link.',
    },
    {
      title: 'Who is behind the site',
      body: 'The site name, the organisation or business, its logo, address, opening hours and profiles. Search engines use this to connect every page to one publisher and to show the right name and details.',
    },
    {
      title: 'Facts as data, not layout',
      body: 'AI search features and assistants pull answers out of pages. JSON-LD gives them author, date, price, address or salary as data, matching what the page shows, instead of leaving them to read it from the layout.',
    },
  ],
  coverageLabel: 'What a site gets',
  coverageHeading: 'One component per kind of page, from the home page to the job ad',
  coverageIntro:
    'A complete setup has two layers. Site-wide data goes into the base layout once. Each kind of page then gets the component that describes it, fed with the data the page already has: frontmatter, a content collection, a CMS.',
  siteWideHeading: 'Once, for the whole site',
  siteWide: zip(siteWide, [
    'The site name and alternate name Google shows above results, language and publisher.',
    'Who is behind the site: legal name, logo, contact points, profiles on other platforms.',
    'Address, phone, opening hours, service area and rating of a business with a location.',
    'Where a page sits in the site, shown as a trail instead of the bare URL.',
  ]),
  pageTypesHeading: 'On each page, by what it is',
  pageTypes: zip(pageTypes, [
    ['Blog post, news', 'Headline, author, dates, image'],
    ['Product page', 'Price, stock, rating, shipping, returns'],
    ['Category, list', 'The items a page lists'],
    ['Event', 'Date, venue or stream, tickets'],
    ['Job ad', 'Salary, location, remote, deadline'],
    ['Recipe', 'Times, ingredients, steps, rating'],
    ['Video', 'Thumbnail, duration, upload date'],
    ['FAQ', 'Questions and answers'],
    ['App, software', 'Platform, price, rating'],
    ['Author, team member', 'The person, their role and expertise'],
    ['About, contact, any page', 'Page type, breadcrumb, dates'],
    ['Anything else', 'Any schema.org type, as given'],
  ]),
  setupTitle: 'Set up the site once, then each kind of page',
  setupLead:
    'The site-wide components go into the base layout, the page component into the layout of that kind of page. With `generateMeta`, canonical, Open Graph and Twitter tags come from the same data.',
  setupLinks: ['Setups for blogs, shops, businesses, events and job boards', 'Quickstart'],
  layoutCode: layoutCode('once, on every page'),
  siteLabel: 'Site',
  pageLabel: 'Page',
  howLabel: 'How it works',
  howHeading: 'Props in, JSON-LD and meta tags out',
  howIntro:
    'Each component validates its props and writes a JSON-LD block. Optionally, all schemas of a page are merged into one <code>@graph</code>, and canonical, Open Graph and Twitter tags are derived from the same data. Nothing is added to the JavaScript visitors download.',
  howDiagram: 'how-it-works',
  howLinks: ['Validation rules', 'Meta tags', 'Graph mode'],
  resultsLabel: 'In search',
  resultsHeading: 'The same page, as a richer search result',
  resultsIntro:
    'Three pages from the examples, with the data their components write. This is what a search engine can show when it understands the page instead of only its text.',
  previews: zip(previews, [
    {
      title: 'Structured data for Astro sites',
      meta: ['Sep 10, 2026', 'Jane Doe', '4 min read'],
      text: 'How JSON-LD is generated from typed, validated component props.',
    },
    {
      title: 'Super Gadget – Gadget Co',
      rating: '4.5 (128 reviews)',
      meta: ['€29.99', 'In stock'],
      text: 'The best gadget ever',
    },
    {
      title: 'Astro Live Webinar',
      meta: ['Tue, Oct 20, 17:00', 'Online', 'Free'],
      text: 'Structured data in Astro, live with Q&A.',
    },
  ]),
  resultsNote:
    'Illustration with the data of three examples from the <a href="{showcase}">showcase</a>. Whether and how a rich result appears is decided by the search engine.',
  stats: [
    'Astro components, one per schema type plus generic and graph',
    'Zod schemas for content collections and forms',
    'Astro major versions supported',
    'client JavaScript added to the pages',
  ],
  checkTitle: 'Every prop is validated during the build.',
  checkLead:
    'Hand-written JSON-LD fails silently: a German date or a € sign instead of EUR raises no error, the markup is just ignored. Here every prop is validated before the page is written.',
  errorTitle: 'Wrong data stops the build',
  errorLead:
    'Each component validates its props with Zod: ISO 8601 dates, ISO 4217 currencies, absolute URLs, fields that belong together. The error names the component, the page and every field.',
  errorNote: 'Output of `examples/invalid-event.astro`, rendered by the package when this page was built.',
  errorLabel: 'Error',
  metaTitle: 'Meta tags from the same data',
  metaLead:
    'With `generateMeta`, canonical, Open Graph and Twitter tags are derived from the primary schema of the page, so title, description and image are written once.',
  metaItems: [
    'The page URL, from the schema that describes the page.',
    'Title, description, image, URL, site name and type.',
    'Published and modified time for articles.',
    'The card, with a large image when there is one.',
  ],
  zodTitle: 'The same schemas for the content',
  zodLead:
    'Every component ships its Zod schema. Used for a content collection, wrong frontmatter is reported in the file where it is written, before a page renders it.',
  zodLink: 'Zod schemas and content',
  tradeoffsTitle: 'What it does not do',
  tradeoffsLead: 'The package makes the markup correct and complete. Some things stay outside of it.',
  tradeoffs: [
    '**No guaranteed rich result.** Whether and how a result is enhanced is decided by the search engine.',
    '**No live check against Google.** The rules follow the documented required and recommended fields; the Rich Results Test stays the final word.',
    '**The generic component is not validated.** `<Schema>` outputs any schema.org object as given, for types without a dedicated component.',
    '**Graph mode and meta tags hold back streaming.** With either on, an on-demand page is sent in one piece once it has fully rendered.',
  ],
  quickstartLead:
    'Register the integration once, then put the components on the pages. The documentation covers every component, prop and option.',
  quickstartSteps: [
    'Install the package and add <code>structuredData()</code> to the integrations in <code>astro.config.mjs</code>, with <code>site</code> set.',
    'Import a component from <code>@casoon/astro-structured-data/components</code> and pass the data as props.',
    'Run <code>astro build</code>: wrong data stops the build, missing recommended fields are listed.',
  ],
  docsLabel: 'Next steps',
  docsHeading: 'Where the documentation goes from here',
  docsIntro: 'In this order, the documentation leads from the install to a fully covered site.',
  docsPath: zip(docsPath, [
    ['Installation', 'Install the package, register the integration and set the URL of the site.'],
    ['Quickstart', 'A first schema on a page, a build, and the JSON-LD it produces.'],
    ['Setups by kind of site', 'Which components go where on a blog, a shop, a local business, an event page or a job board.'],
    ['All components', 'Every component with the schema.org type it writes and its required props.'],
  ]),
  release: undefined as ((version: string, date: string) => string) | undefined,
  releaseLink: '',
  faq: [
    {
      q: 'What happens if a component gets invalid data?',
      a: 'The build fails with the component, the page and the offending field, for example a date that is not ISO 8601 or a currency that is not an ISO 4217 code. The markup never reaches production silently wrong.',
    },
    {
      q: 'Does this add any JavaScript to the pages visitors load?',
      a: 'No. Every component runs at build time (or on the server in SSR) and only writes a JSON-LD script tag and meta tags into the HTML.',
    },
    {
      q: 'What if a field Google recommends but does not require is missing?',
      a: 'The build still succeeds. After astro build, the integration lists each missing recommended field once per type, so it can be added where it makes sense.',
    },
    {
      q: 'Can several schemas on one page be combined into a single JSON-LD block?',
      a: 'Yes. With useGraph set, all schemas of a page are merged into one @graph block wherever the SchemaGraph component is placed, instead of one script tag per component.',
    },
    {
      q: 'Which Astro and Node versions are supported?',
      a: `Astro ${majors}; the Node minimum follows the Astro version. The compatibility table in the README lists which package version matches which Astro range.`,
    },
  ],
};

export type StartPageText = typeof en;

const de: StartPageText = {
  description:
    'Astro-Integration, die geprüftes JSON-LD (schema.org) aus typisierten Komponenten erzeugt, eine je Seitenart, mit Meta-Tags aus denselben Daten.',
  docsSuffix: ' (englisch)',
  heroTitle: 'JSON-LD für jede Seite einer Astro-Website, geprüft beim Build.',
  heroLead:
    'Google, Bing und KI-Assistenten lesen schema.org-Daten, um zu verstehen, was eine Seite ist: ein Artikel und sein Autor, ein Produkt und sein Preis, ein Betrieb und seine Öffnungszeiten. Diese Astro-Integration schreibt diese Daten als JSON-LD aus typisierten Komponenten, eine je Seitenart, und bricht den Build ab, wenn ein Wert ungültig ist.',
  heroAlt:
    "Terminal: Eine Blogartikel-Seite nutzt ArticleSchema mit dem Titel 'Hello, Astro', Beschreibung, datePublished 2026-10-01, authorName Ada Lovelace, einem Bild und dem Herausgeber. astro build baut die Seite. Der erzeugte Head enthält canonical, description, author, og:title, og:description, og:url, og:image, og:site_name, og:type article, article:published_time, article:modified_time und die Twitter-Tags mit summary_large_image. Das JSON-LD ist ein BlogPosting mit headline, Datumsangaben, mainEntityOfPage, author, publisher und image. Mit datePublished 01.10.2026 bricht der Build ab: '<ArticleSchema> on /blog/hello-astro/ received invalid props: Must be an ISO 8601 date (YYYY-MM-DD) or date-time, or a Date, at datePublished'. Auf schmalen Bildschirmen fehlen die Meta-Tags.",
  installLabel: 'Paketmanager',
  noClientJs: '0 kB Client-JS',
  purposeHeading: 'Wofür strukturierte Daten da sind',
  purpose: [
    {
      title: 'Erweiterte Suchergebnisse bei Google',
      body: 'Preise, Verfügbarkeit, Bewertungen, Veranstaltungstermine, Zubereitungszeiten, Stellendetails und Navigationspfade erscheinen in Suchergebnissen nur, wenn die Seite sie als schema.org-Daten beschreibt. Ohne sie bleibt die Seite ein einfacher blauer Link.',
    },
    {
      title: 'Wer hinter der Website steht',
      body: 'Name der Website, Organisation oder Betrieb, Logo, Adresse, Öffnungszeiten und Profile. Suchmaschinen ordnen damit jede Seite einem Herausgeber zu und zeigen den richtigen Namen und die richtigen Angaben.',
    },
    {
      title: 'Fakten als Daten statt aus dem Layout',
      body: 'KI-Suchfunktionen und Assistenten ziehen Antworten aus Seiten. JSON-LD liefert ihnen Autor, Datum, Preis, Adresse oder Gehalt als Daten, passend zu dem, was die Seite zeigt, statt sie aus dem Layout lesen zu lassen.',
    },
  ],
  coverageLabel: 'Was eine Website bekommt',
  coverageHeading: 'Eine Komponente je Seitenart, von der Startseite bis zur Stellenanzeige',
  coverageIntro:
    'Ein vollständiges Setup hat zwei Ebenen. Die websiteweiten Daten stehen einmal im Basis-Layout. Jede Seitenart bekommt dann die Komponente, die sie beschreibt, gefüllt mit den Daten, die die Seite ohnehin hat: Frontmatter, eine Content Collection, ein CMS.',
  siteWideHeading: 'Einmal, für die ganze Website',
  siteWide: zip(siteWide, [
    'Name und Alternativname der Website, die Google über den Ergebnissen zeigt, Sprache und Herausgeber.',
    'Wer hinter der Website steht: offizieller Name, Logo, Kontaktstellen, Profile auf anderen Plattformen.',
    'Adresse, Telefon, Öffnungszeiten, Einzugsgebiet und Bewertung eines Betriebs mit Standort.',
    'Wo eine Seite in der Website liegt, als Pfad statt der bloßen URL angezeigt.',
  ]),
  pageTypesHeading: 'Auf jeder Seite, je nach Seitenart',
  pageTypes: zip(pageTypes, [
    ['Blogartikel, News', 'Überschrift, Autor, Datum, Bild'],
    ['Produktseite', 'Preis, Bestand, Bewertung, Versand, Rückgabe'],
    ['Kategorie, Liste', 'Die Einträge, die eine Seite auflistet'],
    ['Veranstaltung', 'Datum, Ort oder Stream, Tickets'],
    ['Stellenanzeige', 'Gehalt, Ort, Remote, Bewerbungsfrist'],
    ['Rezept', 'Zeiten, Zutaten, Schritte, Bewertung'],
    ['Video', 'Vorschaubild, Dauer, Upload-Datum'],
    ['FAQ', 'Fragen und Antworten'],
    ['App, Software', 'Plattform, Preis, Bewertung'],
    ['Autor, Teammitglied', 'Die Person, ihre Rolle und Fachgebiete'],
    ['Über uns, Kontakt, jede Seite', 'Seitentyp, Navigationspfad, Datum'],
    ['Alles andere', 'Jeder schema.org-Typ, wie übergeben'],
  ]),
  setupTitle: 'Einmal die Website einrichten, dann jede Seitenart',
  setupLead:
    'Die websiteweiten Komponenten kommen ins Basis-Layout, die Seitenkomponente in das Layout der jeweiligen Seitenart. Mit `generateMeta` entstehen Canonical-, Open-Graph- und Twitter-Tags aus denselben Daten.',
  setupLinks: ['Setups für Blogs, Shops, Betriebe, Events und Jobbörsen', 'Quickstart'],
  layoutCode: layoutCode('einmal, auf jeder Seite'),
  siteLabel: 'Website',
  pageLabel: 'Seite',
  howLabel: 'So funktioniert es',
  howHeading: 'Aus Props werden JSON-LD und Meta-Tags',
  howIntro:
    'Jede Komponente prüft ihre Props und schreibt einen JSON-LD-Block. Optional werden alle Schemas einer Seite zu einem <code>@graph</code> zusammengeführt, und Canonical-, Open-Graph- und Twitter-Tags entstehen aus denselben Daten. Das JavaScript, das Besucher laden, bleibt unverändert.',
  howDiagram: 'how-it-works-de',
  howLinks: ['Validierungsregeln', 'Meta-Tags', 'Graph-Modus'],
  resultsLabel: 'In der Suche',
  resultsHeading: 'Dieselbe Seite als erweitertes Suchergebnis',
  resultsIntro:
    'Drei Seiten aus den Beispielen, mit den Daten, die ihre Komponenten schreiben. So kann eine Suchmaschine sie zeigen, wenn sie die Seite versteht und nicht nur ihren Text.',
  previews: zip(previews, [
    {
      title: 'Strukturierte Daten für Astro-Websites',
      meta: ['10.09.2026', 'Jane Doe', '4 Min. Lesezeit'],
      text: 'Wie JSON-LD aus typisierten, geprüften Komponenten-Props entsteht.',
    },
    {
      title: 'Super Gadget – Gadget Co',
      rating: '4,5 (128 Rezensionen)',
      meta: ['29,99 €', 'Auf Lager'],
      text: 'Das beste Gadget überhaupt',
    },
    {
      title: 'Astro Live-Webinar',
      meta: ['Di., 20. Okt., 17:00', 'Online', 'Kostenlos'],
      text: 'Strukturierte Daten in Astro, live mit Fragerunde.',
    },
  ]),
  resultsNote:
    'Illustration mit den Daten von drei <a href="{showcase}">Beispielen</a>, Titel und Text übersetzt. Ob und wie ein erweitertes Ergebnis erscheint, entscheidet die Suchmaschine.',
  stats: [
    'Astro-Komponenten, eine je Schema-Typ plus generisch und Graph',
    'Zod-Schemas für Content Collections und Formulare',
    'unterstützte Astro-Hauptversionen',
    'zusätzliches Client-JavaScript auf den Seiten',
  ],
  checkTitle: 'Jede Prop wird beim Build geprüft.',
  checkLead:
    'Handgeschriebenes JSON-LD scheitert still: Ein deutsches Datum oder ein €-Zeichen statt EUR löst keinen Fehler aus, das Markup wird einfach ignoriert. Hier wird jede Prop geprüft, bevor die Seite geschrieben wird.',
  errorTitle: 'Falsche Daten stoppen den Build',
  errorLead:
    'Jede Komponente prüft ihre Props mit Zod: Datumsangaben nach ISO 8601, Währungen nach ISO 4217, absolute URLs, Felder, die zusammengehören. Die Fehlermeldung nennt Komponente, Seite und jedes Feld.',
  errorNote: 'Ausgabe von `examples/invalid-event.astro`, vom Paket beim Bau dieser Seite erzeugt.',
  errorLabel: 'Fehler',
  metaTitle: 'Meta-Tags aus denselben Daten',
  metaLead:
    'Mit `generateMeta` entstehen Canonical-, Open-Graph- und Twitter-Tags aus dem Hauptschema der Seite. Titel, Beschreibung und Bild stehen nur an einer Stelle.',
  metaItems: [
    'Die URL der Seite, aus dem Schema, das die Seite beschreibt.',
    'Titel, Beschreibung, Bild, URL, Name der Website und Typ.',
    'Veröffentlichungs- und Änderungsdatum bei Artikeln.',
    'Die Card, mit großem Bild, wenn es eines gibt.',
  ],
  zodTitle: 'Dieselben Schemas für die Inhalte',
  zodLead:
    'Jede Komponente bringt ihr Zod-Schema mit. Als Schema einer Content Collection gesetzt, wird falsches Frontmatter in der Datei gemeldet, in der es steht, bevor eine Seite es rendert.',
  zodLink: 'Zod-Schemas und Inhalte',
  tradeoffsTitle: 'Was es nicht tut',
  tradeoffsLead: 'Das Paket macht das Markup korrekt und vollständig. Einiges bleibt außerhalb.',
  tradeoffs: [
    '**Kein garantiertes Rich Result.** Ob und wie ein Ergebnis erweitert wird, entscheidet die Suchmaschine.',
    '**Keine Live-Prüfung bei Google.** Die Regeln folgen den dokumentierten Pflicht- und empfohlenen Feldern; das letzte Wort hat der Test für Rich-Suchergebnisse.',
    '**Die generische Komponente wird nicht geprüft.** `<Schema>` gibt jedes schema.org-Objekt so aus, wie es übergeben wird, für Typen ohne eigene Komponente.',
    '**Graph-Modus und Meta-Tags halten Streaming zurück.** Ist eines davon aktiv, wird eine On-Demand-Seite erst vollständig gerendert und dann in einem Stück gesendet.',
  ],
  quickstartLead:
    'Die Integration einmal registrieren, dann die Komponenten auf die Seiten setzen. Die Dokumentation (englisch) beschreibt jede Komponente, Prop und Option.',
  quickstartSteps: [
    'Paket installieren und <code>structuredData()</code> in <code>astro.config.mjs</code> unter den Integrationen eintragen, mit gesetztem <code>site</code>.',
    'Eine Komponente aus <code>@casoon/astro-structured-data/components</code> importieren und die Daten als Props übergeben.',
    '<code>astro build</code> ausführen: Falsche Daten stoppen den Build, fehlende empfohlene Felder werden aufgelistet.',
  ],
  docsLabel: 'Nächste Schritte',
  docsHeading: 'Der Weg durch die Dokumentation',
  docsIntro:
    'Die Dokumentation ist englisch. In dieser Reihenfolge führt sie von der Installation zur vollständig ausgezeichneten Website.',
  docsPath: zip(docsPath, [
    ['Installation', 'Paket installieren, Integration registrieren und die URL der Website setzen.'],
    ['Quickstart', 'Ein erstes Schema auf einer Seite, ein Build und das JSON-LD, das dabei entsteht.'],
    ['Setups je Art von Website', 'Welche Komponenten wohin gehören, bei Blog, Shop, lokalem Betrieb, Veranstaltung oder Jobbörse.'],
    ['Alle Komponenten', 'Jede Komponente mit dem schema.org-Typ, den sie schreibt, und ihren Pflicht-Props.'],
  ]),
  // The changelog is English: the German page names the release and links to it.
  release: (version, date) =>
    `Aktuelle Version: ${version} vom ${date.split('-').reverse().join('.')}.`,
  releaseLink: 'Alle Änderungen (englisch)',
  faq: [
    {
      q: 'Was passiert, wenn eine Komponente ungültige Daten bekommt?',
      a: 'Der Build bricht ab und nennt Komponente, Seite und das fehlerhafte Feld, zum Beispiel ein Datum, das nicht ISO 8601 entspricht, oder eine Währung, die kein ISO-4217-Code ist. Falsches Markup geht so nicht unbemerkt online.',
    },
    {
      q: 'Fügt das Paket den Seiten JavaScript hinzu?',
      a: 'Nein. Jede Komponente läuft beim Build (oder bei SSR auf dem Server) und schreibt nur ein JSON-LD-Script-Tag und Meta-Tags ins HTML.',
    },
    {
      q: 'Was, wenn ein von Google empfohlenes, aber nicht verpflichtendes Feld fehlt?',
      a: 'Der Build läuft trotzdem durch. Nach astro build listet die Integration jedes fehlende empfohlene Feld einmal je Typ auf, damit es dort ergänzt werden kann, wo es sinnvoll ist.',
    },
    {
      q: 'Lassen sich mehrere Schemas einer Seite zu einem JSON-LD-Block zusammenfassen?',
      a: 'Ja. Mit useGraph werden alle Schemas einer Seite dort, wo die Komponente SchemaGraph steht, zu einem @graph-Block zusammengeführt, statt eines Script-Tags je Komponente.',
    },
    {
      q: 'Welche Astro- und Node-Versionen werden unterstützt?',
      a: `Astro ${majorsDe}; das Node-Minimum richtet sich nach der Astro-Version. Die Kompatibilitätstabelle im README zeigt, welche Paketversion zu welchem Astro-Bereich passt.`,
    },
  ],
};

export const text: Record<Lang, StartPageText> = { en, de };
