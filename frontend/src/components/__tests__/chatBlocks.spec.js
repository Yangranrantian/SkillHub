import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ThinkingBlock from '../ThinkingBlock.vue'
import ToolCallBlock from '../ToolCallBlock.vue'

describe('chat blocks', () => {
  it('keeps thinking collapsed by default and toggles expansion on click', async () => {
    const wrapper = mount(ThinkingBlock, {
      props: {
        text: '这里是完整的思考过程内容',
        active: false,
      },
    })

    expect(wrapper.find('.thinking-panel').exists()).toBe(false)

    await wrapper.find('.thinking-toggle').trigger('click')
    expect(wrapper.find('.thinking-panel').exists()).toBe(true)
    expect(wrapper.text()).toContain('这里是完整的思考过程内容')

    await wrapper.find('.thinking-toggle').trigger('click')
    expect(wrapper.find('.thinking-panel').exists()).toBe(false)
  })

  it('keeps tool blocks collapsed by default and toggles the payload on click', async () => {
    const wrapper = mount(ToolCallBlock, {
      props: {
        block: {
          type: 'tool_use',
          name: 'read',
          input: {
            path: 'C:\\Users\\li\\.openclaw\\workspace\\skills\\gemini-notion-pipeline\\SKILL.md',
          },
        },
      },
    })

    expect(wrapper.find('.tool-body').exists()).toBe(false)
    expect(wrapper.text()).toContain('工具调用')
    expect(wrapper.text()).toContain('read')

    await wrapper.find('.tool-toggle').trigger('click')
    expect(wrapper.find('.tool-body').exists()).toBe(true)
    expect(wrapper.text()).toContain('SKILL.md')

    await wrapper.find('.tool-toggle').trigger('click')
    expect(wrapper.find('.tool-body').exists()).toBe(false)
  })

  it('supports collapsing tool result blocks as well', async () => {
    const wrapper = mount(ToolCallBlock, {
      props: {
        block: {
          type: 'tool_result',
          name: 'read',
          content: 'name: gemini-notion-pipeline\n# 具体使用方法',
        },
      },
    })

    expect(wrapper.find('.tool-body').exists()).toBe(false)

    await wrapper.find('.tool-toggle').trigger('click')
    expect(wrapper.find('.tool-body').exists()).toBe(true)
    expect(wrapper.text()).toContain('具体使用方法')
  })
})
