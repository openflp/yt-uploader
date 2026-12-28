# Правила для агентов (и людей)

YT Uploader: desktop-клиент YouTube на Electron + React + TypeScript. Что строим: `docs/PRODUCT.md`.

## Перед любой задачей
1. Прочитать `docs/ARCHITECTURE.md` и `docs/COMPONENTS.md`; для данных, IPC, сети, плагинов и обновлений также `docs/SECURITY.md`.
2. Найти существующее решение (`rg`). **Дубли запрещены**: расширяй то, что есть. Новый компонент, хук, стор или токен допустим, только если подходящего нет; тогда добавь его в `docs/COMPONENTS.md`.

## Безопасность (не обсуждается)
- Токены, client secret и ключи живут только в main-процессе, шифруются `safeStorage`. Никогда в renderer, `localStorage`, логах, репозитории, тестовых фикстурах.
- Окна: `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`. CSP не ослаблять.
- Renderer не ходит в Google напрямую и не получает произвольные пути: только типизированный IPC из `shared/types.ts`, вход проверяется в main.
- Не скачивать видео с YouTube: это запрещено правилами API.
- Новая зависимость только с обоснованием и зафиксированной версией.

## Код и интерфейс
- Слои: `app → widgets → features → entities → shared`, импорт только вниз, слайсы друг друга не импортируют, снаружи только через `index.ts`.
- Цвета только из `app/tokens.css` (нейтральные серые; цветные лишь danger и switch). Иконки только из `shared/ui/icons.tsx` (Radix).
- Тексты интерфейса только через `shared/i18n` (ru и en).

Полные правила единообразия: `docs/CONSISTENCY.md`.

## Готово, когда
`npm run typecheck`, `npm run lint:css` и `npm run lint:consistency` проходят (после появления тестов также `npm test`), добавлены тесты на новую логику, документы обновлены. Если что-то не запускалось, прямо сказать об этом.
