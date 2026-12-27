# Spec Delta

## ADDED Requirements

### Requirement: Reviews card
The home page of a business SHALL show the `OWNER` and `MANAGER` a "Reviews" card that links to the reviews page and says how many published reviews have no reply.

#### Scenario: Waiting for reply
- **WHEN** two reviews have no reply
- **THEN** the card shows that 2 wait for a reply

#### Scenario: Employee
- **WHEN** an `EMPLOYEE` opens the home page
- **THEN** there is no reviews card
