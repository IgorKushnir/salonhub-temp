# reminder-editing Specification

## Purpose

An owner wants clients to hear about a visit a day before and two hours before, by SMS. The owner opens the visit reminders page, switches reminders on, adds up to three times, ticks the channels, ticks which staff get a copy, and saves. The owner does not choose providers; the platform sends each channel.

Related parts: [Reminder settings](../reminder-settings/spec.md), [Notification providers](../notification-providers/spec.md), [Business home page](../../business/business-home/spec.md), [Reminder scheduling](../../notification/notification-scheduling/spec.md).

Technical details: route `/businesses/[business_id]/appointment-reminders`; the switch off saves an empty list; each reminder is a number and a unit (minutes, hours or days); the channels are `EMAIL` and `SMS` with an "All channels" box; team copies are `OWNER`, `MANAGER` and `EMPLOYEE` with a "send to all" box; team copies use the same channels as the client.

## Requirements

### Requirement: Visit reminders page
The web app SHALL show a visit reminders page for each business where an `OWNER` or `MANAGER` switches reminders on or off, sets up to three reminders before a visit, ticks the channels and the team roles that receive a copy, and saves them in one action.

#### Scenario: Switch on for a new business
- **WHEN** the owner switches reminders on for a business with no reminders
- **THEN** one reminder 4 hours before the visit is shown

#### Scenario: Switch off
- **WHEN** the owner switches reminders off and saves
- **THEN** no reminder is planned for new visits, and the switch stays off after a reload

#### Scenario: Three reminders
- **WHEN** the owner adds a fourth reminder
- **THEN** the add button is unavailable and an explanation says that up to three reminders are allowed

#### Scenario: Duplicate time
- **WHEN** the owner enters 2 hours twice
- **THEN** an error says that each reminder time can be used once

#### Scenario: Team copy
- **WHEN** the owner ticks "send to all"
- **THEN** the owner, managers and employees are ticked, and saving stores all three roles

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay on the page

### Requirement: Visit reminders page access
The web app SHALL show the visit reminders page only to `OWNER` and `MANAGER`. An `EMPLOYEE` who opens the address MUST see that they have no access.

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` opens the page address
- **THEN** the page says that they have no access and no values are shown
