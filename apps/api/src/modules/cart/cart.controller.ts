import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { CartDto } from '@atelier-zero/shared-types';
import {
  cartAddSchema,
  cartUpdateSchema,
  type CartAddInput,
  type CartUpdateInput,
} from '@atelier-zero/shared-validation';
import { CurrentUser, OptionalAuth, type AuthUser } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { CartService, type CartActor, type CartResult } from './cart.service';

@OptionalAuth()
@Controller('cart')
export class CartController {
  constructor(
    private readonly cart: CartService,
    private readonly config: ConfigService,
  ) {}

  private cartCookieName(): string {
    return 'az_cart';
  }

  private incomingToken(req: Request, headerToken?: string): string | null {
    const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
    return cookies?.[this.cartCookieName()] || headerToken?.trim() || null;
  }

  private actor(user: AuthUser | undefined, req: Request, headerToken?: string): CartActor {
    return { userId: user?.id ?? null, guestToken: this.incomingToken(req, headerToken) };
  }

  private applyCookie(res: Response, result: CartResult, hadGuestToken: boolean): void {
    const webUrl = this.config.get<string>('WEB_URL') || 'http://localhost:3000';
    const options = {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: webUrl.startsWith('https://'),
      path: '/',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    };
    if (result.guestToken) {
      res.cookie(this.cartCookieName(), result.guestToken, options);
    } else if (hadGuestToken) {
      res.clearCookie(this.cartCookieName(), { path: '/' });
    }
  }

  private finish(res: Response, result: CartResult, actor: CartActor): CartDto {
    this.applyCookie(res, result, Boolean(actor.guestToken));
    return result.cart;
  }

  @Get()
  async get(
    @CurrentUser() user: AuthUser | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-cart-token') headerToken?: string,
  ): Promise<CartDto> {
    const actor = this.actor(user, req, headerToken);
    const result = await this.cart.getCart(actor);
    return this.finish(res, result, actor);
  }

  @Post('items')
  async addItem(
    @CurrentUser() user: AuthUser | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body(zodPipe(cartAddSchema)) input: CartAddInput,
    @Headers('x-cart-token') headerToken?: string,
    @Headers('x-config-token') configToken?: string,
  ): Promise<CartDto> {
    const actor = this.actor(user, req, headerToken);
    const result = await this.cart.addItem(actor, input, configToken);
    return this.finish(res, result, actor);
  }

  @Patch('items/:id')
  async updateItem(
    @CurrentUser() user: AuthUser | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('id') id: string,
    @Body(zodPipe(cartUpdateSchema)) input: CartUpdateInput,
    @Headers('x-cart-token') headerToken?: string,
  ): Promise<CartDto> {
    const actor = this.actor(user, req, headerToken);
    const result = await this.cart.updateItem(actor, id, input.quantity);
    return this.finish(res, result, actor);
  }

  @Delete('items/:id')
  async removeItem(
    @CurrentUser() user: AuthUser | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('id') id: string,
    @Headers('x-cart-token') headerToken?: string,
  ): Promise<CartDto> {
    const actor = this.actor(user, req, headerToken);
    const result = await this.cart.removeItem(actor, id);
    return this.finish(res, result, actor);
  }

  @Delete()
  async clear(
    @CurrentUser() user: AuthUser | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Headers('x-cart-token') headerToken?: string,
  ): Promise<CartDto> {
    const actor = this.actor(user, req, headerToken);
    const result = await this.cart.clear(actor);
    return this.finish(res, result, actor);
  }
}
