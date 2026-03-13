export function stringifyToolResultContent(content) {
  if (typeof content === 'string') return content
  if (content == null) return ''
  try {
    return JSON.stringify(content, null, 2)
  } catch {
    return String(content)
  }
}

const UNTRUSTED_SENDER_PREFIX_RE = /^Sender \(untrusted metadata\):\s*```json\s*[\s\S]*?```\s*/m
const TIMESTAMP_PREFIX_RE = /^\[[^\]]+\]\s*/

export function sanitizeUserVisibleText(text, role = 'assistant') {
  if (role !== 'user' || typeof text !== 'string') {
    return typeof text === 'string' ? text : ''
  }

  return text
    .trim()
    .replace(UNTRUSTED_SENDER_PREFIX_RE, '')
    .replace(TIMESTAMP_PREFIX_RE, '')
    .trim()
}

export function normalizeBlocks(content, role = 'assistant') {
  if (typeof content === 'string') {
    const text = sanitizeUserVisibleText(content, role)
    return text ? [{ type: 'text', text }] : []
  }
  if (!Array.isArray(content)) return []

  return content.flatMap(block => {
    const blockType = block?.type
    if (blockType === 'text') {
      const text = sanitizeUserVisibleText(block?.text || block?.content || '', role)
      return text ? [{ type: 'text', text }] : []
    }
    if (blockType === 'thinking') {
      return [{ type: 'thinking', thinking: block?.thinking || block?.text || block?.content || '' }]
    }
    if (blockType === 'tool_use' || blockType === 'tool_call' || blockType === 'toolCall') {
      return [{
        type: 'tool_use',
        id: block?.id,
        name: block?.name || '',
        input: block?.input || block?.arguments || {},
      }]
    }
    if (blockType === 'tool_result' || blockType === 'toolResult') {
      return [{
        type: 'tool_result',
        name: block?.name || '',
        content: stringifyToolResultContent(block?.content),
        toolUseId: block?.toolUseId || block?.tool_use_id || block?.toolCallId,
      }]
    }
    return []
  })
}

export function extractTextContent(content) {
  return normalizeBlocks(content)
    .filter(block => block.type === 'text')
    .map(block => block.text || '')
    .join('')
}

export function extractThinkingContent(content) {
  return normalizeBlocks(content)
    .filter(block => block.type === 'thinking')
    .map(block => block.thinking || '')
    .join('')
}

export function extractToolCalls(content) {
  return normalizeBlocks(content)
    .filter(block => block.type === 'tool_use')
    .map(block => ({
      id: block.id,
      name: block.name,
      input: block.input || {},
    }))
}

export function buildBlocksFromFields(content = '', thinking = '', toolCalls = []) {
  const blocks = []
  if (thinking) {
    blocks.push({ type: 'thinking', thinking })
  }
  for (const toolCall of toolCalls || []) {
    blocks.push({
      type: 'tool_use',
      id: toolCall?.id,
      name: toolCall?.name || '',
      input: toolCall?.input || {},
    })
  }
  if (content) {
    blocks.push({ type: 'text', text: content })
  }
  return blocks
}

export function buildBlocksFromMessageState(message) {
  const normalized = normalizeBlocks(message?.blocks, message?.role || 'assistant')
  if (normalized.length) {
    return normalized
  }
  return buildBlocksFromFields(message?.content || '', message?.thinking || '', message?.toolCalls || [])
}

export function normalizeHistoryMessage(message) {
  const role = message?.role || 'assistant'
  const blockSource = Array.isArray(message?.blocks) ? message.blocks : message?.content
  const blocks = normalizeBlocks(blockSource, role)
  const content = typeof message?.content === 'string'
    ? sanitizeUserVisibleText(message.content, role)
    : extractTextContent(blocks)
  const thinking = typeof message?.thinking === 'string'
    ? message.thinking
    : extractThinkingContent(blocks)
  const toolCalls = Array.isArray(message?.toolCalls) && message.toolCalls.length
    ? message.toolCalls
    : extractToolCalls(blocks)

  return {
    id: message?.id,
    role,
    content,
    thinking,
    toolCalls,
    blocks: blocks.length ? blocks : buildBlocksFromFields(content, thinking, toolCalls),
    timestamp: message?.timestamp || null,
    metadata: message?.metadata || {},
  }
}

export function getInternalBlocks(message) {
  return buildBlocksFromMessageState(message).filter(block => block.type !== 'text')
}

export function getTextBlocks(message) {
  return buildBlocksFromMessageState(message).filter(block => block.type === 'text')
}
