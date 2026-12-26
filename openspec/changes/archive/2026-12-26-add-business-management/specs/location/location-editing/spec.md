# Spec Delta

## ADDED Requirements

### Requirement: Save the location as a whole
The system SHALL save the location of a business with one request that creates it or replaces the previous one. Optional values that are not sent MUST be cleared. The city MUST be active, and the district MUST belong to it.

#### Scenario: First save
- **WHEN** a business without a location sends an address, city and point
- **THEN** the location is created and returned

#### Scenario: Save again
- **WHEN** a business with a location sends another address
- **THEN** the business still has one location, with the new address

#### Scenario: Saved from two tabs
- **WHEN** two first saves arrive at the same moment
- **THEN** both succeed and the business has one location

#### Scenario: Foreign district
- **WHEN** the district belongs to another city
- **THEN** the response is 422 with code `DISTRICT_NOT_IN_CITY` and nothing changes

#### Scenario: Unavailable city
- **WHEN** the city does not exist or is inactive
- **THEN** the response is 422 with code `CITY_NOT_AVAILABLE`

#### Scenario: Current city became inactive
- **WHEN** the owner changes the address while the city they already have is inactive
- **THEN** the location is saved

### Requirement: Location page
The web app SHALL let the user choose a city and district, enter the address and an optional directions note, and place a point on a map. The point MUST be set, on the map or by choosing a suggested house, before a new location can be saved.

#### Scenario: Place the point
- **WHEN** the user clicks the map or drags the marker and saves
- **THEN** the marker is at the same place after a reload

#### Scenario: No point
- **WHEN** the user saves a new location without placing the point
- **THEN** an error is shown at the map and no request is sent

#### Scenario: Find a small town
- **WHEN** the user types the beginning of a town name
- **THEN** matching towns are offered with their regions, and choosing one moves the map to it

#### Scenario: Town not found
- **WHEN** nothing matches the entered name
- **THEN** the page says so and explains that villages are not supported yet

#### Scenario: Town without a known center
- **WHEN** the chosen town has no center
- **THEN** the map shows the whole country and the user can still place the point

#### Scenario: Change the city
- **WHEN** the user chooses another city
- **THEN** the district and the address are cleared and the point must be placed again

#### Scenario: City without districts
- **WHEN** the chosen city has no districts
- **THEN** the district field is not shown

#### Scenario: Keyboard only
- **WHEN** the user moves the map with the keyboard and uses the "Place the point in the center" button
- **THEN** the point is set without a mouse

#### Scenario: Map does not load
- **WHEN** map images cannot be loaded
- **THEN** the other fields keep working and the entered values stay
