# Proposal

## Why

SalonHub has tables, contracts and a service for businesses, but no endpoints and no screens, so nobody can create or manage a salon. Staff, procedures, schedules and booking all belong to a business, so this has to come first.

The screens follow the MAKEUP Hub business profile (`/profile/home` with info, location and working hours) as the reference.

## What Changes

- **Create a business**: a signed-in user creates a salon or a solo-master business with a name, web address and main category. One user can have any number of businesses.
- **My businesses**: a list of the user's own businesses in every status, and a switcher between them.
- **Business home page**: name, publication status, and cards that lead to the three sections and show what is still missing.
- **Info page**: business type, name, description, web address, category, phones and social links.
- **Location page**: city, district, address, directions note and a point on an OpenStreetMap map.
- **Address suggestions**: while the owner types, matching addresses of the chosen city appear. Choosing a house fills in the address and places the marker. Typing by hand always works too.
- **Working hours page**: open or closed and the hours for each weekday.
- **Delete a business**: always possible for the owner. A business without history is removed. One with appointments, reviews or moderation records is marked as deleted and disappears everywhere, while those records stay. Its upcoming visits are cancelled.
- **Categories**: the starter catalog gets the same 11 categories as the reference. Two existing ones are renamed: "Hair" to "Hairdressing" and "Nails" to "Nail services".
- **Cities and towns**: instead of five cities, all 463 cities and 1,979 settlements (селища) of Ukraine from the state register KATOTTG, with coordinates from GeoNames where they can be matched. The owner finds a city by typing its name.
- **Catalog and city endpoints** that the forms need.
- **Account deletion**: a person whose businesses are all deleted can delete their account.
- **BREAKING** (contracts only, not used by any client yet): `CreateLocationSchema` and `UpdateLocationSchema` are replaced by one `SetLocationSchema`.

Differences from the reference, on purpose:

- City and district are picked from the SalonHub lists, not from Google. Villages are not listed yet, so an owner in a village cannot add a location.
- Addresses are suggested by Geoapify (OpenStreetMap data) and not by Google, whose terms do not allow storing coordinates permanently or showing its results on another map.
- Social links are full addresses, not user names.

Not in scope, each a separate task: submitting for review and moderation, public business page, media, staff, procedures, schedule, discounts, booking settings, reminders, procedure groups and templates for the new categories, villages, districts of cities other than Kyiv, ownership transfer, restoring a deleted business.

## Capabilities

### New Capabilities
- `business/business-home`: the owner's home page of one business, with its status and sections.
- `business/business-deletion`: deleting a business and what stays afterwards.
- `location/address-suggestions`: finding an address of a city by typing its beginning.

### Modified Capabilities
- `business/businesses`: creating through the API and a page; web addresses are unique among businesses that are not deleted.
- `business/business-editing`: who may read and edit a business, the info page, and the business type becomes editable.
- `business/business-listing`: the list of the user's own businesses.
- `location/location-editing`: saving the location as a whole, and the location page with a map.
- `working-hour/working-hours`: replacing the week, and the working hours page.
- `category/categories`: the list of starter categories.
- `city/cities`: the full list of cities and settlements, their region and center, finding a city by name, and reading its districts.
- `user/user-deletion`: deleted businesses no longer block account deletion.

## Impact

- **Shared**: business, location and city contracts; a slug helper; business, catalog and city queries; new `MapPicker`, `Autocomplete`, `RadioGroup` and `WorkingHoursInput` components.
- **API**: business, catalog and city controllers; `BusinessService`, `UserService` and the seed; one migration on `businesses`, `categories` and `cities`; a generated data file with the cities and the script that builds it.
- **Web**: five pages with localized routes, a header link, EN and UA messages.
- **New dependencies**: `leaflet`, with map tiles from OpenStreetMap; the visitor's browser requests tiles from that service. `exceljs`, for development only, to read the register.
- **External service**: Geoapify, called by the API only. The free plan has 3,000 requests a day.
- **Data licenses**: GeoNames is CC BY 4.0 and must be credited. OpenStreetMap and, on the free plan, Geoapify must be credited where suggestions are shown.
- **Needed from the owner**: a Geoapify API key. Without it everything works except the suggestions.
- **Docs**: `docs/data-model.md`, `.env.example`.
