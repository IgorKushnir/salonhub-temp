# user-deletion Specification

## Purpose

Defines how a user deletes their own account and what stays afterwards, so personal data disappears without breaking the history of businesses.

### Story

A signed-in user can delete their account from the profile page after confirming it. Sign-in stops working everywhere at once and the email and phone become free for a new account.

If nothing depends on the account, it is removed completely. If the person has appointments or reviews, those belong to the history of a business too. They stay, but the account behind them is emptied and shown as "Deleted user".

A business must always have an owner, so someone who owns a business cannot delete their account. They delete their businesses first. Transferring a business to another person is not available yet.

An admin can delete their account too. The admin right ends with it, and their decisions stay in the log.

Related parts:

- [User registration](../users/spec.md)
- [User preview](../user-preview/spec.md)
- [Business deletion](../../business/business-deletion/spec.md)
- [Admins](../../admin/admins/spec.md)
- [Client deletion](../../client/client-deletion/spec.md)
- [Sessions and refresh tokens](../../session/sessions/spec.md)

### Technical details

- `Removed in both cases`: email, phone, birthday, password, avatar, Google/Apple links, sessions, one-time codes, favorites, notifications addressed to the user, the admin right, and admin invites issued for the email.
- `Kept after anonymization`: the user id, appointments, reviews, moderation events and deleted businesses that were kept for their history. First name becomes "Deleted user", last name is empty, news subscription is off.
- `Records of a business`: client and employee records belong to the business. They stay, without the link to the account.

## Requirements

### Requirement: Delete own account
The system SHALL let a signed-in user delete their own account. An account that no appointment, review or moderation event refers to MUST be removed completely.

#### Scenario: Account without history
- **WHEN** a user with no history deletes their account
- **THEN** the response is 204 and no record of the user remains

#### Scenario: Not signed in
- **WHEN** deletion is requested without a valid access token
- **THEN** the response is 401 and nothing is deleted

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

### Requirement: Deletion ends access
The system SHALL end every session of a deleted account at once, refuse all later sign-ins to it, and free its email and phone.

#### Scenario: Another device
- **WHEN** the user deletes the account on one device and another device sends a request
- **THEN** that request gets 401

#### Scenario: Register again
- **WHEN** a person registers with the email of a deleted account
- **THEN** a new account is created with no connection to the old one

#### Scenario: Provider sign-in after deletion
- **WHEN** a person signs in with the Google account that was linked to a deleted account
- **THEN** a new account is created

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

### Requirement: Deletion on the profile page
The web app SHALL ask for confirmation before deleting an account, explain that it cannot be undone, and take the person to the home page as a visitor afterwards.

#### Scenario: Cancel
- **WHEN** the user cancels the confirmation
- **THEN** no request is sent

#### Scenario: Owner sees the reason
- **WHEN** the server answers `USER_OWNS_BUSINESS`
- **THEN** a translated explanation is shown and the user stays signed in

### Requirement: Deleting the account of an admin
The system SHALL let an admin delete their own account like any other user. The admin right MUST end, invites they created that are still pending MUST be revoked, and invites issued for their email MUST be removed.

#### Scenario: Admin with decisions
- **WHEN** an admin who has approved a business deletes their account
- **THEN** the account is anonymized, the decision stays in the log, and the account is no longer in the list of admins

#### Scenario: Email of the invite
- **WHEN** a former admin has deleted their account
- **THEN** no admin invite contains their email

#### Scenario: Last admin
- **WHEN** the only admin deletes their account
- **THEN** the account is deleted, and a new admin can be created with the server command
