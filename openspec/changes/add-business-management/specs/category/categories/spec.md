# Spec Delta

## ADDED Requirements

### Requirement: Starter categories
The system SHALL provide a starter list of 11 main categories with names in both languages and a fixed order. An update of the list MUST keep existing categories, what refers to them, and names that admins have changed.

#### Scenario: New environment
- **WHEN** an empty database is migrated and seeded
- **THEN** the catalog lists these categories in this order:
  - `nails`: Nail services / Нігтьовий сервіс
  - `makeup`: Makeup / Макіяж
  - `cosmetology`: Cosmetology / Косметологія
  - `brows-and-lashes`: Brows and lashes / Брови та вії
  - `barbering`: Barbering / Барберінг
  - `hair-removal`: Hair removal / Видалення волосся
  - `tattoo-and-piercing`: Tattoo and piercing / Тату та пірсинг
  - `massage`: Massage / Масаж
  - `hair`: Hairdressing / Перукарські послуги
  - `body-care`: Body care / Догляд за тілом
  - `permanent-makeup`: Permanent makeup / Перманентний макіяж (татуаж)

#### Scenario: Existing environment
- **WHEN** a database that already has `hair`, `nails` and `brows-and-lashes` is migrated and seeded
- **THEN** these three keep their ids and everything that refers to them, and the list has the names and order above

#### Scenario: Category renamed by an admin
- **WHEN** an admin has given `hair` a name of their own before the update
- **THEN** that name is kept
