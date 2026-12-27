# Spec Delta

## ADDED Requirements

### Requirement: Categories with businesses in a city
The system SHALL let anyone read which active categories have at least one published business in a city, in the order of the catalog. A business belongs to a category by the same rule as in the public search.

#### Scenario: Main category and procedures
- **WHEN** the only published business of a city has the main category `hair` and an active procedure in `nails`
- **THEN** exactly `hair` and `nails` are returned

#### Scenario: Only a draft
- **WHEN** the only business with massage in the city is a draft
- **THEN** `massage` is not returned

#### Scenario: City without businesses
- **WHEN** the city has no published business or does not exist
- **THEN** the list is empty
