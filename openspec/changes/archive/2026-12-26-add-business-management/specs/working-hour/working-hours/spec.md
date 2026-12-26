# Spec Delta

## ADDED Requirements

### Requirement: Replace the week
The system SHALL save the working hours of a business as a whole week in one request that replaces the previous one. Either all days are saved or none.

#### Scenario: Save again
- **WHEN** a business with saved hours sends a new week
- **THEN** only the new week is stored, ordered from Monday to Sunday

#### Scenario: One invalid day
- **WHEN** one of the days closes before it opens
- **THEN** the request is rejected and the previous week stays

#### Scenario: Saved from two tabs
- **WHEN** two weeks are saved at the same moment
- **THEN** the business has exactly one of them, without a mix of days

### Requirement: Working hours page
The web app SHALL show the seven weekdays from Monday, each with a checkbox for open or closed and the opening and closing time. A business without saved hours MUST start from Monday to Friday 09:00–19:00 with a closed weekend, which is stored only when the user saves.

#### Scenario: First visit
- **WHEN** the owner opens the page for the first time and leaves without saving
- **THEN** the suggested hours are shown and nothing is stored

#### Scenario: Close a day
- **WHEN** the user unchecks Friday and saves
- **THEN** Friday is shown as closed after a reload

#### Scenario: Inverted hours on the page
- **WHEN** the user sets a day from 18:00 to 09:00 and saves
- **THEN** an error is shown at that day and no request is sent

#### Scenario: Unusual time
- **WHEN** a stored time is not in the list of choices, for example 09:10
- **THEN** it is still shown and kept
