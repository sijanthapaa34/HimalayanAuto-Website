'use client';

// About page: dark hero, editorial body copy with showroom photo and static
// stat blocks, plus a showroom info / contact card.

import { Clock, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { SiteContentMap } from '@/lib/types';
import { useApp } from '@/components/providers/AppProvider';
import { SafeImage } from '@/components/SafeImage';
import { Button } from '@/components/ui/button';

const STATS: { value: string; label: string }[] = [
  { value: '7+', label: 'models in the CFMoto Nepal lineup' },
  { value: '100%', label: 'genuine parts & warranty' },
  { value: 'Certified', label: 'factory-trained technicians' },
];

export function AboutPage({ content }: { content: SiteContentMap }) {
  const { navigate } = useApp();
  const paragraphs = (content.about_text ?? '')
    .split('\n\n')
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <>
      {/* Hero */}
      <section className="bg-ink py-16 text-white md:py-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-brand">About us</p>
          <h1 className="mt-3 max-w-3xl font-serif text-3xl font-bold md:text-5xl">{content.about_title}</h1>
          <div className="mt-5 h-0.5 w-12 rounded-full bg-accent-brand" aria-hidden />
        </div>
      </section>

      {/* Body */}
      <section className="py-14 md:py-20">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 md:grid-cols-2 md:px-6">
          <div>
            {paragraphs.map((p, i) =>
              i === 0 ? (
                <p key={i} className="font-serif text-lg leading-relaxed text-ink">
                  {p}
                </p>
              ) : (
                <p key={i} className="mt-4 text-[15px] leading-relaxed text-[#3a4045]">
                  {p}
                </p>
              ),
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                onClick={() => navigate({ page: 'motorcycles' })}
                className="min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
              >
                Explore the lineup
              </Button>
              <Button variant="outline" onClick={() => navigate({ page: 'contact' })} className="min-h-11">
                Send us a message
              </Button>
            </div>
          </div>

          <div>
            <SafeImage
              src="/images/showroom.png"
              alt="Inside the Himalayan Auto Nexus showroom"
              className="aspect-[4/3] w-full rounded-lg border border-line object-cover"
            />
            <div className="mt-4 grid grid-cols-3 gap-3">
              {STATS.map((s) => (
                <div key={s.value} className="rounded-lg bg-mist p-4 text-center">
                  <p className="font-mono text-xl font-bold text-ink md:text-2xl">{s.value}</p>
                  <p className="mt-1 text-xs leading-snug text-[#6f7578]">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Showroom info card */}
      <section className="pb-14 md:pb-20">
        <div className="mx-auto w-full max-w-7xl px-4 md:px-6">
          <div className="rounded-lg border border-line bg-mist p-6 md:p-8">
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <h2 className="font-serif text-xl font-semibold text-ink">Visit our showroom</h2>
                <ul className="mt-4 space-y-3 text-sm text-[#3a4045]">
                  <li className="flex gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                    <span>{content.showroom_address}</span>
                  </li>
                  <li className="flex gap-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                    <span>{content.showroom_hours}</span>
                  </li>
                  <li className="flex gap-3">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-deep" aria-hidden />
                    <a
                      href={`tel:${(content.showroom_phone ?? '').replace(/\s+/g, '')}`}
                      className="transition-colors hover:text-ink hover:underline"
                    >
                      {content.showroom_phone}
                    </a>
                  </li>
                </ul>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button asChild className="min-h-11 bg-[#46875c] text-white hover:bg-[#38704c]">
                    <a
                      href={`https://wa.me/${(content.showroom_whatsapp ?? '').replace(/[^\d]/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp us
                    </a>
                  </Button>
                  <Button asChild variant="outline" className="min-h-11">
                    <a href={content.showroom_map_url} target="_blank" rel="noreferrer">
                      Get directions
                    </a>
                  </Button>
                </div>
              </div>
              <div className="flex flex-col justify-center gap-3 rounded-lg border border-line bg-white p-6">
                <h3 className="font-serif text-lg font-semibold text-ink">Ready to see one in person?</h3>
                <p className="text-sm text-[#3a4045]">
                  Book a free test ride and our team will have a bike fuelled and waiting at Buddha Chowk.
                </p>
                <div>
                  <Button
                    onClick={() => navigate({ page: 'test-ride' })}
                    className="mt-2 min-h-11 bg-accent-brand px-5 text-white hover:bg-accent-deep"
                  >
                    Book a test ride
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
