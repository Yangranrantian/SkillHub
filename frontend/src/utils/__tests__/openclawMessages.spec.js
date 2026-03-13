import { describe, expect, it } from 'vitest'

import {
  buildBlocksFromMessageState,
  getInternalBlocks,
  getTextBlocks,
  normalizeHistoryMessage,
} from '../openclawMessages'

describe('openclawMessages', () => {
  it('normalizes local history messages into renderable block structures', () => {
    const message = normalizeHistoryMessage({
      role: 'assistant',
      blocks: [
        { type: 'thinking', text: '分析用户需求' },
        { type: 'tool_use', name: 'read', input: { filePath: 'think.md' } },
        { type: 'tool_result', content: { ok: true } },
        { type: 'text', text: '已经读取完成。' },
      ],
    })

    expect(message.thinking).toBe('分析用户需求')
    expect(message.toolCalls).toEqual([
      { id: undefined, name: 'read', input: { filePath: 'think.md' } },
    ])
    expect(getInternalBlocks(message)).toHaveLength(3)
    expect(getTextBlocks(message)).toEqual([
      { type: 'text', text: '已经读取完成。' },
    ])
  })

  it('builds fallback blocks from content, thinking, and tool calls when blocks are missing', () => {
    const blocks = buildBlocksFromMessageState({
      content: '总结完成',
      thinking: '先检查历史',
      toolCalls: [{ id: 'tool-1', name: 'read', input: { filePath: 'a.txt' } }],
    })

    expect(blocks).toEqual([
      { type: 'thinking', thinking: '先检查历史' },
      { type: 'tool_use', id: 'tool-1', name: 'read', input: { filePath: 'a.txt' } },
      { type: 'text', text: '总结完成' },
    ])
  })

  it('strips sender metadata and timestamp prefixes from user history messages', () => {
    const message = normalizeHistoryMessage({
      role: 'user',
      content: 'Sender (untrusted metadata):\n```json\n{\n  "label": "webchat",\n  "id": "webchat"\n}\n```\n\n[Fri 2026-03-13 19:06 GMT+8] notion-ai-sync这个skill有什么作用',
      blocks: [{
        type: 'text',
        text: 'Sender (untrusted metadata):\n```json\n{\n  "label": "webchat",\n  "id": "webchat"\n}\n```\n\n[Fri 2026-03-13 19:06 GMT+8] notion-ai-sync这个skill有什么作用',
      }],
    })

    expect(message.content).toBe('notion-ai-sync这个skill有什么作用')
    expect(getTextBlocks(message)).toEqual([
      { type: 'text', text: 'notion-ai-sync这个skill有什么作用' },
    ])
  })
})
