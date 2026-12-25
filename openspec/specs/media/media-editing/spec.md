# media-editing Specification

## Purpose

Defines how single images are replaced and gallery photos are ordered or removed.

### Story

A business has one logo and one cover; uploading a new one replaces the old. The gallery can hold many photos that the owner reorders or removes.

Related parts:

- [Media upload](../media-uploads/spec.md)

### Technical details

- `LOGO, COVER, AVATAR`: At most one per owner; a new upload replaces the previous.
- `GALLERY`: Many; `sort` defines order.

## Requirements

### Requirement: Singleton kinds
The system SHALL keep at most one `LOGO`, one `COVER` and one `AVATAR` per owner. Uploading a new one MUST replace the previous one, while `GALLERY` items accumulate ordered by `sort`.

#### Scenario: Replace logo
- **WHEN** a business that already has a logo uploads another
- **THEN** only the new logo remains

#### Scenario: Reorder gallery
- **WHEN** a gallery photo is moved to sort 0
- **THEN** the list returns it first
