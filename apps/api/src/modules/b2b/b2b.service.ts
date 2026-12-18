import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  B2BProjectDto,
  B2BQuoteDto,
  B2BQuoteItemDto,
  BespokeRequestDto,
  BespokeStatus,
  BusinessAccountDto,
  ProjectStatus,
  QuoteStatus,
} from '@atelier-zero/shared-types';
import type {
  BespokeInput,
  BusinessApplicationInput,
  ProjectInput,
  QuoteInput,
} from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import {
  asJsonArray,
  asJsonObject,
  iso,
  isoRequired,
  randomToken,
  roundMoney,
  toNumber,
} from '../../common/utils/helpers';
import { ConfiguratorService } from '../configurator/configurator.service';
import { toBusinessAccountDto } from '../users/user.mapper';
import { buildQuotePdf } from './quote-pdf';

const PROJECT_INCLUDE = {
  items: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.B2BProjectInclude;

type ProjectWithItems = Prisma.B2BProjectGetPayload<{ include: typeof PROJECT_INCLUDE }>;
type AccountWithUser = Prisma.BusinessAccountGetPayload<{
  include: { user: { select: { id: true; email: true; name: true; role: true } } };
}>;

@Injectable()
export class B2bService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configurator: ConfiguratorService,
  ) {}

  // ── Accounts ───────────────────────────────────────────────────────────────

  async apply(userId: string, input: BusinessApplicationInput): Promise<BusinessAccountDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found.');
    if (user.role === 'ADMIN') throw new BadRequestException('Admin accounts cannot open a business account.');
    const existing = await this.prisma.businessAccount.findUnique({ where: { userId } });
    if (existing) throw new ConflictException('A business account already exists for this user.');

    await this.prisma.$transaction(async (tx) => {
      await tx.businessAccount.create({
        data: {
          userId,
          companyName: input.companyName,
          vatNumber: input.vatNumber?.trim() || null,
          contactName: input.contactName?.trim() || user.name,
          phone: input.phone?.trim() || null,
          approvalStatus: 'PENDING',
          discountRate: 0.15,
          priceList: 'ARCHITECT',
        },
      });
      if (user.role !== 'B2B') await tx.user.update({ where: { id: userId }, data: { role: 'B2B' } });
    });
    const account = await this.prisma.businessAccount.findUniqueOrThrow({
      where: { userId },
      include: { user: { select: { id: true, email: true, name: true, role: true } } },
    });
    return toBusinessAccountDto(account);
  }

  async getAccount(userId: string): Promise<BusinessAccountDto | null> {
    const account = await this.prisma.businessAccount.findUnique({
      where: { userId },
      include: { user: { select: { id: true, email: true, name: true, role: true } } },
    });
    return account ? toBusinessAccountDto(account) : null;
  }

  private async requireAccount(userId: string, requireApproved = true): Promise<AccountWithUser> {
    const account = await this.prisma.businessAccount.findUnique({
      where: { userId },
      include: { user: { select: { id: true, email: true, name: true, role: true } } },
    });
    if (!account) throw new NotFoundException('Business account not found. Submit a partner application first.');
    if (requireApproved && account.approvalStatus !== 'APPROVED') {
      throw new ForbiddenException(
        account.approvalStatus === 'REJECTED'
          ? 'Your business account application was declined. Contact the studio for a review.'
          : 'Your business account is waiting for studio approval.',
      );
    }
    return account;
  }

  // ── Projects ───────────────────────────────────────────────────────────────

  private async mapProject(project: ProjectWithItems): Promise<B2BProjectDto> {
    const items = await Promise.all(
      project.items.map(async (item) => {
        let configuration;
        try {
          configuration = await this.configurator.get(item.configurationId);
        } catch {
          configuration = undefined;
        }
        return {
          id: item.id,
          projectId: item.projectId,
          configurationId: item.configurationId,
          quantity: item.quantity,
          note: item.note,
          ...(configuration ? { configuration } : {}),
        };
      }),
    );
    return {
      id: project.id,
      businessAccountId: project.businessAccountId,
      name: project.name,
      clientName: project.clientName,
      status: project.status as ProjectStatus,
      notes: project.notes,
      createdAt: isoRequired(project.createdAt),
      updatedAt: isoRequired(project.updatedAt),
      items,
    };
  }

  async listProjects(userId: string): Promise<B2BProjectDto[]> {
    const account = await this.requireAccount(userId);
    const projects = await this.prisma.b2BProject.findMany({
      where: { businessAccountId: account.id },
      orderBy: { updatedAt: 'desc' },
      include: PROJECT_INCLUDE,
    });
    return Promise.all(projects.map((project) => this.mapProject(project)));
  }

  private async ownedProject(userId: string, projectId: string): Promise<{ account: AccountWithUser; project: ProjectWithItems }> {
    const account = await this.requireAccount(userId);
    const project = await this.prisma.b2BProject.findFirst({
      where: { id: projectId, businessAccountId: account.id },
      include: PROJECT_INCLUDE,
    });
    if (!project) throw new NotFoundException('Project not found.');
    return { account, project };
  }

  async getProject(userId: string, projectId: string): Promise<B2BProjectDto> {
    const { project } = await this.ownedProject(userId, projectId);
    return this.mapProject(project);
  }

  async createProject(userId: string, input: ProjectInput): Promise<B2BProjectDto> {
    const account = await this.requireAccount(userId);
    const project = await this.prisma.b2BProject.create({
      data: {
        businessAccountId: account.id,
        name: input.name,
        clientName: input.clientName?.trim() || null,
        status: input.status ?? 'ACTIVE',
        notes: input.notes?.trim() || null,
      },
      include: PROJECT_INCLUDE,
    });
    return this.mapProject(project);
  }

  async updateProject(userId: string, projectId: string, input: Partial<ProjectInput>): Promise<B2BProjectDto> {
    const { project } = await this.ownedProject(userId, projectId);
    const updated = await this.prisma.b2BProject.update({
      where: { id: project.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.clientName !== undefined ? { clientName: input.clientName?.trim() || null } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
      },
      include: PROJECT_INCLUDE,
    });
    return this.mapProject(updated);
  }

  async deleteProject(userId: string, projectId: string): Promise<{ success: boolean }> {
    const { project } = await this.ownedProject(userId, projectId);
    await this.prisma.b2BProject.delete({ where: { id: project.id } });
    return { success: true };
  }

  async addProjectItem(
    userId: string,
    projectId: string,
    input: { configurationId: string; quantity: number; note?: string | null },
  ): Promise<B2BProjectDto> {
    const { project } = await this.ownedProject(userId, projectId);
    const config = await this.prisma.configuration.findUnique({ where: { id: input.configurationId } });
    if (!config) throw new NotFoundException('Configuration not found.');
    if (config.userId !== userId) {
      throw new ForbiddenException('Only configurations saved in your own library can be added to a project.');
    }
    const existing = await this.prisma.b2BProjectItem.findUnique({
      where: { projectId_configurationId: { projectId: project.id, configurationId: config.id } },
    });
    if (existing) {
      await this.prisma.b2BProjectItem.update({
        where: { id: existing.id },
        data: { quantity: input.quantity, ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}) },
      });
    } else {
      await this.prisma.b2BProjectItem.create({
        data: {
          projectId: project.id,
          configurationId: config.id,
          quantity: input.quantity,
          note: input.note?.trim() || null,
        },
      });
    }
    return this.getProject(userId, project.id);
  }

  async removeProjectItem(userId: string, projectId: string, itemId: string): Promise<B2BProjectDto> {
    const { project } = await this.ownedProject(userId, projectId);
    const result = await this.prisma.b2BProjectItem.deleteMany({ where: { id: itemId, projectId: project.id } });
    if (result.count === 0) throw new NotFoundException('Project item not found.');
    return this.getProject(userId, project.id);
  }

  // ── Quotes ─────────────────────────────────────────────────────────────────

  private mapQuote(quote: Prisma.B2BQuoteGetPayload<object>): B2BQuoteDto {
    return {
      id: quote.id,
      quoteNumber: quote.quoteNumber,
      businessAccountId: quote.businessAccountId,
      projectId: quote.projectId,
      title: quote.title,
      status: quote.status as QuoteStatus,
      subtotal: toNumber(quote.subtotal),
      discountRate: toNumber(quote.discountRate),
      discountAmount: toNumber(quote.discountAmount),
      total: toNumber(quote.total),
      currency: quote.currency,
      notes: quote.notes,
      validUntil: iso(quote.validUntil),
      items: asJsonArray<B2BQuoteItemDto>(quote.items),
      createdAt: isoRequired(quote.createdAt),
      updatedAt: isoRequired(quote.updatedAt),
    };
  }

  private parseDate(value: string | null | undefined, field: string): Date | null {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException(`${field} is not a valid date.`);
    return date;
  }

  private async nextQuoteNumber(): Promise<string> {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = `AZ-Q-${year}-${randomToken(3).toUpperCase()}`;
      const exists = await this.prisma.b2BQuote.findUnique({ where: { quoteNumber: candidate }, select: { id: true } });
      if (!exists) return candidate;
    }
    return `AZ-Q-${year}-${randomToken(5).toUpperCase()}`;
  }

  async listQuotes(userId: string): Promise<B2BQuoteDto[]> {
    const account = await this.requireAccount(userId);
    const quotes = await this.prisma.b2BQuote.findMany({
      where: { businessAccountId: account.id },
      orderBy: { createdAt: 'desc' },
    });
    return quotes.map((quote) => this.mapQuote(quote));
  }

  private async ownedQuote(userId: string, quoteId: string) {
    const account = await this.requireAccount(userId);
    const quote = await this.prisma.b2BQuote.findFirst({
      where: { id: quoteId, businessAccountId: account.id },
      include: { project: { select: { name: true } } },
    });
    if (!quote) throw new NotFoundException('Quotation not found.');
    return { account, quote };
  }

  async getQuote(userId: string, quoteId: string): Promise<B2BQuoteDto> {
    const { quote } = await this.ownedQuote(userId, quoteId);
    return this.mapQuote(quote);
  }

  /**
   * Build a partner quotation. Every configured line is re-priced by the
   * authoritative ConfiguratorService before the partner discount is applied.
   */
  async createQuote(userId: string, input: QuoteInput): Promise<B2BQuoteDto> {
    const account = await this.requireAccount(userId);
    const discountRate = toNumber(account.discountRate);

    let projectId: string | null = null;
    let projectName: string | null = null;
    let requested: { configurationId: string; quantity: number }[] = input.items ?? [];

    if (input.projectId) {
      const project = await this.prisma.b2BProject.findFirst({
        where: { id: input.projectId, businessAccountId: account.id },
        include: { items: true },
      });
      if (!project) throw new NotFoundException('Project not found.');
      projectId = project.id;
      projectName = project.name;
      if (requested.length === 0) {
        requested = project.items.map((item) => ({ configurationId: item.configurationId, quantity: item.quantity }));
      }
    }
    if (requested.length === 0) throw new BadRequestException('Add at least one configured object to the quotation.');

    // De-duplicate repeated configurations by summing quantity.
    const merged = new Map<string, number>();
    for (const item of requested) {
      merged.set(item.configurationId, (merged.get(item.configurationId) ?? 0) + item.quantity);
    }

    const items: B2BQuoteItemDto[] = [];
    for (const [configurationId, quantity] of merged) {
      if (quantity < 1 || quantity > 50) throw new BadRequestException('Quotation line quantities must be between 1 and 50.');
      const config = await this.prisma.configuration.findUnique({ where: { id: configurationId } });
      if (!config) throw new NotFoundException('A configuration in this quotation no longer exists.');
      if (config.userId !== userId) {
        throw new ForbiddenException('Only configurations saved in your own library can be quoted at partner pricing.');
      }
      const priced = await this.configurator.recalculateForOrder(configurationId);
      const listUnitPrice = priced.breakdown.total;
      const b2bUnitPrice = roundMoney(listUnitPrice * (1 - discountRate));
      items.push({
        configurationId,
        productId: priced.configuration.productId,
        productName: priced.configuration.productName ?? priced.detail.name,
        productSlug: priced.configuration.productSlug ?? priced.detail.slug,
        imageUrl: priced.configuration.productImageUrl ?? priced.detail.imageUrl,
        configurationSummary: priced.summary,
        configurationVersion: priced.configuration.configurationVersion,
        listUnitPrice,
        b2bUnitPrice,
        quantity,
        lineTotal: roundMoney(b2bUnitPrice * quantity),
      });
    }

    const subtotal = roundMoney(items.reduce((sum, item) => sum + item.listUnitPrice * item.quantity, 0));
    const total = roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0));
    const discountAmount = roundMoney(subtotal - total);
    const validUntil = input.validUntil ? this.parseDate(input.validUntil, 'validUntil') : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const quoteNumber = await this.nextQuoteNumber();

    const quote = await this.prisma.b2BQuote.create({
      data: {
        quoteNumber,
        businessAccountId: account.id,
        projectId,
        title: input.title?.trim() || (projectName ? `${projectName} — partner quotation` : 'Partner quotation'),
        status: 'DRAFT',
        subtotal,
        discountRate,
        discountAmount,
        total,
        currency: 'EUR',
        notes: input.notes?.trim() || null,
        validUntil,
        items: items as unknown as Prisma.InputJsonValue,
      },
    });
    return this.mapQuote(quote);
  }

  async updateQuoteStatus(userId: string, quoteId: string, status: QuoteStatus): Promise<B2BQuoteDto> {
    const { quote } = await this.ownedQuote(userId, quoteId);
    const updated = await this.prisma.b2BQuote.update({ where: { id: quote.id }, data: { status } });
    return this.mapQuote(updated);
  }

  async quotePdf(userId: string, quoteId: string): Promise<{ bytes: Uint8Array; filename: string; quoteNumber: string }> {
    const { account, quote } = await this.ownedQuote(userId, quoteId);
    const pdfInput = {
      quoteNumber: quote.quoteNumber,
      title: quote.title,
      status: quote.status,
      createdAt: quote.createdAt,
      validUntil: quote.validUntil,
      currency: quote.currency,
      subtotal: toNumber(quote.subtotal),
      discountRate: toNumber(quote.discountRate),
      discountAmount: toNumber(quote.discountAmount),
      total: toNumber(quote.total),
      notes: quote.notes,
      items: asJsonArray<B2BQuoteItemDto>(quote.items),
      companyName: account.companyName,
      contactName: account.contactName,
      email: account.user.email,
      vatNumber: account.vatNumber,
      projectName: quote.project?.name ?? null,
    };
    const bytes = await buildQuotePdf(pdfInput);
    return { bytes, filename: `${quote.quoteNumber}.pdf`, quoteNumber: quote.quoteNumber };
  }

  // ── Bespoke requests ───────────────────────────────────────────────────────

  private mapBespoke(request: Prisma.BespokeRequestGetPayload<object>): BespokeRequestDto {
    const raw = asJsonObject(request);
    void raw;
    return {
      id: request.id,
      businessAccountId: request.businessAccountId,
      title: request.title,
      description: request.description,
      budget: request.budget === null ? null : toNumber(request.budget),
      targetDate: iso(request.targetDate),
      status: request.status as BespokeStatus,
      adminResponse: request.adminResponse,
      attachments: asJsonArray<unknown>(request.attachments).filter((item): item is string => typeof item === 'string'),
      createdAt: isoRequired(request.createdAt),
      updatedAt: isoRequired(request.updatedAt),
    };
  }

  async listBespoke(userId: string): Promise<BespokeRequestDto[]> {
    const account = await this.requireAccount(userId);
    const requests = await this.prisma.bespokeRequest.findMany({
      where: { businessAccountId: account.id },
      orderBy: { createdAt: 'desc' },
    });
    return requests.map((request) => this.mapBespoke(request));
  }

  async createBespoke(userId: string, input: BespokeInput): Promise<BespokeRequestDto> {
    const account = await this.requireAccount(userId);
    const request = await this.prisma.bespokeRequest.create({
      data: {
        businessAccountId: account.id,
        title: input.title,
        description: input.description,
        budget: input.budget ?? null,
        targetDate: this.parseDate(input.targetDate, 'targetDate'),
        attachments: (input.attachments ?? []) as Prisma.InputJsonValue,
      },
    });
    return this.mapBespoke(request);
  }

  // ── Admin ──────────────────────────────────────────────────────────────────

  async adminListAccounts(): Promise<BusinessAccountDto[]> {
    const accounts = await this.prisma.businessAccount.findMany({
      orderBy: [{ approvalStatus: 'asc' }, { createdAt: 'desc' }],
      include: { user: { select: { id: true, email: true, name: true, role: true } } },
    });
    return accounts.map((account) => toBusinessAccountDto(account));
  }

  async adminReviewAccount(
    accountId: string,
    input: { approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'; discountRate?: number; priceList?: string },
  ): Promise<BusinessAccountDto> {
    const existing = await this.prisma.businessAccount.findUnique({ where: { id: accountId } });
    if (!existing) throw new NotFoundException('Business account not found.');
    const account = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.businessAccount.update({
        where: { id: accountId },
        data: {
          ...(input.approvalStatus !== undefined
            ? { approvalStatus: input.approvalStatus, reviewedAt: new Date() }
            : {}),
          ...(input.discountRate !== undefined ? { discountRate: input.discountRate } : {}),
          ...(input.priceList !== undefined ? { priceList: input.priceList } : {}),
        },
      });
      if (input.approvalStatus === 'APPROVED') {
        await tx.user.updateMany({ where: { id: existing.userId, role: 'CUSTOMER' }, data: { role: 'B2B' } });
      }
      return tx.businessAccount.findUniqueOrThrow({
        where: { id: accountId },
        include: { user: { select: { id: true, email: true, name: true, role: true } } },
      });
    });
    return toBusinessAccountDto(account);
  }

  async adminListBespoke(): Promise<(BespokeRequestDto & { companyName: string })[]> {
    const requests = await this.prisma.bespokeRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: { businessAccount: { select: { companyName: true } } },
    });
    return requests.map((request) => ({ ...this.mapBespoke(request), companyName: request.businessAccount.companyName }));
  }

  async adminUpdateBespoke(
    id: string,
    input: { status: BespokeStatus; adminResponse?: string | null },
  ): Promise<BespokeRequestDto> {
    const existing = await this.prisma.bespokeRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Bespoke request not found.');
    const updated = await this.prisma.bespokeRequest.update({
      where: { id },
      data: { status: input.status, ...(input.adminResponse !== undefined ? { adminResponse: input.adminResponse } : {}) },
    });
    return this.mapBespoke(updated);
  }
}
