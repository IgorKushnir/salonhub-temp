# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
