import Stripe from 'stripe';
import { env } from './env.js';
import { AppError } from '../utils/AppError.js';

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeInstance) {
    if (!env.stripeSecretKey) {
      throw new AppError(503, 'Stripe payment gateway is not configured');
    }
    stripeInstance = new Stripe(env.stripeSecretKey);
  }
  return stripeInstance;
}
