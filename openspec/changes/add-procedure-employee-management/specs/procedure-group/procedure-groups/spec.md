# Spec Delta

## ADDED Requirements

### Requirement: Starter groups
The system SHALL provide a starter list of groups for each of the 11 starter categories, with names in both languages and a fixed order. An update of the list MUST keep existing groups, what refers to them, and names that admins have changed.

#### Scenario: New environment
- **WHEN** an empty database is migrated and seeded
- **THEN** each category has these groups in this order:
  - `nails`:
    - `manicure`: Manicure / Манікюр
    - `pedicure`: Pedicure / Педикюр
    - `nail-extensions`: Nail extensions / Нарощування нігтів
    - `nail-coating-and-design`: Nail coating and design / Покриття та дизайн нігтів
    - `podology`: Podology / Подологія
  - `makeup`:
    - `day-makeup`: Day makeup / Денний макіяж
    - `evening-makeup`: Evening makeup / Вечірній макіяж
    - `wedding-makeup`: Wedding makeup / Весільний макіяж
    - `express-makeup`: Express makeup / Експрес-макіяж
    - `body-art`: Body art / Бодіарт
  - `cosmetology`:
    - `facial-care`: Facial care / Догляд за шкірою обличчя
    - `facial-cleansing`: Facial cleansing / Чистка обличчя
    - `facial-peeling`: Facial peeling / Пілінг обличчя
    - `injections-and-fillers`: Injections and fillers / Ін'єкції та філери
  - `brows-and-lashes`:
    - `brows`: Brows / Брови
    - `lashes`: Lashes / Вії
  - `barbering`:
    - `mens-haircuts`: Men's haircuts / Чоловічі стрижки
    - `beard-and-moustache`: Beard and moustache / Борода і вуса
  - `hair-removal`:
    - `waxing`: Waxing / Воскова епіляція
    - `sugaring`: Sugaring / Шугаринг
    - `laser-hair-removal`: Laser hair removal / Лазерна епіляція
    - `electrolysis`: Electrolysis / Електроепіляція
  - `tattoo-and-piercing`:
    - `tattooing`: Tattooing / Татуювання
    - `piercing`: Piercing / Пірсинг
    - `tattoo-removal`: Tattoo removal / Видалення тату
  - `massage`:
    - `classic-massage`: Classic massage / Класичний масаж
    - `relaxing-massage`: Relaxing massage / Релакс-масаж
    - `sports-massage`: Sports massage / Спортивний масаж
    - `lymphatic-drainage-massage`: Lymphatic drainage massage / Лімфодренажний масаж
    - `anti-cellulite-massage`: Anti-cellulite massage / Антицелюлітний масаж
    - `facial-massage`: Facial massage / Масаж обличчя
    - `thai-massage`: Thai massage / Тайський масаж
    - `childrens-massage`: Children's massage / Дитячий масаж
    - `specialized-massage`: Specialized massage / Спеціальний масаж
  - `hair`:
    - `haircuts`: Haircuts / Стрижки
    - `coloring`: Coloring / Фарбування
    - `styling`: Styling / Укладка
    - `hair-straightening`: Hair straightening / Вирівнювання волосся
    - `hair-perming`: Hair perming / Завивка волосся
    - `hair-extensions`: Hair extensions / Нарощування волосся
    - `braids`: Braids / Коси
    - `hair-restoration`: Hair restoration / Реконструкція волосся
    - `hair-ozone-therapy`: Hair ozone therapy / Озонотерапія волосся
  - `body-care`:
    - `body-skin-care`: Body skin care / Догляд за шкірою тіла
    - `body-wraps`: Body wraps / Обгортання
    - `body-contouring`: Body contouring / Корекція фігури
    - `device-massage`: Device massage / Апаратний масаж
    - `thermal-treatments`: Thermal treatments / Термальні процедури
  - `permanent-makeup`:
    - `permanent-brows`: Permanent brow makeup / Перманентний макіяж брів
    - `permanent-lips`: Permanent lip makeup / Перманентний макіяж губ
    - `permanent-eyes`: Permanent eye makeup / Перманентний макіяж очей
    - `permanent-makeup-correction`: Permanent makeup correction / Корекція перманентного макіяжу
    - `permanent-makeup-removal`: Permanent makeup removal / Видалення перманентного макіяжу
    - `scalp-micropigmentation`: Scalp micropigmentation / Тріхопігментація

#### Scenario: Existing environment
- **WHEN** a database that already has the groups `haircuts`, `coloring`, `manicure`, `pedicure`, `brows` and `lashes` is migrated and seeded
- **THEN** these six keep their ids, names and everything that refers to them, and the list has the order above

#### Scenario: Seeded twice
- **WHEN** the seed runs again
- **THEN** nothing is added or changed
