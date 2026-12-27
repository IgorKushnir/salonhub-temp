# guest-booking Specification

## Purpose

Defines how a person books a visit with a name and a phone number confirmed by a code, without creating an account.

### Story

Someone who does not want an account enters a name and a phone number. A code is sent to this phone. After entering it, the visit is booked. The salon gets the name and a phone number that really belongs to the client.

No account is created and the person is not signed in. If the salon knows the phone already, the visit is added to that client. The guest is never told this, because it would reveal who visits the salon.

If the chosen time was taken while the guest typed the code, they choose another time and use the same code.

SMS is not connected yet. Until then booking by phone works in development only.

Related parts:

- [Booking page](../online-booking/spec.md)
- [One-time codes](../../otp-code/otp-codes/spec.md)
- [Client records](../../client/clients/spec.md)
- [Rules for appointments](../appointments/spec.md)

### Technical details

- `first_name`: Required, up to 80 characters.
- `last_name`: Optional, up to 80 characters.
- `phone`: Required, a complete Ukrainian number.
- `code`: 6 digits from the message.

Error codes:

- `CODE_WRONG`: The code is wrong; another try is possible.
- `CODE_EXPIRED`: The code is too old, used, blocked after 5 wrong tries, or was never requested. A new one is needed.
- `CODE_ALREADY_SENT`: A new code can be requested later; the answer says when.
- `GUEST_BOOKING_UNAVAILABLE`: Codes cannot be sent in this environment.

## Requirements

### Requirement: Book with a confirmed phone
The system SHALL let anyone book online with a first name, an optional last name, a phone and the code sent to that phone. The visit MUST pass the same rules as a booking with an account.

#### Scenario: Right code
- **WHEN** a guest sends valid data with the right code
- **THEN** the response is 201 with a `SCHEDULED` visit with the source `ONLINE` and no creator

#### Scenario: Wrong code
- **WHEN** the code is wrong
- **THEN** the response is 422 with code `CODE_WRONG`, nothing is booked, and the try counts

#### Scenario: Code for another phone
- **WHEN** the code was sent to another phone or for another purpose
- **THEN** it is not accepted

#### Scenario: Incomplete data
- **WHEN** the first name is missing or the phone is not a complete Ukrainian number
- **THEN** the response is 400 and names the field, and no try is counted

### Requirement: Code survives a failed booking
The system SHALL use up a code only together with a created visit.

#### Scenario: Time taken meanwhile
- **WHEN** the code is right but the time is no longer free
- **THEN** the response is 409, and the same code works for another time until it expires

#### Scenario: Same code twice at once
- **WHEN** two bookings with the same code arrive at the same time
- **THEN** at most one visit is created

### Requirement: No account for guests
The system SHALL NOT create an account or a session for a guest, and MUST NOT look up or link an account by the phone.

#### Scenario: Phone of an account
- **WHEN** a guest books with a phone that a registered user entered in their profile
- **THEN** the visit is booked, and the account is neither changed nor signed in

### Requirement: Nothing revealed to guests
The system SHALL answer guests in the same way whether or not the phone belongs to an account or to a client of the business. The answer MUST NOT contain stored names or contacts.

#### Scenario: Known client
- **WHEN** a guest confirms a phone that the business has saved under another name
- **THEN** the answer has the same fields as for an unknown phone, without the saved name

#### Scenario: Requesting a code
- **WHEN** codes are requested for a known and an unknown phone
- **THEN** both answers are the same

### Requirement: Switched off without delivery
The system SHALL refuse guest bookings and requests for their codes when no way to send codes is configured. The API MUST NOT start in production with codes written to the log.

#### Scenario: Not configured
- **WHEN** a code is requested and no sender is configured
- **THEN** the response is 503 with code `GUEST_BOOKING_UNAVAILABLE`

#### Scenario: Development
- **WHEN** the log sender is configured in development
- **THEN** the code is in the API log and the booking can be finished

#### Scenario: Log sender in production
- **WHEN** the API starts in production with the log sender
- **THEN** the start fails with a clear message

### Requirement: Guest form
The web app SHALL ask for name and phone first and for the code second, and show errors at the field they belong to.

#### Scenario: Incomplete phone
- **WHEN** the guest asks for a code with an incomplete phone or without a first name
- **THEN** the field shows an error and no request is sent

#### Scenario: Code step
- **WHEN** the code was sent
- **THEN** the page names the phone, focuses the code field and offers to change the number

#### Scenario: Change the number
- **WHEN** the guest goes back to change the number
- **THEN** name and phone are still filled in

#### Scenario: Send again
- **WHEN** less than 60 seconds have passed since the last code
- **THEN** the button to send again is inactive and shows the remaining time

#### Scenario: Wrong or expired code
- **WHEN** the server answers `CODE_WRONG` or `CODE_EXPIRED`
- **THEN** the code field shows which of the two it is, and for an expired code a new one is offered

#### Scenario: New time with the same code
- **WHEN** the time was taken and the guest chooses another one
- **THEN** name, phone and code are still filled in
