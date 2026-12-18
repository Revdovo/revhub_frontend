import { chatbotIsAvailable } from '../../../src/features/chatbot/chatbotStatus';

describe('chatbotIsAvailable', () => {
  it.each([
    [{ enabled: true }, true],
    [{ enabled: false }, false],
    [{ enabled: 'true' }, false],
    [{}, false],
    [null, false],
    [undefined, false],
  ])('returns %s for status=%j', (status, expected) => {
    expect(chatbotIsAvailable(status)).toBe(expected);
  });
});
