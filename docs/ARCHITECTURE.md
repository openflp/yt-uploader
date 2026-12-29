# Архитектура

## Процессы
| Где | Что |
|---|---|
| `electron/main`, `electron/services` | OAuth и токены, вызовы YouTube API, очередь, файлы, обновления, запуск плагинов |
| `electron/preload` | узкий типизированный мост |
| `src/renderer` | интерфейс; рендер аудио в видео (Mediabunny в Web Worker) |
| `shared` | типы IPC и чистая логика для обоих процессов |

## Сервисы main (уже есть)
- `ipc`: `createIpcHandle` — проверка отправителя и разбор входа; типы каналов в `IpcContract` (`shared/types.ts`). Новый обработчик регистрируется только так.
- `atomic-file`: `writeFileAtomic` — любая запись на диск (настройки, секреты, позже очередь).
- `settings`: `app-template.json` со схемой `version`; перед сменой версии делается копия.
- `secrets`: `createSecretStore` + `safeStorageCrypto`; подключается на этапе 2.
- `youtube-auth`: OAuth (PKCE, loopback), аккаунты, обновление и отзыв токена; renderer получает только id и названия каналов.
- `log`: `log.error` / `log.warn` с вычищением секретов; `console` в main напрямую не использовать.

## Планируемые модули
- main: `services/auth`, `services/youtube`, `services/queue`, `services/plugins`
- `entities`: account, video, playlist, upload-job
- `features`: sign-in, switch-account, upload-video, render-audio, edit-video, manage-playlists, import-json
- `widgets`: onboarding, video-list, editor-tabs, upload-queue (right-panel)

## Очередь
Реализовано в `services/queue.ts` (квота: `services/quota.ts`). Состояния: `queued → uploading → extras → done`, из активных `failed`, `paused`, `cancelled`. `extras` — обложка, плейлист, субтитры. Рендер добавится на этапе 4.
- Очередь принадлежит main и пишется на диск атомарно после каждого перехода.
- Загрузка возобновляемая (resumable upload): URI сессии сохраняется (зашифрованным) и переживает перезапуск.
- Повтор с задержкой только для временных ошибок. Если исход неизвестен, сначала проверить канал, чтобы не создать дубль.

## Рендер аудио
Перед рендером проверять, какие кодеки кодирует WebCodecs на этой ОС (AAC есть не везде, особенно в Linux); запасной вариант — расширения-кодеки Mediabunny. Писать потоком во временный файл, не держать ролик в памяти.
