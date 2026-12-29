import { describe, expect, it } from 'vitest';
import {
  passwordSchema,
  registerSchema,
  updateProfileSchema,
} from '../src/modules/user/user.validation.js';
import { createListingSchema } from '../src/modules/listing/listing.validation.js';
import { createCheckoutOrderSchema } from '../src/modules/order/order.validation.js';
import { extractQueryHints } from '../src/modules/ai/ai.service.js';

describe('Security & Validation Schemas', () => {
  it('enforces password policy: min 6 chars, 1 uppercase, 1 lowercase', () => {
    expect(passwordSchema.safeParse('abcde').success).toBe(false);
    expect(passwordSchema.safeParse('abcdef').success).toBe(false);
    expect(passwordSchema.safeParse('ABCDEF').success).toBe(false);
    expect(passwordSchema.safeParse('Abcde1').success).toBe(true);
  });

  it('validates Buy and Sell registration payloads', () => {
    const buy = registerSchema.safeParse({
      name: 'Nusrat Jahan',
      email: 'nusrat@example.com',
      password: 'Password1',
      accountType: 'buy',
    });
    expect(buy.success).toBe(true);

    const sell = registerSchema.safeParse({
      name: 'Rafiq Hasan',
      email: 'rafiq@example.com',
      password: 'Password1',
      accountType: 'sell',
      businessName: 'Dhaka Finds',
    });
    expect(sell.success).toBe(true);
  });

  it('blocks privilege escalation fields in profile updates', () => {
    const tampered = updateProfileSchema.safeParse({
      name: 'Hacker',
      role: 'admin',
      sellerStatus: 'approved',
      isBanned: false,
    });
    expect(tampered.success).toBe(false);
  });

  it('blocks sellerId/status tampering in listing creation', () => {
    const tampered = createListingSchema.safeParse({
      title: 'iPhone 12 Mini',
      description: 'Clean pre-owned iPhone 12 mini in great working condition.',
      images: ['https://example.com/img.jpg'],
      price: 32000,
      categoryId: '507f1f77bcf86cd799439011',
      condition: 'used',
      location: 'Dhaka',
      status: 'approved',
    });
    expect(tampered.success).toBe(false);
  });

  it('blocks client-supplied amount/buyerId/sellerId in checkout', () => {
    const tampered = createCheckoutOrderSchema.safeParse({
      listingId: '507f1f77bcf86cd799439011',
      shippingAddress: 'House 12, Road 4, Dhanmondi, Dhaka',
      amount: 1,
    });
    expect(tampered.success).toBe(false);
  });

  it('extracts structured hints for Bechedaw Assistant queries', () => {
    const hints = extractQueryHints('I need a used iPhone under 30,000 BDT in Dhaka');
    expect(hints.maxPrice).toBe(30000);
    expect(hints.condition).toBe('used');
    expect(hints.location).toBe('dhaka');
    expect(hints.keywords).toContain('iphone');
  });
});
