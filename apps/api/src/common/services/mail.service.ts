import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { RedisService } from './redis.service';

export interface EmailLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
  configurationSummary?: string | null;
}

export interface OrderConfirmationJob {
  type: 'order_confirmation';
  to: string;
  orderNumber: string;
  total: number;
  currency: string;
  items: EmailLineItem[];
  demo: boolean;
}

export interface RefundConfirmationJob {
  type: 'refund_confirmation';
  to: string;
  orderNumber: string;
  amount: number;
  currency: string;
}

type EmailJob = OrderConfirmationJob | RefundConfirmationJob;

/**
 * Transactional email. Jobs are pushed to Redis and delivered by a worker.
 * When SMTP is not configured (local dev), emails are rendered and logged.
 */
@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger('MailService');
  private transporter: Transporter | null = null;
  private readonly from: string;

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {
    this.from = this.config.get<string>('EMAIL_FROM') || 'ATELIER ZERO <studio@atelierzero.studio>';
  }

  onModuleInit(): void {
    this.redis.registerProcessor(async (job) => this.deliver(job as unknown as EmailJob));
    const host = this.config.get<string>('SMTP_HOST');
    if (host) {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(this.config.get<string>('SMTP_PORT') || 587),
        secure: Number(this.config.get<string>('SMTP_PORT') || 587) === 465,
        auth: this.config.get<string>('SMTP_USER')
          ? { user: this.config.get<string>('SMTP_USER'), pass: this.config.get<string>('SMTP_PASS') }
          : undefined,
      });
      this.logger.log('SMTP transport configured — transactional email enabled.');
    } else {
      this.logger.log('SMTP is not configured — queued emails will be logged.');
    }
  }

  async queueOrderConfirmation(job: Omit<OrderConfirmationJob, 'type'>): Promise<void> {
    await this.redis.enqueueEmail({ type: 'order_confirmation', ...job });
  }

  async queueRefundConfirmation(job: Omit<RefundConfirmationJob, 'type'>): Promise<void> {
    await this.redis.enqueueEmail({ type: 'refund_confirmation', ...job });
  }

  private async deliver(job: EmailJob): Promise<void> {
    if (job.type === 'order_confirmation') {
      const html = this.renderOrderConfirmation(job);
      await this.send(job.to, `Your ATELIER ZERO order ${job.orderNumber}`, html, `order:${job.orderNumber}`);
      return;
    }
    if (job.type === 'refund_confirmation') {
      const html = this.renderRefund(job);
      await this.send(job.to, `Refund issued for order ${job.orderNumber}`, html, `refund:${job.orderNumber}`);
    }
  }

  private async send(to: string, subject: string, html: string, reference: string): Promise<void> {
    if (!this.transporter) {
      this.logger.log(`[email queued→logged] ${reference} → ${to} — "${subject}"`);
      return;
    }
    await this.transporter.sendMail({ from: this.from, to, subject, html });
    this.logger.log(`[email sent] ${reference} → ${to}`);
  }

  private money(amount: number, currency: string): string {
    return new Intl.NumberFormat('en-IE', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  }

  private shell(title: string, body: string): string {
    return `<!doctype html><html><body style="margin:0;background:#F2EFE7;color:#111214;font-family:Arial,Helvetica,sans-serif">
      <div style="max-width:640px;margin:0 auto;padding:40px 28px">
        <div style="font-size:13px;letter-spacing:0.28em;font-weight:700">ATELIER ZERO</div>
        <div style="height:1px;background:#C9C5BB;margin:22px 0 34px"></div>
        <h1 style="font-size:34px;line-height:1.05;letter-spacing:-0.03em;margin:0 0 18px;font-weight:500">${title}</h1>
        ${body}
        <div style="height:1px;background:#C9C5BB;margin:36px 0 20px"></div>
        <p style="font-size:12px;color:#6B6E75;line-height:1.6;margin:0">ATELIER ZERO · Studio for light, form and object.<br/>This message was sent by the ATELIER ZERO studio system.</p>
      </div></body></html>`;
  }

  private renderOrderConfirmation(job: OrderConfirmationJob): string {
    const rows = job.items
      .map(
        (item) => `<tr>
          <td style="padding:12px 0;border-bottom:1px solid #E0DCD2;font-size:14px">${this.escape(item.name)}
            ${item.configurationSummary ? `<div style="font-size:12px;color:#6B6E75;margin-top:4px">${this.escape(item.configurationSummary)}</div>` : ''}
          </td>
          <td style="padding:12px 0;border-bottom:1px solid #E0DCD2;font-size:14px;text-align:center">× ${item.quantity}</td>
          <td style="padding:12px 0;border-bottom:1px solid #E0DCD2;font-size:14px;text-align:right">${this.money(item.unitPrice * item.quantity, job.currency)}</td>
        </tr>`,
      )
      .join('');
    const body = `
      <p style="font-size:15px;line-height:1.7;color:#36383D;margin:0 0 22px">
        Thank you. Your order <strong>${job.orderNumber}</strong> is confirmed and has entered the studio's production schedule.
        ${job.demo ? '<br/><span style="color:#1F4BFF">This confirmation was produced with the local demo payment simulator.</span>' : ''}
      </p>
      <table style="width:100%;border-collapse:collapse">${rows}
        <tr><td style="padding:16px 0 0;font-size:13px;letter-spacing:0.14em;text-transform:uppercase">Total</td>
        <td></td><td style="padding:16px 0 0;text-align:right;font-size:20px;font-weight:600">${this.money(job.total, job.currency)}</td></tr>
      </table>
      <p style="font-size:13px;color:#6B6E75;line-height:1.7;margin-top:26px">Every object is assembled by hand in our Lisbon studio. We will write again when your piece is ready to ship.</p>`;
    return this.shell('Order confirmed.', body);
  }

  private renderRefund(job: RefundConfirmationJob): string {
    const body = `
      <p style="font-size:15px;line-height:1.7;color:#36383D;margin:0 0 22px">
        A refund of <strong>${this.money(job.amount, job.currency)}</strong> has been issued for order <strong>${job.orderNumber}</strong>.
        Your bank may take 5–10 business days to show the credit.
      </p>`;
    return this.shell('Refund issued.', body);
  }

  private escape(value: string): string {
    return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] || char);
  }
}
