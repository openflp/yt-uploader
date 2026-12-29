export interface AuthPageText { title: string; text: string }

const escape = (value: string): string => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** Страница, которую браузер показывает после входа. Цвета повторяют app/tokens.css: сюда CSS приложения не попадает. */
export function authPage({ title, text }: AuthPageText, ok: boolean): string {
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="content-security-policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>YT Uploader</title>
<style>
:root{color-scheme:light dark;--bg:#1f1f1f;--card:#272727;--line:#343434;--text:#ededed}
@media(prefers-color-scheme:light){:root{--bg:#f3f3f3;--card:#fff;--line:#d9d9d9;--text:#1f1f1f}}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--text);font:13px/1.45 Inter,"Segoe UI",system-ui,sans-serif}
main{width:min(320px,calc(100% - 48px));padding:24px;text-align:center;background:var(--card);border:1px solid var(--line);border-radius:12px}
b{display:grid;place-items:center;width:40px;height:40px;margin:0 auto 12px;border-radius:50%;background:var(--line);font-size:18px}
h1{margin:0 0 4px;font-size:15px}p{margin:0;opacity:.7}
</style><main><b>${ok ? '✓' : '✕'}</b><h1>${escape(title)}</h1><p>${escape(text)}</p></main>`
}
