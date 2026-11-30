export interface ChatRecommendation {
  productModelId: string;
  slug: string;
  name: string;
  price?: number;
  fitTier: string;
  reason?: string;
  highlight?: string;
  fitAssessment?: {
    profileVersion: string;
    useCase: 'CITY' | 'LONG_RIDE' | 'MIXED';
    stopReach: FitCriterion;
    seatedPosture: FitCriterion;
    handling: FitCriterion;
    reasonCodes: string[];
  };
}

export interface FitCriterion {
  status: 'GOOD_ESTIMATE' | 'POSSIBLE_TRADEOFF' | 'INSUFFICIENT_DATA';
  explanation: string;
  values: Record<string, number | string | null>;
  sources: string[];
  confidence: 'HIGH' | 'LOW' | 'NONE';
}

export interface ChatProductCard { productModelId: string; name: string; slug: string; price?: number; }

export interface ParsedChatResponse {
  message: string;
  recommendations: ChatRecommendation[];
  quickReplies: string[];
  handoff: { required: boolean };
}

export interface ParsedMessageContent {
  text: string;
  quickReplies?: string[];
  recommendations?: ChatRecommendation[];
  card?: ChatProductCard | null;
  handoff?: { required: boolean };
}

export function parseMessageContent(rawMessage: string, legacyCard?: ChatProductCard | null): ParsedMessageContent {
  if (!rawMessage) {
    return { text: '', card: legacyCard ?? null };
  }
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === 'object') {
        const text = typeof obj.text === 'string' ? obj.text : (typeof obj.message === 'string' ? obj.message : '');
        const quickReplies = Array.isArray(obj.quickReplies) ? obj.quickReplies : undefined;
        const recommendations = Array.isArray(obj.recommendations) ? obj.recommendations : undefined;
        const card = obj.card || legacyCard || null;
        const handoff = obj.handoff;
        return { text, quickReplies, recommendations, card, handoff };
      }
    } catch {
      // not JSON, fallback to plain text
    }
  }
  return { text: rawMessage, card: legacyCard ?? null };
}

export function parseChatbotXml(input: string): ParsedChatResponse {
  const raw = String(input ?? '').trim();
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        return {
          message: typeof obj.text === 'string' ? obj.text : (typeof obj.message === 'string' ? obj.message : ''),
          recommendations: Array.isArray(obj.recommendations) ? obj.recommendations : [],
          quickReplies: Array.isArray(obj.quickReplies) ? obj.quickReplies : [],
          handoff: obj.handoff || { required: false },
        };
      }
    } catch {
      // fallback
    }
  }

  const messageTag = /<message>([\s\S]*?)<\/message>/i.exec(raw);
  const message = (messageTag?.[1] ?? raw).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
  return { message, recommendations: [], quickReplies: [], handoff: { required: false } };
}
