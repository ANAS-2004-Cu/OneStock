import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { addProductReview, deleteProductReview, getProductReviews, updateProductReview } from '@/services/firebase/reviews';
import { askConfirm, showToast } from '@/store/app';
import { useUserStore } from '@/store/user';
import { useColors } from '@/theme';
import { Avatar, Button, Card, IconButton, Input, Sheet, SkeletonList, Txt } from '@/components/ui';

import { dateLocale, t } from '@/i18n';
const PAGE_SIZE = 10;

const Stars = ({ value, size = 16, onSelect }: { value: number; size?: number; onSelect?: (value: number) => void }) => (
  <View style={styles.stars}>
    {[1, 2, 3, 4, 5].map((star) => (
      <TouchableOpacity key={star} disabled={!onSelect} onPress={() => onSelect?.(star)} accessibilityRole={onSelect ? 'button' : undefined} accessibilityLabel={`${star} stars`}>
        <Ionicons name={star <= value ? 'star' : 'star-outline'} size={size} color="#F5A524" />
      </TouchableOpacity>
    ))}
  </View>
);

const Reviews = ({ productId }: { productId: string }) => {
  const c = useColors();
  const user = useUserStore((state) => state.user);
  const userId = user?.uid ?? null;
  const [reviews, setReviews] = useState<any[]>([]);
  const [cursor, setCursor] = useState<any>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  const mine = reviews.find((review) => review.userId === userId);
  const average = reviews.length ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length : 0;

  const load = useCallback(async (after: any) => {
    const response = await getProductReviews(productId, after, PAGE_SIZE);
    setLoading(false);
    if (!response.success) return;
    setReviews((prev) => (after ? [...prev, ...response.items] : response.items));
    setCursor(response.cursor);
    setHasMore(response.hasMore);
  }, [productId]);

  useEffect(() => {
    setLoading(true);
    setReviews([]);
    load(null);
  }, [load]);

  const openForm = () => {
    if (!userId) return showToast('Please sign in to write a review', 'error');
    setRating(mine?.rating ?? 0);
    setComment(mine?.comment ?? '');
    setOpen(true);
  };

  const save = async () => {
    if (!userId) return;
    if (!rating || !comment.trim()) return showToast('Choose a rating and write a comment', 'error');
    const before = reviews;
    const payload = { rating, comment: comment.trim(), username: user?.username, userImage: user?.image };
    // Shown at once, then replaced by the saved copy (or removed if saving fails).
    const draft = { ...mine, ...payload, id: mine?.id ?? 'saving', userId, createdAt: mine?.createdAt ?? new Date().toISOString() };
    setReviews((prev) => (mine ? prev.map((r) => (r.id === mine.id ? draft : r)) : [draft, ...prev]));
    setOpen(false);
    const response: any = mine
      ? await updateProductReview(mine.id, userId, payload)
      : await addProductReview(productId, userId, payload);
    if (!response.success) {
      setReviews(before);
      setOpen(true);
      return showToast(response.error || 'Could not save your review', 'error');
    }
    if (response.review) setReviews((prev) => prev.map((r) => (r.id === draft.id ? response.review : r)));
    showToast('Review saved');
  };

  const remove = (id: string) =>
    askConfirm({
      title: 'Delete review?',
      confirmText: 'Delete',
      danger: true,
      onConfirm: async () => {
        const before = reviews;
        setReviews((prev) => prev.filter((r) => r.id !== id));
        const response = await deleteProductReview(id, userId as string);
        if (!response.success) {
          setReviews(before);
          showToast(response.error || 'Could not delete the review', 'error');
        }
      },
    });

  return (
    <View style={{ marginTop: 28 }}>
      <View style={styles.head}>
        <View>
          <Txt size={19} weight="800">{t('Reviews')}</Txt>
          {reviews.length > 0 && (
            <View style={styles.summary}>
              <Stars value={Math.round(average)} />
              <Txt muted size={13}>{t('{avg} from {n}', { avg: average.toFixed(1), n: `${reviews.length}${hasMore ? '+' : ''}` })}</Txt>
            </View>
          )}
        </View>
        <Button small variant="soft" icon="create-outline" title={t(mine ? 'Edit my review' : 'Write a review')} onPress={openForm} />
      </View>

      {loading ? <SkeletonList count={2} height={84} /> : null}
      {!loading && !reviews.length ? <Txt muted>{t('No reviews yet. Be the first.')}</Txt> : null}

      {reviews.map((review) => (
        <Card key={review.id} style={styles.review}>
          <Avatar uri={review.userImage} name={review.username} size={40} />
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.row}>
              <Txt weight="700">{review.username}</Txt>
              <Txt size={12} muted>{review.createdAt ? new Date(review.createdAt).toLocaleDateString(dateLocale()) : ''}</Txt>
            </View>
            <Stars value={review.rating} size={14} />
            <Txt>{review.comment}</Txt>
          </View>
          {review.userId === userId && review.id !== 'saving' && <IconButton icon="trash-outline" color={c.danger} label={t('Delete my review')} onPress={() => remove(review.id)} />}
        </Card>
      ))}
      {hasMore && <Button variant="ghost" title={t('More reviews')} onPress={() => load(cursor)} />}

      <Sheet visible={open} onClose={() => setOpen(false)} title={t(mine ? 'Edit your review' : 'Write a review')} footer={<Button title={t('Save review')} onPress={save} />}>
        <View style={{ alignItems: 'center', marginVertical: 12 }}>
          <Stars value={rating} size={36} onSelect={setRating} />
        </View>
        <Input label={t('Comment')} value={comment} onChangeText={setComment} multiline maxLength={1000} />
      </Sheet>
    </View>
  );
};

export default Reviews;

const styles = StyleSheet.create({
  stars: { flexDirection: 'row', gap: 2 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  review: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
