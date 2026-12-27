# business-listing Specification

## Purpose

Defines how clients find businesses, which businesses they are allowed to see, and how owners and staff find theirs.

### Story

Clients browse businesses by city, district, category or distance, or type what they look for, such as the name of a salon or a service. The popular ones come first, or the new ones if the client prefers. Each business in the list shows what it is, where it is, its rating, an image and a few prices.

Clients only ever see published businesses, which an admin has approved. Owners and staff see their own businesses in any status.

An owner opens "My businesses" from the header. It lists what they own, newest first, and leads to the home page of each business and to creating another one. Businesses where the user works as a manager or employee are in a section of their own, "Where I work". Deleted businesses are not shown to anyone.

Related parts:

- [Business creation](../businesses/spec.md)
- [Business home page](../business-home/spec.md)
- [Business deletion](../business-deletion/spec.md)
- [Business publication status](../business-status/spec.md)
- [Sending a business for approval](../business-submission/spec.md)
- [Hiding and showing a business](../business-publication/spec.md)
- [Search results](../../marketplace/search-results/spec.md)
- [Home page](../../marketplace/home-page/spec.md)
- [Search by place](../../location/location-search/spec.md)
- [Business details](../business-preview/spec.md)
- [Employee invites](../../employee-invite/employee-invites/spec.md)

### Technical details

- `city`: City slug filter.
- `district`: District slug filter, only together with a city.
- `category`: Category slug filter: the main category, or the category of an active procedure.
- `q`: Text of 2 to 100 characters, compared with the beginnings of words in the name, the active procedures, and their groups and categories in both languages.
- `sort`: `popular` (the default) or `new`, by the first publication.
- `near`: Point and radius in metres; results ordered by distance, whatever `sort` says.
- `page, page_size`: Pagination, page size capped at 50.
- `listed business`: Name, web address, type, main category, address, city, rating, number of reviews, one image (the cover or else the first gallery photo) and up to three active procedures with prices. No data of the owner and no status.
- `owner view`: A separate, paginated list of the businesses the signed-in user owns, in all statuses.
- `staff view`: A separate list of the businesses where the signed-in user is an active manager or employee, with their role.

## Requirements

### Requirement: Public visibility
The system SHALL expose a business to anonymous clients (search, profile, booking) only while its status is `PUBLISHED`, that is, approved by an admin. Owners and staff MUST still see it in any status.

#### Scenario: Unpublished business
- **WHEN** an anonymous client requests a `HIDDEN` business by slug
- **THEN** it is reported as not found

#### Scenario: Owner sees draft
- **WHEN** the owner requests their `DRAFT` business
- **THEN** it is returned

#### Scenario: Not approved
- **WHEN** businesses are listed publicly and one is a `DRAFT`, one `PENDING_REVIEW` and one `REJECTED`
- **THEN** none of them is in the list

#### Scenario: Waiting again
- **WHEN** an approved business goes back to waiting because of a new name
- **THEN** it is absent from the next public list, and present again after the approval

### Requirement: Listing filters
The system SHALL list published businesses filtered by city, district, category, text and distance, with pagination. A business matches a category when it is its main category or when it has an active procedure in it.

#### Scenario: Filter by city
- **WHEN** businesses are queried with city `kyiv`
- **THEN** only published businesses located in Kyiv are returned

#### Scenario: Page size
- **WHEN** page_size is 500
- **THEN** validation fails

#### Scenario: Category of a procedure
- **WHEN** a business with the main category `hair` has an active procedure in `nails`
- **THEN** it is returned for both categories, once each

#### Scenario: Inactive procedure
- **WHEN** its only procedure in `nails` is inactive
- **THEN** it is not returned for `nails`

### Requirement: Own businesses
The system SHALL give a signed-in user the list of businesses they own, in every status, newest first and with pagination. Deleted businesses and businesses of other people MUST NOT appear in it.

#### Scenario: Several businesses
- **WHEN** a user owns a draft and a published business
- **THEN** both are returned

#### Scenario: Other owners
- **WHEN** another user has a published business
- **THEN** it is not in the list

#### Scenario: Not signed in
- **WHEN** the list is requested without a valid access token
- **THEN** the response is 401

### Requirement: My businesses page
The web app SHALL show the user's businesses with name, type, category and status, link each to its home page, and offer to create another one. The page MUST be reachable from the header for a signed-in user.

#### Scenario: No businesses
- **WHEN** a user without businesses opens the page
- **THEN** it explains that there are none yet and offers to create the first one

#### Scenario: More than one page
- **WHEN** the user owns more businesses than fit on one page
- **THEN** the rest can be loaded from the page

#### Scenario: Loading fails
- **WHEN** the list cannot be loaded
- **THEN** an error with a way to try again is shown

### Requirement: Businesses the user works in
The system SHALL give a signed-in user a separate list of the businesses where they are an active `MANAGER` or `EMPLOYEE`, with their role in each. Deleted businesses MUST NOT appear in it.

#### Scenario: Accepted invite
- **WHEN** a user accepts an invite as a manager
- **THEN** the business is in this list with the role `MANAGER`, and not in the list of their own businesses

#### Scenario: Switched off
- **WHEN** the employee record of the user becomes inactive
- **THEN** the business is no longer in the list

### Requirement: Section for businesses the user works in
The web app SHALL show these businesses in a section of their own on the page with the user's businesses, with the role of the user, and link each to its home page. Without such businesses the section MUST NOT be shown.

#### Scenario: Only an employee
- **WHEN** a user who owns no business but works in one opens the page
- **THEN** the business is shown, and creating an own one is still offered

### Requirement: Public search
The system SHALL let anyone search published businesses without signing in. An unknown city, district or category MUST give an empty list.

#### Scenario: Not signed in
- **WHEN** businesses are requested without an access token
- **THEN** published businesses are returned

#### Scenario: District without a city
- **WHEN** a district is given without a city
- **THEN** validation fails

### Requirement: Search by text
The system SHALL find businesses by a text of 2 to 100 characters. Each word of it MUST begin a word in the business name, in the name of an active procedure, or in the name of its groups and categories in either language. Letter case and apostrophes are ignored.

#### Scenario: Name of a service
- **WHEN** the text is `манік` and a business has an active procedure "Манікюр з покриттям"
- **THEN** the business is returned

#### Scenario: Other language
- **WHEN** the text is `manicure` and the business has an active procedure in the group Manicure / Манікюр
- **THEN** the business is returned

#### Scenario: Several words
- **WHEN** the text is `анна манікюр` and "Салон Анна" has a procedure "Манікюр"
- **THEN** the business is returned, and "Салон Анна" without a manicure is not

#### Scenario: Changed names
- **WHEN** a procedure is added, renamed or switched off, or a business, group or category is renamed
- **THEN** the next search finds the business by its new words and no longer by words that are gone

#### Scenario: Special characters
- **WHEN** the text is `100%`
- **THEN** the percent sign has no special meaning and does not match everything

### Requirement: Order of businesses
The system SHALL order businesses by "popular" (default) or "new", and by distance when a point is given. The order MUST be stable between pages.

#### Scenario: Popular
- **WHEN** one business has 200 reviews with a rating of 4.9, another one review with 5.0, a third no reviews and a fourth one review with 1.0
- **THEN** they are returned in this order

#### Scenario: New
- **WHEN** a business created long ago was first published today
- **THEN** it comes before one published yesterday

### Requirement: Content of a listed business
The system SHALL return for each listed business its name, web address, type, main category, address, city, rating, number of reviews, currency, image and up to three active procedures with prices. It MUST NOT return the owner, the status or contacts.

#### Scenario: Private data
- **WHEN** businesses are listed
- **THEN** no item contains the owner, the status, phones or social links

#### Scenario: More procedures
- **WHEN** a business has ten active procedures
- **THEN** three are returned
