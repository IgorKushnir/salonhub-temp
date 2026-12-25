# media-previews Specification

## Purpose

Defines how clients pick an image size and what happens if a size is missing.

### Story

Clients request the size they need (for example a small thumbnail in lists). If that size has not been generated yet, they get the original image.

Related parts:

- [Media upload](../media-uploads/spec.md)

### Technical details

- `variants`: Named entries (for example `thumb`, `card`) with width, height and format.
- `fallback`: The original file.

## Requirements

### Requirement: Variants
The system SHALL record available image variants as named entries with width, height and format, and clients MUST fall back to the original when a variant is missing.

#### Scenario: Missing variant
- **WHEN** a client asks for variant `thumb` and none exists
- **THEN** the original is used
