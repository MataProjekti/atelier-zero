import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { AuthResponse, UserDto } from '@atelier-zero/shared-types';
import type { LoginInput, RegisterInput, UpdateProfileInput } from '@atelier-zero/shared-validation';
import { PrismaService } from '../../common/prisma/prisma.service';
import { isoRequired } from '../../common/utils/helpers';
import { toBusinessAccountDto } from '../users/user.mapper';

type UserWithBusiness = Prisma.UserGetPayload<{ include: { businessAccount: true } }>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  toUserDto(user: UserWithBusiness): UserDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
      createdAt: isoRequired(user.createdAt),
      businessAccount: user.businessAccount ? toBusinessAccountDto(user.businessAccount) : null,
    };
  }

  private async sign(user: { id: string; email: string; role: string }): Promise<string> {
    return this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role });
  }

  async register(input: RegisterInput): Promise<AuthResponse> {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new ConflictException('An account with this email already exists.');

    const passwordHash = await bcrypt.hash(input.password, 12);
    try {
      const user = await this.prisma.user.create({
        data: { email: input.email, passwordHash, name: input.name, phone: input.phone ?? null },
        include: { businessAccount: true },
      });
      return { user: this.toUserDto(user), accessToken: await this.sign(user) };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists.');
      }
      throw error;
    }
  }

  async login(input: LoginInput): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: { businessAccount: true },
    });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    return { user: this.toUserDto(user), accessToken: await this.sign(user) };
  }

  async me(userId: string): Promise<UserDto> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { businessAccount: true },
    });
    return this.toUserDto(user);
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<UserDto> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
      },
      include: { businessAccount: true },
    });
    return this.toUserDto(user);
  }
}
