# Spec Delta

## ADDED Requirements

### Requirement: Approval explained at creation
The creation page SHALL say that a new business is not public until SalonHub has approved it. After creation the home page of the business MUST show the steps that lead to approval.

#### Scenario: First business
- **WHEN** a user opens the creation page
- **THEN** it says that SalonHub checks the business before clients see it

#### Scenario: After creation
- **WHEN** the user has created a business
- **THEN** its home page shows it as a draft and lists location, working hours and a procedure as still missing
