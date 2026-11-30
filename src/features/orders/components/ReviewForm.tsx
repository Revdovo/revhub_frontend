import React, { useState } from 'react';
import type { FC, FormEvent } from 'react';
import { Check, Star } from 'lucide-react';

import { Button } from '../../../components/ui/Button';
import type { VehicleReview } from '../../../types';

interface ReviewFormProps {
  modelName: string;
  userName: string;
  language: 'vi' | 'en';
  onSubmit: (review: Omit<VehicleReview, 'id' | 'date' | 'modelId'>) => Promise<void>;
}

const RATING_FIELDS = [
  { key: 'ratingFuel', vi: 'Mức tiêu hao nhiên liệu', en: 'Fuel efficiency' },
  { key: 'ratingComfort', vi: 'Cảm giác lái', en: 'Riding comfort' },
] as const;

const STAR_LEVELS = [1, 2, 3, 4, 5] as const;

export const ReviewForm: FC<ReviewFormProps> = ({
  modelName,
  userName,
  language,
  onSubmit,
}) => {
  const [ratings, setRatings] = useState({ ratingFuel: 5, ratingComfort: 5 });
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isEnglish = language === 'en';

  const handleRatingChange = (key: 'ratingFuel' | 'ratingComfort', rating: number) => {
    setRatings((previous) => ({ ...previous, [key]: rating }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    if (comment.trim().length < 5) {
      setError(
        isEnglish
          ? 'Write at least a few words about your experience.'
          : 'Hãy viết ít nhất vài từ về trải nghiệm của bạn.'
      );
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        userName,
        avatar: '',
        ...ratings,
        comment: comment.trim(),
        lang: language,
      });
      setSubmitted(true);
    } catch (cause) {
      const message =
        typeof cause === 'object' &&
        cause !== null &&
        'message' in cause &&
        typeof cause.message === 'string'
          ? cause.message
          : '';
      setError(
        message ||
          (isEnglish
            ? 'Could not submit your review. Please try again.'
            : 'Chưa thể gửi đánh giá. Vui lòng thử lại.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
        <Check className="size-4" />
        {isEnglish
          ? 'Your review has been submitted.'
          : `Đã gửi đánh giá cho ${modelName}.`}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
    >
      <div>
        <h3 className="text-sm font-semibold">
          {isEnglish
            ? `Share your experience with ${modelName}`
            : `Chia sẻ trải nghiệm với ${modelName}`}
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          {isEnglish
            ? 'Your review will be saved and shown with this product.'
            : 'Đánh giá sẽ được lưu và hiển thị cùng sản phẩm này.'}
        </p>
      </div>

      <div className="space-y-3">
        {RATING_FIELDS.map((field) => (
          <fieldset
            key={field.key}
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <legend className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {isEnglish ? field.en : field.vi}
            </legend>

            <div className="flex gap-1">
              {STAR_LEVELS.map((rating) => {
                const isActive = rating <= ratings[field.key];

                return (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => handleRatingChange(field.key, rating)}
                    aria-label={`${rating} ${isEnglish ? 'stars' : 'sao'}`}
                    aria-pressed={ratings[field.key] === rating}
                    className="grid size-9 place-items-center rounded-lg hover:bg-amber-50 dark:hover:bg-slate-800"
                  >
                    <Star
                      className={`size-4 ${
                        isActive
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {isEnglish ? 'Your comment' : 'Nhận xét của bạn'}
        </span>
        <textarea
          rows={3}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder={
            isEnglish
              ? 'What should another rider know?'
              : 'Bạn muốn chia sẻ điều gì với người mua sau?'
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-950 dark:focus:ring-brand-950"
        />
      </label>

      {error && (
        <p className="text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      )}

      <Button size="sm" type="submit" disabled={submitting}>
        {submitting
          ? isEnglish
            ? 'Submitting…'
            : 'Đang gửi…'
          : isEnglish
            ? 'Submit review'
            : 'Gửi đánh giá'}
      </Button>
    </form>
  );
};