'use client';

import { checkWords, type Comment, type Post } from '@oevpets/core';
import { useAddComment, useComments, useData, useDeleteComment } from '@oevpets/data';
import { Avatar, Button, Loading, TextField } from 'oev-design-system/web';
import { useState, type FormEvent } from 'react';

import { momentOf } from '@/lib/dates';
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
  const mine = comment.userId === profile.userId;
  const name = mine ? 'You' : comment.displayName;
  return (
    <div className="stack">
      <div className="row">
        <Avatar name={comment.displayName} seed={comment.userId} size={32} />
        <span className="grow">
          <span className="oev-note block">{name} · {momentOf(comment.createdAt)}</span>
          <span className="words">{comment.body}</span>
        </span>
        {mine ? null : <Button small variant="quiet" label="Report" aria-label={`Report the comment from ${comment.displayName}`} onPress={() => setReporting(!reporting)} />}
        {mine || post.userId === profile.userId
          ? <Button small variant="danger" label="Delete" aria-label={`Delete the comment from ${mine ? 'you' : comment.displayName}`} loading={remove.isPending} onPress={() => remove.mutate(comment.id)} />
          : null}
      </div>
      {remove.error ? <p role="alert" className="oev-error">{remove.error.message}</p> : null}
      {reporting ? <ReportForm postId={post.id} commentId={comment.id} onCancel={() => setReporting(false)} /> : null}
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
