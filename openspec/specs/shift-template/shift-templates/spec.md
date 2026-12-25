# shift-templates Specification

## Purpose

Defines repeating weekly patterns that generate shifts.

### Story

Most people work the same days every week. A manager defines the weekly pattern once and generates shifts for a period. Manually edited shifts are not overwritten.

Related parts:

- [Employee shifts](../../shift/shifts/spec.md)

### Technical details

- `employee_id`: The employee.
- `weekday`: 1–7, Monday is 1.
- `start / end`: `HH:mm`; end later than start.
- `generate`: Takes a date range and creates shifts from the pattern.

## Requirements

### Requirement: Weekly shift templates
The system SHALL let a manager define a weekly pattern per employee and generate shifts from it for a date range. Generating MUST NOT overwrite a shift that was edited by hand.

#### Scenario: Generate a month
- **WHEN** a template has Mon–Fri 09:00–18:00 and a month is generated
- **THEN** one shift exists per weekday of that month

#### Scenario: Manual shift kept
- **WHEN** a date already has a manually edited shift
- **THEN** generation leaves it unchanged
