# Spec Delta

## MODIFIED Requirements

### Requirement: Anonymize an account with history
The system SHALL anonymize, instead of remove, an account that an appointment, review, moderation event or deleted business refers to. All personal data of the account MUST be erased.

#### Scenario: Account with a review
- **WHEN** a user with a published review deletes their account
- **THEN** the review and its rating stay, and its author is shown as "Deleted user" without an avatar

#### Scenario: Business records stay
- **WHEN** a client of a salon deletes their account
- **THEN** the salon still sees its client record and past appointments, no longer linked to an account

#### Scenario: Former owner
- **WHEN** a user whose only business was deleted but kept for its history deletes their account
- **THEN** the account is anonymized and the history of the business stays

### Requirement: Business owners cannot delete their account
The system SHALL refuse to delete the account of a user who owns a business that is not deleted, whatever the status of that business.

#### Scenario: Owner
- **WHEN** a business owner deletes their account
- **THEN** the response is 409 with code `USER_OWNS_BUSINESS` and nothing changes

#### Scenario: All businesses deleted
- **WHEN** a user has deleted every business they owned
- **THEN** their account can be deleted

#### Scenario: Explanation
- **WHEN** the profile page shows the refusal
- **THEN** it tells the user to delete their businesses first
