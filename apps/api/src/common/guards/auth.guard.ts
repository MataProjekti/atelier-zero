import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_OPTIONAL_AUTH_KEY, IS_PUBLIC_KEY, type AuthUser } from '../decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';

export function extractToken(request: Request): string | null {
  const header = request.headers.authorization;
  if (typeof header === 'string' && header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7).trim() || null;
  }
  const cookies = (request as Request & { cookies?: Record<string, string> }).cookies;
  const cookieName = process.env.COOKIE_NAME || 'az_token';
  const cookieToken = cookies?.[cookieName];
  return cookieToken || null;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets) ?? false;
    const isOptional = this.reflector.getAllAndOverride<boolean>(IS_OPTIONAL_AUTH_KEY, targets) ?? false;
    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = extractToken(request);

    if (!token) {
      if (isPublic || isOptional) return true;
      throw new UnauthorizedException('Authentication required.');
    }

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; email: string; role: string }>(token, {
        secret: process.env.JWT_SECRET || 'atelier-zero-local-development-secret-change-me',
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, name: true, role: true },
      });
      if (!user) throw new Error('User no longer exists');
      request.user = user as AuthUser;
      return true;
    } catch {
      if (isPublic || isOptional) return true;
      throw new UnauthorizedException('Your session is invalid or has expired.');
    }
  }
}
