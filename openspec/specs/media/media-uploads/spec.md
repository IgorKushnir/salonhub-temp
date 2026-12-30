# media-uploads Specification

## Purpose

Defines how images are attached to businesses, procedures, employees and users.

### Story

Owners add a logo, a cover and gallery photos to their business; employees and users have an avatar. Each procedure can have up to three images that show its result. Clients see these images on the page of the business and in lists.

The owner and managers upload the images of the business on its info page, and those of a procedure or an employee on its page after it was created. Every user uploads their own avatar in the profile. Each upload is saved at once. A placeholder is shown where there is no image.

The files are kept in Cloudflare R2. The API receives a file, turns it into a WebP image and stores it, so nobody gets direct access to write into the storage. Reading is public.

Related parts:

- [Media replacement and ordering](../media-editing/spec.md)
- [Image variants](../media-previews/spec.md)
- [Public business page](../../business/business-preview/spec.md)
- [Procedure deletion](../../procedure/procedure-deletion/spec.md)

### Technical details

- `id`: UUID.
- `owner_type`: `BUSINESS`, `PROCEDURE`, `EMPLOYEE` or `USER`.
- `owner_id`: Id of the owner.
- `kind`: `LOGO`, `COVER`, `GALLERY` or `AVATAR`.
- `storage_key`: Key of the stored file; never a public URL.
- `variants`: Generated sizes: name, width, height, format.
- `sort`: Order inside a gallery. For a procedure it is the place of the image, 0 to 2, and each place holds one.

- `Accepted files`: JPEG, PNG and WebP up to 10 MB. The content decides, not the name.
- `Stored file`: WebP without metadata, with the longest side up to 512 px for a logo or avatar and 2048 px for a cover or photo.
- `POST, GET /businesses/:business_id/media` and `DELETE /businesses/:business_id/media/:id`: images of the business, its procedures and employees.
- `POST, GET /users/me/media` and `DELETE /users/me/media/:id`: the own avatar.

## Requirements

### Requirement: Media record
The system SHALL describe a media item with owner type, owner id, kind, storage key, variants and sort order. The record MUST NOT contain a public URL.

#### Scenario: Valid gallery item
- **WHEN** a media item is `GALLERY` for a business with sort 2
- **THEN** it passes validation

#### Scenario: Unknown kind
- **WHEN** kind is `BANNER`
- **THEN** validation fails

### Requirement: Kind and owner compatibility
The system SHALL allow `LOGO` and `COVER` only for business owners, `GALLERY` only for business or procedure owners, and `AVATAR` only for employee or user owners.

#### Scenario: Avatar on a business
- **WHEN** an `AVATAR` is attached to a business
- **THEN** validation fails

#### Scenario: Image of a procedure
- **WHEN** a `GALLERY` item is attached to a procedure
- **THEN** it passes validation

#### Scenario: Cover on a procedure
- **WHEN** a `COVER` is attached to a procedure
- **THEN** validation fails

### Requirement: Up to three images per procedure
The system SHALL keep at most three images per procedure, also when several are attached at the same time. The gallery of a business has its own limit.

#### Scenario: Fourth image
- **WHEN** a procedure has three images and another is attached
- **THEN** it is refused with code `TOO_MANY_IMAGES` and the three stay

#### Scenario: Attached at the same time
- **WHEN** a procedure has two images and two more are attached simultaneously
- **THEN** one succeeds and the other is refused

### Requirement: Images of a removed procedure
The system SHALL remove the images of a procedure when the procedure, or its business, is removed completely. Images of a procedure that is kept for history MUST stay and MUST NOT be public.

#### Scenario: Procedure without history
- **WHEN** a procedure with images and without appointments is deleted
- **THEN** no media item refers to it

#### Scenario: Business without history
- **WHEN** a business without history is deleted
- **THEN** no media item refers to any of its procedures

#### Scenario: Procedure with history
- **WHEN** a procedure with images and a past appointment is deleted
- **THEN** its images are kept and are absent from the public details

### Requirement: Image upload
The system SHALL accept only JPEG, PNG and WebP images up to 10 MB, and MUST store them without metadata such as the place where a photo was taken. A failed upload MUST NOT leave a record or a file.

#### Scenario: Photo from a phone
- **WHEN** a photo with a location and a rotation in its metadata is uploaded
- **THEN** it is stored upright and without metadata

#### Scenario: Not an image
- **WHEN** a text file named `photo.png` is uploaded
- **THEN** it is refused with code `IMAGE_NOT_SUPPORTED`

#### Scenario: Too large
- **WHEN** a file is larger than 10 MB
- **THEN** it is refused with code `IMAGE_TOO_LARGE`

#### Scenario: Storage does not work
- **WHEN** the storage is not configured or does not answer
- **THEN** the upload is refused with code `IMAGE_STORAGE_UNAVAILABLE` and no record is created

### Requirement: Who changes images
The system SHALL let only the owner and managers of a business change its images and those of its procedures and employees, and only the owner change the image of the owner's employee record. All staff may read them. A user changes only their own avatar.

#### Scenario: Employee without rights
- **WHEN** a person with the role `EMPLOYEE` uploads an image of a procedure
- **THEN** it is refused with 403

#### Scenario: Another business
- **WHEN** a manager uploads an image for a procedure of another business
- **THEN** the answer is 404

### Requirement: Size of a gallery
The system SHALL keep at most 30 gallery photos per business.

#### Scenario: One photo too many
- **WHEN** a business with 30 photos uploads another
- **THEN** it is refused with code `TOO_MANY_IMAGES`

### Requirement: Files of removed images
The system SHALL remove the file from the storage when its image is deleted or replaced, or removed together with its owner.

#### Scenario: Replaced logo
- **WHEN** a new logo is uploaded
- **THEN** the file of the previous one is removed

#### Scenario: Deleted account
- **WHEN** a user with an avatar deletes the account
- **THEN** the file of the avatar is removed
