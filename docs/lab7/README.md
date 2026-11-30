# timecapsule-opener: отчёт ЛР7 (черновик)

Функция `timecapsule-dev-opener` запускается EventBridge Scheduler раз в минуту и открывает капсулы, время которых наступило.
Полный отчёт лабораторной работы находится в репозитории `timecapsule`: `docs/lab7/README.md`.

## Что делает функция

- `UPDATE capsules ... SET opened_at = now() WHERE opened_at IS NULL AND open_at <= now() RETURNING ...`: открывает только неоткрытые капсулы.
- Возвращает `{"type": "capsules.opened", "count": N, "opened": [...]}`. Служба Lambda публикует этот результат в тему `timecapsule-dev-events` через назначение `OnSuccess`.
- Уведомления пишет `timecapsule-dev-mailer`, а не эта функция: одна точка записи в `notifications`.

## Настройки

| Параметр | Значение | Почему |
| --- | --- | --- |
| Runtime, архитектура | Node.js 22, arm64 | как у mailer |
| Память, таймаут | 256 МБ, 20 с | один `UPDATE` за запуск; запас на холодный старт и подключение |
| Вызов | EventBridge Scheduler, `cron(* * * * ? *)`, `Europe/Chisinau`, `FlexibleTimeWindow` OFF | раз в минуту по расписанию |
| Повторы | `MaximumRetryAttempts` 0, `MaximumEventAgeInSeconds` 60 | следующий запуск через минуту доберёт пропущенное |
| Назначение | `OnSuccess` -> SNS `timecapsule-dev-events` | публикует служба Lambda, роль функции имеет `sns:Publish` только на тему |
| Подсети, SG | `private-a`, `private-b`, `timecapsule-dev-lambda-sg` | как у mailer |

## Формат кода

Исходный код: `index.mjs`. Зависимости: `package.json`, `package-lock.json`. Zip и `node_modules` в репозиторий не входят.
