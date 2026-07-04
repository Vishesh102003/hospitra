// Single source of truth for how ratings + review counts are displayed
// (BUG-2). A provider with no genuine rating (rating == 0 / missing) must NOT
// render a fake "0" with a fabricated review count — that reads as a data
// mismatch and erodes trust. Callers get the real numbers plus a `hasRating`
// flag so every surface can consistently either show "4.5 (188 reviews)" or a
// neutral "No ratings yet".

export function ratingInfo(entity) {
  const rating = Number(entity?.rating) || 0;
  const reviewCount = Number(entity?.reviewCount) || 0;
  const hasRating = rating > 0;
  return {
    rating,
    reviewCount,
    hasRating,
    // Pre-formatted count, e.g. "188 reviews" / "1 review".
    reviewsLabel: `${reviewCount.toLocaleString('en-IN')} review${reviewCount === 1 ? '' : 's'}`,
  };
}

export const NO_RATING_LABEL = 'No ratings yet';
