"""
Local OpenClaw session discovery and history parsing.
"""
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List


class OpenClawLocalHistoryService:
    _UNTRUSTED_SENDER_PREFIX_RE = re.compile(
        r'^Sender \(untrusted metadata\):\s*```json\s*[\s\S]*?```\s*',
        re.MULTILINE,
    )
    _TIMESTAMP_PREFIX_RE = re.compile(r'^\[[^\]]+\]\s*')

    def __init__(self, sessions_dir: str):
        self.sessions_dir = Path(sessions_dir) if sessions_dir else None

    def get_health(self) -> dict:
        configured = bool(self.sessions_dir)
        exists = bool(configured and self.sessions_dir.exists())
        is_dir = bool(exists and self.sessions_dir.is_dir())
        readable = bool(is_dir)
        return {
            'configured': configured,
            'exists': exists,
            'is_dir': is_dir,
            'readable': readable,
            'path': str(self.sessions_dir) if self.sessions_dir else '',
        }

    def list_sessions(self) -> list[dict]:
        self._ensure_readable()
        sessions_index = self._load_sessions_index()
        sessions: list[dict] = []

        for session_key, metadata in sessions_index.items():
            session_file = self._resolve_session_file(metadata)
            messages = self._parse_jsonl_messages(session_file) if session_file.exists() else []
            last_message = messages[-1] if messages else None
            sessions.append({
                'key': session_key,
                'label': metadata.get('label') or session_key,
                'updatedAt': metadata.get('updatedAt') or (last_message or {}).get('timestamp'),
                'messageCount': len(messages),
                'lastMessagePreview': self._build_last_preview(last_message),
                'channel': ((metadata.get('deliveryContext') or {}).get('channel')) or metadata.get('lastChannel'),
                'kind': metadata.get('chatType'),
                'model': metadata.get('model'),
                'agentId': metadata.get('agentId'),
            })

        if sessions:
            return sorted(sessions, key=lambda item: item.get('updatedAt') or 0, reverse=True)

        for session_file in sorted(self.sessions_dir.glob('*.jsonl')):
            if session_file.name == 'sessions.jsonl':
                continue
            messages = self._parse_jsonl_messages(session_file)
            last_message = messages[-1] if messages else None
            sessions.append({
                'key': session_file.stem,
                'label': session_file.stem,
                'updatedAt': (last_message or {}).get('timestamp'),
                'messageCount': len(messages),
                'lastMessagePreview': self._build_last_preview(last_message),
            })
        return sorted(sessions, key=lambda item: item.get('updatedAt') or 0, reverse=True)

    def get_history(self, session_key: str, limit: int = 100) -> list[dict]:
        self._ensure_readable()
        session_file = self._lookup_session_file(session_key)
        messages = self._parse_jsonl_messages(session_file)
        if limit > 0:
            return messages[-limit:]
        return messages

    def _ensure_readable(self) -> None:
        health = self.get_health()
        if not health['configured']:
            raise ValueError('OpenClaw sessions directory is not configured')
        if not health['exists']:
            raise FileNotFoundError(f"OpenClaw sessions directory does not exist: {health['path']}")
        if not health['is_dir']:
            raise NotADirectoryError(f"OpenClaw sessions path is not a directory: {health['path']}")

    def _load_sessions_index(self) -> dict:
        sessions_json = self.sessions_dir / 'sessions.json'
        if not sessions_json.exists():
            return {}
        with sessions_json.open('r', encoding='utf-8') as handle:
            data = json.load(handle)
        return data if isinstance(data, dict) else {}

    def _lookup_session_file(self, session_key: str) -> Path:
        sessions_index = self._load_sessions_index()
        if session_key in sessions_index:
            return self._resolve_session_file(sessions_index[session_key])

        fallback_path = (self.sessions_dir / f'{session_key}.jsonl').resolve()
        if self._is_within_sessions_dir(fallback_path) and fallback_path.exists():
            return fallback_path

        raise KeyError(session_key)

    def _resolve_session_file(self, metadata: dict) -> Path:
        session_file = metadata.get('sessionFile')
        if session_file:
            candidate = Path(session_file)
            if not candidate.is_absolute():
                candidate = (self.sessions_dir / session_file)
            return candidate.resolve()

        session_id = metadata.get('sessionId')
        if session_id:
            return (self.sessions_dir / f'{session_id}.jsonl').resolve()

        raise KeyError('sessionFile')

    def _is_within_sessions_dir(self, candidate: Path) -> bool:
        try:
            candidate.relative_to(self.sessions_dir.resolve())
            return True
        except ValueError:
            return False

    def _parse_jsonl_messages(self, session_file: Path) -> list[dict]:
        if not self._is_within_sessions_dir(session_file.resolve()):
            raise ValueError('Session file path must be within sessions directory')

        parsed: list[dict] = []
        with session_file.open('r', encoding='utf-8') as handle:
            for index, line in enumerate(handle):
                raw_line = line.strip()
                if not raw_line:
                    continue
                event = json.loads(raw_line)
                if event.get('type') != 'message':
                    continue
                normalized = self._normalize_message(event, index)
                if normalized is not None:
                    parsed.append(normalized)
        return self._merge_tool_results(parsed)

    def _normalize_message(self, event: dict, index: int) -> dict | None:
        message = event.get('message') or {}
        role = message.get('role')
        if role not in {'user', 'assistant', 'toolResult'}:
            return None

        blocks = self._parse_content_blocks(message.get('content'), message)
        if role == 'user':
            blocks = self._sanitize_user_blocks(blocks)
        text_content = ''.join(block['text'] for block in blocks if block['type'] == 'text')
        timestamp = self._coerce_timestamp(
            message.get('timestamp') or event.get('timestamp')
        )

        if role == 'toolResult':
            tool_result_blocks = []
            for block in blocks:
                if block['type'] == 'text':
                    tool_result_blocks.append({
                        'type': 'tool_result',
                        'content': block['text'],
                        'toolUseId': message.get('toolCallId'),
                        'name': message.get('toolName'),
                    })
                elif block['type'] == 'tool_result':
                    tool_result_blocks.append(block)
            return {
                'id': event.get('id') or f'hist-{index}',
                'role': 'assistant',
                'content': '',
                'timestamp': timestamp,
                'blocks': tool_result_blocks,
                'metadata': {
                    'toolCallId': message.get('toolCallId'),
                    'toolName': message.get('toolName'),
                },
                '_is_tool_result': True,
            }

        return {
            'id': event.get('id') or f'hist-{index}',
            'role': role,
            'content': text_content,
            'timestamp': timestamp,
            'blocks': blocks,
            'metadata': {
                key: value
                for key, value in event.items()
                if key not in {'message'}
            },
        }

    def _parse_content_blocks(self, content: Any, message: dict | None = None) -> list[dict]:
        if isinstance(content, str):
            return [{'type': 'text', 'text': content}]
        if not isinstance(content, list):
            return []

        blocks: list[dict] = []
        for block in content:
            block_type = block.get('type')
            if block_type == 'text':
                blocks.append({'type': 'text', 'text': block.get('text', '')})
            elif block_type == 'thinking':
                blocks.append({'type': 'thinking', 'text': block.get('thinking') or block.get('text') or ''})
            elif block_type == 'tool_use':
                blocks.append({
                    'type': 'tool_use',
                    'name': block.get('name'),
                    'input': block.get('input') or {},
                    'id': block.get('id'),
                })
            elif block_type == 'tool_result':
                result_content = block.get('content')
                if not isinstance(result_content, str):
                    result_content = json.dumps(result_content, ensure_ascii=False, indent=2)
                blocks.append({
                    'type': 'tool_result',
                    'content': result_content,
                    'toolUseId': block.get('tool_use_id'),
                    'name': block.get('name') or (message or {}).get('toolName'),
                })
            elif block_type == 'toolCall':
                blocks.append({
                    'type': 'tool_use',
                    'name': block.get('name'),
                    'input': block.get('arguments') or block.get('input') or {},
                    'id': block.get('id'),
                })
            elif block_type == 'toolResult':
                result_content = block.get('content')
                if not isinstance(result_content, str):
                    result_content = json.dumps(result_content, ensure_ascii=False, indent=2)
                blocks.append({
                    'type': 'tool_result',
                    'content': result_content,
                    'toolUseId': block.get('toolCallId') or block.get('tool_use_id'),
                    'name': block.get('name'),
                })
        return blocks

    def _sanitize_user_blocks(self, blocks: list[dict]) -> list[dict]:
        sanitized: list[dict] = []
        for block in blocks:
            if block.get('type') != 'text':
                sanitized.append(block)
                continue

            sanitized_text = self._sanitize_user_text(block.get('text', ''))
            if not sanitized_text:
                continue
            sanitized.append({
                **block,
                'text': sanitized_text,
            })
        return sanitized

    def _sanitize_user_text(self, text: str) -> str:
        if not isinstance(text, str):
            return ''

        sanitized = self._UNTRUSTED_SENDER_PREFIX_RE.sub('', text.strip(), count=1)
        sanitized = self._TIMESTAMP_PREFIX_RE.sub('', sanitized, count=1)
        return sanitized.strip()

    def _merge_tool_results(self, messages: list[dict]) -> list[dict]:
        merged: list[dict] = []
        for message in messages:
            if message.pop('_is_tool_result', False):
                if merged and merged[-1]['role'] == 'assistant':
                    merged[-1] = {
                        **merged[-1],
                        'blocks': [*merged[-1]['blocks'], *message['blocks']],
                    }
                continue
            merged.append(message)
        return merged

    def _build_last_preview(self, message: dict | None) -> str:
        if not message:
            return ''
        for block in reversed(message.get('blocks', [])):
            if block.get('type') == 'text' and block.get('text'):
                return block['text'][:120]
        return (message.get('content') or '')[:120]

    def _coerce_timestamp(self, raw_timestamp: Any) -> int:
        if isinstance(raw_timestamp, int):
            return raw_timestamp
        if isinstance(raw_timestamp, float):
            return int(raw_timestamp)
        if isinstance(raw_timestamp, str):
            try:
                return int(datetime.fromisoformat(raw_timestamp.replace('Z', '+00:00')).timestamp() * 1000)
            except ValueError:
                return int(datetime.now(timezone.utc).timestamp() * 1000)
        return int(datetime.now(timezone.utc).timestamp() * 1000)
