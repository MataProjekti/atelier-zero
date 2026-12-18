'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Mail, MapPin, Clock } from 'lucide-react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { MaskReveal, Reveal } from '@/components/motion/Reveal';
import { useToast } from '@/components/providers/ToastProvider';

const TOPICS = ['A private commission', 'An architect or interior project', 'An existing order', 'Press or collaboration'] as const;

const CHANNELS = [
  {
    label: 'General studio',
    value: 'studio@atelierzero.studio',
    href: 'mailto:studio@atelierzero.studio',
    note: 'Every object, finish and order question.',
  },
  {
    label: 'Architects & designers',
    value: 'Open the B2B studio',
    href: '/b2b',
    note: 'Trade pricing, project lists and bespoke requests.',
    internal: true,
  },
  {
    label: 'Visit the atelier',
    value: 'Rua da Boavista, Lisbon',
    href: 'https://maps.google.com/?q=Rua+da+Boavista+Lisbon',
    note: 'By appointment, Monday to Friday.',
    external: true,
  },
];

export default function ContactPage() {
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(TOPICS[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !message.trim()) {
      setError('Add your name and a short message so the studio can reply.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);
    const subject = encodeURIComponent(`${topic} — ${name.trim()}`);
    const body = encodeURIComponent(`${message.trim()}\n\n—\n${name.trim()}\n${email.trim()}`);
    window.location.href = `mailto:studio@atelierzero.studio?subject=${subject}&body=${body}`;
    notify('Opening your email app with the message ready to send.', 'info');
  };

  return (
    <>
      <section className="relative overflow-hidden bg-paper pb-16 pt-[calc(var(--nav-height)+3rem)] md:pb-24 md:pt-[calc(var(--nav-height)+5rem)]">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-70"
          style={{ background: 'radial-gradient(70% 60% at 82% 0%, #fbfaf7 0%, transparent 62%)' }}
        />
        <div className="container-x">
          <nav className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40" aria-label="Breadcrumb">
            <Link href="/" className="transition hover:text-graphite">Home</Link>
            <span>/</span>
            <span className="text-graphite">Contact</span>
          </nav>

          <div className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="eyebrow">Contact</p>
              <h1 className="mt-7 text-[clamp(3rem,8.4vw,8.4rem)] font-medium leading-[0.83] tracking-[-0.058em]">
                <MaskReveal
                  lines={[
                    'Begin a',
                    <span key="line-2" className="serif font-normal italic">conversation.</span>,
                  ]}
                />
              </h1>
            </div>
            <Reveal delay={0.12} className="lg:col-span-4">
              <p className="text-[15px] leading-relaxed text-graphite/65">
                Tell us about the room, the piece or the project. The studio replies within 48 hours, Monday to Friday.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="border-t border-graphite/10 bg-paper pb-24 md:pb-32">
        <div className="container-x grid gap-14 pt-14 lg:grid-cols-12 lg:gap-16">
          {/* Message form */}
          <Reveal className="lg:col-span-7">
            <form onSubmit={submit} className="border border-graphite/12 bg-white/40 p-6 md:p-10" noValidate>
              <p className="eyebrow">Write to the studio</p>
              <h2 className="mt-5 text-[clamp(1.9rem,3.4vw,2.8rem)] font-medium leading-[0.96] tracking-[-0.04em]">
                What are you <em className="serif font-normal italic">making?</em>
              </h2>

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className="field-label">Your name</span>
                  <input className="input" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Name" />
                </label>
                <label className="block">
                  <span className="field-label">Email</span>
                  <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" />
                </label>
              </div>

              <fieldset className="mt-6">
                <legend className="field-label">Topic</legend>
                <div className="flex flex-wrap gap-2">
                  {TOPICS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setTopic(option)}
                      aria-pressed={topic === option}
                      className={`chip ${topic === option ? 'border-graphite bg-graphite text-paper hover:border-graphite' : ''}`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="mt-6 block">
                <span className="field-label">Message</span>
                <textarea
                  className="input min-h-[150px] resize-y"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Room dimensions, the object you have in mind, your timeline…"
                />
              </label>

              {error && (
                <p className="mt-4 border border-oxide/25 bg-oxide/[0.05] px-3.5 py-3 text-[12px] text-oxide" role="alert">
                  {error}
                </p>
              )}

              <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-[34ch] text-[11px] leading-relaxed text-graphite/45">
                  This form opens your email app with the message prepared. Nothing is stored on the website.
                </p>
                <button type="submit" className="btn-primary btn-sm shrink-0" data-cursor="explore">
                  Prepare email <ArrowRight />
                </button>
              </div>
            </form>
          </Reveal>

          {/* Channels */}
          <div className="lg:col-span-5">
            <Reveal>
              <p className="eyebrow">Direct lines</p>
              <div className="mt-6 border-t border-graphite/15">
                {CHANNELS.map((channel) => {
                  const inner = (
                    <span className="grid grid-cols-[1fr_auto] items-center gap-4 border-b border-graphite/15 py-6">
                      <span className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40">{channel.label}</span>
                        <span className="mt-1.5 block truncate text-[clamp(1.1rem,1.8vw,1.4rem)] font-medium tracking-[-0.03em]">{channel.value}</span>
                        <span className="mt-1.5 block text-[12px] leading-relaxed text-graphite/50">{channel.note}</span>
                      </span>
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-graphite/15 text-graphite/60 transition-all duration-500 group-hover:border-electric group-hover:bg-electric group-hover:text-white">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </span>
                  );
                  if (channel.internal) {
                    return (
                      <Link key={channel.label} href={channel.href} className="group block">
                        {inner}
                      </Link>
                    );
                  }
                  return (
                    <a
                      key={channel.label}
                      href={channel.href}
                      className="group block"
                      target={channel.external ? '_blank' : undefined}
                      rel={channel.external ? 'noopener noreferrer' : undefined}
                    >
                      {inner}
                    </a>
                  );
                })}
              </div>
            </Reveal>

            <Reveal delay={0.1} className="mt-8 space-y-4 text-[13px] text-graphite/60">
              <p className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-electric" strokeWidth={1.6} />
                <span>Studio hours: Monday to Friday, 09:00–18:00 WET. Replies within 48 hours.</span>
              </p>
              <p className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-electric" strokeWidth={1.6} />
                <span>Atelier Zero, Rua da Boavista, 1200-067 Lisbon, Portugal. Visits by appointment only.</span>
              </p>
              <p className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-electric" strokeWidth={1.6} />
                <span>
                  Press and material sample requests:{' '}
                  <a href="mailto:studio@atelierzero.studio" className="link-line font-medium text-graphite">
                    studio@atelierzero.studio
                  </a>
                </span>
              </p>
            </Reveal>

            <Reveal delay={0.16} className="mt-10 border border-graphite/12 bg-paper-deep/60 p-6">
              <p className="serif text-[26px] leading-[1.05]">Holding a piece in your hands settles most questions.</p>
              <p className="mt-3 text-[13px] leading-relaxed text-graphite/55">
                We send material samples — brushed aluminium, walnut, steel, opal glass and stone — at no charge before you commit.
              </p>
              <a href="mailto:studio@atelierzero.studio?subject=Material%20sample%20request" className="btn-outline btn-sm mt-5">
                Request samples <ArrowUpRight />
              </a>
            </Reveal>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
