# notifications Specification

## Purpose

Defines the outbox that records every notification and its delivery result.

### Story

Every message the system sends is first saved, then delivered, and the result is recorded. This makes sure messages are not sent twice and failures can be investigated.

Related parts:

- [Reminder scheduling](../notification-scheduling/spec.md)

### Technical details

- `recipient`: User or contact the message goes to.
- `channel`: `PUSH`, `SMS` or `EMAIL`.
- `template`: Message template key.
- `payload`: Data for the template.
- `status`: `PENDING`, `SENT`, `FAILED` or `CANCELLED`.
- `planned_at / sent_at`: When it should go and when it did.
- `error`: Last delivery error, if any.

## Requirements

### Requirement: Notification outbox
The system SHALL record every notification with recipient, channel, template, payload, status, planned time, sent time and an error. A notification MUST be sent at most once, and failures MUST be retried a bounded number of times.

#### Scenario: Successful send
- **WHEN** a pending notification is delivered
- **THEN** status becomes `SENT` with a sent time

#### Scenario: Repeated failure
- **WHEN** delivery keeps failing past the retry limit
- **THEN** status becomes `FAILED` with the last error

### Requirement: Recipient locale
The system SHALL render a notification in the recipient's locale and fall back to `en`.

#### Scenario: Ukrainian user
- **WHEN** the recipient locale is `ua`
- **THEN** the message text is Ukrainian
