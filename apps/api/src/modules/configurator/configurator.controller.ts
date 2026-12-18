import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Patch, Post } from '@nestjs/common';
import type { ConfigurationDto } from '@atelier-zero/shared-types';
import {
  calculateConfigurationSchema,
  createConfigurationSchema,
  updateConfigurationSchema,
  type CalculateConfigurationInput,
  type CreateConfigurationInput,
  type UpdateConfigurationInput,
} from '@atelier-zero/shared-validation';
import { CurrentUser, OptionalAuth, Public, type AuthUser } from '../../common/decorators/auth.decorators';
import { zodPipe } from '../../common/pipes/zod.pipe';
import { ConfiguratorService, type ConfigActor } from './configurator.service';

function actorOf(user: AuthUser | undefined, configToken: string | undefined): ConfigActor {
  return { userId: user?.id ?? null, guestToken: configToken?.trim() || null };
}

@Controller('configurations')
export class ConfiguratorController {
  constructor(private readonly configurator: ConfiguratorService) {}

  /** Create a configuration as a guest (returns an editToken) or as an authenticated user. */
  @OptionalAuth()
  @Post()
  create(
    @CurrentUser() user: AuthUser | undefined,
    @Body(zodPipe(createConfigurationSchema)) input: CreateConfigurationInput,
  ): Promise<ConfigurationDto> {
    return this.configurator.create({ userId: user?.id ?? null, guestToken: null }, input);
  }

  /** Save a shared configuration into the signed-in user's library. */
  @Post(':id/save')
  saveCopy(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body('name') name?: string,
  ): Promise<ConfigurationDto> {
    return this.configurator.duplicateForUser(user.id, id, name);
  }

  /** Fetch a saved or shared configuration (public via unique ID). */
  @Public()
  @Get(':id')
  get(@Param('id') id: string): Promise<ConfigurationDto> {
    return this.configurator.get(id);
  }

  @OptionalAuth()
  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser | undefined,
    @Param('id') id: string,
    @Headers('x-config-token') configToken: string | undefined,
    @Body(zodPipe(updateConfigurationSchema)) input: UpdateConfigurationInput,
  ): Promise<ConfigurationDto> {
    return this.configurator.update(id, actorOf(user, configToken), input);
  }

  /** Authoritative server-side price + compatibility calculation. */
  @OptionalAuth()
  @HttpCode(200)
  @Post(':id/calculate')
  calculate(
    @CurrentUser() user: AuthUser | undefined,
    @Param('id') id: string,
    @Headers('x-config-token') configToken: string | undefined,
    @Body(zodPipe(calculateConfigurationSchema)) input: CalculateConfigurationInput,
  ): Promise<ConfigurationDto> {
    return this.configurator.calculate(id, actorOf(user, configToken), input);
  }

  @Get()
  listMine(@CurrentUser() user: AuthUser): Promise<ConfigurationDto[]> {
    return this.configurator.listMine(user.id);
  }

  @Delete(':id')
  deleteMine(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<{ success: boolean }> {
    return this.configurator.deleteMine(user.id, id);
  }
}
