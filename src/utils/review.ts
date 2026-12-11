/** A review as passed to the components' `reviews` prop. */
export type ReviewInput = {
  authorName: string;
  authorType?: 'Person' | 'Organization';
  datePublished?: string;
  reviewBody: string;
  ratingValue: number | string;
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
      // A percentage or fraction carries its own scale.
      ...(typeof review.ratingValue === 'number' && { bestRating: review.bestRating ?? 5 }),
      ...(review.worstRating !== undefined && { worstRating: review.worstRating }),
    },
  };
}

/** The aggregate rating props as the components take them. */
export type AggregateRatingInput = {
  ratingValue?: number | string;
  reviewCount?: number;
  ratingCount?: number;
  bestRating?: number;
  worstRating?: number;
};

export function buildAggregateRating(rating: AggregateRatingInput) {
  return {
    '@type': 'AggregateRating' as const,
    ratingValue: rating.ratingValue,
    ...(rating.ratingCount !== undefined && { ratingCount: rating.ratingCount }),
    ...(rating.reviewCount !== undefined && { reviewCount: rating.reviewCount }),
    ...(rating.bestRating !== undefined && { bestRating: rating.bestRating }),
    ...(rating.worstRating !== undefined && { worstRating: rating.worstRating }),
  };
}

/** Sets `aggregateRating` (the value comes with a count) and `review` on `target` when given. */
export function applyRatings(target: Record<string, any>, { reviews, ...rating }: AggregateRatingInput & { reviews?: ReviewInput[] }) {
  if (rating.ratingValue !== undefined && (rating.reviewCount !== undefined || rating.ratingCount !== undefined)) {
    target.aggregateRating = buildAggregateRating(rating);
  }
  if (reviews) target.review = reviews.map(buildReview);
}
