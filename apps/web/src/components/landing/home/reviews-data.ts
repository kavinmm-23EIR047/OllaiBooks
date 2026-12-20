export type Review = {
  name: string;
  business: string;
  city?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  quote: string;
};

/**
 * Customer reviews shown in the homepage ratings section.
 * Add only real reviews, with the customer's permission to publish them.
 * The section stays hidden while this list is empty.
 *
 * Example entry:
 *   { name: 'Customer name', business: 'Shop name', city: 'Chennai', rating: 5, quote: 'What they said.' },
 */
export const REVIEWS: Review[] = [];
