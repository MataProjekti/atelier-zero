import { Body, Controller, Get, Patch, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
  type LoginInput,
  type RegisterInput,
  type UpdateProfileInput,
} from '@atelier-zero/shared-validation';
import type { AuthResponse, UserDto } from '@atelier-zero/shared-types';
import { CurrentUser, OptionalAuth, Public, type AuthUser } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  private cookieName(): string {
    return this.config.get<string>('COOKIE_NAME') || 'az_token';
  }

  private cookieOptions() {
    const webUrl = this.config.get<string>('WEB_URL') || 'http://localhost:3000';
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: webUrl.startsWith('https://'),
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }

  @Public()
  @Post('register')
  async register(
    @Body(zodPipe(registerSchema)) input: RegisterInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const result = await this.auth.register(input);
    if (result.accessToken) res.cookie(this.cookieName(), result.accessToken, this.cookieOptions());
    return result;
  }

  @Public()
  @Post('login')
  async login(
    @Body(zodPipe(loginSchema)) input: LoginInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const result = await this.auth.login(input);
    if (result.accessToken) res.cookie(this.cookieName(), result.accessToken, this.cookieOptions());
    return result;
  }

  @OptionalAuth()
  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response): { success: boolean } {
    res.clearCookie(this.cookieName(), { path: '/' });
    return { success: true };
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<UserDto> {
    return this.auth.me(user.id);
  }

  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthUser,
    @Body(zodPipe(updateProfileSchema)) input: UpdateProfileInput,
  ): Promise<UserDto> {
    return this.auth.updateProfile(user.id, input);
  }
}
