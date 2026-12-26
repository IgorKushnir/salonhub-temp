# Spec Delta

## ADDED Requirements

### Requirement: Request a code for a booking
The system SHALL send a code for booking to a complete Ukrainian phone number on request. A new code MUST replace the earlier one for the same phone and purpose.

#### Scenario: Code sent
- **WHEN** a code is requested for a valid number
- **THEN** it is sent, and the answer contains no code

#### Scenario: Earlier code
- **WHEN** a second code was sent and the first one is submitted
- **THEN** it is rejected

#### Scenario: Foreign number
- **WHEN** the number is not a complete Ukrainian number
- **THEN** the response is 400 and nothing is sent

### Requirement: Limits for sending codes
The system SHALL send at most one code per 60 seconds and 5 codes per hour to one phone, and accept at most 10 requests per minute from one IP address.

#### Scenario: Too soon
- **WHEN** a second code is requested after 20 seconds
- **THEN** the response is 429 with code `CODE_ALREADY_SENT` and the seconds left, and nothing is sent

#### Scenario: Sixth code in an hour
- **WHEN** a sixth code is requested for one phone within an hour
- **THEN** the response is 429 with code `CODE_ALREADY_SENT` and the seconds left

#### Scenario: Two requests at once
- **WHEN** two codes for one phone are requested at the same moment
- **THEN** one is sent and the other request is refused

### Requirement: Delivery of codes
The system SHALL NOT store a code in readable form, and MUST tell the person when it could not be sent.

#### Scenario: Delivery fails
- **WHEN** the message cannot be sent
- **THEN** the response is 503 with code `CODE_NOT_SENT`, and a new code can be requested at once

#### Scenario: Language
- **WHEN** a code is requested from a Ukrainian page
- **THEN** the message is in Ukrainian

### Requirement: Codes belong to one purpose
The system SHALL accept a code only for the purpose it was requested for.

#### Scenario: Booking code for a contact change
- **WHEN** a code requested for a booking is used to change the phone of an account
- **THEN** it is rejected

### Requirement: Old codes are removed
The system SHALL, whenever a code is requested, remove all codes that expired more than a day ago, together with the phones they were sent to.

#### Scenario: Next request
- **WHEN** a code expired two days ago and anyone requests a new code
- **THEN** the old one is no longer stored
