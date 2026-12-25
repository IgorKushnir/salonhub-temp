# session-logout Specification

## Purpose

Defines how a user ends their session on the current device so that its tokens can no longer be used.

### Story

A signed-in user logs out from the profile page. The session on this device is closed on the server, not only forgotten by the browser. Other devices stay signed in.

Related parts:

- [Login](../session-login/spec.md)
- [Sessions and refresh tokens](../sessions/spec.md)

### Technical details

- `Scope`: Only the session that sent the request.

## Requirements

### Requirement: Log out
The system SHALL revoke the current session on logout. Its access and refresh tokens MUST stop working at once.

#### Scenario: Tokens after logout
- **WHEN** a user logs out and the old access or refresh token is used
- **THEN** the response is 401

#### Scenario: Other device
- **WHEN** a user logs out on one device
- **THEN** their session on another device keeps working

### Requirement: Logout in the web app
The web app SHALL forget the tokens and all loaded personal data on logout, even when the server cannot be reached.

#### Scenario: Log out
- **WHEN** the user presses "Log out"
- **THEN** the home page opens, the header shows the login link, and no profile data remains in memory

#### Scenario: Server unreachable
- **WHEN** the logout request fails
- **THEN** the user is still signed out in the browser
