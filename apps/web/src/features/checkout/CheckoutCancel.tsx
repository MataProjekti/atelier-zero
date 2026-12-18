'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import { EASE } from '@/lib/motion';

export function CheckoutCancel() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId') ?? searchParams.get('order') ?? '';

  return (
    <div className="container-x flex min-h-[80vh] flex-col justify-center pb-24 pt-[calc(var(--nav-height)+3rem)]">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="max-w-3xl">
        <p className="eyebrow">Payment not completed</p>
        <h1 className="mt-7 text-[clamp(3rem,8vw,7.4rem)] font-medium leading-[0.85] tracking-[-0.058em]">
          Nothing was <em className="serif font-normal italic">charged.</em>
        </h1>
        <p className="mt-7 max-w-xl text-[15px] leading-relaxed text-graphite/60">
          Your payment was cancelled before it completed. Any stock held for this attempt is released automatically when the reservation timer runs out, so there is nothing for you to undo. Your selection is still waiting if you would like to try again.
        </p>
        {orderId && <p className="mt-4 text-[10px] uppercase tracking-wide2 text-graphite/35">Reference: {orderId}</p>}
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/checkout" className="btn-primary">
            <RotateCcw /> Return to checkout
          </Link>
          <Link href="/shop" className="btn-outline">
            Back to the collection <ArrowRight />
          </Link>
          <Link href="/" className="btn-outline">
            <ArrowLeft /> Showroom
          </Link>
        </div>
        <p className="mt-10 max-w-lg text-[12px] leading-relaxed text-graphite/45">
          If you had trouble paying or the reservation expired, write to <a href="mailto:studio@atelierzero.studio" className="link-line text-graphite">studio@atelierzero.studio</a> and the studio will help you complete the order or reserve stock manually.
        </p>
      </motion.div>
    </div>
  );
}
