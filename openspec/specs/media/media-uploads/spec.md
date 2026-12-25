# media-uploads Specification

## Purpose

Defines how images are attached to businesses, employees and users.

### Story

Owners add a logo, a cover and gallery photos to their business; employees and users have an avatar. Clients show these images on profiles and lists.

Related parts:

- [Media replacement and ordering](../media-editing/spec.md)
- [Image variants](../media-previews/spec.md)

### Technical details

- `id`: UUID.
- `owner_type`: `BUSINESS`, `EMPLOYEE` or `USER`.
- `owner_id`: Id of the owner.
- `kind`: `LOGO`, `COVER`, `GALLERY` or `AVATAR`.
- `storage_key`: Key of the stored file; never a public URL.
- `variants`: Generated sizes: name, width, height, format.
- `sort`: Order inside a gallery.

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
The system SHALL allow `LOGO`, `COVER` and `GALLERY` only for business owners, and `AVATAR` only for employee or user owners.

#### Scenario: Avatar on a business
- **WHEN** an `AVATAR` is attached to a business
- **THEN** validation fails
