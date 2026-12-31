import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { Paginated } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessItemParamsDto, BusinessParamsDto } from '../common/dto/id-params.dto';
import { ClientService } from './client.service';
import {
  type ClientDetailsDto,
  type ClientDto,
  type ClientListItemDto,
  ClientQueryDto,
  CreateClientDto,
  UpdateClientDto,
} from './dto/client.dto';

@Controller('businesses/:business_id/clients')
@UseGuards(AuthGuard)
export class ClientController {
  constructor(private readonly clients: ClientService) {}

  @Get()
  public list(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Query() query: ClientQueryDto,
  ): Promise<Paginated<ClientListItemDto>> {
    return this.clients.list(user_id, business_id, query);
  }

  @Post()
  public create(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Body() dto: CreateClientDto,
  ): Promise<ClientDto> {
    return this.clients.create(user_id, business_id, dto);
  }

  @Get(':id')
  public get(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<ClientDetailsDto> {
    return this.clients.get(user_id, business_id, id);
  }

  @Patch(':id')
  public update(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
    @Body() dto: UpdateClientDto,
  ): Promise<ClientDto> {
    return this.clients.update(user_id, business_id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  public remove(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<void> {
    return this.clients.remove(user_id, business_id, id);
  }
}
