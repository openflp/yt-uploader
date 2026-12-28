import { beforeEach, describe, expect, it } from 'vitest'
import { useTabs } from '../../src/renderer/src/features/tabs/store'

const initial = useTabs.getState()
const ids = () => useTabs.getState().tabs.map((tab) => tab.id)

beforeEach(() => useTabs.setState(initial, true))

describe('вкладки', () => {
  it('новая становится активной', () => {
    useTabs.getState().open('home')
    expect(ids()).toHaveLength(2)
    expect(useTabs.getState().activeId).toBe(ids()[1])
  })

  it('после закрытия активной выбирается соседняя', () => {
    useTabs.getState().open('home')
    useTabs.getState().open('home')
    const [first, second, third] = ids()
    useTabs.getState().select(second!)
    useTabs.getState().close(second!)
    expect(useTabs.getState().activeId).toBe(third)
    useTabs.getState().close(third!)
    expect(useTabs.getState().activeId).toBe(first)
  })

  it('последнюю не закрывает, чужой id не выбирает', () => {
    const [only] = ids()
    useTabs.getState().close(only!)
    useTabs.getState().select(999)
    expect(ids()).toEqual([only])
    expect(useTabs.getState().activeId).toBe(only)
  })
})
