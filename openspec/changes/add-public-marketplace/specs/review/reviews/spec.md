# Spec Delta

## ADDED Requirements

### Requirement: Public list of reviews
The system SHALL let anyone read the published reviews of a published business, newest first and with pagination: rating, text, date, author, employee and the reply. Hidden reviews, moderation reasons and the visit MUST NOT be returned.

#### Scenario: Hidden review
- **WHEN** a business has one published and one hidden review
- **THEN** only the published one is returned

#### Scenario: Employee who left
- **WHEN** the reviewed employee has been deleted since
- **THEN** the review still shows their name

#### Scenario: Business not public
- **WHEN** the business is hidden
- **THEN** the response is 404

### Requirement: Reviews on the public page
The web app SHALL show the average rating, the number of reviews and the latest ten reviews on the public page of the business, and load more on request.

#### Scenario: More reviews
- **WHEN** a business has 25 reviews and the client asks for more
- **THEN** the next ten are added below the first ten

#### Scenario: Review without text
- **WHEN** a review has only a rating
- **THEN** it is shown with author, date and stars

#### Scenario: Deleted author
- **WHEN** the author has deleted their account
- **THEN** the author is shown as "Deleted user" in the language of the page

#### Scenario: Loading more fails
- **WHEN** the next reviews cannot be loaded
- **THEN** an error with a way to try again is shown and the loaded reviews stay
