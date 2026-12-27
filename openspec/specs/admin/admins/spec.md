# admins Specification

## Purpose

Defines who is an admin of SalonHub, what only admins can open, and how an admin is removed.

### Story

An admin is a normal SalonHub account with an extra right. The person signs in as always and finds a link to the admin panel in the header. Nobody else sees the link, and the panel does not open for them.

In the panel, admins see who else is an admin. If somebody leaves the team or was invited by mistake, another admin removes them. The account itself stays; only the right is gone. An admin cannot remove themself, so the panel cannot lose its last admin by accident.

Related parts:

- [Admin invites](../admin-invites/spec.md)
- [Businesses waiting for approval](../business-queue/spec.md)
- [Reviewing a business](../business-review/spec.md)
- [Answering suggestions](../suggestion-review/spec.md)
- [User preview](../../user/user-preview/spec.md)
- [User deletion](../../user/user-deletion/spec.md)

### Technical details

- `is_admin`: whether the account has the right. It can be changed only by accepting an invite, by removal and by account deletion.
- `List of admins`: first name, last name, and the email the invite was sent to. Nothing else from the account.
- `Pages`: waiting businesses, one business, suggestions, admins, and the page that accepts an invite.

## Requirements

### Requirement: Admin access
The system SHALL allow admin actions only to a signed-in user who is an admin at the moment of the request.

#### Scenario: Not signed in
- **WHEN** an admin list is requested without a valid access token
- **THEN** the response is 401

#### Scenario: Not an admin
- **WHEN** a signed-in user who is not an admin requests it, even if they own a business
- **THEN** the response is 403 and contains no data

#### Scenario: Right taken away
- **WHEN** an admin is removed while they are signed in
- **THEN** their next admin request gets 403, without a new sign-in

### Requirement: The right cannot be self-assigned
The system SHALL refuse the admin mark in registration, in profile updates and in every other request of a user about their own account.

#### Scenario: Profile update
- **WHEN** a user sends `is_admin: true` with a profile update
- **THEN** validation fails and the user is not an admin

### Requirement: List of admins
The system SHALL show admins the names of all admins and the email each was invited with.

#### Scenario: Two admins
- **WHEN** an admin opens the list
- **THEN** both admins are shown, their own entry is marked, and no phone or birthday is in the response

### Requirement: Remove an admin
The system SHALL let an admin remove another admin after a confirmation. The account MUST stay, decisions of that person MUST stay in the log, and pending invites they created MUST be revoked.

#### Scenario: Removed
- **WHEN** an admin removes another admin
- **THEN** that person is no longer in the list and can still sign in as a normal user

#### Scenario: Invite of a removed admin
- **WHEN** the removed admin had created an invite that is still pending
- **THEN** the link can no longer be accepted

#### Scenario: Oneself
- **WHEN** an admin tries to remove themself
- **THEN** the response is 409 with code `OWN_RECORD`, and the page does not offer it

### Requirement: Admin panel
The web app SHALL provide the panel in both languages with navigation between waiting businesses, suggestions and admins. Its pages MUST NOT be indexed by search engines.

#### Scenario: Header link
- **WHEN** an admin opens any page
- **THEN** the header links to the admin panel, and for other users it does not

#### Scenario: Visitor
- **WHEN** a person who is not signed in opens an admin page
- **THEN** login opens, and after signing in as an admin the page opens

#### Scenario: Not an admin
- **WHEN** a signed-in user who is not an admin opens an admin page
- **THEN** the page is shown as not found and requests no admin data

#### Scenario: Small screen
- **WHEN** the panel is opened at 375 px width
- **THEN** the navigation is available behind a button and the page does not scroll sideways
