# procedures Specification

## Purpose

Defines how a business adds a procedure (service) it offers, with duration, buffer and price.

### Story

An owner or manager adds the services the business offers: they pick a template from the catalog or type a custom name, then set how long it takes, a pause after it, and the price. They decide whether clients may book it online.

Custom procedures wait for admin approval before clients can book them.

Related parts:

- [Procedure editing](../procedure-editing/spec.md)
- [Procedure deletion](../procedure-deletion/spec.md)
- [Procedure listing](../procedure-listing/spec.md)
- [Procedure templates](../../procedure-template/procedure-templates/spec.md)
- [Employee procedures](../../employee-procedure/employee-procedures/spec.md)

### Technical details

- `business_id`: Owner business.
- `template_id`: Optional catalog template.
- `custom_name`: Optional name; required when there is no template.
- `group_id`: Catalog group used for navigation and SEO.
- `duration_min`: Positive integer minutes.
- `buffer_after_min`: Integer ≥ 0 minutes of pause after the procedure.
- `price`: Integer in minor units (kopiykas for UAH).
- `price_type`: `FIXED`, `FROM` or `FREE`.
- `online_booking`: Whether clients may book online.
- `status`: `ACTIVE`, `PENDING` or `INACTIVE`.

## Requirements

### Requirement: Procedure contract
The system SHALL define a procedure with business, optional template, optional custom name, group, `duration_min`, `buffer_after_min`, price, price type, `online_booking` and status. Duration MUST be a positive integer and buffer an integer ≥ 0.

#### Scenario: Valid procedure
- **WHEN** duration is 60, buffer is 10, price type `FIXED` and price 80000
- **THEN** it passes validation

#### Scenario: Zero duration
- **WHEN** `duration_min` is 0
- **THEN** validation fails

### Requirement: Template or custom name
The system SHALL require either a template or a custom name. When a template is set, the displayed name is the template's translated name unless a custom name overrides it.

#### Scenario: Neither set
- **WHEN** a procedure has no template and no custom name
- **THEN** validation fails

### Requirement: Price rules
The system SHALL require a price greater than 0 for `FIXED` and `FROM`, and MUST reject a price for `FREE`. Money MUST be integer minor units in the business currency (currently `UAH`).

#### Scenario: Free with price
- **WHEN** type is `FREE` and price is 50000
- **THEN** validation fails

#### Scenario: From price
- **WHEN** type is `FROM` and price is 50000
- **THEN** clients see "from 500.00 UAH"

### Requirement: Custom procedures need approval
The system SHALL create a procedure with a custom name and no template as `PENDING` until an admin approves it. `PENDING` procedures MUST NOT be bookable online.

#### Scenario: Pending not bookable
- **WHEN** a client lists bookable procedures
- **THEN** `PENDING` and `INACTIVE` procedures are excluded
