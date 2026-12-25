# location-editing Specification

## Purpose

Defines how the owner changes the address or map point of a business.

### Story

If the salon moves or the pin was wrong, the owner edits the location. The same rules apply as for creating it.

Related parts:

- [Business location](../locations/spec.md)

### Technical details

- `address, place_id, district_id, geo, directions_note`: Editable.
- `city_id`: Editable; changing it requires a district of the new city or no district.
- `business_id`: Immutable.

## Requirements

### Requirement: Edit location
The system SHALL let the owner or a manager update a location with the same validation as creation, and MUST NOT allow moving it to another business.

#### Scenario: Change city
- **WHEN** the city changes while the old district stays
- **THEN** validation fails until the district is cleared or replaced

#### Scenario: Move to another business
- **WHEN** an update contains a different `business_id`
- **THEN** validation fails
