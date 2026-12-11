export type ParentMessage =
  | { type: 'START'; sessionId: string; hash: string }
  | { type: 'STOP'; sessionId: string; hash: string; reason: 'timeout' | 'done' };

export type ChildMessage =
  | { type: 'READY'; sessionId: string; hash: string }
  | { type: 'RESULT'; sessionId: string; hash: string; answers: unknown[] }
  | { type: 'ABORT'; sessionId: string; hash: string; reason: string };

export type RuntimeMessage = ParentMessage | ChildMessage;

export function hashPayload(input: string): string {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function isRuntimeMessage(value: unknown): value is RuntimeMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return typeof message.type === 'string'
    && typeof message.sessionId === 'string'
    && typeof message.hash === 'string';
}
