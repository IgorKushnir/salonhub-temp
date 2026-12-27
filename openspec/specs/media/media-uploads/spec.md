# media-uploads Specification

## Purpose

Defines how images are attached to businesses, procedures, employees and users.

### Story

Owners add a logo, a cover and gallery photos to their business; employees and users have an avatar. Each procedure can have up to three images that show its result. Clients see these images on the page of the business and in lists.

Images cannot be uploaded in the app yet; a placeholder is shown where there is none.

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
The system SHALL keep at most three images per procedure, also when several are attached at the same time. The number of gallery photos of a business is not limited by this rule.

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
