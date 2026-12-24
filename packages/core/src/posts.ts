import type { Client } from './account';
import { avatarUrl } from './avatars';
import type { Day } from './dates';
import { CloudError } from './errors';
import { POST_BUCKET, photoUrl } from './photos';
import { formatDistance, formatMinutes } from './walks';

/** What friends see of a walk. It was copied when somebody shared it. */
export type SharedWalk = { day: Day; minutes: number; distance: number | null; petNames: string[] };

/** A photo, a walk or both, from this person or a friend. */
export type Post = {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  pictureUrl: string | null;
  createdAt: string;
  body: string;
  photoPath: string | null;
  walk: SharedWalk | null;
  hearts: number;
  /** This person gave one. */
  hearted: boolean;
  comments: number;
};

export type Comment = Pick<Post, 'id' | 'userId' | 'username' | 'displayName' | 'pictureUrl' | 'createdAt' | 'body'>;

export type PostDraft = { id: string; body: string; jpeg: Blob | ArrayBuffer | null; walkId: string | null };

export const reportReasons = {
  spam: 'It is spam',
  unkind: 'It is unkind',
  harmful: 'It shows harm',
  other: 'Something else',
} as const;
export type ReportReason = keyof typeof reportReasons;

/** The feed comes in pages of this many. */
export const PAGE = 20;
export const MAX_WORDS = 500;

export const SHARE_PHOTO_NOTE = 'All your friends see the photo and what you write.';
export const SHARE_WALK_NOTE = 'All your friends see the day, the length and the pets of this walk. They do not see the time or your note.';
export const REPORT_NOTE = 'You will no longer see it. We look at it, and they are not told who reported it.';
export const DELETE_POST_NOTE = 'Its hearts and comments go too.';

/** Such as `Ada and Rex · 45 min · 2.5 km`. */
export function describeSharedWalk({ petNames, minutes, distance }: SharedWalk): string {
  const names = petNames.length > 1 ? `${petNames.slice(0, -1).join(', ')} and ${petNames.at(-1)}` : petNames[0];
  return [names, formatMinutes(minutes), distance && formatDistance(distance)].filter(Boolean).join(' · ');
}

/** What is wrong with a comment or the words of a post. The same rule as in the database. */
export const checkWords = (text: string): string | null =>
  ([...text.trim()].length > MAX_WORDS ? `Use up to ${MAX_WORDS} characters.` : null);

export type Posts = ReturnType<typeof createPosts>;

export function createPosts(client: Client) {
  return {
    /** Of this person and their friends, newest first. `before` is the moment of the last one that is loaded. */
    async feed(before: string | null): Promise<Post[]> {
      const { data, error } = await client.rpc('feed', before ? { p_before: before } : {});
      if (error) throw new CloudError('load the posts', error);
      return data.map((row) => ({
        id: row.id,
        userId: row.user_id,
        username: row.username,
        displayName: row.display_name,
        pictureUrl: avatarUrl(client, row.avatar_path),
        createdAt: row.created_at,
        body: row.body,
        photoPath: row.photo_path,
        walk: row.walk_day
          ? { day: row.walk_day, minutes: row.walk_minutes, distance: row.walk_distance_m, petNames: row.pet_names }
          : null,
        hearts: row.hearts,
        hearted: row.hearted,
        comments: row.comments,
      }));
    },

    /** The ids of the walks that this person shared. */
    async sharedWalks(): Promise<string[]> {
      const { data, error } = await client.from('posts').select('walk_id').not('walk_id', 'is', null);
      if (error) throw new CloudError('load what you shared', error);
      return data.map(({ walk_id }) => walk_id!);
    },

    /** Harmless to repeat with the same draft. */
    async share(userId: string, { id, body, jpeg, walkId }: PostDraft): Promise<void> {
      const path = `${userId}/${id}.jpg`;
      if (jpeg) {
        const { error } = await client.storage.from(POST_BUCKET).upload(path, jpeg, { contentType: 'image/jpeg' });
        // It is there when an earlier try got this far.
        if (error && (error as { statusCode?: string }).statusCode !== '409') throw new CloudError('send the photo', error);
      }
      const { error } = await client.rpc('share_post', {
        p_id: id, p_body: body.trim(), p_photo: jpeg !== null, ...(walkId && { p_walk: walkId }),
      });
      if (error) throw new CloudError('share it', error);
    },

    async remove({ id, photoPath }: Pick<Post, 'id' | 'photoPath'>): Promise<void> {
      const { error } = await client.rpc('delete_post', { p_id: id });
      if (error) throw new CloudError('delete the post', error);
      // Friends can no longer see it. A file that stays behind goes with the account.
      if (photoPath) await client.storage.from(POST_BUCKET).remove([photoPath]);
    },

    async setHeart(id: string, on: boolean): Promise<void> {
      const { error } = await client.rpc('set_heart', { p_post: id, p_on: on });
      if (error) throw new CloudError('save your heart', error);
    },

    /** Oldest first. */
    async comments(postId: string): Promise<Comment[]> {
      const { data, error } = await client.rpc('post_comments', { p_post: postId });
      if (error) throw new CloudError('load the comments', error);
      return data.map((row) => ({
        id: row.id, userId: row.user_id, username: row.username, displayName: row.display_name, pictureUrl: avatarUrl(client, row.avatar_path),
        createdAt: row.created_at, body: row.body,
      }));
    },

    /** Harmless to repeat with the same id. */
    async addComment(id: string, postId: string, body: string): Promise<void> {
      const { error } = await client.rpc('add_comment', { p_id: id, p_post: postId, p_body: body.trim() });
      if (error) throw new CloudError('send the comment', error);
    },

    async deleteComment(id: string): Promise<void> {
      const { error } = await client.rpc('delete_comment', { p_id: id });
      if (error) throw new CloudError('delete the comment', error);
    },

    /** Reports the post, or with `commentId` a comment on it. This person no longer sees it. */
    async report(postId: string, commentId: string | null, reason: ReportReason): Promise<void> {
      // The generated types do not know that this one may be null.
      const { error } = await client.rpc('report', { p_post: postId, p_comment: commentId as string, p_reason: reason });
      if (error) throw new CloudError('send the report', error);
    },

    photoUrl: (path: string): Promise<string> => photoUrl(client, path, POST_BUCKET),
  };
}
