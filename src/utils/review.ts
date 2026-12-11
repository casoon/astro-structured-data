/** A review as passed to the components' `reviews` prop. */
export type ReviewInput = {
  authorName: string;
  authorType?: 'Person' | 'Organization';
  datePublished?: string;
  reviewBody: string;
  ratingValue: number;
  bestRating?: number;
  worstRating?: number;
};

/** A schema.org Review node; `bestRating` falls back to 5 like Google's default scale. */
export function buildReview(review: ReviewInput) {
  return {
    '@type': 'Review' as const,
    author: {
      '@type': review.authorType || 'Person',
      name: review.authorName,
    },
    ...(review.datePublished && { datePublished: review.datePublished }),
    reviewBody: review.reviewBody,
    reviewRating: {
      '@type': 'Rating' as const,
      ratingValue: review.ratingValue,
      bestRating: review.bestRating ?? 5,
      ...(review.worstRating !== undefined && { worstRating: review.worstRating }),
    },
  };
}

export function buildAggregateRating(ratingValue: number, reviewCount: number) {
  return { '@type': 'AggregateRating' as const, ratingValue, reviewCount };
}

/** Sets `aggregateRating` (rating and count come as a pair) and `review` on `target` when given. */
export function applyRatings(
  target: Record<string, any>,
  { ratingValue, reviewCount, reviews }: { ratingValue?: number; reviewCount?: number; reviews?: ReviewInput[] }
) {
  if (ratingValue !== undefined && reviewCount !== undefined) target.aggregateRating = buildAggregateRating(ratingValue, reviewCount);
  if (reviews) target.review = reviews.map(buildReview);
}
