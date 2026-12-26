# business-listing Specification

## Purpose

Defines how clients find businesses, which businesses they are allowed to see, and how owners and staff find theirs.

### Story

Clients browse businesses by city, optionally by district, category or distance. They only ever see published businesses. Owners and staff see their own businesses in any status.

An owner opens "My businesses" from the header. It lists what they own, newest first, and leads to the home page of each business and to creating another one. Businesses where the user works as a manager or employee are in a section of their own, "Where I work". Deleted businesses are not shown to anyone.

Related parts:

- [Business creation](../businesses/spec.md)
- [Business home page](../business-home/spec.md)
- [Business deletion](../business-deletion/spec.md)
- [Business publication status](../business-status/spec.md)
- [Search by place](../../location/location-search/spec.md)
- [Business details](../business-preview/spec.md)
- [Employee invites](../../employee-invite/employee-invites/spec.md)

### Technical details

- `city`: City slug filter.
- `district`: District slug filter, only together with a city.
- `category`: Category slug filter.
- `near`: Point and radius in metres; results ordered by distance.
- `page, page_size`: Pagination, page size capped at 50.
- `owner view`: A separate, paginated list of the businesses the signed-in user owns, in all statuses.
- `staff view`: A separate list of the businesses where the signed-in user is an active manager or employee, with their role.

## Requirements

### Requirement: Public visibility
The system SHALL expose a business to anonymous clients (search, profile, booking) only while its status is `PUBLISHED`. Owners and staff MUST still see it in any status.

#### Scenario: Unpublished business
- **WHEN** an anonymous client requests a `HIDDEN` business by slug
- **THEN** it is reported as not found

#### Scenario: Owner sees draft
- **WHEN** the owner requests their `DRAFT` business
- **THEN** it is returned

### Requirement: Listing filters
The system SHALL list published businesses filtered by city, district, category and distance, with pagination.

#### Scenario: Filter by city
- **WHEN** businesses are queried with city `kyiv`
- **THEN** only published businesses located in Kyiv are returned

#### Scenario: Page size
- **WHEN** page_size is 500
- **THEN** validation fails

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
