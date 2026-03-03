# Smoke Test Чеклист — 2026-02-25

Покрива всички промени от сесиите на 25.02.2026:

- Firestore rules миграция (getUserData → custom claims)
- BulkPaymentModal discount audit trail
- AuditLogTab interval leak fix
- createUserByAdmin rollback
- Excel export formula injection prevention
- useOnlineStatus wasOffline fix
- useDenormalizedSync batch limit
- Firestore indexes cleanup (3 добавени, 20 премахнати)

---

## 1. Admin Login (`/sys`)

### Основни

- [ ] Login работи
- [ ] Dashboard зарежда
- [ ] Списък ученици зарежда
- [ ] Списък плащания зарежда

### BulkPaymentModal (H-4 fix)

- [ ] Групово плащане → избери група → ученици с отстъпки показват badge
- [ ] Създай групово плащане → провери в Firestore че `discountId`, `originalAmount`, `discountAmount` са записани за ученик с отстъпка
- [ ] Ученик БЕЗ отстъпка — няма тези полета

### AuditLogTab (interval leak fix)

- [ ] Настройки → Audit Log → зарежда
- [ ] Включи Auto-refresh → изчакай 30 сек → обновява се
- [ ] Изключи Auto-refresh → спира да обновява
- [ ] Излез от таба и се върни — няма множество refresh-и

### User Management (rollback fix)

- [ ] Създай нов потребител → успех
- [ ] Опитай дублиран имейл → грешка, без orphan Auth user

### Excel Export (formula injection)

- [ ] Експортирай ученици → отвори файла → няма warnings от Excel

### Indexes (audit log)

- [ ] Филтрирай audit log по action → работи
- [ ] Филтрирай audit log по user → работи
- [ ] Филтрирай audit log по severity → работи

---

## 2. Teacher Login

### Firestore Rules (custom claims)

- [ ] Login работи
- [ ] Вижда САМО своите групи
- [ ] Вижда учениците от своите групи
- [ ] Може да записва присъствие
- [ ] Може да създава домашно
- [ ] Може да създава плащане
- [ ] НЕ вижда чужди групи/ученици

### Attendance index (нов)

- [ ] Присъствия → зарежда списък (ползва `createdBy + date` index)

---

## 3. Parent Login

### Firestore Rules (custom claims — най-рисково)

- [ ] Login работи
- [ ] Вижда САМО своите деца
- [ ] Вижда плащания на децата си
- [ ] Вижда присъствия на децата си
- [ ] Вижда домашни на децата си
- [ ] Вижда оценки на децата си
- [ ] Може да маркира домашно като завършено
- [ ] НЕ вижда чужди деца/данни

### Game Center (claims)

- [ ] Вижда game profile на децата си
- [ ] Може да логва домашно (pendingTokens update)

### Фактури (claims)

- [ ] Вижда фактури за децата си

---

## 4. Online/Offline (useOnlineStatus fix)

- [ ] Изключи WiFi → покажи offline banner
- [ ] Включи WiFi → покажи "Връзката е възстановена" (wasOffline = true)

---

## Приоритет на тестване

1. **Parent login** — най-рисково (claims миграцията засяга всички parent rules)
2. **Teacher login** — второ по риск (group access през claims)
3. **BulkPaymentModal** — нова логика
4. Останалото е по-нискорисково

> Ако parent и teacher login-ите работят — 90% сме ок.
