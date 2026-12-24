import { checkWords, type Comment, type Post } from '@oevpets/core';
import { useAddComment, useComments, useData, useDeleteComment, useReport } from '@oevpets/data';
import { Button, spacing, Text } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { momentOf } from '@/dates';
import { Avatar } from '@/ui/Avatar';
import { ErrorText } from '@/ui/ErrorText';
import { Field } from '@/ui/Field';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

import { askWhy } from './askWhy';

export function Comments({ post }: { post: Post }) {
  const { data, error, isLoadingError, refetch } = useComments(post.id);
  if (isLoadingError) return <Problem soft error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  return (
    <>
      {data.map((comment) => <Row key={comment.id} comment={comment} post={post} />)}
      <Write postId={post.id} />
    </>
  );
}

function Row({ comment, post }: { comment: Comment; post: Post }) {
  const { profile } = useData();
  const remove = useDeleteComment(post.id);
  const report = useReport(post.id);
  const mine = comment.userId === profile.userId;
  const ask = () =>
    Alert.alert(mine ? 'Delete your comment?' : `Delete the comment from ${comment.displayName}?`, 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(comment.id) },
    ]);
  return (
    <View style={styles.row}>
      <Avatar name={comment.displayName} seed={comment.userId} size={32} />
      <View style={styles.words}>
        <Text variant="caption" color="textMuted">{mine ? 'You' : comment.displayName} · {momentOf(comment.createdAt)}</Text>
        <Text>{comment.body}</Text>
        <View style={styles.actions}>
          {mine ? null : (
            <Button
              variant="quiet" label="Report" accessibilityLabel={`Report the comment from ${comment.displayName}`} disabled={report.isPending}
              onPress={() => askWhy((reason) => report.mutate({ commentId: comment.id, reason }))}
            />
          )}
          {mine || post.userId === profile.userId ? (
            <Button
              variant="danger" label="Delete" accessibilityLabel={`Delete the comment from ${mine ? 'you' : comment.displayName}`}
              disabled={remove.isPending} onPress={ask}
            />
          ) : null}
        </View>
        <ErrorText>{(remove.error ?? report.error)?.message}</ErrorText>
      </View>
    </View>
  );
}

function Write({ postId }: { postId: string }) {
  const add = useAddComment(postId);
  const [body, setBody] = useState('');
  const wrong = checkWords(body);

  function submit() {
    if (body.trim() && !wrong) add.mutate(body, { onSuccess: () => setBody('') });
  }

  return (
    <>
      <Field label="Your comment" autoCapitalize="sentences" autoCorrect spellCheck multiline value={body} onChangeText={setBody} error={wrong ?? add.error?.message} />
      <Button variant="soft" label="Send" loading={add.isPending} onPress={submit} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  words: { flex: 1, gap: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
