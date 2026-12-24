'use client';

import { DELETE_POST_NOTE, describeSharedWalk, type Post } from '@oevpets/core';
import { useData, useDeletePost, useFeed, useHeart, usePhotoUrl } from '@oevpets/data';
import { useRouter } from 'next/navigation';
import { Button, Card, ConfirmDialog, EmptyState, Loading } from 'oev-design-system/web';
import { useState } from 'react';

import { momentOf, shortDay } from '@/lib/dates';
import { PersonAvatar } from '@/ui/PersonAvatar';
import { Problem } from '@/ui/Problem';

import { Comments } from './Comments';
import { ReportForm } from './ReportForm';

/** What this person and their friends shared, newest first. */
export function Feed() {
  const router = useRouter();
  const { data, error, isLoadingError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useFeed();
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  if (data.length === 0) {
    return (
      <EmptyState
        title="Nothing shared yet"
        body="Share a photo with your friends. To share a walk, open it in Walks."
        action={{ label: 'Share a photo', onPress: () => router.push('/friends/share') }}
      />
    );
  }
  return (
    <>
      {data.map((post) => <PostCard key={post.id} post={post} />)}
      {hasNextPage ? <Button variant="secondary" label="Show older" loading={isFetchingNextPage} onPress={() => void fetchNextPage()} /> : null}
    </>
  );
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20.5 4.2 12.7a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1Z" />
    </svg>
  );
}

function PostCard({ post }: { post: Post }) {
  const { profile } = useData();
  const heart = useHeart();
  const remove = useDeletePost();
  const photo = usePhotoUrl(post.photoPath, 'posts');
  const [open, setOpen] = useState<'comments' | 'report' | 'delete' | null>(null);
  const mine = post.userId === profile.userId;
  const name = mine ? 'You' : post.displayName;
  const toggle = (what: 'comments' | 'report') => setOpen(open === what ? null : what);
  return (
    <Card role="article" aria-label={`${name}, ${momentOf(post.createdAt)}`}>
      <div className="stack">
        <div className="row">
          <PersonAvatar of={post} />
          <span className="grow">
            {name}
            <span className="oev-note block">{momentOf(post.createdAt)}</span>
          </span>
        </div>
        {post.photoPath && photo ? <img src={photo} alt={post.body || `Photo from ${post.displayName}`} className="post-photo" /> : null}
        {post.walk ? <p>Walk on {shortDay(post.walk.day)} · {describeSharedWalk(post.walk)}</p> : null}
        {post.body ? <p className="words">{post.body}</p> : null}
        <div className="row">
          <Button
            small variant={post.hearted ? 'soft' : 'secondary'} aria-pressed={post.hearted} aria-label={`Heart, ${post.hearts}`}
            icon={<Heart filled={post.hearted} />} label={String(post.hearts)} disabled={heart.isPending} onPress={() => heart.mutate(post)}
          />
          <Button small variant="secondary" aria-expanded={open === 'comments'} label={`Comments ${post.comments}`} onPress={() => toggle('comments')} />
          {mine
            ? <Button small variant="danger" label="Delete" onPress={() => setOpen('delete')} />
            : <Button small variant="quiet" aria-expanded={open === 'report'} label="Report" onPress={() => toggle('report')} />}
        </div>
        {heart.error ? <p role="alert" className="oev-error">{heart.error.message}</p> : null}
        {open === 'report' ? <ReportForm postId={post.id} commentId={null} onCancel={() => setOpen(null)} /> : null}
        {open === 'comments' ? <Comments post={post} /> : null}
      </div>
      <ConfirmDialog
        open={open === 'delete'}
        title="Delete this post?"
        message={remove.error?.message ?? DELETE_POST_NOTE}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate(post)}
        onCancel={() => setOpen(null)}
      />
    </Card>
  );
}
