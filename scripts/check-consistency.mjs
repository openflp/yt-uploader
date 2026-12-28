// Проверка правил из docs/CONSISTENCY.md. Запуск: npm run lint:consistency
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'src/renderer/src'
const LAYERS = { shared: 0, entities: 1, features: 2, widgets: 3, app: 4 }
// Названия языков пишутся на самом языке; ошибка до запуска React словаря не имеет.
const CYRILLIC_OK = ['widgets/settings/language-page.tsx', 'widgets/settings/settings-model.ts', 'main.tsx']
const problems = []

for (const entry of readdirSync(ROOT, { recursive: true })) {
  const file = String(entry).replaceAll('\\', '/')
  if (!/\.tsx?$/.test(file)) continue
  const code = readFileSync(join(ROOT, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''))
    .replace(/(^|\s)\/\/.*$/gm, '$1')
  const report = (line, text) => problems.push(`${file}:${line} ${text}`)

  code.split('\n').forEach((text, i) => {
    if (/[А-Яа-яЁё]/.test(text) && !CYRILLIC_OK.includes(file)) report(i + 1, 'текст мимо shared/i18n')
    if (/['"`]#[0-9a-fA-F]{3,8}['"`]/.test(text)) report(i + 1, 'цвет мимо app/tokens.css')
    if (text.includes('@radix-ui/react-icons') && file !== 'shared/ui/icons.tsx') report(i + 1, 'иконки только из shared/ui/icons')
    const [, layer, slice] = text.match(/from '@\/(\w+)\/?([\w-]*)/) ?? []
    if (!layer) return
    const [own, ownSlice] = file.split('/')
    if (LAYERS[layer] > LAYERS[own]) report(i + 1, `импорт вверх по слоям: ${own} → ${layer}`)
    if (layer === own && (own === 'widgets' || own === 'features') && slice !== ownSlice) report(i + 1, `импорт между слайсами: ${slice}`)
  })
}

console.log(problems.join('\n') || 'Расхождений нет')
process.exitCode = problems.length ? 1 : 0
