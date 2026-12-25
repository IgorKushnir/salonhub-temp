# Spec Delta

## Purpose

Defines the pages that list published businesses by place, category and text, with their addresses, filters and cards.

### Story

A client who searched, or chose a category or a city, sees matching businesses as cards. A card answers the first questions: what is it, where is it, how is it rated and what do services cost. Choosing a card opens the business.

The client can narrow the list down by district, change the order, or change the search without starting again. Choosing another category keeps the city.

Each combination of city and category has a readable address, such as `/en/kyiv/salons/nails`. It can be shared, and search engines can find it. Text, district, order and page number are added to that address.

Related parts:

- [Home page](../home-page/spec.md)
- [Business listing](../../business/business-listing/spec.md)
- [Business details](../../business/business-preview/spec.md)
- [Search by place](../../location/location-search/spec.md)
- [Image sizes](../../media/media-previews/spec.md)

### Technical details

Addresses:

- `All of Ukraine`: `/en/salons`, `/ua/salony`.
- `Category`: `/en/salons/nails`, `/ua/salony/nails`.
- `City`: `/en/kyiv/salons`, `/ua/kyiv/salony`.
- `Category in a city`: `/en/kyiv/salons/nails`, `/ua/kyiv/salony/nails`.

Added to the address when used:

- `q`: search text.
- `district`: district slug, only with a city.
- `sort`: `new`; without it the order is "popular".
- `page`: from 2.

A page shows 24 businesses.

## ADDED Requirements

### Requirement: Results pages
The web app SHALL show the published businesses for the place and category in the address, with a title that names both, the total number and the cards. The cards MUST be part of the HTML sent by the server.

#### Scenario: Category in a city
- **WHEN** a client opens `/en/kyiv/salons/nails`
- **THEN** the title names nail services and Kyiv, and only published businesses in Kyiv that offer them are shown

#### Scenario: All of Ukraine
- **WHEN** a client opens `/ua/salony`
- **THEN** published businesses of all cities are shown

#### Scenario: Cities with the same name
- **WHEN** the city of the page shares its name with another place
- **THEN** the page also shows its region

#### Scenario: Unknown place or category
- **WHEN** the address contains a city, category or district that does not exist or is inactive
- **THEN** the page answers with "not found" (404)

#### Scenario: Data unavailable
- **WHEN** the API does not answer
- **THEN** an error with a way to try again is shown, not an empty list and not "not found"

### Requirement: Business card
Each card SHALL show the image, name, type, main category, address with city, and up to three active services with prices, and link to the public page of the business. The rating and number of reviews MUST be shown only when there are reviews.

#### Scenario: Prices
- **WHEN** a business has a service for 80000 minor units, one from 100000 and a free one
- **THEN** the card shows 800.00 UAH, "from 1000.00 UAH" and "free" in the language of the page

#### Scenario: Services of the chosen category
- **WHEN** a business with hair and nail services appears on a nails page
- **THEN** its nail services are shown first on the card

#### Scenario: No reviews
- **WHEN** a business has no published reviews
- **THEN** the card shows no stars and no zero rating

### Requirement: Image or placeholder
A card and the business page SHALL show the cover, or else the first gallery photo. Without a photo, or when it cannot be loaded, they MUST show a placeholder with the first letter of the business name.

#### Scenario: No photo
- **WHEN** a business has no images
- **THEN** the placeholder is shown in the same size as a photo, so the cards stay aligned

#### Scenario: Broken photo
- **WHEN** the image file cannot be loaded
- **THEN** the placeholder is shown

### Requirement: Change the search
The results pages SHALL show the search with its current text and city, and the categories. A new text or city MUST keep the category, and another category MUST keep the city and text. Every change starts at the first page.

#### Scenario: Another category
- **WHEN** a client on the Kyiv nails page chooses "Massage"
- **THEN** the massage page of Kyiv opens

#### Scenario: Remove the city
- **WHEN** the client clears the city and searches
- **THEN** the same category for all of Ukraine is shown

#### Scenario: Another city with a district chosen
- **WHEN** the client changes the city while a district is chosen
- **THEN** the district is no longer applied

### Requirement: Filter and sort
The results pages SHALL offer sorting by "popular" and "new", and a district filter when the city has districts. The choice MUST be kept in the address, so a reload, the back button and a shared link show the same list.

#### Scenario: District
- **WHEN** the client chooses the Pecherskyi district on the Kyiv page
- **THEN** only businesses in that district are shown and the address contains the district

#### Scenario: City without districts
- **WHEN** the city has no districts
- **THEN** the district filter is not shown

#### Scenario: Wrong value typed by hand
- **WHEN** the address contains an unknown sort value or a page number that is not a positive number
- **THEN** the default order or the first page is shown

### Requirement: Pages of results
The results pages SHALL split the list into numbered pages with ordinary links to the previous, next and nearby pages.

#### Scenario: Second page
- **WHEN** 30 businesses match and the client opens page 2
- **THEN** the remaining 6 are shown and none of the first page

#### Scenario: One page
- **WHEN** 24 or fewer businesses match
- **THEN** no page links are shown

#### Scenario: After the last page
- **WHEN** the page number is higher than the last page
- **THEN** the page answers with "not found" (404)

### Requirement: Nothing found
When nothing matches, the page SHALL say so and offer to remove the narrowest restriction first: text, then district, then category, then city.

#### Scenario: Text without matches
- **WHEN** no business in Kyiv matches the text
- **THEN** the page offers to show all businesses in Kyiv

#### Scenario: Nothing published
- **WHEN** no business is published at all
- **THEN** the page says that there are none yet and offers owners to add theirs

### Requirement: Results for search engines
Each results page SHALL have its own title and description and name its address in both languages. Pages with a search text, a sort order or without results MUST NOT be indexed, and a page with a district MUST name the page without it as canonical.

#### Scenario: City page
- **WHEN** the page of Kyiv with businesses is read by a search engine
- **THEN** it may be indexed and names `/en/kyiv/salons` and `/ua/kyiv/salony` as versions of each other

#### Scenario: Search text
- **WHEN** the address contains `q`
- **THEN** the page is marked as not to be indexed

#### Scenario: Second page
- **WHEN** page 2 is read
- **THEN** its canonical address contains the page number
