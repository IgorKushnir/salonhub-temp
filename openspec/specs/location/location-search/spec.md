# location-search Specification

## Purpose

Defines how businesses are found by city, district and distance.

### Story

Clients choose a city (and maybe a district), or allow their device location to see the nearest salons first.

Related parts:

- [Business listing and public visibility](../../business/business-listing/spec.md)
- [Business location](../locations/spec.md)

### Technical details

- `city`: City slug.
- `district`: District slug.
- `near`: `{ lng, lat, radius_m }`; radius up to 50 000 m.
- `order`: Distance ascending when `near` is given.

## Requirements

### Requirement: Search by place
The system SHALL allow listing published businesses by city slug, optionally narrowed by district, and by distance from a point.

#### Scenario: Filter by city
- **WHEN** businesses are queried with city `kyiv`
- **THEN** only published businesses located in Kyiv are returned

#### Scenario: Nearby
- **WHEN** a point and 3 km radius are given
- **THEN** only locations within that distance are returned, nearest first
