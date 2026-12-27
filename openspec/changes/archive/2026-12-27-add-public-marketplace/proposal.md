# Proposal

## Why

SalonHub has no public face: the home page is a technical placeholder, the city page shows only a title, and an approved business can be seen nowhere. Clients have nowhere to find a salon, and owners have no reason to fill in their business.

The pages follow the MAKEUP Hub home page, results page and business page (`/`, `/categories/...`, `/business/...`) as the reference.

## What Changes

**Home page**

- A heading, a search by service or name and by city, and links to the 11 categories.
- "New on SalonHub" and "Popular" with business cards.
- Blocks that explain SalonHub, invite owners to add their business, and link to cities that have businesses.
- A header and a footer shared by all pages.

**Results pages**

- Businesses in all of Ukraine, in a city, in a category, or in a category in a city, each with its own address in both languages.
- Pages of a city, and of a category in a city, exist only when at least one business is there. The search and the links offer only such places.
- Text search, a district filter, sorting and numbered pages.
- The home page and the results pages are static and refreshed every five minutes, so they are fast and stay available when the API is down. A new or hidden business appears in or leaves the lists with that delay.
- Cards with name, type, category, address, rating and up to three services with prices.

**Public business page**

- Logo, name, type, category, address, rating, photos, services with prices, description, team, reviews, contacts and working hours.
- Up to three images per service, which open in a larger view. Uploading them is a separate task; until then a placeholder is shown.
- Search and category filter for services, and a disabled "Book" button on each, with a note that online booking is coming soon.
- A map with a pin, a button to share the page, and a heart to save the business as a favorite.
- A web address that the owner has changed keeps working and leads to the new one.

**Visibility**

- Only businesses approved by an admin are public. The approval itself comes with `add-admin-panel`.
- The owner can hide an approved business and show it again without a new approval, unless its name, description or main category was changed meanwhile.
- An admin can still hide a business. The owner cannot undo that.

Differences from the reference, on purpose:

- There are no photos yet, because SalonHub has no image upload. Cards and pages show a placeholder, and a photo as soon as one exists.
- Each service on the business page can have up to three images. The reference has none.
- The "Book" button is disabled, because clients cannot book yet. The phones are shown at once instead of behind a "Show" button.
- A category finds every business that offers a service in it, not only those with it as their main category.
- The business page has no links to other categories and districts of the city.
- Texts are our own and make no claims about numbers of clients or market position.
- City names are not declined in Ukrainian ("Київ: салони краси та майстри"), because the city list has only the basic form.

Not in scope, each a separate task: online booking by clients, image upload, a page with the saved favorites, a map of results and "near me", separate pages for procedure groups and districts, a sitemap and structured data, a "for business" page, legal pages, FAQ and contacts, hiding a business from the admin panel.

**Depends on** `add-business-management`, `add-procedure-employee-management` and `add-admin-panel`, which must be implemented and archived first, in this order. It does not need the changes for visits and the calendar.

## Capabilities

### New Capabilities

- `marketplace/home-page`: the public home page, with the header and footer of the site.
- `marketplace/search-results`: the results pages, their addresses, filters and cards.
- `business/business-publication`: how the owner hides an approved business and shows it again.

### Modified Capabilities

- `business/business-status`: who may leave `HIDDEN`, and when that needs a new approval.
- `business/business-listing`: search by text, category match, sorting, and what a card contains.
- `business/business-preview`: the public page, old web addresses, and what the details contain.
- `city/cities`: reading a city by its slug, the cities that have businesses, and searching only among them.
- `category/category-listing`: the categories that have businesses in a city.
- `review/reviews`: the public list of reviews.
- `media/media-uploads`: images of procedures, at most three each.
- `favorite/favorites`: saving a business from its public page.

## Impact

- **Shared**: business, procedure, media, favorite, location and review contracts; status rules; public queries that also work on the server; new `BusinessCard`, `CoverImage`, `ImageViewer`, `MapView`, `Rating`, `Badge` and `Pagination` components.
- **API**: public read endpoints for businesses, reviews and cities; endpoints to hide and show a business and to save a favorite; `BusinessService` and `MediaService`; one migration with two new columns, a table of old web addresses, an indexed search text per business kept current by triggers, and new rules for `media`.
- **Web**: a new home page, header and footer; four results pages and a business page with localized routes; actions to hide and show in the approval block of the business home page; EN and UA messages.
- **Environment**: optional `NEXT_PUBLIC_MEDIA_URL` and `NEXT_PUBLIC_MAP_ATTRIBUTION`. `NEXT_PUBLIC_MAP_TILE_URL` from `add-business-management` must name a provider for public traffic before launch.
- **Dependencies**: no new ones. The map uses `leaflet` from `add-business-management`; the visitor's browser requests its images from the map provider.
- **Docs**: `docs/data-model.md`, `.env.example`.
