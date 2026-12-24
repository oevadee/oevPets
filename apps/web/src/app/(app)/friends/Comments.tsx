'use client';

import { checkWords, type Comment, type Post } from '@oevpets/core';
import { useAddComment, useComments, useData, useDeleteComment } from '@oevpets/data';
import { Button, ConfirmDialog, Loading, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { momentOf } from '@/lib/dates';
import { PersonAvatar } from '@/ui/PersonAvatar';
import { Problem } from '@/ui/Problem';

import { ReportForm } from './ReportForm';

export function Comments({ post }: { post: Post }) {
  const { data, error, isLoadingError, refetch } = useComments(post.id);
  if (isLoadingError) return <Problem error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  return (
    <>
      {data.length ? <ul className="people">{data.map((comment) => <li key={comment.id}><Row comment={comment} post={post} /></li>)}</ul> : null}
      <Write postId={post.id} />
    </>
  );
}

function Row({ comment, post }: { comment: Comment; post: Post }) {
  const { profile } = useData();
  const remove = useDeleteComment(post.id);
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const mine = comment.userId === profile.userId;
  const name = mine ? 'You' : comment.displayName;
  return (
    <div className="stack">
      <div className="row">
        <PersonAvatar of={comment} size={32} />
        <span className="grow">
          <span className="oev-note block">{name} · {momentOf(comment.createdAt)}</span>
          <span className="words">{comment.body}</span>
        </span>
        {mine ? null : <Button small variant="quiet" label="Report" aria-label={`Report the comment from ${comment.displayName}`} onPress={() => setReporting(!reporting)} />}
        {mine || post.userId === profile.userId
          ? <Button small variant="danger" label="Delete" aria-label={`Delete the comment from ${mine ? 'you' : comment.displayName}`} onPress={() => setDeleting(true)} />
          : null}
      </div>
      {reporting ? <ReportForm postId={post.id} commentId={comment.id} onCancel={() => setReporting(false)} /> : null}
      <ConfirmDialog
        open={deleting}
        title="Delete this comment?"
        message={remove.error?.message ?? (deleting ? `${name}: “${comment.body}”` : '')}
        confirmLabel="Delete"
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate(comment.id)}
        onCancel={() => {
          setDeleting(false);
          remove.reset();
        }}
      />
    </div>
  );
}

function Write({ postId }: { postId: string }) {
  const add = useAddComment(postId);
  const [body, setBody] = useState('');
  const wrong = checkWords(body);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (body.trim() && !wrong) add.mutate(body, { onSuccess: () => setBody('') });
  }

  return (
    <form className="row end" onSubmit={submit} noValidate>
      <TextField className="grow" label="Your comment" autoCapitalize="sentences" autoComplete="off" spellCheck value={body} onChangeText={setBody} error={wrong ?? add.error?.message} />
      <Button type="submit" variant="secondary" label="Send" loading={add.isPending} />
    </form>
  );
}
