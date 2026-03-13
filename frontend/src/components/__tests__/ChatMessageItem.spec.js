import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ChatMessageItem from '../ChatMessageItem.vue'

describe('ChatMessageItem theme surfaces', () => {
  it('applies dedicated user surface classes for user messages', () => {
    const wrapper = mount(ChatMessageItem, {
      props: {
        message: {
          role: 'user',
          content: '这是用户消息',
        },
        userLabel: '超级管理员',
        assistantLabel: '沙箱验证助手',
      },
    })

    expect(wrapper.find('.message-content--user').exists()).toBe(true)
    expect(wrapper.find('.message-text--user').exists()).toBe(true)
  })

  it('applies dedicated assistant surface classes for assistant messages', () => {
    const wrapper = mount(ChatMessageItem, {
      props: {
        message: {
          role: 'assistant',
          content: '这是助手消息',
          blocks: [
            { type: 'text', text: '这是助手消息' },
          ],
        },
        userLabel: '超级管理员',
        assistantLabel: '沙箱验证助手',
      },
    })

    expect(wrapper.find('.message-content--assistant').exists()).toBe(true)
    expect(wrapper.find('.message-text--assistant').exists()).toBe(true)
  })
})
