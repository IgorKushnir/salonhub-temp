# appointments Specification

## Purpose

Defines how appointments are created, online by clients or manually by staff.

### Story

A client picks a procedure, an employee and a free time on the booking page, and the appointment is created. They book with an account or with only a name and a confirmed phone, and can have up to 5 upcoming visits booked online in one business. Staff can also add appointments by hand for walk-ins and phone calls, even at short notice, outside the business hours or for a visit that already took place.

For a manual visit, staff choose a client they know or type in a new one, then the employee, the procedure, the date and one of the free times. A phone that is already known selects the client who has it. Employees record visits only for themselves and do not see the list of clients. On the pages an appointment is called a visit.

The appointment remembers the price, currency and duration at booking time, so later changes do not rewrite history.

Related parts:

- [Booking page](../online-booking/spec.md)
- [Booking with a phone only](../guest-booking/spec.md)
- [No double booking](../appointment-double-booking/spec.md)
- [Appointment listing](../appointment-listing/spec.md)
- [Appointment editing](../appointment-editing/spec.md)
- [Appointment status changes](../appointment-status-changes/spec.md)
- [Booking from the calendar](../../calendar/calendar-booking/spec.md)
- [Availability](../../shift/shift-availability/spec.md)
- [Client records](../../client/clients/spec.md)
- [Reminder scheduling](../../notification/notification-scheduling/spec.md)

### Technical details

- `business_id, employee_id, client_id, procedure_id`: The parties.
- `starts_at / ends_at`: Instants (ISO 8601 UTC).
- `buffer_end_at`: `ends_at` plus the procedure buffer; the employee is busy until then.
- `price, currency, duration, buffer`: Snapshot copied at booking.
- `status`: `SCHEDULED`, `COMPLETED`, `CANCELLED` or `NO_SHOW`.
- `source`: `ONLINE` or `MANUAL`.
- `comment`: Optional note for the team; the client does not see it.
- `created_by`: User who created it; empty only when a guest booked online.

## Requirements

### Requirement: Appointment contract
The system SHALL define an appointment with business, employee, client, procedure, `starts_at`, `ends_at`, `buffer_end_at`, price, status, source, comment and creator. All times MUST be timezone-aware instants, and `starts_at < ends_at <= buffer_end_at`.

#### Scenario: Valid appointment
- **WHEN** it starts 10:00, ends 11:00 and buffer ends 11:10
- **THEN** it passes validation

#### Scenario: Inverted times
- **WHEN** `ends_at` is before `starts_at`
- **THEN** validation fails

### Requirement: Snapshot of price and duration
The system SHALL copy price, currency, duration and buffer onto the appointment at booking time. Later changes to the procedure or employee overrides MUST NOT alter existing appointments.

#### Scenario: Price changes later
- **WHEN** a procedure price changes after booking
- **THEN** the existing appointment keeps its original price

### Requirement: Online booking rules
The system SHALL accept an `ONLINE` appointment only in a published business, inside the booking lead and horizon, inside the employee's availability, for an active bookable employee who performs an online-bookable active procedure.

#### Scenario: Employee does not perform procedure
- **WHEN** a client books a procedure the employee is not assigned to
- **THEN** the booking is rejected

#### Scenario: Hidden business
- **WHEN** the business was hidden after the client opened the booking page
- **THEN** the response is 404 and nothing is created

#### Scenario: Not offered online
- **WHEN** the procedure or the employee is inactive, deleted or switched off for online booking
- **THEN** the response is 422 with code `PROCEDURE_NOT_AVAILABLE` or `EMPLOYEE_NOT_AVAILABLE`

#### Scenario: Time not offered
- **WHEN** the time is in the past, too soon, too far ahead, outside the working time, during time off or not one of the offered start times
- **THEN** the response is 409 with code `TIME_NOT_AVAILABLE`

### Requirement: Manual booking
The system SHALL let staff create `MANUAL` appointments, which MAY ignore lead time, horizon, business hours and shifts, and MAY start in the past, but MUST still respect the no-double-booking guarantee.

#### Scenario: Manual inside lead time
- **WHEN** staff book a slot starting in 10 minutes
- **THEN** it is accepted if free

#### Scenario: Outside business hours
- **WHEN** staff book a visit at 07:00 and the business opens at 09:00
- **THEN** it is accepted if the employee is free

#### Scenario: Visit that already took place
- **WHEN** staff record a visit that started yesterday
- **THEN** it is accepted if the employee was free, and no reminder is planned

### Requirement: Create a visit through the API
The system SHALL let the `OWNER` and `MANAGER` create a visit for any employee of the business, and an `EMPLOYEE` only for themselves. The end, pause, price and currency MUST be computed by the system and cannot be sent.

#### Scenario: Manager books
- **WHEN** a manager books a procedure of 60 minutes with a pause of 10 minutes at 10:00
- **THEN** the response is 201 with a `SCHEDULED` visit from 10:00 to 11:00, busy until 11:10, with the current price

#### Scenario: Employee books for a colleague
- **WHEN** an `EMPLOYEE` creates a visit for a colleague
- **THEN** the response is 403 and nothing is created

#### Scenario: Stranger
- **WHEN** a signed-in user who does not work in the business creates a visit in it
- **THEN** the response is 404

#### Scenario: Price sent
- **WHEN** the request contains `price` or `ends_at`
- **THEN** validation fails

#### Scenario: Time already taken
- **WHEN** the employee has another visit at that time
- **THEN** the response is 409 with code `OVERLAP_CONFLICT` and nothing is created, not even a new client

### Requirement: Who and what can be booked by staff
The system SHALL accept only an active employee of the business and an active procedure assigned to them. Whether the employee or the procedure is offered online MUST NOT matter.

#### Scenario: Not assigned
- **WHEN** the employee does not perform the procedure
- **THEN** the response is 422 with code `PROCEDURE_NOT_PERFORMED`

#### Scenario: Inactive or foreign employee
- **WHEN** the employee is inactive, deleted or works in another business
- **THEN** the response is 422 with code `EMPLOYEE_NOT_AVAILABLE`

#### Scenario: Inactive or foreign procedure
- **WHEN** the procedure is inactive, deleted or belongs to another business
- **THEN** the response is 422 with code `PROCEDURE_NOT_AVAILABLE`

#### Scenario: Not bookable online
- **WHEN** a manager books an active employee with `bookable = false`
- **THEN** the visit is created

### Requirement: Client of a manual visit
The system SHALL accept either an existing client of the business or the name and optional phone of a new one. When the phone belongs to an existing client, that client MUST be used and their data MUST NOT change. An `EMPLOYEE` MUST only be able to send a name and phone.

#### Scenario: New client
- **WHEN** a visit is created with a first name and an unknown phone
- **THEN** a client with this name and phone is created together with the visit

#### Scenario: Known phone
- **WHEN** the phone belongs to a client with another name
- **THEN** the visit belongs to that client, and their name stays

#### Scenario: Without a phone
- **WHEN** only a first name is sent
- **THEN** a new client without contacts is created

#### Scenario: Client of another business
- **WHEN** the id of a deleted client or a client of another business is sent
- **THEN** the response is 422 with code `CLIENT_NOT_AVAILABLE`

#### Scenario: Employee sends a client id
- **WHEN** an `EMPLOYEE` creates a visit with the id of a client
- **THEN** the response is 403

#### Scenario: Same new phone twice
- **WHEN** two visits with the same unknown phone are created at the same time for different employees
- **THEN** both are created and belong to one new client

### Requirement: Busy times of an employee
The system SHALL tell staff when an employee is busy on a date, including the pause after each visit and without any data about clients. Cancelled visits MUST NOT count. An `EMPLOYEE` MUST get only their own busy times.

#### Scenario: One visit
- **WHEN** the employee has a visit from 10:00 to 11:00 with a pause of 10 minutes
- **THEN** the time from 10:00 to 11:10 is returned as busy

#### Scenario: Visit across midnight
- **WHEN** a visit starts at 23:30 and ends at 00:30
- **THEN** it is returned for both dates

#### Scenario: Colleague
- **WHEN** an `EMPLOYEE` requests the busy times of a colleague
- **THEN** the response is 403

### Requirement: Team comment
The system SHALL keep an optional comment of up to 1000 characters on a visit. A comment MUST be visible only to staff and never to the client.

#### Scenario: Client views the visit
- **WHEN** the client views their own visit
- **THEN** the response contains no comment

### Requirement: Create visit form
The web app SHALL offer a form with client, employee, procedure, date, time and comment. Only active employees and the procedures assigned to the chosen one MUST be offered. Price and duration MUST be shown before saving. For an `EMPLOYEE` the employee is fixed to themselves.

#### Scenario: Choose a client
- **WHEN** a manager types part of a name or phone in the client field
- **THEN** matching clients are offered, together with adding a new one

#### Scenario: Employee changed
- **WHEN** the user chooses another employee who does not perform the chosen procedure
- **THEN** the procedure and the time are cleared

#### Scenario: Nothing to choose
- **WHEN** the business has no active procedures, or the chosen employee has none
- **THEN** the form explains it and, for an owner or manager, links to the page where it can be fixed

#### Scenario: Created
- **WHEN** the visit is saved
- **THEN** the form closes, a confirmation is shown and the visit is in the list

#### Scenario: Failed save
- **WHEN** the request fails
- **THEN** an error is shown and the entered values stay

### Requirement: Choose the time
The form SHALL offer start times in steps of 15 minutes on the chosen date, in the time zone of the business. Times at which the visit with its pause would overlap another one MUST NOT be offered. Times outside the business hours and in the past MUST be marked.

#### Scenario: Around another visit
- **WHEN** the employee is busy from 10:00 to 11:10 and the procedure takes 60 minutes without a pause
- **THEN** 09:00 and 11:15 are offered, and 09:15 to 11:00 are not

#### Scenario: Closed day
- **WHEN** the business is closed on the chosen date
- **THEN** all free times are offered and marked as outside business hours

#### Scenario: Before the other fields
- **WHEN** the employee, procedure or date is not chosen yet
- **THEN** the time cannot be chosen

#### Scenario: Taken in the meantime
- **WHEN** somebody else takes the time before the form is saved
- **THEN** the form says so, loads the free times again and keeps the other values

#### Scenario: Another time zone
- **WHEN** the browser is in another time zone than the business
- **THEN** the chosen 10:00 is 10:00 in the business

### Requirement: Book with an account
The system SHALL let a signed-in user book a visit for themselves by sending business, employee, procedure and start. Everything else MUST be computed by the system and cannot be sent.

#### Scenario: Booked
- **WHEN** a signed-in user books a free time
- **THEN** the response is 201 with a `SCHEDULED` visit with the source `ONLINE`, its price and its end, and the user is its creator

#### Scenario: Not signed in
- **WHEN** the request has no valid token
- **THEN** the response is 401 and nothing is created

#### Scenario: Extra fields
- **WHEN** the request contains `price`, `comment` or `client_id`
- **THEN** validation fails

#### Scenario: Two clients, one time
- **WHEN** two clients book the same employee and time at once
- **THEN** one visit is created and the other client gets a 409

### Requirement: Repeated online booking
The system SHALL answer a repeated online booking of the same client, employee, procedure and start with the visit that exists already, as long as it is scheduled.

#### Scenario: Answer was lost
- **WHEN** a client sends the same booking again because the first answer did not arrive
- **THEN** the response contains the first visit and no second one is created

### Requirement: Limit of upcoming online visits
The system SHALL allow a client at most 5 upcoming scheduled visits with the source `ONLINE` in one business. Visits recorded by staff MUST NOT count.

#### Scenario: Sixth visit
- **WHEN** a client with 5 upcoming online visits books another one in this business
- **THEN** the response is 409 with code `BOOKING_LIMIT_REACHED`

#### Scenario: Another business
- **WHEN** the same person books in another business
- **THEN** the visit is created

#### Scenario: Two at once
- **WHEN** a client with 4 upcoming online visits sends two different bookings at the same time
- **THEN** one is created and the other is refused

### Requirement: Creator of a visit
The system SHALL store the user who created a visit. Only a visit with the source `ONLINE` MAY have no creator, and then it was booked by a guest.

#### Scenario: Manual visit without a creator
- **WHEN** a `MANUAL` visit without a creator is written to the database
- **THEN** the database refuses it

#### Scenario: Staff open a guest visit
- **WHEN** staff open or change a visit booked by a guest
- **THEN** it works like any other visit

### Requirement: Messages after online booking
The system SHALL plan reminders and tell the chosen staff about an online booking in the same way as for any new visit.

#### Scenario: Staff copy
- **WHEN** the business sends copies to managers and a client books online
- **THEN** a message about the new visit is planned for each active manager

#### Scenario: Refused booking
- **WHEN** a booking is refused
- **THEN** no message is planned
