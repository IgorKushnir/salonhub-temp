## MODIFIED Requirements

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
