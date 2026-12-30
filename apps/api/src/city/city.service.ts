import { Injectable } from '@nestjs/common';
import {
  type AddressQuery,
  type AddressSuggestion,
  AddressSuggestionSchema,
  type City as CityView,
  type CityQuery,
  CitySchema,
  type CityWithCount,
  CityWithCountSchema,
  type CityWithDistricts,
  CityWithDistrictsSchema,
  searchWords,
} from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { notFound } from '../common/errors';
import { City } from '../database/entities';
import { AddressSearch } from './address-search';
import { CityRepository } from './city.repository';

const MAX_FOUND = 20;
const MAX_WITH_BUSINESSES = 60;

@Injectable()
export class CityService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly addressSearch: AddressSearch,
    private readonly cityRepository: CityRepository,
  ) {}

  /** Active cities with a word that begins with the text; the largest ones without a text. */
  public async search({ search, with_businesses }: CityQuery): Promise<CityView[]> {
    const words = searchWords(search);
    if (search && !words.length) return [];
    const cities = await this.cityRepository.search(this.dataSource.manager, {
      words,
      with_businesses,
      limit: MAX_FOUND,
    });
    return CitySchema.array().parse(cities);
  }

  /** Active cities with published businesses, those with the most first. */
  public async withBusinesses(): Promise<CityWithCount[]> {
    const cities = await this.cityRepository.countBusinesses(
      this.dataSource.manager,
      MAX_WITH_BUSINESSES,
    );
    return CityWithCountSchema.array().parse(cities);
  }

  /** For public pages, so only an active city. */
  public async bySlug(slug: string): Promise<CityWithDistricts> {
    return this.withDistricts(
      await this.cityRepository.findActiveBySlug(this.dataSource.manager, slug),
    );
  }

  /** Also an inactive city, so that a location saved earlier can still be shown. */
  public async get(id: string): Promise<CityWithDistricts> {
    return this.withDistricts(await this.cityRepository.findById(this.dataSource.manager, id));
  }

  public async addresses(id: string, query: AddressQuery): Promise<AddressSuggestion[]> {
    const city = await this.cityRepository.findById(this.dataSource.manager, id);
    if (!city) throw notFound('City');
    return AddressSuggestionSchema.array().parse(await this.addressSearch.find(query, city));
  }

  private async withDistricts(city: City | null): Promise<CityWithDistricts> {
    if (!city) throw notFound('City');
    const districts = await this.cityRepository.findDistricts(this.dataSource.manager, city.id);
    return CityWithDistrictsSchema.parse({ ...city, districts });
  }
}
