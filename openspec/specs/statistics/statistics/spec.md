# statistics Specification

## Purpose

Defines the numbers a business gets about its own work for a week or a month: what is counted, how it compares with the period before and who may see it.

### Story

At the end of a week the owner wants to know how it went. SalonHub already keeps every visit with its price, so nothing has to be typed in. Money counts once a visit is marked as completed. The number of visits also includes those still ahead, so a running month shows how busy it is going to be. A cancelled visit or a no-show counts for neither.

Each total is compared with the week or month before. The owner can look at the whole salon or at one employee.

Related parts:

- [Statistics page](../statistics-view/spec.md)
- [Choosing period and employee](../statistics-navigation/spec.md)
- [Visit status changes](../../appointment/appointment-status-changes/spec.md)

### Technical details

The statistics of one period hold:

- `Revenue`: sum of the prices of `COMPLETED` visits, in minor units of the business currency.
- `Visits`: number of `SCHEDULED` and `COMPLETED` visits.
- `Previous revenue` and `Previous visits`: the same two totals for the previous period.
- `Points`: revenue and visits of each part of the period, for the chart.
- `Procedures`: up to 5 procedures with the most visits.
- `Employees`: up to 5 employees with the most revenue.

Periods:

- `Week`: Monday to Sunday, split into its 7 days. The previous period is the week before.
- `Month`: a calendar month, split into parts of 7 days that start on the 1st, 8th, 15th, 22nd and 29th. The last part ends with the month. The previous period is the whole month before.

## Requirements

### Requirement: Totals of a period
The system SHALL give the revenue of `COMPLETED` visits and the number of `SCHEDULED` and `COMPLETED` visits that start within the period, on the local dates of the business. `CANCELLED` and `NO_SHOW` visits MUST NOT be counted.

#### Scenario: Mixed statuses
- **WHEN** a week has a completed visit for 500 ₴, a scheduled one for 300 ₴, a cancelled one and a no-show
- **THEN** the revenue is 500 ₴ and the number of visits is 2

#### Scenario: Price at booking
- **WHEN** the price of a procedure changes after a visit was completed
- **THEN** the revenue still uses the price of the visit

#### Scenario: Local midnight
- **WHEN** a visit starts on Monday at 00:30 in the time zone of the business, which is still Sunday in UTC
- **THEN** it belongs to the week that starts on that Monday

### Requirement: Previous period
The system SHALL give the revenue and number of visits of the previous week or month, counted by the same rules and for the same employee.

#### Scenario: Previous month
- **WHEN** the statistics of March are requested
- **THEN** the previous totals cover 1 to the last day of February

### Requirement: Parts of a period
The system SHALL split the period into days for a week and into parts of 7 days for a month, and give the revenue and visits of every part, including parts without visits.

#### Scenario: Month parts
- **WHEN** the statistics of a 31-day month are requested
- **THEN** there are 5 parts and the last one holds days 29 to 31

#### Scenario: Short February
- **WHEN** the statistics of a February with 28 days are requested
- **THEN** there are 4 parts

### Requirement: Popular procedures
The system SHALL give up to 5 procedures with the most counted visits in the period, the most frequent first, and by name when equal.

#### Scenario: Deleted procedure
- **WHEN** a procedure with visits in the period was deleted later
- **THEN** it is still listed with its name

### Requirement: Top employees
The system SHALL give up to 5 employees with counted visits in the period, ordered by revenue, then by visits, then by name, each with both numbers.

#### Scenario: Equal revenue
- **WHEN** two employees have no completed visits and one has more scheduled ones
- **THEN** the one with more visits is first

#### Scenario: Deleted employee
- **WHEN** an employee with visits in the period was deleted later
- **THEN** that employee is still listed by name

### Requirement: Statistics of one employee
The system SHALL limit all numbers to one employee when one is asked for. An employee that is deleted or belongs to another business MUST be reported as not found.

#### Scenario: One employee
- **WHEN** the statistics are requested for one of two employees
- **THEN** totals, previous totals, parts and procedures count only the visits of that employee

#### Scenario: Foreign employee
- **WHEN** an employee of another business is asked for
- **THEN** the request is answered as not found

### Requirement: Access to statistics
The system SHALL give the statistics of a business only to its `OWNER` and `MANAGER`.

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` requests the statistics, even their own
- **THEN** the request is refused

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business requests the statistics
- **THEN** the request is refused
