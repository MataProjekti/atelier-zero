import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import type {
  B2BProjectDto,
  B2BQuoteDto,
  BespokeRequestDto,
  BespokeStatus,
  BusinessAccountDto,
  QuoteStatus,
} from '@atelier-zero/shared-types';
import {
  b2bAccountReviewSchema,
  bespokeSchema,
  bespokeUpdateSchema,
  businessApplicationSchema,
  projectItemSchema,
  projectSchema,
  projectUpdateSchema,
  quoteSchema,
  quoteStatusSchema,
  type BespokeInput,
  type BusinessApplicationInput,
  type ProjectInput,
  type QuoteInput,
} from '@atelier-zero/shared-validation';
import { CurrentUser, Roles, type AuthUser } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { B2bService } from './b2b.service';

@Controller('b2b')
export class B2bController {
  constructor(private readonly b2b: B2bService) {}

  /** Any signed-in customer can apply. Approval upgrades the role to an approved B2B partner. */
  @Post('apply')
  apply(
    @CurrentUser() user: AuthUser,
    @Body(zodPipe(businessApplicationSchema)) input: BusinessApplicationInput,
  ): Promise<BusinessAccountDto> {
    return this.b2b.apply(user.id, input);
  }

  @Roles('B2B')
  @Get('account')
  account(@CurrentUser() user: AuthUser): Promise<BusinessAccountDto | null> {
    return this.b2b.getAccount(user.id);
  }

  // ── Projects ───────────────────────────────────────────────────────────────

  @Roles('B2B')
  @Get('projects')
  listProjects(@CurrentUser() user: AuthUser): Promise<B2BProjectDto[]> {
    return this.b2b.listProjects(user.id);
  }

  @Roles('B2B')
  @Post('projects')
  createProject(
    @CurrentUser() user: AuthUser,
    @Body(zodPipe(projectSchema)) input: ProjectInput,
  ): Promise<B2BProjectDto> {
    return this.b2b.createProject(user.id, input);
  }

  @Roles('B2B')
  @Get('projects/:id')
  getProject(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<B2BProjectDto> {
    return this.b2b.getProject(user.id, id);
  }

  @Roles('B2B')
  @Patch('projects/:id')
  updateProject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(zodPipe(projectUpdateSchema)) input: Partial<ProjectInput>,
  ): Promise<B2BProjectDto> {
    return this.b2b.updateProject(user.id, id, input);
  }

  @Roles('B2B')
  @Delete('projects/:id')
  deleteProject(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ success: boolean }> {
    return this.b2b.deleteProject(user.id, id);
  }

  @Roles('B2B')
  @Post('projects/:id/items')
  addProjectItem(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(zodPipe(projectItemSchema)) input: { configurationId: string; quantity: number; note?: string | null },
  ): Promise<B2BProjectDto> {
    return this.b2b.addProjectItem(user.id, id, input);
  }

  @Roles('B2B')
  @Delete('projects/:id/items/:itemId')
  removeProjectItem(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ): Promise<B2BProjectDto> {
    return this.b2b.removeProjectItem(user.id, id, itemId);
  }

  // ── Quotations ─────────────────────────────────────────────────────────────

  @Roles('B2B')
  @Get('quotes')
  listQuotes(@CurrentUser() user: AuthUser): Promise<B2BQuoteDto[]> {
    return this.b2b.listQuotes(user.id);
  }

  @Roles('B2B')
  @Post('quotes')
  createQuote(
    @CurrentUser() user: AuthUser,
    @Body(zodPipe(quoteSchema)) input: QuoteInput,
  ): Promise<B2BQuoteDto> {
    return this.b2b.createQuote(user.id, input);
  }

  @Roles('B2B')
  @Get('quotes/:id/pdf')
  async quotePdf(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Res() res: Response,
  ): Promise<void> {
    const pdf = await this.b2b.quotePdf(user.id, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="ATELIER-ZERO-${pdf.filename.replace(/[^a-zA-Z0-9._-]/g, '-')}"`);
    res.setHeader('Content-Length', String(pdf.bytes.length));
    res.send(Buffer.from(pdf.bytes));
  }

  @Roles('B2B')
  @Get('quotes/:id')
  getQuote(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<B2BQuoteDto> {
    return this.b2b.getQuote(user.id, id);
  }

  @Roles('B2B')
  @Patch('quotes/:id/status')
  updateQuoteStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(zodPipe(quoteStatusSchema)) input: { status: QuoteStatus },
  ): Promise<B2BQuoteDto> {
    return this.b2b.updateQuoteStatus(user.id, id, input.status);
  }

  // ── Bespoke manufacturing requests ─────────────────────────────────────────

  @Roles('B2B')
  @Get('bespoke-requests')
  listBespoke(@CurrentUser() user: AuthUser): Promise<BespokeRequestDto[]> {
    return this.b2b.listBespoke(user.id);
  }

  @Roles('B2B')
  @Post('bespoke-requests')
  createBespoke(
    @CurrentUser() user: AuthUser,
    @Body(zodPipe(bespokeSchema)) input: BespokeInput,
  ): Promise<BespokeRequestDto> {
    return this.b2b.createBespoke(user.id, input);
  }
}

@Roles('ADMIN')
@Controller('admin/b2b')
export class AdminB2bController {
  constructor(private readonly b2b: B2bService) {}

  @Get('accounts')
  listAccounts(): Promise<BusinessAccountDto[]> {
    return this.b2b.adminListAccounts();
  }

  @Patch('accounts/:id')
  reviewAccount(
    @Param('id') id: string,
    @Body(zodPipe(b2bAccountReviewSchema)) input: { approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED'; discountRate?: number; priceList?: string },
  ): Promise<BusinessAccountDto> {
    return this.b2b.adminReviewAccount(id, input);
  }

  @Get('bespoke')
  listBespoke(): Promise<(BespokeRequestDto & { companyName: string })[]> {
    return this.b2b.adminListBespoke();
  }

  @Patch('bespoke/:id')
  updateBespoke(
    @Param('id') id: string,
    @Body(zodPipe(bespokeUpdateSchema)) input: { status: BespokeStatus; adminResponse?: string | null },
  ): Promise<BespokeRequestDto> {
    return this.b2b.adminUpdateBespoke(id, input);
  }
}
