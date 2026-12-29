import { beforeEach, describe, expect, it } from 'vitest'
import { neighborOf, useTabs } from '../../src/renderer/src/features/tabs/store'

const initial = useTabs.getState()
const ids = () => useTabs.getState().tabs.map((tab) => tab.id)

beforeEach(() => useTabs.setState(initial, true))

describe('вкладки', () => {
  it('новая становится активной', () => {
    useTabs.getState().open('new')
    expect(ids()).toHaveLength(2)
    expect(useTabs.getState().activeId).toBe(ids()[1])
  })

  it('после закрытия активной выбирается соседняя', () => {
    useTabs.getState().open('new')
    useTabs.getState().open('new')
    const [first, second, third] = ids()
    useTabs.getState().select(second!)
    useTabs.getState().close(second!)
    expect(useTabs.getState().activeId).toBe(third)
    useTabs.getState().close(third!)
    expect(useTabs.getState().activeId).toBe(first)
  })

  it('соседняя пропускает те, что уже закрываются', () => {
    useTabs.getState().open('new')
    useTabs.getState().open('new')
    const [first, second, third] = ids()
    const { tabs } = useTabs.getState()
    expect(neighborOf(tabs, second!, new Set([third!]))?.id).toBe(first)
    expect(neighborOf(tabs, first!, new Set([second!]))?.id).toBe(third)
  })

  it('переставляет вкладку на место другой, активная не меняется', () => {
    useTabs.getState().open('new')
    useTabs.getState().open('new')
    const [first, second, third] = ids()
    useTabs.getState().move(first!, third!)
    expect(ids()).toEqual([second, third, first])
    useTabs.getState().move(first!, second!)
    expect(ids()).toEqual([first, second, third])
    useTabs.getState().move(first!, 999)
    expect(ids()).toEqual([first, second, third])
    expect(useTabs.getState().activeId).toBe(third)
  })

  it('последнюю не закрывает, чужой id не выбирает', () => {
    const [only] = ids()
    useTabs.getState().close(only!)
    useTabs.getState().select(999)
    expect(ids()).toEqual([only])
    expect(useTabs.getState().activeId).toBe(only)
  })

  it('назад и вперёд ходят по страницам вкладки', () => {
    const { activeId, setKind, go } = useTabs.getState()
    const kind = () => useTabs.getState().tabs[0]!.kind
    setKind(activeId, 'upload')
    go(activeId, -1)
    expect(kind()).toBe('new')
    go(activeId, -1)
    expect(kind()).toBe('new')
    go(activeId, 1)
    expect(kind()).toBe('upload')
  })
})
