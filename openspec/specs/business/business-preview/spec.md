# business-preview Specification

## Purpose

Defines the public page of a business, what anyone can read about it, and how its web address works.

### Story

A client opens the page of a business from a list, a search engine or a link. The top shows its name, type, category, address, rating and photos. Below are the services with prices, durations and images, then the description, the team and the reviews. Next to them are a map, the contacts and the working hours. The rating and number of reviews come only from published reviews.

A long list of services can be searched and filtered. Images open in a larger view. "Book" at a service opens its booking page. Services that cannot be booked online have no button, and a note says that they are booked directly with the salon.

The client can share the page or save the business as a favorite. When a business changes its web address, the old one keeps leading to its page.

A business that is not published has no public page.

Related parts:

- [Booking page](../../appointment/online-booking/spec.md)
- [Business listing and public visibility](../business-listing/spec.md)
- [Hiding and showing a business](../business-publication/spec.md)
- [Search results](../../marketplace/search-results/spec.md)
- [Reviews](../../review/reviews/spec.md)
- [Favorites](../../favorite/favorites/spec.md)
- [Images](../../media/media-uploads/spec.md)
- [Rating aggregates](../../review/review-ratings/spec.md)
- [Business location](../../location/locations/spec.md)
- [Business working hours](../../working-hour/working-hours/spec.md)

### Technical details

- `rating_avg`: 0–5 with one decimal; 0 when there are no reviews.
- `reviews_count`: Number of published reviews.
- `Address`: `/en/business/<slug>` and `/ua/biznes/<slug>`.
- `location, working_hours, procedures, employees`: Included as nested read models; only active procedures and bookable employees who are active are shown to clients.
- `images`: Logo, cover and gallery of the business, and up to three images of each procedure.
- `phones, social_links`: Contacts of the business. Phones and emails of employees are never shown.

## Requirements

### Requirement: Rating aggregate
The system SHALL expose `rating_avg` (0–5, one decimal) and `reviews_count` on a business, derived from its published reviews only.

#### Scenario: No reviews
- **WHEN** a business has no published reviews
- **THEN** `rating_avg` is 0 and `reviews_count` is 0

### Requirement: Client-facing details
The system SHALL show clients only active procedures and bookable employees, and MUST NOT include owner contact data or internal notes.

#### Scenario: Inactive procedure
- **WHEN** a business has an `INACTIVE` procedure
- **THEN** it is absent from the public details

### Requirement: Public details by web address
The system SHALL give anyone the public details of a `PUBLISHED` business by its slug: name, type, category, description, rating, location with city and district, working hours, phones, social links, images, active procedures with their images and bookable employees who are active. Any other business MUST be reported as not found.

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
- **THEN** the page shows logo, name, type, category, address, rating and photos, then services, description, team and reviews, and next to them the map, contacts and working hours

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
The page SHALL list active procedures under their category and group with name, duration and price, and offer a search by name and a filter by category. All of them MUST be part of the HTML sent by the server.

#### Scenario: Duration and price
- **WHEN** a procedure takes 90 minutes and costs from 85000 minor units
- **THEN** 1 hour 30 minutes and "from 850.00 UAH" are shown in the language of the page

#### Scenario: Search
- **WHEN** the client types part of a name
- **THEN** only matching procedures stay, whatever the letter case, and headings without procedures disappear

#### Scenario: Category filter
- **WHEN** the business has procedures in three categories and the client chooses one of them
- **THEN** only procedures of this category stay

#### Scenario: One category
- **WHEN** all procedures belong to one category
- **THEN** the category filter is not shown

#### Scenario: More than ten
- **WHEN** a business has 14 active procedures and no search or filter is used
- **THEN** ten are shown, and "Show more" shows the other four

#### Scenario: Nothing found
- **WHEN** no procedure matches the search and the filter
- **THEN** the page says so and offers to clear them

### Requirement: Images of a service
The page SHALL show up to three images of each procedure in their saved order. A procedure without images MUST show one placeholder, and so MUST an image that cannot be loaded.

#### Scenario: Three images
- **WHEN** a procedure has three images
- **THEN** all three are shown as small previews in the saved order

#### Scenario: No images
- **WHEN** a procedure has no images
- **THEN** one placeholder of the same size as a preview is shown, and it cannot be opened

#### Scenario: Broken image
- **WHEN** one of two images cannot be loaded
- **THEN** a placeholder takes its place and the other image is shown

### Requirement: Photos of the business
The page SHALL show the logo and up to three photos of the business, the cover first and then the gallery in its order. When there are more, it MUST offer to view all of them.

#### Scenario: Many photos
- **WHEN** a business has a cover and nine gallery photos
- **THEN** three are shown, and "View all photos" opens all ten

#### Scenario: No photos
- **WHEN** a business has neither a logo nor photos
- **THEN** placeholders with the first letter of its name are shown and "View all photos" is absent

### Requirement: Larger view of images
The page SHALL open a chosen image of a procedure or of the business in a larger view, with the other images of the same set. It MUST be usable with the keyboard.

#### Scenario: Images of one service
- **WHEN** a client chooses the second image of a procedure with three images
- **THEN** it opens enlarged, and the client can move to the other two, but not to images of other procedures

#### Scenario: Close with the keyboard
- **WHEN** the client presses Escape
- **THEN** the larger view closes and the focus returns to the chosen preview

#### Scenario: Single image
- **WHEN** the set has one image
- **THEN** it opens without buttons for the previous and next one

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

### Requirement: Map on the public page
The page SHALL show a map with a pin at the location of the business. The address and the link to directions MUST be usable without the map.

#### Scenario: Map
- **WHEN** a client scrolls to the map
- **THEN** it loads and shows the pin and the attribution of the map provider

#### Scenario: Map does not load
- **WHEN** the map cannot be loaded or scripts are off
- **THEN** the address and the link to directions are still shown

#### Scenario: Scrolling over the map
- **WHEN** a client scrolls the page with the pointer over the map
- **THEN** the page scrolls and the map does not zoom

### Requirement: Share the page
The page SHALL offer to share its address in the current language, through the share menu of the device or else by copying it.

#### Scenario: Share menu
- **WHEN** the device has a share menu and the client chooses to share
- **THEN** the menu opens with the name and address of the business

#### Scenario: No share menu
- **WHEN** the device has no share menu
- **THEN** the address is copied and the page confirms it

#### Scenario: Cancelled
- **WHEN** the client closes the share menu
- **THEN** no error is shown

#### Scenario: Copying fails
- **WHEN** the address cannot be copied
- **THEN** the page says so and shows the address to copy by hand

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
