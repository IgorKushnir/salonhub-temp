# search-results Specification

## Purpose

Defines the pages that list published businesses by place, category and text, with their addresses, filters and cards.

### Story

A client who searched, or chose a category or a city, sees matching businesses as cards. A card answers the first questions: what is it, where is it, how is it rated and what do services cost. Choosing a card opens the business.

The client can narrow the list down by district, change the order, or change the search without starting again. Choosing another category keeps the city.

Each combination of city and category has a readable address, such as `/en/kyiv/salons/nails`. It can be shared, and search engines can find it. Text, district, order and page number are added to that address.

Ukraine has thousands of cities and towns, and most have no business on SalonHub yet. A page of a city exists only when there is something to show, and the search and links lead only to such pages.

The lists may be a few minutes old, so a business that has just been approved or hidden appears or disappears with a short delay. The page of a business itself is always current.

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

## Requirements

### Requirement: Results pages
The web app SHALL show the published businesses for the place and category in the address, with a title that names both, the total number and the cards. The cards of the first page without text, district and sorting MUST be part of the HTML sent by the server.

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
- **WHEN** the address contains a city or category that does not exist or is inactive
- **THEN** the page answers with "not found" (404)

#### Scenario: Data unavailable
- **WHEN** the API does not answer and the page has been shown before
- **THEN** the last complete version of the page is shown

#### Scenario: Data unavailable without an earlier version
- **WHEN** the API does not answer and there is no earlier version, or the list is filtered
- **THEN** an error with a way to try again is shown, not an empty list and not "not found"

### Requirement: Only pages with businesses
A page of a city, or of a category in a city, SHALL exist only while at least one published business belongs to it. Otherwise it MUST answer with "not found" (404), say that there are no businesses here yet, and link to the category in all of Ukraine, to all businesses and to adding a business.

#### Scenario: City without businesses
- **WHEN** a client opens the address of an existing city where no business is published
- **THEN** the answer is 404 with these links

#### Scenario: Category missing in a city
- **WHEN** Lviv has businesses but none that offers massage, and the massage page of Lviv is opened
- **THEN** the answer is 404, and the page of Lviv still exists

#### Scenario: First business in a city
- **WHEN** the first business of a city was approved more than five minutes ago and its address has been visited and refreshed since
- **THEN** the page of the city shows the business

#### Scenario: Last business hidden
- **WHEN** the only business of a city was hidden and the page has been refreshed since
- **THEN** the page answers with 404

#### Scenario: All of Ukraine
- **WHEN** no business offers a category
- **THEN** the page of this category for all of Ukraine still exists and says that nothing was found

### Requirement: Links only to pages with businesses
The results pages SHALL offer only cities that have published businesses, and on a page of a city only categories that have businesses there.

#### Scenario: Categories of a city
- **WHEN** the businesses of Lviv offer only nail services and massage
- **THEN** the page of Lviv links to these two categories

#### Scenario: New city without the category
- **WHEN** a client on the Kyiv massage page changes the city to one that has businesses but no massage
- **THEN** the page of that city without a category opens

### Requirement: Freshness of the lists
The results pages without text, district, sorting and page number MAY show data that is up to five minutes old. The first visit after that MUST start a refresh, and later visits MUST show the new data. All other lists MUST be loaded when the page is opened.

#### Scenario: Hidden business
- **WHEN** a business was hidden more than five minutes ago and the page has been visited and refreshed since
- **THEN** the business is no longer in the list

#### Scenario: Opened from an old list
- **WHEN** a client chooses a business that was hidden a minute ago and is still in the list
- **THEN** its page answers with "not found"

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
The results pages SHALL show the search with its current text and city, and the categories. A new text MUST keep the category, a new city MUST keep it when the city has businesses in it, and another category MUST keep the city and text. Every change starts at the first page.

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

#### Scenario: Unknown district
- **WHEN** the address contains a district that the city does not have
- **THEN** the page says that nothing was found and offers to remove the district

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
- **THEN** the page says that there is nothing here and links to the first page

### Requirement: Nothing found
When nothing matches, the page SHALL say so and offer to remove the narrowest restriction first: text, then district, then category, then city.

#### Scenario: Text without matches
- **WHEN** no business in Kyiv matches the text
- **THEN** the page offers to show all businesses in Kyiv

#### Scenario: Nothing published
- **WHEN** no business is published at all
- **THEN** the page says that there are none yet and offers owners to add theirs

### Requirement: Results for search engines
Each results page SHALL have its own title and description and name its address in both languages. Pages with a search text, a sort order or without results MUST NOT be indexed, and a page with a district or page number MUST name the address without them as canonical.

#### Scenario: City page
- **WHEN** the page of Kyiv with businesses is read by a search engine
- **THEN** it may be indexed and names `/en/kyiv/salons` and `/ua/kyiv/salony` as versions of each other

#### Scenario: Search text
- **WHEN** the address contains `q`
- **THEN** the page is marked as not to be indexed

#### Scenario: Second page
- **WHEN** page 2 is read
- **THEN** its canonical address is the one of the first page
