import { parseChatbotXml, parseMessageContent } from '../../../src/features/chatbot/xmlParser';

describe('xmlParser utilities', () => {
  describe('parseMessageContent', () => {
    it('returns empty text with optional legacyCard for empty input', () => {
      const card = { productModelId: '1', name: 'Vision', slug: 'vision' };
      expect(parseMessageContent('', card)).toEqual({ text: '', card });
    });

    it('parses structured JSON payload with text, quickReplies, recommendations and handoff', () => {
      const payload = JSON.stringify({
        text: 'Gợi ý Honda Vision',
        quickReplies: ['Xem chi tiết'],
        recommendations: [{ productModelId: 'm1', slug: 'vision', name: 'Vision', fitTier: 'FIT' }],
        handoff: { required: true },
      });
      const parsed = parseMessageContent(payload);
      expect(parsed.text).toBe('Gợi ý Honda Vision');
      expect(parsed.quickReplies).toEqual(['Xem chi tiết']);
      expect(parsed.recommendations).toHaveLength(1);
      expect(parsed.handoff).toEqual({ required: true });
    });

    it('supports message field in JSON and falls back on invalid JSON', () => {
      expect(parseMessageContent(JSON.stringify({ message: 'Xin chào' })).text).toBe('Xin chào');
      expect(parseMessageContent('{broken json').text).toBe('{broken json');
    });

    it('returns plain text as-is when not wrapped in braces', () => {
      expect(parseMessageContent('Xe phù hợp cho bạn').text).toBe('Xe phù hợp cho bạn');
    });
  });

  describe('parseChatbotXml', () => {
    it('parses JSON-formatted chatbot payload', () => {
      const res = parseChatbotXml(
        JSON.stringify({ text: 'Chào bạn', quickReplies: ['Tìm xe'], handoff: { required: false } }),
      );
      expect(res.message).toBe('Chào bạn');
      expect(res.quickReplies).toEqual(['Tìm xe']);
      expect(res.handoff).toEqual({ required: false });
    });

    it('extracts <message> tag from XML and decodes HTML entities', () => {
      const xml = '<response><state>CONSULTING</state><message>Vision &amp; Janus &lt; 40tr &quot;tốt&quot; &apos;nhất&apos; &gt; 30tr</message></response>';
      const res = parseChatbotXml(xml);
      expect(res.message).toBe('Vision & Janus < 40tr "tốt" \'nhất\' > 30tr');
    });

    it('falls back to raw trimmed text when <message> tag is absent', () => {
      expect(parseChatbotXml('  Phản hồi trực tiếp  ').message).toBe('Phản hồi trực tiếp');
    });

    it('handles null/undefined input safely', () => {
      expect(parseChatbotXml(undefined as unknown as string).message).toBe('');
    });
  });
});
