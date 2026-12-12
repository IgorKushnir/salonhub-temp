# Spec Delta

## Purpose

Defines how images attached to businesses, employees and users are described, so every client renders the same logo, cover, gallery and avatar assets.

## ADDED Requirements

### Requirement: Media record
The system SHALL describe a media item with owner type (`BUSINESS`, `EMPLOYEE`, `USER`), owner id, kind (`LOGO`, `COVER`, `GALLERY`, `AVATAR`), storage key, generated variants and sort order. The record MUST NOT contain a public URL; clients derive it from the storage key and variant name.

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

### Requirement: Singleton kinds
The system SHALL keep at most one `LOGO`, one `COVER` and one `AVATAR` per owner. Uploading a new one MUST replace the previous one, while `GALLERY` items accumulate and are ordered by `sort`.

#### Scenario: Replace logo
- **WHEN** a business that already has a logo uploads another
- **THEN** only the new logo remains

### Requirement: Variants
The system SHALL record available image variants as named entries with width, height and format, and clients MUST fall back to the original when a variant is missing.

#### Scenario: Missing variant
- **WHEN** a client asks for variant `thumb` and none exists
- **THEN** the original is used
