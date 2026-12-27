# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
