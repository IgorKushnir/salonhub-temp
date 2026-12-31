import { Controller, Get, Query } from '@nestjs/common';
import type { CatalogTree } from '@salonhub/shared';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto, CityCategoriesQueryDto } from './dto/catalog.dto';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  public tree(@Query() { locale }: CatalogQueryDto): Promise<CatalogTree> {
    return this.catalog.tree(locale);
  }

  @Get('with-businesses')
  public withBusinesses(@Query() { city }: CityCategoriesQueryDto): Promise<string[]> {
    return this.catalog.withBusinesses(city);
  }
}
