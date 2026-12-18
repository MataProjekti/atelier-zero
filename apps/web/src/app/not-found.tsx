import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SiteFooter } from '@/components/layout/SiteFooter';

export default function NotFound() {
  return (
    <>
      <section className="container-x flex min-h-[88vh] flex-col justify-center pb-20 pt-36">
        <p className="eyebrow">Error 404</p>
        <h1 className="display mt-7 max-w-[11ch] text-[clamp(3.6rem,11vw,10rem)]">
          This room is <span className="serif italic font-normal">empty.</span>
        </h1>
        <p className="mt-7 max-w-md text-[15px] leading-relaxed text-graphite/60">
          The page you were looking for has been moved, archived, or never existed. Return to the showroom to continue.
        </p>
        <div className="mt-9">
          <Link href="/" className="btn-primary">
            <ArrowLeft /> Back to the showroom
          </Link>
        </div>
        <p className="mt-16 select-none text-[clamp(7rem,26vw,26rem)] font-medium leading-[0.75] tracking-[-0.08em] text-graphite/[0.055]" aria-hidden>
          404
        </p>
      </section>
      <SiteFooter />
    </>
  );
}
