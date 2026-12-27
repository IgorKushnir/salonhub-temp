# online-booking Specification

## Purpose

Defines the page where a client chooses an employee, a day and a time for a procedure and books it, and how booking works with an account.

### Story

On the page of a salon a client presses "Book" at a procedure. The booking page shows who performs it. The client chooses a person, then a day in the calendar, then one of the free times. The summary next to it fills in with every choice.

After "Continue" a signed-in client sees which contacts the salon will get and confirms. Someone who is not signed in chooses between signing in and booking with only a phone number. Signing in leads back to the same time.

At the end the page confirms the visit and shows where and when it takes place and how to reach the salon. If somebody else was faster, the page says so and offers the times that are still free.

Related parts:

- [Booking with a phone only](../guest-booking/spec.md)
- [My visits](../client-visits/spec.md)
- [Rules for appointments](../appointments/spec.md)
- [Free times](../../shift/shift-availability/spec.md)
- [Public business page](../../business/business-preview/spec.md)
- [Login](../../session/session-login/spec.md)
- [Booking settings](../../business/booking-settings/spec.md)

### Technical details

Address: `/en/business/<slug>/book/<procedure>` and `/ua/biznes/<slug>/zapys/<procedure>`. It can also hold:

- `employee`: the chosen employee.
- `starts_at`: the chosen time.
- `step`: `contacts` when the client has continued.

Groups of times, in the time zone of the business:

- `Morning`: before 12:00.
- `Day`: from 12:00, before 17:00.
- `Evening`: from 17:00.

The summary shows:

- `Business`: logo, name, address and phones.
- `Procedure`: name and price.
- `Employee`: first and last name.
- `Date and time`: weekday, date, start and end, duration.

## Requirements

### Requirement: Booking page
The web app SHALL offer a booking page in English and Ukrainian for each procedure that can be booked online in a published business. Search engines MUST be told not to index it.

#### Scenario: Open
- **WHEN** a client opens the page of a bookable procedure
- **THEN** it shows the employees, the calendar and the summary with business, procedure and price

#### Scenario: Cannot be booked
- **WHEN** the business is not public, or the procedure is inactive, not offered online, or performed by nobody bookable
- **THEN** the page answers with 404 and offers to search for others

#### Scenario: Old address of the business
- **WHEN** the address contains an earlier slug of the business
- **THEN** the page with the current slug opens, with the same choice

### Requirement: Choose an employee
The page SHALL offer the active, bookable employees who perform the procedure. A single one MUST be chosen in advance; among several the client chooses. Price and duration MUST be those of the chosen employee.

#### Scenario: One employee
- **WHEN** one employee performs the procedure
- **THEN** they are chosen and the calendar shows their free days

#### Scenario: Several employees
- **WHEN** three employees perform the procedure and none is chosen
- **THEN** the calendar cannot be used yet, and the page asks to choose an employee

#### Scenario: Personal price
- **WHEN** the chosen employee has their own price or duration
- **THEN** the summary shows these

#### Scenario: Another employee
- **WHEN** the client chooses another employee after choosing a time
- **THEN** the time stays chosen only if the new employee is free then

### Requirement: Choose a day
The page SHALL show a month in which only days with free times can be chosen. Months before the current one and beyond the booking horizon MUST NOT be reachable.

#### Scenario: Day without free times
- **WHEN** a day is a day off, fully booked or in the past
- **THEN** it cannot be chosen, and screen readers announce it as unavailable

#### Scenario: Nothing free in a month
- **WHEN** the shown month has no free times
- **THEN** the page says so and offers the next month, if the horizon reaches it

#### Scenario: Nothing free at all
- **WHEN** no month up to the horizon has free times
- **THEN** the last month says so and shows the phones of the business, if it has any

#### Scenario: Free times cannot be loaded
- **WHEN** the request fails
- **THEN** an error with a way to try again is shown, not "nothing free"

### Requirement: Choose a time
The page SHALL show the free times of the chosen day in the groups morning, day and evening, in the time zone of the business. Empty groups MUST be left out. The choice MUST be possible with the keyboard only.

#### Scenario: Groups
- **WHEN** the free times are 10:00, 12:00 and 17:00
- **THEN** they are shown under morning, day and evening

#### Scenario: Browser in another time zone
- **WHEN** the browser is in New York and the business in Kyiv offers 10:00
- **THEN** 10:00 is shown, and a note names the time zone of the business

#### Scenario: Another day
- **WHEN** the client chooses another day
- **THEN** the chosen time is cleared

#### Scenario: Continue without a time
- **WHEN** the client presses "Continue" without a chosen time
- **THEN** the page asks to choose one and stays on this step

### Requirement: The choice survives
The web app SHALL keep the employee, time and step in the address and check them against the current free times when the page opens. Names, phones and codes MUST NOT be in the address.

#### Scenario: Reload
- **WHEN** the client reloads the page after choosing a time
- **THEN** the same employee, day and time are chosen

#### Scenario: Time no longer free
- **WHEN** the address contains a time that is not free any more
- **THEN** the page opens on the choice of time and says that this time is taken

#### Scenario: Wrong values
- **WHEN** the address contains an unknown employee or an invalid time
- **THEN** they are ignored

### Requirement: Contact step
After "Continue" the web app SHALL let a signed-in client confirm at once. A visitor MUST be offered signing in, registering and, when it is available, booking with a phone only.

#### Scenario: Signed in
- **WHEN** a signed-in client continues
- **THEN** the page shows the name, phone and email the salon will get, and a button to confirm

#### Scenario: Visitor signs in
- **WHEN** a visitor chooses to sign in and does so in any way
- **THEN** they return to the contact step with the same employee and time

#### Scenario: Phone booking not available
- **WHEN** codes cannot be sent
- **THEN** only signing in and registering are offered, without an inactive form

#### Scenario: Back
- **WHEN** the client goes back, with the page or the browser
- **THEN** the choice of time opens with everything still chosen

#### Scenario: Session ended
- **WHEN** the session has ended before the client confirms
- **THEN** nothing is booked and the ways to continue are offered, with the time still chosen

### Requirement: Confirmation
The web app SHALL confirm a booked visit with business, address, phones, procedure, employee, date, time and price, and say that changes are arranged with the salon.

#### Scenario: Booked
- **WHEN** the visit is created
- **THEN** the confirmation replaces the form, and its heading gets the focus

#### Scenario: Back after booking
- **WHEN** the client goes back or reloads after booking
- **THEN** no second visit is created

#### Scenario: Business without phones
- **WHEN** the business has no phones
- **THEN** the confirmation has no phone section

### Requirement: Failed booking
The web app SHALL explain why a booking failed and keep what was entered. The button MUST NOT send a second request while one is running.

#### Scenario: Somebody was faster
- **WHEN** the time was taken in the meantime
- **THEN** the page says so, returns to the choice of time and shows the current free times

#### Scenario: Too many upcoming visits
- **WHEN** the client has reached the limit of upcoming visits
- **THEN** the page explains the limit

#### Scenario: No connection
- **WHEN** the request fails without an answer
- **THEN** an error is shown, and pressing the button again does not create a second visit

#### Scenario: Double press
- **WHEN** the client presses the button twice quickly
- **THEN** one visit is created
