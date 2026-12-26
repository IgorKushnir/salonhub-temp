# address-suggestions Specification

## Purpose

Defines how an owner finds the address of a salon by typing its beginning, so that the address is spelled correctly and the map point matches it.

### Story

After choosing a city, the owner starts typing the street and house number. Matching addresses of that city appear below the field. Choosing a house fills in the address and puts the marker on it. Choosing a street without a house fills in the street and moves the map there, and the owner adds the number and places the marker.

Not every house is known. The owner can always ignore the suggestions, type the address by hand and place the marker. The same is true when the suggestions do not work at all: they help, but never stand in the way.

Related parts:

- [Location editing](../location-editing/spec.md)
- [Business location](../locations/spec.md)
- [Cities](../../city/cities/spec.md)

### Technical details

- `search`: 3 to 200 characters of a street, with or without a house number.
- `address`: the suggested text, street and house number in Ukrainian, without the city.
- `geo`: the point of the house or street.
- `is_exact`: true for a house, false for a street only.
- `Limit`: at most 5 suggestions.
- `Source`: OpenStreetMap data through Geoapify; both are credited on the page.

## Requirements

### Requirement: Suggest addresses of a city
The system SHALL return to a signed-in user up to 5 addresses in the given city that match the text, each with its point and whether it is an exact house. Addresses of other places MUST NOT be returned.

#### Scenario: House
- **WHEN** a user searches `Хрещатик 22` in Kyiv
- **THEN** an exact suggestion with the street, the number 22 and its point is returned

#### Scenario: Beginning of a street
- **WHEN** a user searches `Героїв Кр` in Brovary
- **THEN** the street `Героїв Крут` is suggested and is not exact

#### Scenario: Only other cities match
- **WHEN** the address exists in other cities but not in the chosen one
- **THEN** the list is empty

#### Scenario: Not signed in
- **WHEN** the request has no valid access token
- **THEN** the response is 401

#### Scenario: Text too short
- **WHEN** the text has 2 characters
- **THEN** validation fails

### Requirement: Suggestions are optional
The system SHALL answer 503 with code `ADDRESS_SEARCH_UNAVAILABLE` when suggestions are not configured or the source does not answer in time. Saving a location MUST NOT depend on suggestions.

#### Scenario: Not configured
- **WHEN** the API runs without a key for the source
- **THEN** the API starts, and a search for addresses gets 503

#### Scenario: Slow source
- **WHEN** the source does not answer within 3 seconds
- **THEN** the response is 503

#### Scenario: Location without a suggestion
- **WHEN** the owner saves an address that was never suggested
- **THEN** the location is saved

### Requirement: Protect the search from abuse
The system SHALL limit address searches to 60 per minute for each IP address, and MUST NOT send the source any data about the user.

#### Scenario: Too many searches
- **WHEN** the 61st search within a minute arrives from one address
- **THEN** the response is 429 with code `TOO_MANY_REQUESTS`

#### Scenario: What the source receives
- **WHEN** a search is made
- **THEN** the request to the source contains only the text, the city, the language and the key

### Requirement: Suggestions on the location page
The web app SHALL show suggestions below the address field once a city is chosen and at least 3 characters are typed. They MUST be usable with the keyboard and a screen reader.

#### Scenario: Choose a house
- **WHEN** the user chooses an exact suggestion
- **THEN** the address is filled in and the marker moves to the house

#### Scenario: Choose a street
- **WHEN** the user chooses a suggestion that is not exact
- **THEN** the street is filled in, the map moves there, and the marker is not placed or moved

#### Scenario: Correct the point
- **WHEN** the user drags the marker after choosing a suggestion
- **THEN** the address text stays and the new point is saved

#### Scenario: Edit the text
- **WHEN** the user changes the address text after placing the marker
- **THEN** the marker stays where it is

#### Scenario: Nothing found
- **WHEN** no address matches
- **THEN** a hint says to type the address by hand and place the marker

#### Scenario: Suggestions do not work
- **WHEN** the search fails
- **THEN** the same hint is shown, and the location can still be saved

#### Scenario: No city yet
- **WHEN** no city is chosen
- **THEN** the address field asks to choose the city first
