# Плагины (проект стандарта, API ещё не реализован)

Модель как в VS Code, чтобы разработчикам было знакомо: `package.json` с `engines`, `main`, `activationEvents`, `contributes`; `activate(context)` / `deactivate()`; подписки через `context.subscriptions`. Код VS Code-расширений напрямую не запустится: знакомы структура и приёмы.

```json
{
  "name": "auto-description",
  "publisher": "me",
  "version": "0.1.0",
  "engines": { "yt-uploader": "^1.0.0" },
  "main": "./dist/extension.js",
  "activationEvents": ["onUploadQueued"],
  "permissions": ["upload.read", "upload.write"],
  "contributes": { "commands": [{ "command": "autoDescription.run", "title": "Заполнить описание" }] }
}
```
```ts
import * as ytu from 'yt-uploader'

export function activate(context: ytu.ExtensionContext) {
  context.subscriptions.push(
    ytu.uploads.onWillUpload((job) => job.setDescription(`${job.title}\n#music`))
  )
}
```

## Изоляция
В отличие от VS Code, плагин **не получает Node.js**: выполняется в отдельном sandbox-окне без DOM приложения, всё через RPC и разрешения из манифеста. `utilityProcess` не подходит как защита: в нём доступен Node.
- Токены недоступны никогда. Сеть только с разрешением и списком доменов.
- Права показываются при установке, при расширении прав спрашиваются снова.
- Сбой или зависание плагина не роняет приложение; есть отключение и safe mode (уже есть `shared/lib/safe-mode`).

API версионируется по semver. Документация для авторов и пример плагина выходят вместе с первой версией API.
