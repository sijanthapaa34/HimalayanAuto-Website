'use client';

// After Sales — ownership hub on the KTM dark theme, laid out like the big
// motorcycle-brand after-sales pages: dark hero, a uniform "Know More" photo
// tile grid (3-across on desktop), warranty band, a Support FAQ (category rail
// + accordion) and quick actions above the service booking desk. Every title,
// text, image and link comes from the dashboard-managed site content map
// (aftersales_* keys); an empty slot hides its element — nothing is hardcoded.

import { useState } from 'react';
import {
  ChevronRight,
  Clock,
  Hammer,
  Map,
  MapPin,
  MessageCircle,
  MousePointerClick,
  Navigation,
  Phone,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { SiteContentMap, WebsitePage } from '@/lib/types';
import { SafeImage } from '@/components/SafeImage';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { useApp } from '@/components/providers/AppProvider';
import { InquiryForm } from '@/components/website/InquiryForm';
import { cn } from '@/lib/utils';

// ─── Tile link resolution ─────────────────────────────────────────────
// Staff-facing link values: an internal page name ("models", "parts", …),
// an in-page anchor ("#service-booking") or a full https URL.

const PAGE_LINKS: Record<string, WebsitePage> = {
  home: 'home',
  models: 'motorcycles',
  motorcycles: 'motorcycles',
  accessories: 'accessories',
  parts: 'parts',
  'spare-parts': 'parts',
  'after-sales': 'after-sales',
  'owners-manual': 'owners-manual',
  manual: 'owners-manual',
  'test-ride': 'test-ride',
  contact: 'contact',
  about: 'about',
};

type TileLink =
  | { kind: 'page'; page: WebsitePage }
  | { kind: 'url'; href: string }
  | { kind: 'anchor'; id: string };

function resolveLink(raw: string | undefined): TileLink | null {
  const value = (raw ?? '').trim();
  if (!value) return null;
  if (value.startsWith('#')) return { kind: 'anchor', id: value.slice(1) };
  if (/^https?:\/\//i.test(value)) return { kind: 'url', href: value };
  const page = PAGE_LINKS[value.toLowerCase()];
  if (page) return { kind: 'page', page };
  return null;
}

const scrollToAnchor = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

// ─── Know-More tile ───────────────────────────────────────────────────

const TILE_PLACEHOLDER_ICONS = [Wrench, ShieldCheck, Hammer, Navigation] as const;

interface TileData {
  title: string;
  text: string;
  image: string;
  link: string;
}

const KNOW_MORE_CLASSES =
  'min-h-11 rounded-none border-white/30 bg-transparent px-7 font-mono text-xs font-bold uppercase tracking-[0.22em] text-white transition-all duration-300 hover:border-accent-brand hover:bg-transparent hover:text-accent-brand';

function KnowMoreButton({ link }: { link: TileLink }) {
  const { navigate } = useApp();

  if (link.kind === 'url') {
    return (
      <Button asChild variant="outline" className={KNOW_MORE_CLASSES}>
        <a href={link.href} target="_blank" rel="noreferrer">
          Know more <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        </a>
      </Button>
    );
  }

  const onClick = () => {
    if (link.kind === 'page') navigate({ page: link.page });
    else scrollToAnchor(link.id);
  };

  return (
    <Button variant="outline" onClick={onClick} className={KNOW_MORE_CLASSES}>
      Know more <ChevronRight className="h-3.5 w-3.5" aria-hidden />
    </Button>
  );
}

function ServiceTile({ tile, index }: { tile: TileData; index: number }) {
  const link = resolveLink(tile.link);
  const PlaceholderIcon = TILE_PLACEHOLDER_ICONS[index % TILE_PLACEHOLDER_ICONS.length];

  return (
    <figure className="group relative flex h-full flex-col overflow-hidden bg-ink outline-none transition-colors duration-300 focus-within:bg-white/[0.04] hover:bg-white/[0.04]">
      <div className="relative overflow-hidden">
        {tile.image ? (
          <SafeImage
            src={tile.image}
            alt={tile.title}
            className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <div
            className="flex aspect-[4/3] w-full items-center justify-center bg-white/[0.04] transition-colors duration-300 group-hover:bg-white/[0.07]"
            aria-hidden
          >
            <PlaceholderIcon
              className="h-10 w-10 text-white/20 transition-all duration-500 group-hover:scale-110 group-hover:text-accent-brand/70"
              strokeWidth={1.25}
            />
          </div>
        )}
        {/* Hover wash — dark gradient rising from the bottom of the photo */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          aria-hidden
        />
        {/* Accent sweep — hairline bar racing across the photo edge */}
        <div
          className="absolute bottom-0 left-0 h-[3px] w-0 bg-accent-brand transition-[width] duration-500 ease-out group-hover:w-full"
          aria-hidden
        />
      </div>
      <figcaption className="flex flex-1 flex-col items-center px-5 py-7 text-center transition-colors duration-300 md:px-6 md:py-8">
        <h3 className="font-mono text-sm font-bold uppercase leading-snug tracking-[0.2em] text-white transition-colors duration-300 group-hover:text-accent-brand md:text-[15px]">
          {tile.title}
        </h3>
        {tile.text ? (
          <p className="mt-3 text-xs leading-relaxed text-white/55 transition-colors duration-300 group-hover:text-white/80 md:text-[13px]">
            {tile.text}
          </p>
        ) : null}
        {link ? (
          <div className="mt-auto flex flex-1 items-end pt-5">
            <KnowMoreButton link={link} />
          </div>
        ) : null}
      </figcaption>
    </figure>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────

interface FaqEntry {
  category: string;
  question: string;
  answer: string;
}

export function AfterSalesPage({ content }: { content: SiteContentMap }) {
  const { navigate } = useApp();
  const [activeFaqCat, setActiveFaqCat] = useState<string | null>(null);

  const kicker = content.aftersales_kicker;
  const title = content.aftersales_title;
  const intro = content.aftersales_text;
  const image = content.aftersales_image;
  const warrantyTitle = content.aftersales_warranty_title;
  const warrantyText = content.aftersales_warranty_text;
  const supportTitle = content.aftersales_support_title || 'Support';
  const supportText = content.aftersales_support_text;
  const bookingTitle = content.aftersales_booking_title;
  const bookingText = content.aftersales_booking_text;
  const hours = content.workshop_hours || content.showroom_hours;
  const phone = content.showroom_phone ?? '';
  const whatsapp = content.showroom_whatsapp ?? '';
  const address = content.showroom_address;
  const mapUrl = content.showroom_map_url;

  // Photo tiles in one uniform grid — every row carries the same number of
  // columns. Tiles with an empty title drop out; the rest flow in slot order.
  const tiles: TileData[] = Array.from({ length: 10 }, (_, i) => ({
    title: (content[`aftersales_service${i + 1}_title`] ?? '').trim(),
    text: (content[`aftersales_service${i + 1}_text`] ?? '').trim(),
    image: (content[`aftersales_service${i + 1}_image`] ?? '').trim(),
    link: (content[`aftersales_service${i + 1}_link`] ?? '').trim(),
  })).filter((t) => t.title);

  // Support FAQ — grouped by the free-text category the staff typed.
  const faqs: FaqEntry[] = Array.from({ length: 12 }, (_, i) => ({
    category: (content[`aftersales_faq${i + 1}_category`] ?? '').trim(),
    question: (content[`aftersales_faq${i + 1}_question`] ?? '').trim(),
    answer: (content[`aftersales_faq${i + 1}_answer`] ?? '').trim(),
  })).filter((f) => f.category && f.question && f.answer);

  const faqCategories = Array.from(new Set(faqs.map((f) => f.category)));
  const currentFaqCat =
    activeFaqCat && faqCategories.includes(activeFaqCat) ? activeFaqCat : (faqCategories[0] ?? null);
  const visibleFaqs = faqs.filter((f) => f.category === currentFaqCat);

  const waText = encodeURIComponent(
    'Hello Himalayan Auto Nexus, I would like to book a service for my CFMoto.',
  );
  const waHref = `https://wa.me/${whatsapp.replace(/[^\d]/g, '')}?text=${waText}`;
  const telHref = `tel:${phone.replace(/\s+/g, '')}`;

  const scrollToBooking = () => scrollToAnchor('service-booking');

  return (
    <article>
      {/* ── Dark hero ─────────────────────────────────────────────────── */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 pb-12 pt-12 md:px-6 md:pb-16 md:pt-16 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-14">
          <div>
            {kicker ? (
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">
                {kicker}
              </p>
            ) : null}
            {title ? (
              <h1 className="mt-4 font-mono text-4xl font-bold uppercase leading-[0.95] tracking-tight break-words sm:text-5xl xl:text-6xl">
                {title}
              </h1>
            ) : null}
            {intro ? (
              <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-white/70">{intro}</p>
            ) : null}
            <div className="mt-9 flex flex-wrap gap-3">
              <Button
                onClick={scrollToBooking}
                className="min-h-12 rounded-none bg-accent-brand px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white hover:bg-accent-deep"
              >
                Book a service
              </Button>
              {whatsapp ? (
                <Button
                  asChild
                  variant="outline"
                  className="min-h-12 rounded-none border-white/25 bg-transparent px-8 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white hover:border-accent-brand hover:bg-transparent hover:text-accent-brand"
                >
                  <a href={waHref} target="_blank" rel="noreferrer">
                    <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
          {image ? (
            <SafeImage
              src={image}
              alt="Our workshop at Buddha Chowk"
              className="h-60 w-full rounded-lg border border-white/10 object-cover lg:h-80"
            />
          ) : null}
        </div>
      </section>

      {/* ── Know-More photo tiles — uniform 3-across grid ─────────────── */}
      {tiles.length > 0 ? (
        <section aria-label="After sales highlights" className="bg-ink text-white">
          <div className="mx-auto w-full max-w-7xl">
            <div className="grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
              {tiles.map((tile, i) => (
                <ServiceTile key={tile.title} tile={tile} index={i} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Warranty band ─────────────────────────────────────────────── */}
      {warrantyTitle || warrantyText ? (
        <section className="bg-accent-brand text-white">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-12 md:flex-row md:items-center md:justify-between md:gap-10 md:px-6 md:py-14">
            {warrantyTitle ? (
              <h2 className="max-w-md font-mono text-2xl font-bold uppercase leading-tight tracking-tight md:text-3xl">
                {warrantyTitle}
              </h2>
            ) : null}
            {warrantyText ? (
              <p className="max-w-2xl text-sm leading-relaxed text-white/85 md:text-[15px]">
                {warrantyText}
              </p>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ── Support — category rail + FAQ accordion ───────────────────── */}
      {faqs.length > 0 ? (
        <>
          <section className="bg-ink py-12 text-white md:py-16">
            <div className="mx-auto w-full max-w-7xl px-4 text-center md:px-6">
              <h2 className="font-mono text-3xl font-bold uppercase tracking-tight md:text-4xl">
                {supportTitle}
              </h2>
              {supportText ? (
                <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/60">
                  {supportText}
                </p>
              ) : null}
            </div>
          </section>

          <section aria-label="Support questions" className="bg-white pb-16 md:pb-24">
            <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 pt-12 md:px-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-0 lg:pt-16">
              {/* Categories — chips on mobile, rail on desktop */}
              <div className="lg:border-r lg:border-line lg:pr-12">
                <div className="hidden lg:block">
                  <h3 className="font-serif text-2xl font-bold text-ink">Categories</h3>
                  <p className="mt-1.5 text-sm text-[#6f7578]">Pick a category</p>
                </div>
                <ul className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] lg:mt-7 lg:flex-col lg:gap-0 lg:overflow-visible lg:pb-0 [&::-webkit-scrollbar]:hidden">
                  {faqCategories.map((c) => {
                    const isActive = c === currentFaqCat;
                    return (
                      <li key={c} className="shrink-0 lg:w-full lg:border-b lg:border-line">
                        <button
                          type="button"
                          onClick={() => setActiveFaqCat(c)}
                          aria-pressed={isActive}
                          className={cn(
                            'group flex min-h-11 items-center justify-between gap-3 rounded-full border px-4 font-mono text-xs uppercase tracking-[0.18em] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent-brand',
                            'lg:min-h-0 lg:w-full lg:rounded-none lg:border-0 lg:px-0 lg:py-4 lg:tracking-[0.12em]',
                            isActive
                              ? 'border-accent-brand bg-accent-brand text-white lg:bg-transparent lg:font-semibold lg:normal-case lg:tracking-normal lg:text-accent-deep'
                              : 'border-line bg-white text-[#334650] hover:border-[#b9c2c6] lg:hover:text-accent-deep',
                          )}
                        >
                          {c}
                          <ChevronRight
                            className={cn(
                              'hidden h-4 w-4 transition-all lg:block',
                              isActive
                                ? 'translate-x-0.5 text-accent-deep'
                                : 'text-transparent group-hover:translate-x-0.5 group-hover:text-accent-deep',
                            )}
                            aria-hidden
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Questions — first one open, per the reference layout */}
              <div className="lg:pl-12">
                <Accordion
                  key={currentFaqCat}
                  type="single"
                  collapsible
                  defaultValue={visibleFaqs[0]?.question}
                  className="border-t border-line"
                >
                  {visibleFaqs.map((f) => (
                    <AccordionItem key={f.question} value={f.question} className="border-b border-line">
                      <AccordionTrigger className="py-5 text-left font-serif text-lg font-semibold text-ink hover:no-underline md:text-xl">
                        {f.question}
                      </AccordionTrigger>
                      <AccordionContent className="pb-6 text-sm leading-relaxed text-[#3a4045] md:text-[15px]">
                        {f.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </div>
          </section>
        </>
      ) : null}

      {/* ── Quick actions ─────────────────────────────────────────────── */}
      <section aria-label="Quick actions" className="bg-ink text-white">
        <div className="mx-auto grid w-full max-w-7xl gap-px border-y border-white/10 bg-white/10 md:grid-cols-2">
          <button
            type="button"
            onClick={() => navigate({ page: 'test-ride' })}
            className="group flex flex-col items-center gap-6 bg-ink px-6 py-14 outline-none transition-colors hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-brand md:py-16"
          >
            <MousePointerClick
              className="h-10 w-10 text-white/50 transition-colors group-hover:text-accent-brand"
              strokeWidth={1.25}
              aria-hidden
            />
            <span className="flex items-center gap-2 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white/80 transition-colors group-hover:text-white">
              Book a test ride <ChevronRight className="h-4 w-4 text-accent-brand" aria-hidden />
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'contact' })}
            className="group flex flex-col items-center gap-6 bg-ink px-6 py-14 outline-none transition-colors hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-brand md:py-16"
          >
            <Map
              className="h-10 w-10 text-white/50 transition-colors group-hover:text-accent-brand"
              strokeWidth={1.25}
              aria-hidden
            />
            <span className="flex items-center gap-2 font-mono text-sm font-bold uppercase tracking-[0.25em] text-white/80 transition-colors group-hover:text-white">
              Find a store <ChevronRight className="h-4 w-4 text-accent-brand" aria-hidden />
            </span>
          </button>
        </div>
      </section>

      {/* ── Workshop info + service booking ───────────────────────────── */}
      <section id="service-booking" className="scroll-mt-16 bg-mist py-14 md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-accent-brand">
                Workshop
              </p>
              {bookingTitle ? (
                <h2 className="mt-3 font-serif text-3xl font-bold text-ink md:text-4xl">
                  {bookingTitle}
                </h2>
              ) : null}
              {bookingText ? (
                <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-[#3a4045]">
                  {bookingText}
                </p>
              ) : null}

              <ul className="mt-8 space-y-4 text-sm text-ink">
                {hours ? (
                  <li className="flex gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                    <span>{hours}</span>
                  </li>
                ) : null}
                {phone ? (
                  <li className="flex gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                    <a href={telHref} className="font-mono transition-colors hover:text-accent-deep">
                      {phone}
                    </a>
                  </li>
                ) : null}
                {whatsapp ? (
                  <li className="flex gap-2.5">
                    <MessageCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand"
                      aria-hidden
                    />
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-accent-deep"
                    >
                      WhatsApp the workshop
                    </a>
                  </li>
                ) : null}
                {address ? (
                  <li className="flex gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand" aria-hidden />
                    <span>{address}</span>
                  </li>
                ) : null}
                {mapUrl ? (
                  <li className="flex gap-2.5">
                    <Navigation
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-brand"
                      aria-hidden
                    />
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-accent-deep"
                    >
                      Get directions
                    </a>
                  </li>
                ) : null}
              </ul>
            </div>

            <div className="rounded-lg border border-line bg-white p-6 md:p-8">
              <InquiryForm
                type="GENERAL"
                refSlug="service-booking"
                refLabel="Service booking"
                submitLabel="Request booking"
              />
            </div>
          </div>
        </div>
      </section>
    </article>
  );
}
