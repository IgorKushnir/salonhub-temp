# business-home Specification

## Purpose

Defines the home page of one business, where the owner sees its status, what is still missing, and the way to each section.

### Story

After creating or choosing a business, the owner lands on its home page. The top shows the name and where the business is on its way to publication. Below are cards for the sections: business info, location and working hours. Each card says whether the section is filled in, so the owner knows what is left. A reviews card shows the owner and managers how many reviews wait for a reply.

An owner with several businesses can switch to another one without returning to the list. The owner can also delete the business here.

The owner also [sends the business for approval](../business-submission/spec.md) here, and [hides and shows it](../business-publication/spec.md) once it is approved. Cards for media, staff, procedures and other sections appear together with those features.

Related parts:

- [Business creation](../businesses/spec.md)
- [Business editing](../business-editing/spec.md)
- [Business deletion](../business-deletion/spec.md)
- [Business publication status](../business-status/spec.md)
- [Sending a business for approval](../business-submission/spec.md)
- [Hiding and showing a business](../business-publication/spec.md)
- [Location editing](../../location/location-editing/spec.md)
- [Working hours](../../working-hour/working-hours/spec.md)
- [Visits](../../appointment/appointment-listing/spec.md)
- [Calendar](../../calendar/calendar-view/spec.md)
- [Clients](../../client/client-listing/spec.md)
- [Booking settings](../booking-settings/spec.md)
- [Reviews](../../review/review-listing/spec.md)

### Technical details

- `Info card`: filled in when the business has a description.
- `Location card`: filled in when a location is saved; shows the address.
- `Working hours card`: filled in when at least one weekday is saved.
- `Status`: shown as text for every status of the publication lifecycle.

## Requirements

### Requirement: Business home page
The web app SHALL show a page for each business with its name, its status, and cards linking to info, location, working hours, booking settings and reminders. Each card MUST show whether its section is filled in. The booking settings and reminders cards are shown only to `OWNER` and `MANAGER`.

#### Scenario: New business
- **WHEN** the owner opens a business that was just created
- **THEN** the page shows the status "Draft" and marks the info, location and working hours sections as not filled in

#### Scenario: Location saved
- **WHEN** the owner saves a location and returns to the home page
- **THEN** the location card is marked as filled in and shows the address

#### Scenario: Reminders card
- **WHEN** the owner opens the home page
- **THEN** a "Reminders" card shows whether reminders are on and the first reminder, and links to the reminders page

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` opens the home page
- **THEN** no booking settings or reminders card is shown

### Requirement: Switch between businesses
The home page SHALL let a user with several businesses open another one directly.

#### Scenario: Two businesses
- **WHEN** the owner of two businesses chooses the other one in the switcher
- **THEN** the home page of that business opens

### Requirement: Private business pages
The web app SHALL send a visitor who opens any business management page to login and return them afterwards. These pages MUST NOT be indexed by search engines.

#### Scenario: Visitor
- **WHEN** a person who is not signed in opens a working hours page
- **THEN** login opens, and after signing in the working hours page opens

#### Scenario: Unknown business
- **WHEN** a signed-in user opens the page of a business that does not exist or is not theirs
- **THEN** the page says that the business was not found and links to the user's businesses

### Requirement: Reviews card
The home page of a business SHALL show the `OWNER` and `MANAGER` a "Reviews" card that links to the reviews page and says how many published reviews have no reply.

#### Scenario: Waiting for reply
- **WHEN** two reviews have no reply
- **THEN** the card shows that 2 wait for a reply

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` opens the home page
- **THEN** there is no reviews card

### Requirement: Statistics card
The home page of a business SHALL show the `OWNER` and `MANAGER` a "Statistics" card that links to [the statistics page](../../statistics/statistics-view/spec.md).

#### Scenario: Owner
- **WHEN** the owner opens the home page and presses the "Statistics" card
- **THEN** the statistics page of that business opens

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` opens the home page
- **THEN** there is no statistics card
