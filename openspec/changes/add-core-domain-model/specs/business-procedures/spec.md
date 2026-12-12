# Spec Delta

## Purpose

Defines the procedures (services) a business offers, with duration, buffer, price and online-booking settings, including custom procedures not in the catalog.

## ADDED Requirements

### Requirement: Procedure contract
The system SHALL define a procedure with business, optional template, optional custom name, group, `duration_min`, `buffer_after_min`, price, price type (`FIXED`, `FROM`, `FREE`), `online_booking` flag and status (`ACTIVE`, `PENDING`, `INACTIVE`). Duration MUST be a positive integer and buffer an integer ≥ 0.

#### Scenario: Valid procedure
- **WHEN** duration is 60, buffer is 10, price type `FIXED` and price 800
- **THEN** it passes validation

#### Scenario: Zero duration
- **WHEN** `duration_min` is 0
- **THEN** validation fails

### Requirement: Template or custom name
The system SHALL require either a template or a custom name, and MUST reject a procedure that has neither. When a template is set, the displayed name is the template's translated name unless a custom name overrides it.

#### Scenario: Neither set
- **WHEN** a procedure has no template and no custom name
- **THEN** validation fails

### Requirement: Price rules
The system SHALL require a price greater than 0 for `FIXED` and `FROM`, and MUST ignore or reject a price for `FREE`. Money MUST be stored as integer minor units, in the business's currency (currently `UAH`).

#### Scenario: Free with price
- **WHEN** type is `FREE` and price is 500
- **THEN** validation fails

#### Scenario: From price
- **WHEN** type is `FROM` and price is 500
- **THEN** clients display "from 500"

### Requirement: Custom procedures need approval
The system SHALL create a procedure with a custom name (no template) as `PENDING` until an admin approves it. `PENDING` procedures MUST NOT be bookable online.

#### Scenario: Pending not bookable
- **WHEN** a client lists bookable procedures
- **THEN** `PENDING` and `INACTIVE` procedures are excluded

### Requirement: Online booking flag
The system SHALL only offer a procedure for online booking when `online_booking` is true, its status is `ACTIVE`, and at least one bookable employee performs it.

#### Scenario: No performer
- **WHEN** an active online procedure has no assigned bookable employee
- **THEN** it is not offered for online booking
