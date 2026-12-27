# statistics-view Specification

## Purpose

Defines the statistics page of a business: the totals, the trend chart, the popular procedures and the top employees of the chosen period.

### Story

The owner opens "Statistics" from the home page of the business. Two large numbers answer the first question: how much was earned and how many visits there are, each with an arrow of change against the period before. Below, a chart shows how the period went. A switch shows money or visits. Two lists at the bottom show what clients choose most and who earns the most.

Related parts:

- [What is counted](../statistics/spec.md)
- [Choosing period and employee](../statistics-navigation/spec.md)
- [Business home page](../../business/business-home/spec.md)

### Technical details

Blocks of the page:

- `Revenue card`: the amount, the change in percent and a note that only completed visits count.
- `Visits card`: the number of visits and the change in percent.
- `Trend`: a line chart with the switch "Revenue" (default) and "Visits".
- `Popular procedures`: bars with the number of visits.
- `Top employees`: initials, name, number of visits and revenue. Not shown when one employee is chosen.

## Requirements

### Requirement: Totals with change
The page SHALL show revenue and visits with their change from the previous period, rounded to whole percent. A rise and a fall MUST differ by sign, not only by colour. No percentage is shown when the previous total is zero and the current one is not.

#### Scenario: Rise
- **WHEN** revenue was 1000 ₴ in the previous week and is 1500 ₴ now
- **THEN** the revenue card shows "+50%"

#### Scenario: Fall
- **WHEN** there were 4 visits before and there are 3 now
- **THEN** the visits card shows "−25%"

#### Scenario: Nothing in both
- **WHEN** both periods have no revenue
- **THEN** the revenue card shows 0 and "0%"

#### Scenario: Nothing before
- **WHEN** the previous period has no visits and this one has 2
- **THEN** the visits card shows 2 without a percentage

### Requirement: Trend chart
The page SHALL show a chart of the parts of the period, labelled with their first dates, and let the user switch between revenue and visits.

#### Scenario: Week
- **WHEN** a week is shown
- **THEN** the chart has 7 points from Monday to Sunday

#### Scenario: Switch to visits
- **WHEN** the user chooses "Visits"
- **THEN** the chart shows the number of visits of each part, on an axis of whole numbers

#### Scenario: No visits
- **WHEN** the period has no visits
- **THEN** the chart is shown with every point at zero

### Requirement: Popular procedures and top employees
The page SHALL list the popular procedures and, when all employees are chosen, the top employees. An empty list MUST say that the period has no visits.

#### Scenario: Empty period
- **WHEN** the period has no visits
- **THEN** both lists say so

#### Scenario: One employee chosen
- **WHEN** an employee is chosen in the filter
- **THEN** popular procedures of that employee are shown and there is no top employees list

### Requirement: Access and states of the page
The page SHALL be available in English and Ukrainian to the `OWNER` and `MANAGER`. It MUST NOT be indexed, and it MUST offer to try again when the statistics cannot be loaded.

#### Scenario: Employee opens the address
- **WHEN** an `EMPLOYEE` opens the address of the statistics page
- **THEN** the page says that there is no access and links to the business

#### Scenario: Loading fails
- **WHEN** the statistics cannot be loaded
- **THEN** an error with a retry button is shown

#### Scenario: Ukrainian address
- **WHEN** the page is opened in Ukrainian
- **THEN** its address is `/ua/biznesy/<id>/statystyka` and its texts are Ukrainian
