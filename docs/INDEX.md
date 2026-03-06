# Svetlinki CRM — Документация

## Основни документи

| Документ                                             | Описание                                                         | Кога да го четеш                                           |
| ---------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| [APP_MAP.md](./APP_MAP.md)                           | Пълна карта: 29 страници, 29 модала, 52 hooks, колекции          | Когато търсиш къде е даден компонент/hook/страница         |
| [DEV_GUIDE.md](./DEV_GUIDE.md)                       | Tech stack, patterns, инсталация, data fetching, Firebase        | При старт на работа или когато трябва да знаеш conventions |
| [USAGE.md](./USAGE.md)                               | Ръководство за потребители — ученици, плащания, отстъпки, отчети | За крайни потребители (админи, учители, родители)          |
| [TESTING.md](./TESTING.md)                           | Vitest, Playwright, security rules тестове, coverage             | Когато пишеш или настройваш тестове                        |
| [NOTIFICATIONS_SYSTEM.md](./NOTIFICATIONS_SYSTEM.md) | 3 канала (in-app, push, email), Cloud Functions, конфигурация    | Когато работиш с нотификации                               |

## Claude Code конфигурация (`.claude/`)

| Документ                                                                                  | Описание                                                                      |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [CLAUDE.md](../.claude/CLAUDE.md)                                                         | Основни инструкции за Claude — зарежда се автоматично                         |
| [CURRENCY_SYSTEM.md](./CURRENCY_SYSTEM.md)                                                | BGN/EUR валутна система, auto-fix, миграция                                   |
| [reference/ADMIN_PANEL_ARCHITECTURE.md](../.claude/reference/ADMIN_PANEL_ARCHITECTURE.md) | 12-таб админ панел — структура и конфигурация                                 |
| `.claude/rules/`                                                                          | Кратки правила за Claude: firebase, security, payments, ui, testing, workflow |

## Security Audit (`docs/audit/`)

> **Бележка:** Audit документите са point-in-time snapshots и може да не отразяват текущото състояние на кода.

| Документ                                                             | Фокус                                        |
| -------------------------------------------------------------------- | -------------------------------------------- |
| [FULL_AUDIT_REPORT.md](./audit/FULL_AUDIT_REPORT.md)                 | Обобщен доклад — TOP критични и HIGH находки |
| [FIREBASE_SECURITY_AUDIT.md](./audit/FIREBASE_SECURITY_AUDIT.md)     | Firestore rules и Cloud Functions            |
| [GDPR_COMPLIANCE_BG.md](./audit/GDPR_COMPLIANCE_BG.md)               | GDPR/ЗЗЛД съответствие (деца 4-12 г.)        |
| [SECURITY_LEAK_AUDIT.md](./audit/SECURITY_LEAK_AUDIT.md)             | Security уязвимости                          |
| [DATA_ISOLATION_AUDIT.md](./audit/DATA_ISOLATION_AUDIT.md)           | RBAC и data isolation                        |
| [BUILD_CONFIG_AUDIT.md](./audit/BUILD_CONFIG_AUDIT.md)               | Build конфигурация                           |
| [COMPONENTS_AUDIT.md](./audit/COMPONENTS_AUDIT.md)                   | Компоненти анализ                            |
| [CONSOLE_EXPOSURE_AUDIT.md](./audit/CONSOLE_EXPOSURE_AUDIT.md)       | Console exposure в production                |
| [HOOKS_AUDIT.md](./audit/HOOKS_AUDIT.md)                             | Data flow одит на hooks                      |
| [TYPES_AUDIT.md](./audit/TYPES_AUDIT.md)                             | TypeScript типове анализ                     |
| [SECURITY_FIX_VERIFICATION.md](./audit/SECURITY_FIX_VERIFICATION.md) | Верификация на security поправки             |
