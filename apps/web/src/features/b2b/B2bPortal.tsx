'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  Download,
  FileText,
  FolderKanban,
  Layers,
  PencilRuler,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type {
  B2BProjectDto,
  B2BQuoteDto,
  BespokeRequestDto,
  BespokeStatus,
  BusinessAccountDto,
  ConfigurationDto,
  QuoteStatus,
  UserDto,
} from '@atelier-zero/shared-types';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Badge, EmptyState, Spinner } from '@/components/ui';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { api, apiBlob, errorMessage } from '@/lib/api';
import { QUOTE_STATUS_LABEL, cn, formatDate, formatPrice, titleCase } from '@/lib/format';
import { EASE, VIEWPORT } from '@/lib/motion';

const PARTNER_STATS = [
  { value: 'Up to 15%', label: 'Trade discount on configured pieces' },
  { value: '48 h', label: 'Studio response on every quotation' },
  { value: 'PDF', label: 'Branded quotations, ready for your client' },
  { value: '1:1', label: 'Bespoke manufacturing atelier access' },
];

const BENEFITS = [
  {
    icon: Layers,
    title: 'Partner pricing, applied automatically',
    text: 'Every configuration is re-priced with your trade tier. List price, discount and net unit price are shown side by side on each line.',
  },
  {
    icon: FolderKanban,
    title: 'Projects, kept in one room',
    text: 'Group configured objects by project and client, adjust quantities, and turn a project folder into a quotation in one click.',
  },
  {
    icon: FileText,
    title: 'Quotations that travel well',
    text: 'Generate numbered PDF quotations with validity dates, then mark them accepted or declined as your client decides.',
  },
  {
    icon: PencilRuler,
    title: 'Bespoke, made possible',
    text: 'Send a description, budget and target date for one-off sizes, materials or runs. The studio replies with a proposal.',
  },
];

const QUOTE_TONE: Record<QuoteStatus, 'neutral' | 'blue' | 'green' | 'red' | 'amber'> = {
  DRAFT: 'neutral',
  SENT: 'blue',
  ACCEPTED: 'green',
  REJECTED: 'red',
  EXPIRED: 'amber',
};

const BESPOKE_TONE: Record<BespokeStatus, 'neutral' | 'blue' | 'green' | 'red' | 'amber'> = {
  SUBMITTED: 'blue',
  REVIEWING: 'amber',
  QUOTED: 'blue',
  APPROVED: 'green',
  DECLINED: 'red',
};

/* ────────────────────────────────────────────────────────────────────────── */
/*  Guest-facing programme page                                               */
/* ────────────────────────────────────────────────────────────────────────── */

function ProgrammeLanding() {
  return (
    <>
      <section className="relative overflow-hidden pb-20 pt-[calc(var(--nav-height)+3rem)] md:pb-28 md:pt-[calc(var(--nav-height)+5rem)]">
        <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'radial-gradient(85% 70% at 85% 10%, #fbfaf7 0%, transparent 55%), linear-gradient(180deg, #ece8df 0%, #f2efe7 65%)' }} />
        <div className="container-x">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
            <p className="eyebrow">B2B studio programme</p>
            <h1 className="mt-7 max-w-[12ch] text-[clamp(3.2rem,9vw,9rem)] font-medium leading-[0.84] tracking-[-0.06em]">
              For architects &amp; <em className="serif font-normal italic">designers.</em>
            </h1>
            <div className="mt-9 flex flex-col justify-between gap-8 md:flex-row md:items-end">
              <p className="max-w-xl text-[15px] leading-relaxed text-graphite/60">
                Specify Atelier Zero with trade pricing, project folders, instant PDF quotations and direct access to our bespoke atelier. One application, reviewed by a person within two working days.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/login?next=%2Fb2b" className="btn-primary">
                  Sign in to apply <ArrowRight />
                </Link>
                <Link href="/configurator" className="btn-outline">
                  Try the configurator
                </Link>
              </div>
            </div>
          </motion.div>

          <div className="mt-16 grid gap-x-8 gap-y-10 border-t border-graphite/12 pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {PARTNER_STATS.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT}
                transition={{ duration: 0.7, ease: EASE, delay: index * 0.07 }}
              >
                <p className="text-[clamp(2.2rem,4vw,3.6rem)] font-medium leading-none tracking-[-0.05em]">{stat.value}</p>
                <p className="mt-3 max-w-[24ch] text-[11px] uppercase leading-relaxed tracking-wide2 text-graphite/45">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-graphite py-20 text-paper md:py-28">
        <div className="container-x">
          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
            <div>
              <p className="eyebrow text-paper/40">What partners get</p>
              <h2 className="mt-6 max-w-[11ch] text-[clamp(2.6rem,5vw,5rem)] font-medium leading-[0.88] tracking-[-0.05em]">
                A studio desk, <em className="serif font-normal italic text-electric-soft">without the friction.</em>
              </h2>
              <p className="mt-6 max-w-md text-[14px] leading-relaxed text-paper/50">
                From the first concept board to the client&apos;s sign-off, the partner portal keeps specifications, prices and documents in one calm place.
              </p>
              <div className="mt-9 rounded-none border border-white/12 bg-white/[0.04] p-5">
                <p className="label text-paper/40">Try the partner demo</p>
                <p className="mt-3 text-[13px] leading-relaxed text-paper/65">
                  Sign in with the seeded partner account to explore a live project and quotation.
                </p>
                <p className="mt-3 font-mono text-[12px] text-electric-soft">studio@northlight.archi · Studio123!</p>
                <Link href="/login?next=%2Fb2b" className="btn-light btn-sm mt-5">
                  Open partner sign in <ArrowUpRight />
                </Link>
              </div>
            </div>
            <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2">
              {BENEFITS.map((benefit, index) => (
                <motion.div
                  key={benefit.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={VIEWPORT}
                  transition={{ duration: 0.7, ease: EASE, delay: index * 0.06 }}
                  className="border-t border-white/12 pt-5"
                >
                  <div className="flex items-center justify-between">
                    <benefit.icon className="h-5 w-5 text-electric-soft" strokeWidth={1.5} />
                    <span className="text-[10px] font-bold tracking-wide2 text-paper/25">0{index + 1}</span>
                  </div>
                  <h3 className="mt-5 text-[18px] font-medium leading-tight tracking-[-0.025em]">{benefit.title}</h3>
                  <p className="mt-3 text-[13px] leading-relaxed text-paper/50">{benefit.text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="container-x py-20 md:py-28">
        <div className="grid gap-10 lg:grid-cols-3">
          {[
            { step: '01', title: 'Apply in two minutes', text: 'Sign in or create an account, then tell us your company, VAT number and contact. Applications are reviewed by the studio, usually within 48 hours.' },
            { step: '02', title: 'Compose and specify', text: 'Configure pieces in 3D, save them to your library, then group them into project folders with quantities and notes.' },
            { step: '03', title: 'Quote, approve, produce', text: 'Turn any project into a numbered PDF quotation at partner pricing. Your client accepts, and the atelier schedules production.' },
          ].map((entry) => (
            <div key={entry.step} className="flex flex-col">
              <span className="text-[10px] font-bold tracking-wide2 text-electric">{entry.step}</span>
              <h3 className="mt-4 text-[26px] font-medium leading-[0.95] tracking-[-0.04em]">{entry.title}</h3>
              <p className="mt-3 text-[13px] leading-relaxed text-graphite/55">{entry.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-16 flex flex-col items-start justify-between gap-6 border-t border-graphite/12 pt-8 md:flex-row md:items-center">
          <div>
            <p className="eyebrow">Ready when you are</p>
            <h2 className="mt-4 max-w-[16ch] text-[clamp(2.2rem,4.4vw,4rem)] font-medium leading-[0.9] tracking-[-0.05em]">
              Bring us the <em className="serif font-normal italic">room.</em>
            </h2>
          </div>
          <Link href="/login?next=%2Fb2b" className="btn-electric btn-sm shrink-0">
            Apply to the programme <ArrowRight />
          </Link>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  Application (signed-in, not yet an approved partner)                      */
/* ────────────────────────────────────────────────────────────────────────── */

function ApplicationView({ user, onChanged }: { user: UserDto; onChanged: () => Promise<void> }) {
  const { notify } = useToast();
  const account = user.businessAccount ?? null;
  const [form, setForm] = useState({
    companyName: account?.companyName ?? '',
    vatNumber: account?.vatNumber ?? '',
    contactName: account?.contactName ?? user.name ?? '',
    phone: account?.phone ?? user.phone ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (form.companyName.trim().length < 2) {
      setError('Enter your practice or company name.');
      return;
    }
    setBusy(true);
    try {
      await api<BusinessAccountDto>('/b2b/apply', {
        method: 'POST',
        body: {
          companyName: form.companyName.trim(),
          vatNumber: form.vatNumber.trim() || null,
          contactName: form.contactName.trim() || null,
          phone: form.phone.trim() || null,
        },
      });
      await onChanged();
      notify('Application received. The studio will review it within two working days.', 'success');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const pending = account && account.approvalStatus === 'PENDING';
  const rejected = account && account.approvalStatus === 'REJECTED';

  return (
    <>
      <section className="container-x pb-24 pt-[calc(var(--nav-height)+2.8rem)] md:pb-32 md:pt-[calc(var(--nav-height)+4rem)]">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}>
          <p className="eyebrow">B2B studio programme</p>
          <h1 className="mt-7 max-w-[12ch] text-[clamp(3rem,7.4vw,7.4rem)] font-medium leading-[0.85] tracking-[-0.058em]">
            Apply for a <em className="serif font-normal italic">trade account.</em>
          </h1>
          <p className="mt-7 max-w-xl text-[15px] leading-relaxed text-graphite/60">
            Signed in as <span className="font-semibold text-graphite">{user.email}</span>. Tell us about your practice and the studio will review your application, usually within 48 hours.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
          <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}>
            {pending ? (
              <div className="border border-amber-600/25 bg-amber-500/[0.06] p-6 md:p-8">
                <Badge tone="amber">Under review</Badge>
                <h2 className="mt-5 text-[28px] font-medium leading-[0.95] tracking-[-0.04em]">Your application is with the studio.</h2>
                <p className="mt-4 text-[13px] leading-relaxed text-graphite/60">
                  {account?.companyName} · submitted {formatDate(account?.createdAt)}. We review every practice by hand. You will receive an email as soon as a decision is made; partner tools unlock automatically on approval.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/account" className="btn-outline btn-sm">Back to your account</Link>
                  <Link href="/configurator" className="btn-primary btn-sm">Compose a piece meanwhile <ArrowRight /></Link>
                </div>
              </div>
            ) : (
              <form onSubmit={(event) => void submit(event)} className="border border-graphite/10 bg-white/45 p-6 md:p-8" noValidate>
                <div className="flex items-center justify-between gap-4">
                  <p className="eyebrow">Application</p>
                  {rejected && <Badge tone="red">Previous application declined</Badge>}
                </div>
                {rejected && (
                  <p className="mt-4 border border-oxide/20 bg-oxide/[0.05] px-4 py-3 text-[12px] leading-relaxed text-oxide">
                    Your previous application was not approved. You are welcome to apply again with updated details, or write to studio@atelierzero.studio.
                  </p>
                )}
                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="field-label">Practice / company name</span>
                    <input value={form.companyName} onChange={(event) => setForm({ ...form, companyName: event.target.value })} placeholder="Northlight Arquitectos" className="input" />
                  </label>
                  <label className="block">
                    <span className="field-label">VAT number <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                    <input value={form.vatNumber} onChange={(event) => setForm({ ...form, vatNumber: event.target.value })} placeholder="PT 509 000 000" className="input" />
                  </label>
                  <label className="block">
                    <span className="field-label">Contact name</span>
                    <input value={form.contactName} onChange={(event) => setForm({ ...form, contactName: event.target.value })} placeholder="Marta Oliveira" className="input" />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="field-label">Phone <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                    <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+351 …" className="input" />
                  </label>
                </div>
                {error && <p className="mt-5 border border-oxide/25 bg-oxide/[0.05] px-4 py-3 text-[12px] text-oxide" role="alert">{error}</p>}
                <button type="submit" disabled={busy} className="btn-electric mt-7 w-full py-3.5 disabled:cursor-not-allowed sm:w-auto">
                  {busy ? <Spinner /> : <Send />}
                  {busy ? 'Submitting application…' : 'Submit application'}
                </button>
                <p className="mt-4 text-[10px] leading-relaxed text-graphite/40">
                  By applying you agree that the studio may contact you about trade terms. Approved partners receive a discount between 10% and 15% depending on committed volume.
                </p>
              </form>
            )}
          </motion.div>

          <div>
            <div className="grid gap-x-8 gap-y-9 sm:grid-cols-2">
              {BENEFITS.map((benefit, index) => (
                <motion.div
                  key={benefit.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={VIEWPORT}
                  transition={{ duration: 0.7, ease: EASE, delay: index * 0.06 }}
                  className="border-t border-graphite/12 pt-5"
                >
                  <benefit.icon className="h-5 w-5 text-electric" strokeWidth={1.5} />
                  <h3 className="mt-4 text-[17px] font-medium leading-tight tracking-[-0.025em]">{benefit.title}</h3>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-graphite/55">{benefit.text}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  Partner portal (approved B2B)                                             */
/* ────────────────────────────────────────────────────────────────────────── */

type PortalTab = 'quotes' | 'projects' | 'bespoke' | 'account';

const PORTAL_TABS: { id: PortalTab; label: string; icon: typeof FileText }[] = [
  { id: 'quotes', label: 'Quotations', icon: FileText },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'bespoke', label: 'Bespoke', icon: PencilRuler },
  { id: 'account', label: 'Account', icon: Building2 },
];

function PartnerPortal({ user }: { user: UserDto }) {
  const { notify } = useToast();
  const [account, setAccount] = useState<BusinessAccountDto | null>(user.businessAccount ?? null);
  const [quotes, setQuotes] = useState<B2BQuoteDto[]>([]);
  const [projects, setProjects] = useState<B2BProjectDto[]>([]);
  const [configs, setConfigs] = useState<ConfigurationDto[]>([]);
  const [bespoke, setBespoke] = useState<BespokeRequestDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<PortalTab>('quotes');
  const [busy, setBusy] = useState<string | null>(null);

  // Quote builder
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [quoteTitle, setQuoteTitle] = useState('');
  const [quoteProject, setQuoteProject] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteItems, setQuoteItems] = useState<Record<string, number>>({});

  // Project builder
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [projectForm, setProjectForm] = useState({ name: '', clientName: '', notes: '' });
  const [projectPicks, setProjectPicks] = useState<Record<string, string>>({});

  // Bespoke builder
  const [bespokeForm, setBespokeForm] = useState({ title: '', description: '', budget: '', targetDate: '' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const results = await Promise.allSettled([
      api<BusinessAccountDto | null>('/b2b/account'),
      api<B2BQuoteDto[]>('/b2b/quotes'),
      api<B2BProjectDto[]>('/b2b/projects'),
      api<ConfigurationDto[]>('/configurations'),
      api<BespokeRequestDto[]>('/b2b/bespoke-requests'),
    ]);
    const [acc, q, p, c, b] = results;
    if (acc.status === 'fulfilled' && acc.value) setAccount(acc.value);
    if (q.status === 'fulfilled') setQuotes(Array.isArray(q.value) ? q.value : []);
    if (p.status === 'fulfilled') setProjects(Array.isArray(p.value) ? p.value : []);
    if (c.status === 'fulfilled') setConfigs(Array.isArray(c.value) ? c.value : []);
    if (b.status === 'fulfilled') setBespoke(Array.isArray(b.value) ? b.value : []);
    if (results.every((entry) => entry.status === 'rejected')) {
      setLoadError(results[0].status === 'rejected' ? errorMessage(results[0].reason) : 'The partner portal could not be loaded.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const discountPct = account ? Math.round(account.discountRate * 1000) / 10 : 0;
  const customConfigs = useMemo(() => configs, [configs]);

  /* ── Quote actions ─────────────────────────────────────────────────────── */
  const toggleQuoteItem = (configurationId: string) => {
    setQuoteItems((previous) => {
      const next = { ...previous };
      if (next[configurationId]) delete next[configurationId];
      else next[configurationId] = 1;
      return next;
    });
  };

  const submitQuote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const items = Object.entries(quoteItems)
      .filter(([, quantity]) => quantity > 0)
      .map(([configurationId, quantity]) => ({ configurationId, quantity: Math.min(50, quantity) }));
    if (!quoteProject && items.length === 0) {
      notify('Pick a project or add at least one configured object.', 'error');
      return;
    }
    setBusy('quote');
    try {
      const created = await api<B2BQuoteDto>('/b2b/quotes', {
        method: 'POST',
        body: {
          title: quoteTitle.trim() || null,
          projectId: quoteProject || null,
          notes: quoteNotes.trim() || null,
          items,
        },
      });
      setQuotes((previous) => [created, ...previous]);
      setQuoteTitle('');
      setQuoteNotes('');
      setQuoteItems({});
      setQuoteProject('');
      setShowQuoteForm(false);
      notify(`Quotation ${created.quoteNumber} created.`, 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  const downloadQuotePdf = async (quote: B2BQuoteDto) => {
    setBusy(`pdf-${quote.id}`);
    try {
      const blob = await apiBlob(`/b2b/quotes/${quote.id}/pdf`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `ATELIER-ZERO-${quote.quoteNumber}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      notify('Quotation PDF downloaded.', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  const updateQuoteStatus = async (quote: B2BQuoteDto, status: QuoteStatus) => {
    setBusy(`status-${quote.id}`);
    try {
      const updated = await api<B2BQuoteDto>(`/b2b/quotes/${quote.id}/status`, { method: 'PATCH', body: { status } });
      setQuotes((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
      notify(`Quotation marked ${QUOTE_STATUS_LABEL[status] ?? status}.`, 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  /* ── Project actions ───────────────────────────────────────────────────── */
  const submitProject = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (projectForm.name.trim().length < 2) {
      notify('Give the project a name.', 'error');
      return;
    }
    setBusy('project');
    try {
      const created = await api<B2BProjectDto>('/b2b/projects', {
        method: 'POST',
        body: { name: projectForm.name.trim(), clientName: projectForm.clientName.trim() || null, notes: projectForm.notes.trim() || null },
      });
      setProjects((previous) => [created, ...previous]);
      setProjectForm({ name: '', clientName: '', notes: '' });
      setShowProjectForm(false);
      notify('Project folder created.', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  const addProjectItem = async (project: B2BProjectDto) => {
    const configurationId = projectPicks[project.id];
    if (!configurationId) {
      notify('Choose a saved composition to add.', 'info');
      return;
    }
    setBusy(`add-${project.id}`);
    try {
      const updated = await api<B2BProjectDto>(`/b2b/projects/${project.id}/items`, {
        method: 'POST',
        body: { configurationId, quantity: 1 },
      });
      setProjects((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
      setProjectPicks((previous) => ({ ...previous, [project.id]: '' }));
      notify('Composition added to the project.', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  const removeProjectItem = async (project: B2BProjectDto, itemId: string) => {
    setBusy(`item-${itemId}`);
    try {
      const updated = await api<B2BProjectDto>(`/b2b/projects/${project.id}/items/${itemId}`, { method: 'DELETE' });
      setProjects((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
      notify('Item removed from the project.', 'info');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  const deleteProject = async (project: B2BProjectDto) => {
    if (!window.confirm(`Delete project "${project.name}"? Its items will be removed from the folder.`)) return;
    setBusy(`delete-${project.id}`);
    try {
      await api(`/b2b/projects/${project.id}`, { method: 'DELETE' });
      setProjects((previous) => previous.filter((entry) => entry.id !== project.id));
      notify('Project deleted.', 'info');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  const quoteFromProject = async (project: B2BProjectDto) => {
    setBusy(`pquote-${project.id}`);
    try {
      const created = await api<B2BQuoteDto>('/b2b/quotes', {
        method: 'POST',
        body: { projectId: project.id, title: `${project.name} — ${project.clientName || 'quotation'}` },
      });
      setQuotes((previous) => [created, ...previous]);
      setTab('quotes');
      notify(`Quotation ${created.quoteNumber} created from ${project.name}.`, 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  /* ── Bespoke actions ───────────────────────────────────────────────────── */
  const submitBespoke = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (bespokeForm.title.trim().length < 3 || bespokeForm.description.trim().length < 20) {
      notify('Add a title and describe the request in at least 20 characters.', 'error');
      return;
    }
    setBusy('bespoke');
    try {
      const created = await api<BespokeRequestDto>('/b2b/bespoke-requests', {
        method: 'POST',
        body: {
          title: bespokeForm.title.trim(),
          description: bespokeForm.description.trim(),
          budget: bespokeForm.budget.trim() ? Number(bespokeForm.budget) : null,
          targetDate: bespokeForm.targetDate.trim() || null,
        },
      });
      setBespoke((previous) => [created, ...previous]);
      setBespokeForm({ title: '', description: '', budget: '', targetDate: '' });
      notify('Bespoke request sent to the studio.', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  const fmt = (value: number, currency = 'EUR') => formatPrice(value, currency || 'EUR');

  return (
    <>
      <div className="container-x pb-24 pt-[calc(var(--nav-height)+2.4rem)] md:pb-32 md:pt-[calc(var(--nav-height)+3.4rem)]">
        {/* Header */}
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow">Partner portal · B2B studio</p>
            <h1 className="mt-6 text-[clamp(2.8rem,6vw,5.6rem)] font-medium leading-[0.86] tracking-[-0.056em]">
              {account?.companyName || 'Trade studio'}<span className="text-electric">.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[14px] leading-relaxed text-graphite/55">
              Project folders, trade-priced quotations and bespoke requests — all at partner terms.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-x-6 gap-y-2 border-t border-graphite/12 pt-5 lg:min-w-[420px]">
            <div>
              <p className="label text-graphite/40">Trade discount</p>
              <p className="mt-2 text-[26px] font-medium leading-none tracking-[-0.045em] tabular-nums">{discountPct}%</p>
            </div>
            <div>
              <p className="label text-graphite/40">Price list</p>
              <p className="mt-2 text-[26px] font-medium leading-none tracking-[-0.045em]">{account ? titleCase(account.priceList) : 'Partner'}</p>
            </div>
            <div>
              <p className="label text-graphite/40">Status</p>
              <p className="mt-3"><Badge tone={account?.approvalStatus === 'APPROVED' ? 'green' : 'amber'}>{account ? titleCase(account.approvalStatus) : 'Partner'}</Badge></p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="no-scrollbar mt-10 flex gap-1 overflow-x-auto border-b border-graphite/10">
          {PORTAL_TABS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setTab(entry.id)}
              className={cn(
                'relative flex shrink-0 items-center gap-2 px-4 pb-4 pt-2 text-[11px] font-semibold uppercase tracking-wide2 transition-colors first:pl-0',
                tab === entry.id ? 'text-graphite' : 'text-graphite/40 hover:text-graphite/75',
              )}
            >
              <entry.icon className="h-3.5 w-3.5" strokeWidth={1.7} />
              {entry.label}
              {tab === entry.id && <span className="absolute inset-x-4 bottom-[-1px] h-[2px] bg-electric first:left-0" />}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center gap-3 py-16 text-[11px] uppercase tracking-wide2 text-graphite/40">
            <Spinner className="h-4 w-4 text-electric" /> Loading your partner desk…
          </div>
        ) : loadError ? (
          <EmptyState
            className="mt-8"
            title="The partner desk could not be loaded."
            description={loadError}
            action={<button type="button" onClick={() => void loadAll()} className="btn-primary btn-sm">Try again</button>}
          />
        ) : (
          <div className="mt-9">
            {/* ── QUOTES ───────────────────────────────────────────────────── */}
            {tab === 'quotes' && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="max-w-lg text-[13px] leading-relaxed text-graphite/55">
                    Create a quotation from a project folder or from individual 3D compositions. Partner pricing is recalculated by the studio server at the moment you create it.
                  </p>
                  <button type="button" onClick={() => setShowQuoteForm((value) => !value)} className={cn('btn-sm', showQuoteForm ? 'btn-outline' : 'btn-primary')}>
                    {showQuoteForm ? 'Close' : <><Plus /> New quotation</>}
                  </button>
                </div>

                {showQuoteForm && (
                  <motion.form
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                    onSubmit={(event) => void submitQuote(event)}
                    className="mt-6 border border-graphite/12 bg-white/45 p-5 md:p-7"
                  >
                    <div className="grid gap-5 sm:grid-cols-2">
                      <label className="block">
                        <span className="field-label">Quotation title <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                        <input value={quoteTitle} onChange={(event) => setQuoteTitle(event.target.value)} placeholder="Casa do Lago — lighting package" className="input" />
                      </label>
                      <label className="block">
                        <span className="field-label">From a project</span>
                        <select value={quoteProject} onChange={(event) => setQuoteProject(event.target.value)} className="input">
                          <option value="">No project — use individual compositions</option>
                          {projects.map((project) => (
                            <option key={project.id} value={project.id}>{project.name}{project.clientName ? ` · ${project.clientName}` : ''}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="mt-6">
                      <p className="field-label">Add individual compositions <span className="normal-case tracking-normal text-graphite/35">(optional if a project is selected)</span></p>
                      {customConfigs.length === 0 ? (
                        <p className="text-[12px] text-graphite/45">
                          No saved compositions yet. <Link href="/configurator" className="link-line text-graphite">Compose one in 3D</Link> and save it to your account.
                        </p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {customConfigs.map((configuration) => {
                            const selected = Boolean(quoteItems[configuration.id]);
                            return (
                              <div key={configuration.id} className={cn('flex items-center gap-3 border px-3.5 py-3 transition', selected ? 'border-graphite bg-graphite text-paper' : 'border-graphite/12 bg-white/40')}>
                                <button
                                  type="button"
                                  onClick={() => toggleQuoteItem(configuration.id)}
                                  aria-pressed={selected}
                                  className={cn('flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[2px] border', selected ? 'border-electric bg-electric text-white' : 'border-graphite/30')}
                                  aria-label={`Include ${configuration.name || 'composition'}`}
                                >
                                  {selected && <Check className="h-3 w-3" />}
                                </button>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-[12px] font-semibold tracking-[-0.01em]">{configuration.name || 'Custom configuration'}</p>
                                  <p className={cn('text-[10px]', selected ? 'text-paper/50' : 'text-graphite/40')}>{configuration.productName ?? 'Configuration'} · {fmt(configuration.calculatedPrice)}</p>
                                </div>
                                <input
                                  type="number"
                                  min={1}
                                  max={50}
                                  value={quoteItems[configuration.id] ?? 1}
                                  onChange={(event) => setQuoteItems((previous) => ({ ...previous, [configuration.id]: Math.max(1, Math.min(50, Number(event.target.value) || 1)) }))}
                                  aria-label="Quantity"
                                  className={cn('h-8 w-14 border px-2 text-center text-[12px] tabular-nums focus:border-electric focus:outline-none', selected ? 'border-white/20 bg-transparent text-paper' : 'border-graphite/15 bg-transparent text-graphite')}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <label className="mt-5 block">
                      <span className="field-label">Notes for the quotation <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                      <textarea value={quoteNotes} onChange={(event) => setQuoteNotes(event.target.value)} rows={2} placeholder="Lead times, delivery conditions, client context…" className="input resize-none" />
                    </label>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <button type="submit" disabled={busy === 'quote'} className="btn-electric btn-sm">
                        {busy === 'quote' ? <Spinner /> : <FileText />}
                        {busy === 'quote' ? 'Preparing quotation…' : 'Create quotation'}
                      </button>
                      <span className="text-[10px] uppercase tracking-wide2 text-graphite/35">Valid for 14 days · PDF ready immediately</span>
                    </div>
                  </motion.form>
                )}

                {quotes.length === 0 ? (
                  <EmptyState
                    className="mt-8"
                    title="No quotations yet."
                    description="Create your first quotation from a project folder or from saved compositions. Every line shows list price, your partner price and the net total."
                    action={<button type="button" onClick={() => setShowQuoteForm(true)} className="btn-primary btn-sm"><Plus /> New quotation</button>}
                  />
                ) : (
                  <div className="mt-8 space-y-5">
                    {quotes.map((quote) => (
                      <article key={quote.id} className="border border-graphite/10 bg-white/40">
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-graphite/10 p-5 md:px-7 md:py-5">
                          <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                              <p className="text-[15px] font-semibold tracking-[-0.02em]">{quote.quoteNumber}</p>
                              <Badge tone={QUOTE_TONE[quote.status]}>{QUOTE_STATUS_LABEL[quote.status] ?? quote.status}</Badge>
                              {quote.discountRate > 0 && <Badge tone="blue">Partner −{Math.round(quote.discountRate * 1000) / 10}%</Badge>}
                            </div>
                            <p className="mt-1.5 text-[13px] text-graphite/65">{quote.title || 'Quotation'}</p>
                            <p className="mt-1 text-[10px] uppercase tracking-wide2 text-graphite/40">
                              Created {formatDate(quote.createdAt)}
                              {quote.validUntil ? ` · Valid until ${formatDate(quote.validUntil)}` : ''}
                              {quote.projectId ? ' · From a project' : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button type="button" onClick={() => void downloadQuotePdf(quote)} disabled={busy === `pdf-${quote.id}`} className="btn-outline btn-sm">
                              {busy === `pdf-${quote.id}` ? <Spinner /> : <Download />} PDF
                            </button>
                            {(quote.status === 'DRAFT' || quote.status === 'SENT') && (
                              <>
                                <button type="button" onClick={() => void updateQuoteStatus(quote, 'ACCEPTED')} disabled={busy === `status-${quote.id}`} className="btn-primary btn-sm">
                                  <Check /> Accept
                                </button>
                                <button type="button" onClick={() => void updateQuoteStatus(quote, 'REJECTED')} disabled={busy === `status-${quote.id}`} className="btn-outline btn-sm">
                                  <X /> Decline
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="overflow-x-auto px-5 py-2 md:px-7">
                          <table className="table-base min-w-[640px]">
                            <thead>
                              <tr>
                                <th className="pt-3">Object</th>
                                <th className="pt-3 text-right">Qty</th>
                                <th className="pt-3 text-right">List unit</th>
                                <th className="pt-3 text-right">Partner unit</th>
                                <th className="pt-3 text-right">Line total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {quote.items.map((item, index) => (
                                <tr key={`${item.configurationId}-${index}`}>
                                  <td>
                                    <p className="text-[13px] font-semibold tracking-[-0.01em]">{item.productName}</p>
                                    <p className="mt-1 max-w-[440px] text-[10px] leading-relaxed text-graphite/45">{item.configurationSummary}</p>
                                    <p className="mt-1 text-[9px] uppercase tracking-wide2 text-graphite/35">Configuration v{item.configurationVersion}</p>
                                  </td>
                                  <td className="text-right text-[13px] tabular-nums">{item.quantity}</td>
                                  <td className="text-right text-[12px] tabular-nums text-graphite/45 line-through">{fmt(item.listUnitPrice, quote.currency)}</td>
                                  <td className="text-right text-[13px] font-semibold tabular-nums">{fmt(item.b2bUnitPrice, quote.currency)}</td>
                                  <td className="text-right text-[13px] font-semibold tabular-nums">{fmt(item.lineTotal, quote.currency)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="flex flex-col justify-between gap-5 border-t border-graphite/10 p-5 md:flex-row md:items-end md:px-7 md:py-5">
                          <p className="max-w-md text-[12px] leading-relaxed text-graphite/50">{quote.notes || 'No additional notes on this quotation.'}</p>
                          <div className="min-w-[230px] space-y-1.5 text-[13px]">
                            <p className="flex justify-between gap-6"><span className="text-graphite/50">Subtotal</span><span className="tabular-nums">{fmt(quote.subtotal, quote.currency)}</span></p>
                            <p className="flex justify-between gap-6"><span className="text-graphite/50">Partner discount</span><span className="tabular-nums text-electric">−{fmt(quote.discountAmount, quote.currency)}</span></p>
                            <p className="flex items-baseline justify-between gap-6 border-t border-graphite/10 pt-2 font-semibold"><span>Total</span><span className="text-[20px] font-medium tracking-[-0.035em] tabular-nums">{fmt(quote.total, quote.currency)}</span></p>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── PROJECTS ─────────────────────────────────────────────────── */}
            {tab === 'projects' && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="max-w-lg text-[13px] leading-relaxed text-graphite/55">
                    Group compositions by project and client. Add saved 3D configurations with quantities, then turn the folder into a quotation in one click.
                  </p>
                  <button type="button" onClick={() => setShowProjectForm((value) => !value)} className={cn('btn-sm', showProjectForm ? 'btn-outline' : 'btn-primary')}>
                    {showProjectForm ? 'Close' : <><Plus /> New project</>}
                  </button>
                </div>

                {showProjectForm && (
                  <motion.form
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: EASE }}
                    onSubmit={(event) => void submitProject(event)}
                    className="mt-6 grid gap-5 border border-graphite/12 bg-white/45 p-5 sm:grid-cols-2 md:p-7"
                  >
                    <label className="block">
                      <span className="field-label">Project name</span>
                      <input value={projectForm.name} onChange={(event) => setProjectForm({ ...projectForm, name: event.target.value })} placeholder="Casa do Lago" className="input" />
                    </label>
                    <label className="block">
                      <span className="field-label">Client <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                      <input value={projectForm.clientName} onChange={(event) => setProjectForm({ ...projectForm, clientName: event.target.value })} placeholder="Private client, Comporta" className="input" />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="field-label">Notes <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                      <textarea value={projectForm.notes} onChange={(event) => setProjectForm({ ...projectForm, notes: event.target.value })} rows={2} placeholder="Scope, rooms, site constraints…" className="input resize-none" />
                    </label>
                    <div className="sm:col-span-2">
                      <button type="submit" disabled={busy === 'project'} className="btn-electric btn-sm">
                        {busy === 'project' ? <Spinner /> : <Plus />}
                        {busy === 'project' ? 'Creating…' : 'Create project folder'}
                      </button>
                    </div>
                  </motion.form>
                )}

                {projects.length === 0 ? (
                  <EmptyState
                    className="mt-8"
                    title="No project folders yet."
                    description="Create a folder for a client or a room, then add compositions from your library."
                    action={<button type="button" onClick={() => setShowProjectForm(true)} className="btn-primary btn-sm"><Plus /> New project</button>}
                  />
                ) : (
                  <div className="mt-8 grid gap-6 lg:grid-cols-2">
                    {projects.map((project) => {
                      const pick = projectPicks[project.id] ?? '';
                      return (
                        <article key={project.id} className="flex flex-col border border-graphite/10 bg-white/40">
                          <div className="flex items-start justify-between gap-4 border-b border-graphite/10 p-5 md:p-6">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-[18px] font-medium tracking-[-0.03em]">{project.name}</h3>
                                <Badge tone={project.status === 'COMPLETED' ? 'green' : project.status === 'ON_HOLD' ? 'amber' : 'blue'}>{titleCase(project.status)}</Badge>
                              </div>
                              <p className="mt-1.5 text-[11px] uppercase tracking-wide2 text-graphite/40">
                                {project.clientName || 'Internal project'} · {project.items.length} {project.items.length === 1 ? 'piece' : 'pieces'} · {formatDate(project.createdAt)}
                              </p>
                              {project.notes && <p className="mt-2.5 text-[12px] leading-relaxed text-graphite/55">{project.notes}</p>}
                            </div>
                            <button
                              type="button"
                              onClick={() => void deleteProject(project)}
                              disabled={busy === `delete-${project.id}`}
                              className="icon-btn -mr-1 -mt-1 shrink-0 border-graphite/10 hover:border-oxide/30 hover:text-oxide"
                              aria-label={`Delete project ${project.name}`}
                            >
                              {busy === `delete-${project.id}` ? <Spinner className="h-4 w-4" /> : <Trash2 className="h-3.5 w-3.5" />}
                            </button>
                          </div>

                          <ul className="divide-y divide-graphite/10 px-5 md:px-6">
                            {project.items.length === 0 ? (
                              <li className="py-5 text-[12px] leading-relaxed text-graphite/45">This folder is empty. Add a saved composition below, or compose one in 3D first.</li>
                            ) : (
                              project.items.map((item) => (
                                <li key={item.id} className="flex items-center gap-3 py-3.5">
                                  <div className="h-[52px] w-[42px] shrink-0 overflow-hidden bg-paper-deep">
                                    {item.configuration?.productImageUrl ? (
                                      <img src={item.configuration.productImageUrl} alt={item.configuration.productName ?? 'Composition'} className="h-full w-full object-cover" />
                                    ) : null}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <Link href={`/configurator?configuration=${item.configurationId}`} className="block truncate text-[12px] font-semibold transition hover:text-electric">
                                      {item.configuration?.name || item.configuration?.productName || 'Configuration'}
                                    </Link>
                                    <p className="mt-0.5 text-[10px] text-graphite/40">
                                      {item.configuration?.productName ?? 'Configured object'} · Qty {item.quantity} · {fmt(item.configuration?.calculatedPrice ?? 0)} each
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => void removeProjectItem(project, item.id)}
                                    disabled={busy === `item-${item.id}`}
                                    className="text-graphite/30 transition hover:text-oxide"
                                    aria-label="Remove item from project"
                                  >
                                    {busy === `item-${item.id}` ? <Spinner className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                                  </button>
                                </li>
                              ))
                            )}
                          </ul>

                          <div className="mt-auto space-y-3 border-t border-graphite/10 p-5 md:p-6">
                            <div className="flex gap-2">
                              <select
                                value={pick}
                                onChange={(event) => setProjectPicks((previous) => ({ ...previous, [project.id]: event.target.value }))}
                                className="input h-[38px] min-w-0 flex-1 py-0 text-[12px]"
                                aria-label={`Choose a composition for ${project.name}`}
                              >
                                <option value="">{customConfigs.length === 0 ? 'No saved compositions yet' : 'Choose a saved composition…'}</option>
                                {customConfigs.map((configuration) => (
                                  <option key={configuration.id} value={configuration.id}>
                                    {configuration.name || configuration.productName || 'Configuration'} — {fmt(configuration.calculatedPrice)}
                                  </option>
                                ))}
                              </select>
                              <button type="button" onClick={() => void addProjectItem(project)} disabled={!pick || busy === `add-${project.id}`} className="btn-primary btn-sm shrink-0">
                                {busy === `add-${project.id}` ? <Spinner /> : <Plus />} Add
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <Link href="/configurator" className="text-[10px] font-semibold uppercase tracking-wide2 text-graphite/45 transition hover:text-electric">
                                Compose a new piece ↗
                              </Link>
                              <button
                                type="button"
                                onClick={() => void quoteFromProject(project)}
                                disabled={project.items.length === 0 || busy === `pquote-${project.id}`}
                                className="btn-outline btn-sm disabled:cursor-not-allowed"
                              >
                                {busy === `pquote-${project.id}` ? <Spinner /> : <FileText />} Quote this project
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── BESPOKE ──────────────────────────────────────────────────── */}
            {tab === 'bespoke' && (
              <div className="grid items-start gap-8 lg:grid-cols-[0.95fr_1.05fr]">
                <form onSubmit={(event) => void submitBespoke(event)} className="border border-graphite/12 bg-white/45 p-5 md:p-7">
                  <p className="eyebrow">Bespoke manufacturing</p>
                  <h2 className="mt-5 text-[28px] font-medium leading-[0.95] tracking-[-0.04em]">Something that does not exist yet?</h2>
                  <p className="mt-3 text-[13px] leading-relaxed text-graphite/55">
                    Special dimensions, another metal, a run for a hotel or a single object for one room. Describe it and the studio will reply with feasibility, price and timing.
                  </p>
                  <div className="mt-6 grid gap-5 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                      <span className="field-label">Request title</span>
                      <input value={bespokeForm.title} onChange={(event) => setBespokeForm({ ...bespokeForm, title: event.target.value })} placeholder="Brass pendant for a 6 m dining table" className="input" />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="field-label">Description</span>
                      <textarea
                        value={bespokeForm.description}
                        onChange={(event) => setBespokeForm({ ...bespokeForm, description: event.target.value })}
                        rows={5}
                        placeholder="Dimensions, quantities, materials, site conditions, references…"
                        className="input resize-none"
                      />
                    </label>
                    <label className="block">
                      <span className="field-label">Budget in EUR <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                      <input type="number" min={0} value={bespokeForm.budget} onChange={(event) => setBespokeForm({ ...bespokeForm, budget: event.target.value })} placeholder="12000" className="input" />
                    </label>
                    <label className="block">
                      <span className="field-label">Target date <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                      <input type="date" value={bespokeForm.targetDate} onChange={(event) => setBespokeForm({ ...bespokeForm, targetDate: event.target.value })} className="input" />
                    </label>
                  </div>
                  <button type="submit" disabled={busy === 'bespoke'} className="btn-electric btn-sm mt-6">
                    {busy === 'bespoke' ? <Spinner /> : <Send />}
                    {busy === 'bespoke' ? 'Sending…' : 'Send request to the studio'}
                  </button>
                </form>

                <div>
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="eyebrow">Your requests</p>
                    <span className="text-[10px] uppercase tracking-wide2 text-graphite/35">{bespoke.length} total</span>
                  </div>
                  {bespoke.length === 0 ? (
                    <EmptyState className="mt-5" title="No bespoke requests yet." description="Requests you send appear here with the studio's response and status." />
                  ) : (
                    <div className="mt-5 space-y-4">
                      {bespoke.map((request) => (
                        <article key={request.id} className="border border-graphite/10 bg-white/40 p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <h3 className="text-[15px] font-semibold tracking-[-0.02em]">{request.title}</h3>
                              <p className="mt-1 text-[10px] uppercase tracking-wide2 text-graphite/40">
                                Sent {formatDate(request.createdAt)}
                                {request.budget ? ` · Budget ${fmt(request.budget)}` : ''}
                                {request.targetDate ? ` · Target ${formatDate(request.targetDate)}` : ''}
                              </p>
                            </div>
                            <Badge tone={BESPOKE_TONE[request.status]}>{titleCase(request.status)}</Badge>
                          </div>
                          <p className="mt-3 text-[12px] leading-relaxed text-graphite/55">{request.description}</p>
                          {request.adminResponse && (
                            <div className="mt-4 border-l-2 border-electric/50 bg-electric/[0.04] px-4 py-3">
                              <p className="label text-electric">Studio response</p>
                              <p className="mt-2 text-[12px] leading-relaxed text-graphite/65">{request.adminResponse}</p>
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── ACCOUNT ──────────────────────────────────────────────────── */}
            {tab === 'account' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="border border-graphite/10 bg-white/40 p-6 md:p-8">
                  <p className="eyebrow">Business account</p>
                  <dl className="mt-6 space-y-4 text-[13px]">
                    {[
                      ['Company', account?.companyName || '—'],
                      ['VAT number', account?.vatNumber || '—'],
                      ['Contact', account?.contactName || user.name || '—'],
                      ['Email', user.email],
                      ['Phone', account?.phone || user.phone || '—'],
                      ['Partner since', formatDate(account?.createdAt)],
                      ['Reviewed', formatDate(account?.reviewedAt)],
                      ['Trade discount', `${discountPct}%`],
                      ['Price list', account ? titleCase(account.priceList) : 'Partner'],
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-6 border-b border-graphite/10 pb-3 last:border-0 last:pb-0">
                        <dt className="text-graphite/45">{label}</dt>
                        <dd className="text-right font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="flex flex-col justify-between border border-graphite/10 bg-graphite p-6 text-paper md:p-8">
                  <div>
                    <Building2 className="h-5 w-5 text-electric-soft" strokeWidth={1.5} />
                    <h2 className="mt-5 max-w-[14ch] text-[34px] font-medium leading-[0.92] tracking-[-0.045em]">
                      Your studio desk is <em className="serif font-normal italic text-electric-soft">open.</em>
                    </h2>
                    <p className="mt-5 max-w-md text-[13px] leading-relaxed text-paper/55">
                      Need a bespoke run, a finish sample box, or a joint site visit? Your partner liaison replies within 48 hours.
                    </p>
                    <a href="mailto:studio@atelierzero.studio?subject=B2B%20partner%20enquiry" className="btn-light btn-sm mt-7">Write to the studio <ArrowUpRight /></a>
                  </div>
                  <div className="mt-10 flex flex-wrap gap-3 border-t border-white/10 pt-6">
                    <Link href="/account?tab=profile" className="text-[10px] font-semibold uppercase tracking-wide2 text-paper/60 transition hover:text-paper">Account settings ↗</Link>
                    <Link href="/configurator" className="text-[10px] font-semibold uppercase tracking-wide2 text-paper/60 transition hover:text-paper">Open configurator ↗</Link>
                    <Link href="/shop" className="text-[10px] font-semibold uppercase tracking-wide2 text-paper/60 transition hover:text-paper">Browse collection ↗</Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      <SiteFooter />
    </>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  Entry point                                                               */
/* ────────────────────────────────────────────────────────────────────────── */

export function B2bPortal() {
  const { user, loading, refresh } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[78vh] flex-col items-center justify-center gap-4 pt-[var(--nav-height)]">
        <Spinner className="h-6 w-6 text-electric" />
        <p className="text-[10px] font-semibold uppercase tracking-micro text-graphite/40">Opening the B2B studio…</p>
      </div>
    );
  }

  if (!user) return <ProgrammeLanding />;
  if (user.role !== 'B2B') return <ApplicationView user={user} onChanged={async () => { await refresh(); }} />;
  return <PartnerPortal user={user} />;
}
