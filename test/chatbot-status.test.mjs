import test from 'node:test';
import assert from 'node:assert/strict';
import { chatbotIsAvailable } from '../src/features/chatbot/chatbotStatus.ts';

test('chat widget is available only when backend status explicitly enables it', () => {
  assert.equal(chatbotIsAvailable({ enabled: true }), true);
  assert.equal(chatbotIsAvailable({ enabled: false }), false);
  assert.equal(chatbotIsAvailable(null), false);
});
