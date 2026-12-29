import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { CategoryModel } from '../category/category.model.js';
import { ListingModel, type ListingCondition } from '../listing/listing.model.js';

interface ExtractedHints {
  maxPrice?: number;
  minPrice?: number;
  condition?: ListingCondition;
  location?: string;
  keywords: string[];
}

const KNOWN_LOCATIONS = [
  'dhaka',
  'chattogram',
  'chittagong',
  'sylhet',
  'rajshahi',
  'khulna',
  'barishal',
  'rangpur',
  'mymensingh',
  'cumilla',
  'gazipur',
  'narayanganj',
  'uttara',
  'dhanmondi',
  'mirpur',
  'gulshan',
  'banani',
];

const STOP_WORDS = new Set([
  'i', 'need', 'want', 'looking', 'for', 'a', 'an', 'the', 'in', 'at', 'under',
  'below', 'less', 'than', 'above', 'over', 'bdt', 'taka', 'tk', 'with', 'from',
  'find', 'me', 'show', 'any', 'good', 'best', 'cheap', 'price', 'buy', 'sell',
  'can', 'you', 'please', 'help', 'is', 'are', 'of', 'to', 'on', 'and', 'or',
]);

export function extractQueryHints(message: string): ExtractedHints {
  const lower = message.toLowerCase();
  const hints: ExtractedHints = { keywords: [] };

  // Price ceiling ("under 30,000", "below 25000", "within 15k")
  const underMatch = lower.match(/(?:under|below|max|within|less than|<=?)\s*(?:bdt|tk|৳)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
  if (underMatch) {
    const raw = Number(underMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(raw) && raw > 0) {
      hints.maxPrice = underMatch[2] ? raw * 1000 : raw;
    }
  }

  // Price floor ("above 10,000", "over 5k")
  const overMatch = lower.match(/(?:above|over|min|more than|>=?)\s*(?:bdt|tk|৳)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/);
  if (overMatch) {
    const raw = Number(overMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(raw) && raw > 0) {
      hints.minPrice = overMatch[2] ? raw * 1000 : raw;
    }
  }

  if (/\blike[\s-]?new\b/.test(lower)) hints.condition = 'like-new';
  else if (/\brefurbished\b/.test(lower)) hints.condition = 'refurbished';
  else if (/\bused\b|\bsecond[\s-]?hand\b|\bpre[\s-]?owned\b/.test(lower)) hints.condition = 'used';
  else if (/\bbrand\s+new\b|\bnew\b/.test(lower)) hints.condition = 'new';

  for (const loc of KNOWN_LOCATIONS) {
    if (lower.includes(loc)) {
      hints.location = loc;
      break;
    }
  }

  const tokens = lower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));

  hints.keywords = Array.from(new Set(tokens)).slice(0, 6);
  return hints;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const AiService = {
  async chatWithAssistant(
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = []
  ) {
    if (!env.geminiApiKey) {
      throw new AppError(503, 'Bechedaw Assistant is currently unavailable (missing API configuration)');
    }

    const hints = extractQueryHints(message);

    // 1. Fetch ONLY public active categories and real approved listings
    const categories = await CategoryModel.find({ isActive: true })
      .select('name description')
      .lean();

    const baseFilter: Record<string, unknown> = {
      isDeleted: false,
      status: { $in: ['approved', 'active'] },
    };

    const strictFilter: Record<string, unknown> = { ...baseFilter };
    if (hints.maxPrice !== undefined || hints.minPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (hints.minPrice !== undefined) priceFilter.$gte = hints.minPrice;
      if (hints.maxPrice !== undefined) priceFilter.$lte = hints.maxPrice;
      strictFilter.price = priceFilter;
    }
    if (hints.condition) strictFilter.condition = hints.condition;
    if (hints.location) {
      strictFilter.location = new RegExp(escapeRegex(hints.location), 'i');
    }
    if (hints.keywords.length > 0) {
      const kwPattern = hints.keywords.map(escapeRegex).join('|');
      const regex = new RegExp(kwPattern, 'i');
      strictFilter.$or = [{ title: regex }, { description: regex }];
    }

    let candidates = await ListingModel.find(strictFilter)
      .populate('categoryId', 'name')
      .select('_id title description price condition location images views categoryId')
      .sort({ views: -1, createdAt: -1 })
      .limit(15)
      .lean();

    // If strict query returned few results, broaden safely (still ONLY real approved public listings)
    if (candidates.length < 5) {
      const broadFilter: Record<string, unknown> = { ...baseFilter };
      if (hints.maxPrice !== undefined) {
        broadFilter.price = { $lte: hints.maxPrice };
      }
      const extra = await ListingModel.find(broadFilter)
        .populate('categoryId', 'name')
        .select('_id title description price condition location images views categoryId')
        .sort({ isFeatured: -1, views: -1, createdAt: -1 })
        .limit(15)
        .lean();

      const seen = new Set(candidates.map((c) => String(c._id)));
      for (const item of extra) {
        if (!seen.has(String(item._id))) {
          candidates.push(item);
          seen.add(String(item._id));
        }
        if (candidates.length >= 20) break;
      }
    }

    // Public-only context payload (zero PII, zero emails, zero unpublished listings)
    const publicListingContext = candidates.map((item) => {
      const cat = item.categoryId as unknown as { name?: string } | null;
      return {
        id: String(item._id),
        title: item.title,
        priceBDT: item.price,
        condition: item.condition,
        location: item.location,
        category: cat?.name || 'General',
        summary: item.description.slice(0, 180),
      };
    });

    const publicCategoryList = categories.map((c) => ({
      name: c.name,
      description: c.description,
    }));

    const systemInstruction = `You are Bechedaw Assistant, the official AI shopping assistant for Bechedaw.com — a verified community buy & sell marketplace for pre-owned goods in Bangladesh (currency: BDT / ৳).

STRICT GROUNDING RULES:
1. You MUST ONLY recommend listings whose exact "id" appears in the AVAILABLE_APPROVED_LISTINGS JSON provided below.
2. NEVER invent, fabricate, or guess any listing, price, seller, location, or availability.
3. If no listing in AVAILABLE_APPROVED_LISTINGS matches the user's exact criteria (e.g., budget, city, model), state honestly that no exact match is currently available and optionally mention the closest real alternatives ONLY from AVAILABLE_APPROVED_LISTINGS, or suggest browsing a relevant category.
4. Answer platform questions accurately:
   - Buying: Browse approved listings, click Buy Now, confirm shipping address, pay securely via Stripe Checkout (BDT).
   - Selling: Register with "I want to Sell" or apply via "Become a Seller" with business details and private NID verification. Once approved by Admin, sellers submit listings that go live after Admin moderation.
   - Conditions: new (unused/sealed), like-new (minimal wear), used (normal signs of use, fully functional), refurbished (restored/tested).
   - Order & Reviews: Flow is pending -> confirmed (after verified payment) -> shipped -> delivered. Buyers can leave one 1-5 star review per delivered order to build seller trust scores.
5. Respond ONLY with valid JSON matching this exact shape (no markdown code fences):
{
  "reply": "Helpful, concise response in clear plain text.",
  "recommendedListingIds": ["exact_id_from_context"],
  "suggestedCategories": ["exact_category_name"]
}`;

    const historyText = history
      .slice(-6)
      .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}`)
      .join('\n');

    const prompt = `${historyText ? `CONVERSATION HISTORY:\n${historyText}\n\n` : ''}AVAILABLE_CATEGORIES:
${JSON.stringify(publicCategoryList)}

AVAILABLE_APPROVED_LISTINGS:
${JSON.stringify(publicListingContext)}

USER MESSAGE:
${message}`;

    const ai = new GoogleGenAI({
      apiKey: env.geminiApiKey,
      httpOptions: { baseUrl: 'https://generativelanguage.googleapis.com' },
    });

    let rawText = '';
    try {
      const response = await ai.models.generateContent({
        model: env.geminiModel,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });
      rawText = response.text || '';
    } catch (err) {
      console.error('[ai] Gemini call failed:', err instanceof Error ? err.message : 'Unknown error');
      throw new AppError(
        502,
        'Bechedaw Assistant could not reach the AI service right now. Please try again shortly.'
      );
    }

    let parsed: {
      reply?: string;
      recommendedListingIds?: string[];
      suggestedCategories?: string[];
    } = {};

    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = {
        reply: rawText.trim() || 'I found some marketplace information for you. Please try refining your search.',
        recommendedListingIds: [],
        suggestedCategories: [],
      };
    }

    // Strict server-side validation: ONLY return listings verified to exist in MongoDB right now
    const candidateMap = new Map(candidates.map((c) => [String(c._id), c]));
    const requestedIds = Array.isArray(parsed.recommendedListingIds)
      ? parsed.recommendedListingIds.filter((id): id is string => typeof id === 'string')
      : [];

    const validatedListings = requestedIds
      .filter((id) => candidateMap.has(id))
      .slice(0, 6)
      .map((id) => {
        const item = candidateMap.get(id)!;
        const cat = item.categoryId as unknown as { name?: string } | null;
        return {
          _id: String(item._id),
          title: item.title,
          price: item.price,
          condition: item.condition,
          location: item.location,
          image: item.images[0] || '',
          category: cat?.name || 'General',
        };
      });

    const validCategoryNames = new Set(categories.map((c) => c.name.toLowerCase()));
    const suggestedCategories = (
      Array.isArray(parsed.suggestedCategories) ? parsed.suggestedCategories : []
    )
      .filter(
        (name): name is string =>
          typeof name === 'string' && validCategoryNames.has(name.toLowerCase())
      )
      .slice(0, 4);

    return {
      reply:
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : 'Here are the closest verified listings currently available on Bechedaw.com.',
      recommendedListings: validatedListings,
      suggestedCategories,
    };
  },
};
