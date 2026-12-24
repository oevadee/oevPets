import { DELETE_POST_NOTE, describeSharedWalk, type Post } from '@oevpets/core';
import { useData, useDeletePost, useFeed, useHeart, usePhotoUrl, useReport } from '@oevpets/data';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Button, EmptyState, radius, spacing, Text, useTheme } from 'oev-design-system/native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { momentOf, shortDay } from '@/dates';
import { Avatar } from '@/ui/Avatar';
import { ErrorText } from '@/ui/ErrorText';
import { Loading } from '@/ui/Loading';
import { Problem } from '@/ui/Problem';

import { askWhy } from './askWhy';
import { Comments } from './Comments';

/** What this person and their friends shared, newest first. `soft` leaves the main button to somebody's request. */
export function Feed({ soft }: { soft: boolean }) {
  const router = useRouter();
  const { data, error, isLoadingError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useFeed();
  if (isLoadingError) return <Problem soft={soft} error={error} onRetry={refetch} />;
  if (!data) return <Loading />;
  return (
    <>
      <Button variant={soft ? 'soft' : 'primary'} icon="photo" label="Share a photo" onPress={() => router.push('/friends/share')} />
      {data.length === 0 ? <EmptyState title="Nothing shared yet" body="Share a photo here, or open a walk in Walks to share that." /> : null}
      {data.map((post) => <PostCard key={post.id} post={post} />)}
      {hasNextPage ? <Button variant="soft" label="Show older" loading={isFetchingNextPage} onPress={() => void fetchNextPage()} /> : null}
    </>
  );
}

function PostCard({ post }: { post: Post }) {
  const { colors } = useTheme();
  const { profile } = useData();
  const heart = useHeart();
  const remove = useDeletePost();
  const report = useReport(post.id);
  const url = usePhotoUrl(post.photoPath, 'posts');
  const [open, setOpen] = useState(false);
  const mine = post.userId === profile.userId;

  const askDelete = () =>
    Alert.alert('Delete this post?', DELETE_POST_NOTE, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(post) },
    ]);
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.head}>
        <Avatar name={post.displayName} seed={post.userId} />
        <View style={styles.words}>
          <Text>{mine ? 'You' : post.displayName}</Text>
          <Text variant="caption" color="textMuted">{momentOf(post.createdAt)}</Text>
        </View>
      </View>
      {post.photoPath && url ? (
        <Image
          source={{ uri: url, cacheKey: post.photoPath }} style={styles.photo} contentFit="cover" transition={150}
          accessibilityLabel={post.body || `Photo from ${post.displayName}`}
        />
      ) : null}
      {post.walk ? <Text>Walk on {shortDay(post.walk.day)} · {describeSharedWalk(post.walk)}</Text> : null}
      {post.body ? <Text>{post.body}</Text> : null}
      <View style={styles.actions}>
        <Button
          variant={post.hearted ? 'soft' : 'secondary'} icon={post.hearted ? 'heart.fill' : 'heart'} label={String(post.hearts)}
          accessibilityLabel={`${post.hearted ? 'Take back your heart' : 'Give a heart'}, ${post.hearts}`}
          disabled={heart.isPending} onPress={() => heart.mutate(post)}
        />
        <Button
          variant="secondary" icon="bubble.right" label={String(post.comments)} accessibilityLabel={`${open ? 'Hide' : 'Show'} comments, ${post.comments}`}
          onPress={() => setOpen(!open)}
        />
        {mine
          ? <Button variant="danger" label="Delete" disabled={remove.isPending} onPress={askDelete} />
          : <Button variant="quiet" label="Report" disabled={report.isPending} onPress={() => askWhy((reason) => report.mutate({ commentId: null, reason }))} />}
      </View>
      <ErrorText>{(heart.error ?? remove.error ?? report.error)?.message}</ErrorText>
      {open ? <Comments post={post} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderCurve: 'continuous' },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  words: { flex: 1 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius.sm, borderCurve: 'continuous' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
