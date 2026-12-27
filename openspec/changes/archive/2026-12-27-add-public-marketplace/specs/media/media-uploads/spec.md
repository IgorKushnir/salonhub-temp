# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
