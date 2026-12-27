# Spec Delta

## ADDED Requirements

### Requirement: Book a procedure
The page SHALL link "Book" on each procedure that can be booked online to its booking page. Other procedures MUST have no button, and when there are any, a note MUST say that they are booked directly with the salon.

#### Scenario: Book
- **WHEN** a client chooses "Book"
- **THEN** the booking page of this procedure opens in the same language

#### Scenario: Not offered online
- **WHEN** a procedure is not offered online or no active bookable employee performs it
- **THEN** it is listed without a button

#### Scenario: Everything online
- **WHEN** all procedures can be booked online
- **THEN** there is no note

#### Scenario: Screen reader
- **WHEN** a screen reader reads the links
- **THEN** each one names its procedure

## REMOVED Requirements

### Requirement: Booking not available yet
**Reason**: Clients can book online now.
**Migration**: The disabled button and the note are replaced by "Book a procedure".
