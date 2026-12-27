import { randomUUID } from 'node:crypto';
import type { DeepPartial } from 'typeorm';
import {
  Business,
  BusinessLocation,
  BusinessWorkingHour,
  ModerationEvent,
  ProcedureGroup,
} from '../database/entities';
import { factories } from './factories';
import type { Api } from './http';

export const KYIV = { lng: 30.5, lat: 50.4 };

/** Businesses that clients can find. A city of its own keeps the tests apart. */
export function markets(getApi: () => Pick<Api, 'db'>) {
  const make = factories(() => getApi().db);

  /** Everything an approval asks for, except the procedure. */
  const complete = async (business_id: string, city_id: string) => {
    const { manager } = getApi().db;
    await manager.insert(BusinessLocation, {
      business_id,
      city_id,
      address: 'Khreshchatyk 1',
      geo: KYIV,
    });
    await manager.insert(BusinessWorkingHour, {
      business_id,
      weekday: 1,
      opens_at: '09:00',
      closes_at: '18:00',
      is_closed: false,
    });
  };

  const market = async () => {
    const city = await make.city();
    return {
      city,
      /** A public business of the city, first published now. */
      open: async (values: DeepPartial<Business> = {}) => {
        const business = await make.business({
          status: 'PUBLISHED',
          published_at: new Date(),
          submitted_at: new Date(),
          ...values,
        });
        await complete(business.id, city.id);
        return business;
      },
    };
  };

  /** A group with its own category, both with the given names. */
  const group = async (en: string, ua: string, category_id?: string) => {
    const { manager } = getApi().db;
    const id = category_id ?? (await make.category()).id;
    return manager.save(
      manager.create(ProcedureGroup, {
        category_id: id,
        slug: `group-${randomUUID().slice(0, 8)}`,
        name: { en, ua },
      }),
    );
  };

  const decide = (business_id: string, admin_id: string, action: 'APPROVE' | 'HIDE' | 'UNHIDE') =>
    getApi().db.manager.insert(ModerationEvent, {
      business_id,
      admin_id,
      action,
      reason: action === 'HIDE' ? 'Wrong address' : null,
    });

  return { make, market, complete, group, decide };
}
