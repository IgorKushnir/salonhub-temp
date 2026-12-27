# discounts Specification

## Purpose

Defines the ready discounts of a business: what one holds, who may change them and how much it takes off a price.

A salon gives the same discounts again and again, for example 20% off for new clients. The owner or manager keeps them as a short list, so nobody has to work them out by hand.

Related parts: [Discounts page](../discount-listing/spec.md).

## Requirements

### Requirement: Ready discount
The system SHALL store a ready discount with a name, a size and a type, belonging to one business. The type is `PERCENT` or `FIXED_AMOUNT`.

#### Scenario: Percent discount
- **WHEN** a discount of type `PERCENT` with size 20 is saved
- **THEN** it is stored with size 20

#### Scenario: Fixed amount discount
- **WHEN** a discount of type `FIXED_AMOUNT` with size 200 (₴) is saved
- **THEN** it is stored as 20000 minor units in the business currency

#### Scenario: Invalid percent
- **WHEN** a percent discount with size 0 or 101 is saved
- **THEN** the save is refused

#### Scenario: Empty name
- **WHEN** a discount without a name is saved
- **THEN** the save is refused

### Requirement: Amount of a discount
The system SHALL turn a discount into an amount for a given price, using a pure rule shared by the web app and the API.

#### Scenario: Percent of a price
- **WHEN** a 20% discount is applied to a price of 80000 minor units
- **THEN** the amount is 16000 minor units

#### Scenario: Amount larger than the price
- **WHEN** a fixed discount larger than the price is applied
- **THEN** the amount is limited to the price

### Requirement: Access to discounts
The system SHALL allow only the `OWNER` and `MANAGER` of a business to read or change its ready discounts.

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` requests the discounts of the business
- **THEN** the request is refused
