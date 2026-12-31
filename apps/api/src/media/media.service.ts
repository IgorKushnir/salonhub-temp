import { Injectable } from '@nestjs/common';
import { MAX_PROCEDURE_IMAGES, type MediaOwnerType, SINGLETON_MEDIA_KINDS } from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { BusinessRepository } from '../business/business.repository';
import { conflict, notFound } from '../common/errors';
import { Media } from '../database/entities';
import { EmployeeRepository } from '../employee/employee.repository';
import { ProcedureRepository } from '../procedure/procedure.repository';
import { UserRepository } from '../user/user.repository';
import type { CreateMediaDto } from './dto/media.dto';
import { MediaRepository } from './media.repository';

@Injectable()
export class MediaService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly mediaRepository: MediaRepository,
    private readonly businessRepository: BusinessRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly procedureRepository: ProcedureRepository,
    private readonly userRepository: UserRepository,
  ) {}

  /**
   * Adds a gallery photo, or replaces the owner's logo, cover or avatar. An image of a procedure
   * gets the first free place, whatever `sort` is sent.
   */
  public attach(dto: CreateMediaDto): Promise<Media> {
    const { owner_type, owner_id, kind } = dto;
    return this.dataSource.transaction(async (manager) => {
      if (owner_type === 'PROCEDURE') {
        const sort = await this.freePlace(manager, owner_id);
        return this.mediaRepository.create(manager, { ...dto, sort });
      }
      // The polymorphic owner has no foreign key, so it is checked here.
      if (!(await this.ownerExists(manager, owner_type, owner_id))) throw notFound('Owner');
      if ((SINGLETON_MEDIA_KINDS as readonly string[]).includes(kind)) {
        await this.mediaRepository.removeByOwners(manager, owner_type, [owner_id], kind);
      }
      const media = await this.mediaRepository.create(manager, dto);
      if (owner_type === 'USER') {
        await this.userRepository.update(manager, owner_id, { avatar: media.id });
      }
      return media;
    });
  }

  private ownerExists(
    manager: EntityManager,
    owner_type: Exclude<MediaOwnerType, 'PROCEDURE'>,
    id: string,
  ): Promise<boolean> {
    const owners = {
      BUSINESS: this.businessRepository,
      EMPLOYEE: this.employeeRepository,
      USER: this.userRepository,
    };
    return owners[owner_type].exists(manager, id);
  }

  /** The lock keeps two images from taking one place, or a procedure that is being removed. */
  private async freePlace(manager: EntityManager, procedure_id: string): Promise<number> {
    const procedure = await this.procedureRepository.lockById(manager, procedure_id);
    if (!procedure) throw notFound('Owner');
    const images = await this.mediaRepository.findByOwner(manager, {
      owner_type: 'PROCEDURE',
      owner_id: procedure_id,
    });
    const taken = new Set(images.map((image) => image.sort));
    for (let sort = 0; sort < MAX_PROCEDURE_IMAGES; sort++) if (!taken.has(sort)) return sort;
    throw conflict('TOO_MANY_IMAGES', `A procedure has at most ${MAX_PROCEDURE_IMAGES} images`);
  }
}
