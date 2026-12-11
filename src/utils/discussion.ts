import { buildImageObject, type ImageInput } from './reference.js';

type Author = string | { name: string; type?: 'Person' | 'Organization'; url?: string; id?: string };
type Image = string | ImageInput;
type Statistic = { type: 'Like' | 'Dislike' | 'View' | 'Comment' | 'Reply' | 'Share'; count: number };

export type CommentInput = {
  id?: string;
  author: Author;
  datePublished: string;
  dateModified?: string;
  text?: string;
  image?: Image | Image[];
  url?: string;
  creativeWorkStatus?: 'Deleted';
  commentCount?: number;
  interactionStatistic?: Statistic[];
  comment?: CommentInput[];
};

/** An author as a Person (or Organization) node; a plain string is the name of a Person. */
export function buildPostAuthor(author: Author) {
  if (typeof author === 'string') return { '@type': 'Person' as const, name: author };
  return {
    '@type': author.type ?? 'Person',
    ...(author.id && { '@id': author.id }),
    name: author.name,
    ...(author.url && { url: author.url }),
  };
}

/** `userInteractionCount` per interaction, as Google reads likes, views, comments and shares. */
export function buildInteractionStatistics(statistics: Statistic[]) {
  return statistics.map((statistic) => ({
    '@type': 'InteractionCounter' as const,
    interactionType: `https://schema.org/${statistic.type}Action`,
    userInteractionCount: statistic.count,
  }));
}

/** One image stays a single value, several become an array; image objects carry their metadata. */
export function buildPostImages(image: Image | Image[]) {
  const build = (entry: Image) => (typeof entry === 'string' ? entry : buildImageObject(entry));
  return Array.isArray(image) ? image.map(build) : build(image);
}

/** The fields posts, comments and answers share, in output order; a comment adds its nested replies. */
export function buildPostFields(post: Omit<CommentInput, 'id' | 'comment'> & { comment?: CommentInput[] }) {
  return {
    ...(post.text && { text: post.text }),
    ...(post.image && { image: buildPostImages(post.image) }),
    ...(post.url && { url: post.url }),
    ...(post.author && { author: buildPostAuthor(post.author) }),
    ...(post.datePublished && { datePublished: post.datePublished }),
    ...(post.dateModified && { dateModified: post.dateModified }),
    ...(post.creativeWorkStatus && { creativeWorkStatus: post.creativeWorkStatus }),
    ...(post.commentCount !== undefined && { commentCount: post.commentCount }),
    ...(post.interactionStatistic && { interactionStatistic: buildInteractionStatistics(post.interactionStatistic) }),
    ...(post.comment && { comment: post.comment.map(buildComment) }),
  };
}

export function buildComment(comment: CommentInput): Record<string, any> {
  return {
    '@type': 'Comment',
    ...(comment.id && { '@id': comment.id }),
    ...buildPostFields(comment),
  };
}
