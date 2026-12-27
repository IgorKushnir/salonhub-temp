# notification-providers Specification

## Purpose

Clients get reminders through providers that the platform sets for each channel. The business does not choose a provider and cannot change one. Email and SMS are set separately: a change to one does not affect the other.

Related parts: [Visit reminders page](../reminder-editing/spec.md), [Reminder settings](../reminder-settings/spec.md).

Technical details: the SMS provider comes from server configuration (`SMS_SENDER`, `log` in development); the email provider comes from server configuration and is absent until an email sender exists; the page reads which channels have a provider and disables the others.

## Requirements

### Requirement: Platform-set providers
The system SHALL send each reminder channel through the provider configured on the server for that channel. The business MUST NOT be able to choose or store a provider.

#### Scenario: SMS reminder
- **WHEN** a reminder over SMS is due and an SMS provider is configured
- **THEN** it is sent through that provider

#### Scenario: Provider set by platform
- **WHEN** the platform changes the SMS provider in configuration
- **THEN** no business setting changes and new reminders use the new provider

### Requirement: Channels without a provider
The system SHALL show a channel with no configured provider as unavailable on the visit reminders page, and MUST reject saving that channel as on.

#### Scenario: No email provider
- **WHEN** no email provider is configured
- **THEN** the Email checkbox is disabled with a note that email reminders are not available yet

#### Scenario: Save with unavailable channel
- **WHEN** a request turns on `EMAIL` while no email provider is configured
- **THEN** the request fails with an error and the stored settings stay the same
