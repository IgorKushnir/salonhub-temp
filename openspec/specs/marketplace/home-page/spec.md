# home-page Specification

## Purpose

Defines the public home page, where clients start looking for a salon and owners learn that they can add their business, and the header and footer around every page.

### Story

A client opens SalonHub and sees at once what it is for: finding a salon or a master nearby. They type what they need, choose a city and search, or go straight to a category such as "Massage".

Those who are only looking around see businesses that joined recently and businesses with good reviews. Further down, short texts explain how SalonHub helps, and a list of cities leads to the salons in each of them.

An owner finds a block with an invitation to add their business. It leads to the creation form, through login if needed.

In the beginning there are few businesses. Sections without content are left out, so the page never looks broken or empty.

Related parts:

- [Search results](../search-results/spec.md)
- [Business listing](../../business/business-listing/spec.md)
- [Categories](../../category/categories/spec.md)
- [Cities](../../city/cities/spec.md)
- [Business creation](../../business/businesses/spec.md)

### Technical details

Sections from top to bottom:

- `Heading and search`: what to look for, where, and a search button.
- `Categories`: all active categories in their fixed order.
- `New on SalonHub`: up to 8 published businesses, the latest first publication first.
- `Popular`: up to 8 published businesses with at least one review and a rating of 4.0 or higher, in the order "popular" of the business listing.
- `For owners`: a text and a button to add a business.
- `About SalonHub`: three short texts about searching, choosing and contacting a salon.
- `Cities`: up to 60 cities with published businesses, those with the most businesses first.

## Requirements

### Requirement: Home page content
The web app SHALL show the sections listed above on the home page in both languages, to visitors and signed-in users alike. Everything except the state of the account MUST be part of the HTML sent by the server.

#### Scenario: Visitor
- **WHEN** a person who is not signed in opens `/en`
- **THEN** all sections with content are shown in the listed order

#### Scenario: Without scripts
- **WHEN** a search engine reads the page without running scripts
- **THEN** the heading, categories, business cards and city links are in the HTML

#### Scenario: Small screen
- **WHEN** the page is opened at a width of 375 px
- **THEN** the search fields are stacked, categories and cards scroll sideways inside their row, and the page itself does not

### Requirement: Search from the home page
The search SHALL accept a text, a city, both or nothing, and open the matching results page. The city MUST be chosen by typing its name, from the cities that have published businesses.

#### Scenario: Text and city
- **WHEN** the user types `manicure`, chooses Kyiv and searches
- **THEN** the results page of Kyiv opens with `manicure` as the search text

#### Scenario: Only a city
- **WHEN** the user chooses Lviv and searches
- **THEN** the results page of Lviv opens

#### Scenario: City without businesses
- **WHEN** the user types the name of a city where no business is published
- **THEN** the field says that there are no businesses there yet, and the city cannot be chosen

#### Scenario: Nothing entered
- **WHEN** the user searches with both fields empty
- **THEN** the results page of all Ukraine opens

#### Scenario: Keyboard
- **WHEN** the user presses Enter in the text field
- **THEN** the search starts

### Requirement: Sections without content
The home page SHALL leave out a section of businesses or cities that has nothing to show. When data cannot be loaded, the last complete version of the page MUST still be shown.

#### Scenario: No published businesses
- **WHEN** no business is published
- **THEN** "New on SalonHub", "Popular" and the cities are absent, and the other sections are shown

#### Scenario: No reviews yet
- **WHEN** businesses are published but none has a review
- **THEN** "Popular" is absent and "New on SalonHub" is shown

#### Scenario: Data unavailable
- **WHEN** the API does not answer
- **THEN** the last complete version of the page is shown, with its businesses and cities

#### Scenario: Data unavailable at the first visit
- **WHEN** the API does not answer and the page has never been shown before
- **THEN** an error with a way to try again is shown

### Requirement: Freshness of the home page
The home page MAY show data that is up to five minutes old. The first visit after that MUST start a refresh, and later visits MUST show the new data.

#### Scenario: New business
- **WHEN** a business was approved more than five minutes ago and the page has been visited and refreshed since
- **THEN** the business is in "New on SalonHub"

### Requirement: Invitation for owners
The home page SHALL offer to add a business and lead to the creation form. A visitor MUST be able to sign in or register on the way.

#### Scenario: Signed-in user
- **WHEN** a signed-in user chooses to add a business
- **THEN** the creation form opens

#### Scenario: Visitor
- **WHEN** a visitor chooses to add a business
- **THEN** login opens, and after signing in the creation form opens

### Requirement: Header and footer
Every page SHALL have a header with the SalonHub name that leads to the home page, the language switch and the links of the account, and a footer with links to all businesses, the categories and adding a business. They MUST NOT link to pages that do not exist.

#### Scenario: Back to the start
- **WHEN** the user chooses the SalonHub name on any page
- **THEN** the home page opens in the current language

#### Scenario: Switch language on results
- **WHEN** the user switches from English to Ukrainian on a results page with a search text
- **THEN** the Ukrainian address of the same page opens with the same text and filters

### Requirement: Home page for search engines
The home page SHALL have its own title and description in each language and name its address in both languages.

#### Scenario: Language versions
- **WHEN** the Ukrainian home page is read by a search engine
- **THEN** it names itself as the canonical address and the English page as its `en` version
