# Spec Delta

## ADDED Requirements

### Requirement: Public details by web address
The system SHALL give anyone the public details of a `PUBLISHED` business by its slug: name, type, category, description, rating, location with city and district, working hours, phones, social links, images, active procedures and bookable employees who are active. Any other business MUST be reported as not found.

#### Scenario: Published
- **WHEN** a person without an account requests a published business
- **THEN** the details are returned

#### Scenario: Draft or hidden
- **WHEN** the slug belongs to a `DRAFT`, `PENDING_REVIEW`, `REJECTED`, `HIDDEN` or deleted business
- **THEN** the response is 404

#### Scenario: Private data of employees
- **WHEN** an employee has a phone and an email in their record
- **THEN** neither is in the details

#### Scenario: Inactive employee
- **WHEN** a bookable employee is inactive
- **THEN** they are absent from the details

### Requirement: Old web addresses
The system SHALL keep the earlier slugs of a business that has been published. Opening an old address MUST lead permanently to the current one, unless another business uses that slug now.

#### Scenario: Changed address
- **WHEN** a published business changes its slug from `anna` to `salon-anna` and a client opens the old address
- **THEN** the page of `salon-anna` opens

#### Scenario: Changed twice
- **WHEN** the slug is changed a second time
- **THEN** both old addresses lead directly to the current one

#### Scenario: Slug taken over
- **WHEN** another published business now uses the slug `anna`
- **THEN** the address opens that business

### Requirement: Public business page
The web app SHALL show a public page for each published business with a localized address, `/en/business/<slug>` or `/ua/biznes/<slug>`. Its content MUST be part of the HTML sent by the server, and sections without data MUST be left out.

#### Scenario: Open from a card
- **WHEN** a client chooses a card in the results
- **THEN** the page shows name, type, category, address and rating, then services, description, team and reviews, and next to them contacts and working hours

#### Scenario: Minimal business
- **WHEN** a business has no description, reviews, phones or bookable employees
- **THEN** these sections are absent, without empty headings

#### Scenario: Not found
- **WHEN** the business does not exist or is not public
- **THEN** the page answers with 404 and offers to search for others

#### Scenario: Data unavailable
- **WHEN** the API does not answer
- **THEN** an error with a way to try again is shown, not "not found"

### Requirement: Services on the public page
The page SHALL list active procedures under their category and group with name, duration and price, and offer a search by name when there are more than ten. It MUST NOT offer online booking until clients can book.

#### Scenario: Duration and price
- **WHEN** a procedure takes 90 minutes and costs from 85000 minor units
- **THEN** 1 hour 30 minutes and "from 850.00 UAH" are shown in the language of the page

#### Scenario: Search
- **WHEN** the client types part of a name
- **THEN** only matching procedures stay, whatever the letter case

### Requirement: Contacts and working hours on the public page
The page SHALL show phones that can be called, social links, the address with its directions note, a link to directions in a map service, and all seven weekdays with their hours. The current day in the time zone of the business MUST be marked.

#### Scenario: Call
- **WHEN** a client chooses a phone on a mobile device
- **THEN** the number is ready to be called

#### Scenario: Day without hours
- **WHEN** no hours are saved for Sunday
- **THEN** Sunday is shown as closed

#### Scenario: Client in another time zone
- **WHEN** it is Monday in Kyiv and still Sunday where the client is
- **THEN** Monday is marked

### Requirement: Business page for search engines
The page SHALL have a title with the name, category and city, a description, and its address in both languages.

#### Scenario: Business without a description
- **WHEN** the business has no description of its own
- **THEN** the description for search engines names its category and city
