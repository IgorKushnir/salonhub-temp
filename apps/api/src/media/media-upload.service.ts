import { Injectable, Logger } from '@nestjs/common';
import {
  MAX_GALLERY_IMAGES,
  type BusinessImageQuery,
  type PublicImage,
  PublicImageSchema,
} from '@salonhub/shared';
import { randomUUID } from 'node:crypto';
import { DataSource, type EntityManager } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { conflict, notFound, unavailable, unprocessable } from '../common/errors';
import { Employee } from '../database/entities';
import { EmployeeRepository } from '../employee/employee.repository';
import { assertCanEditEmployee, assertCanManage } from '../employee/permissions';
import type { Actor } from '../employee/types/permissions.types';
import { ProcedureRepository } from '../procedure/procedure.repository';
import { UserRepository } from '../user/user.repository';
import type { UploadBusinessImageDto } from './dto/media.dto';
import { toStoredImage } from './image-file';
import { ImageStorage } from './image-storage';
import { MediaRepository } from './media.repository';
import { MediaService } from './media.service';
import type { ImagePlace, ReceivedFile } from './types/media.types';

const ownAvatar = (owner_id: string) =>
  ({ owner_type: 'USER', owner_id, kind: 'AVATAR' }) as const satisfies ImagePlace;

/** Images that people upload: of their businesses and their own avatar. */
@Injectable()
export class MediaUploadService {
  private readonly logger = new Logger(MediaUploadService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly media: MediaService,
    private readonly storage: ImageStorage,
    private readonly mediaRepository: MediaRepository,
    private readonly userRepository: UserRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly procedureRepository: ProcedureRepository,
  ) {}

  /** Images of the business, or of one of its procedures or employees, for its staff. */
  async list(
    user_id: string,
    business_id: string,
    owner: BusinessImageQuery,
  ): Promise<PublicImage[]> {
    const { manager } = this.dataSource;
    await this.access.actor(user_id, business_id, manager);
    await this.findOwner(manager, business_id, owner);
    return this.images(manager, owner);
  }

  /** Adds a photo, or replaces the logo, the cover or the avatar. */
  async upload(
    user_id: string,
    business_id: string,
    dto: UploadBusinessImageDto,
    file?: ReceivedFile,
  ): Promise<PublicImage> {
    // Before the work with the file, and again under the lock.
    const actor = await this.access.actor(user_id, business_id);
    await this.assertCanChange(this.dataSource.manager, actor, business_id, dto);
    return this.store(dto, file, async (manager) => {
      const entered = await this.access.enter(manager, user_id, business_id);
      await this.assertCanChange(manager, entered.actor, business_id, dto);
      return dto.owner_type === 'BUSINESS' && dto.kind === 'GALLERY'
        ? this.nextInGallery(manager, business_id)
        : 0;
    });
  }

  async remove(user_id: string, business_id: string, id: string): Promise<void> {
    const key = await this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      const image = await this.mediaRepository.findById(manager, id);
      if (!image || image.owner_type === 'USER') throw notFound('Image');
      const { owner_type, owner_id } = image;
      await this.assertCanChange(manager, actor, business_id, { owner_type, owner_id });
      await this.mediaRepository.remove(manager, id);
      return image.storage_key;
    });
    await this.media.removeFiles([key]);
  }

  /** The avatar of the user, or nothing. */
  listOwn(user_id: string): Promise<PublicImage[]> {
    return this.images(this.dataSource.manager, ownAvatar(user_id));
  }

  uploadOwn(user_id: string, file?: ReceivedFile): Promise<PublicImage> {
    return this.store(ownAvatar(user_id), file, async (manager) => {
      // The lock keeps two avatars, or an avatar and the deletion of the account, apart.
      const user = await this.userRepository.lockActive(manager, user_id);
      if (!user) throw notFound('User');
      return 0;
    });
  }

  async removeOwn(user_id: string, id: string): Promise<void> {
    const { manager } = this.dataSource;
    const image = await this.mediaRepository.findAvatar(manager, user_id, id);
    if (!image) throw notFound('Image');
    // The foreign key clears `users.avatar`.
    await this.mediaRepository.remove(manager, id);
    await this.media.removeFiles([image.storage_key]);
  }

  /**
   * Stores the file first and then its record, so that a record never points to nothing. `enter`
   * checks the rights inside the transaction and returns the `sort` of the image.
   */
  private async store(
    place: ImagePlace,
    file: ReceivedFile | undefined,
    enter: (manager: EntityManager) => Promise<number>,
  ): Promise<PublicImage> {
    if (!this.storage.enabled) throw storageFailed();
    if (!file) throw unprocessable('IMAGE_REQUIRED', 'Send an image in the field "file"');
    const { owner_type, owner_id, kind } = place;
    const content = await toStoredImage(file.buffer, kind);
    const storage_key = `${owner_type.toLowerCase()}/${owner_id}/${randomUUID()}.webp`;
    try {
      await this.storage.put(storage_key, content, 'image/webp');
    } catch (error) {
      this.logger.error(`Image not stored: ${(error as Error).name}`);
      throw storageFailed();
    }
    try {
      const { media, replaced } = await this.dataSource.transaction(async (manager) => {
        const sort = await enter(manager);
        const image = { owner_type, owner_id, kind, storage_key, variants: [], sort };
        return this.media.save(manager, image);
      });
      await this.media.removeFiles(replaced);
      return PublicImageSchema.parse(media);
    } catch (error) {
      await this.media.removeFiles([storage_key]);
      throw error;
    }
  }

  private async images(
    manager: EntityManager,
    owner: Pick<ImagePlace, 'owner_type' | 'owner_id'>,
  ): Promise<PublicImage[]> {
    const images = await this.mediaRepository.findByOwner(manager, owner);
    return PublicImageSchema.array().parse(images);
  }

  /** The place after the last photo. Needs the lock of the business. */
  private async nextInGallery(manager: EntityManager, owner_id: string): Promise<number> {
    const photos = await this.mediaRepository.findByOwner(
      manager,
      { owner_type: 'BUSINESS', owner_id },
      'GALLERY',
    );
    if (photos.length >= MAX_GALLERY_IMAGES) {
      throw conflict('TOO_MANY_IMAGES', `A gallery has at most ${MAX_GALLERY_IMAGES} photos`);
    }
    const last = photos.at(-1);
    return last ? last.sort + 1 : 0;
  }

  private async assertCanChange(
    manager: EntityManager,
    actor: Actor,
    business_id: string,
    owner: { owner_type: BusinessImageQuery['owner_type']; owner_id: string },
  ): Promise<void> {
    assertCanManage(actor);
    const employee = await this.findOwner(manager, business_id, owner);
    if (employee) assertCanEditEmployee(actor, employee, {});
  }

  /** Refuses an owner that is not a part of the business. Returns the employee, if it is one. */
  private async findOwner(
    manager: EntityManager,
    business_id: string,
    { owner_type, owner_id: id }: BusinessImageQuery,
  ): Promise<Employee | null> {
    if (owner_type === 'EMPLOYEE') {
      const employee = await this.employeeRepository.findInBusiness(manager, business_id, id);
      if (employee) return employee;
    } else if (
      owner_type === 'BUSINESS'
        ? id === business_id
        : await this.procedureRepository.existsInBusiness(manager, business_id, id)
    ) {
      return null;
    }
    throw notFound('Owner');
  }
}

const storageFailed = () =>
  unavailable('IMAGE_STORAGE_UNAVAILABLE', 'Images cannot be uploaded now');
