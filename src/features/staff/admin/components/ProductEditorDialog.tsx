import { useEffect, useRef, useState } from 'react';
import type { ProductImageUploadResult, ProductPatch } from '../../../../services/staff/contracts';
import type { MotorbikeModel } from '../../../../types';

export const ProductEditorDialog = ({
  model,
  language,
  onClose,
  onSave,
  onUpload,
  onDeleteImage,
  onMediaChange,
}: {
  model: MotorbikeModel;
  language: 'vi' | 'en';
  onClose: () => void;
  onSave: (patch: ProductPatch) => Promise<void>;
  onUpload: (files: File[]) => Promise<ProductImageUploadResult>;
  onDeleteImage?: (imageId: string) => Promise<void>;
  onMediaChange?: () => void | Promise<void>;
}) => {
  const en = language === 'en';
  const [name, setName] = useState(model.name);
  const [nameEn, setNameEn] = useState(model.nameEn ?? '');
  const [description, setDescription] = useState(model.description);
  const [descriptionEn, setDescriptionEn] = useState(model.descriptionEn ?? '');
  const [price, setPrice] = useState(String(model.basePrice));
  const [specText, setSpecText] = useState(JSON.stringify(model.specs, null, 2));
  const [isActive, setIsActive] = useState(model.isActive);

  const parseSpecObject = (text: string): Record<string, any> | null => {
    try {
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  const parsedSpecs = parseSpecObject(specText);
  const specJsonInvalid = parsedSpecs === null;
  const ergonomics = (parsedSpecs?.ergonomics && typeof parsedSpecs.ergonomics === 'object'
    ? parsedSpecs.ergonomics
    : {}) as Record<string, unknown>;

  const updateErgonomicsField = (key: string, rawValue: string, numeric = false) => {
    const current = parseSpecObject(specText);
    if (!current) return;
    const nextErgo: Record<string, unknown> = {
      ...(current.ergonomics && typeof current.ergonomics === 'object' ? current.ergonomics : {}),
    };
    if (!rawValue.trim()) {
      delete nextErgo[key];
    } else if (numeric) {
      const num = Number(rawValue);
      if (Number.isFinite(num)) nextErgo[key] = num;
    } else {
      nextErgo[key] = rawValue;
    }
    const nextSpecs = { ...current, ergonomics: nextErgo };
    setSpecText(JSON.stringify(nextSpecs, null, 2));
  };
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [galleryItems, setGalleryItems] = useState<Array<{ id?: string; url: string }>>(() =>
    model.imageItems?.length
      ? model.imageItems
      : (model.images?.length ? model.images : model.image ? [model.image] : []).map((url) => ({ url }))
  );
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState('');
  const [imageError, setImageError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => previewUrls.forEach((url) => URL.revokeObjectURL(url)), [previewUrls]);

  const updateSelectedFiles = (input: HTMLInputElement) => {
    const files = Array.from(input.files ?? []);
    setImageError('');
    if (files.length > 6) {
      setSelectedFiles([]);
      setPreviewUrls([]);
      setImageError(en ? 'Select no more than 6 images at a time.' : 'Mỗi lần chỉ chọn tối đa 6 ảnh.');
      input.value = '';
      return;
    }
    if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
      setSelectedFiles([]);
      setPreviewUrls([]);
      setImageError(en ? 'Choose JPEG, PNG, or WebP images.' : 'Chỉ chọn ảnh JPEG, PNG hoặc WebP.');
      input.value = '';
      return;
    }
    if (files.some((file) => file.size > 5 * 1024 * 1024)) {
      setSelectedFiles([]);
      setPreviewUrls([]);
      setImageError(en ? 'Each image must be 5 MB or smaller.' : 'Mỗi ảnh phải có dung lượng tối đa 5 MB.');
      input.value = '';
      return;
    }
    setSelectedFiles(files);
    setPreviewUrls(files.map((file) => URL.createObjectURL(file)));
  };

  const uploadSelectedImages = async () => {
    setImageError('');
    if (!selectedFiles.length) {
      setImageError(en ? 'Select at least one image to upload.' : 'Hãy chọn ít nhất một ảnh để tải lên.');
      return;
    }
    setUploading(true);
    try {
      const result = await onUpload(selectedFiles);
      const uploadedImages = [...result.images]
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .map((image) => ({ id: image.id, url: image.url }));
      setGalleryItems((current) => [...current, ...uploadedImages]);
      setSelectedFiles([]);
      setPreviewUrls([]);
      if (fileInput.current) fileInput.current.value = '';
      await onMediaChange?.();
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : cause && typeof cause === 'object' && 'message' in cause
            ? String(cause.message)
            : en
              ? 'Could not upload these images.'
              : 'Không thể tải ảnh lên.';
      setImageError(message);
    } finally {
      setUploading(false);
    }
  };

  const deleteExistingImage = async (imageId: string) => {
    if (!onDeleteImage || deletingImageId) return;
    if (isActive && galleryItems.length <= 1) {
      setImageError(
        en
          ? 'Active products must keep at least one image. Deactivate the product or upload another image first.'
          : 'Sản phẩm đang mở bán cần ít nhất 1 ảnh. Hãy tắt mở bán hoặc tải thêm ảnh trước khi xóa.'
      );
      return;
    }
    if (typeof window !== 'undefined' && !window.confirm(en ? 'Delete this product image?' : 'Xác nhận xóa ảnh sản phẩm này?')) {
      return;
    }
    setImageError('');
    setDeletingImageId(imageId);
    try {
      await onDeleteImage(imageId);
      setGalleryItems((current) => current.filter((item) => item.id !== imageId));
      await onMediaChange?.();
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : cause && typeof cause === 'object' && 'message' in cause
            ? String(cause.message)
            : en
              ? 'Could not delete this image.'
              : 'Không thể xóa ảnh này.';
      setImageError(message);
    } finally {
      setDeletingImageId('');
    }
  };

  const hasValidPositiveSpec = (value: unknown) => {
    if (typeof value === 'number') return Number.isFinite(value) && value > 0;
    if (Array.isArray(value)) {
      return value.some((entry) =>
        typeof entry === 'number'
          ? Number.isFinite(entry) && entry > 0
          : Boolean(entry && typeof entry === 'object' && Number((entry as { kg?: number; mm?: number }).kg ?? (entry as { mm?: number }).mm) > 0)
      );
    }
    return false;
  };

  const validateForActiveProduct = (specs: Record<string, unknown>, totalImages: number): string | null => {
    if (totalImages <= 0) {
      return en ? 'An active product must have at least one gallery image.' : 'Sản phẩm đang mở bán phải có ít nhất 1 ảnh.';
    }
    const missing: string[] = [];
    for (const key of ['curbWeightKg', 'lengthMm', 'widthMm', 'heightMm', 'wheelbaseMm', 'seatHeightMm', 'groundClearanceMm']) {
      if (!hasValidPositiveSpec(specs[key])) missing.push(key);
    }
    if (model.category !== 'ELECTRIC' && !hasValidPositiveSpec(specs.fuelTankL)) missing.push('fuelTankL');
    for (const key of ['frontTire', 'rearTire']) {
      if (typeof specs[key] !== 'string' || !String(specs[key]).trim()) missing.push(key);
    }
    if (missing.length > 0) {
      return en
        ? `Cannot activate product while required specs are missing: ${missing.join(', ')}.`
        : `Không thể mở bán khi còn thiếu thông số bắt buộc: ${missing.join(', ')}.`;
    }
    return null;
  };

  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-slate-950/55 p-0 sm:place-items-center sm:p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-editor-title"
        onSubmit={async (event) => {
          event.preventDefault();
          setError('');

          const specs = parseSpecObject(specText) as MotorbikeModel['specs'] | null;
          if (!specs) {
            setError(en ? 'Specifications must be a valid JSON object.' : 'Thông số xe phải là một JSON object hợp lệ.');
            return;
          }

          if (!name.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) {
            setError(
              en ? 'Enter a product name and a valid positive price.' : 'Nhập tên sản phẩm và giá hợp lệ lớn hơn 0.'
            );
            return;
          }

          if (isActive) {
            const activeError = validateForActiveProduct(specs as Record<string, unknown>, galleryItems.length + selectedFiles.length);
            if (activeError) {
              setError(activeError);
              return;
            }
          }

          setSaving(true);
          try {
            if (selectedFiles.length > 0) {
              const uploaded = await onUpload(selectedFiles);
              const nextImages = [...galleryItems, ...uploaded.images.map((img) => ({ id: img.id, url: img.url }))];
              setGalleryItems(nextImages);
              setSelectedFiles([]);
              if (fileInput.current) fileInput.current.value = '';
              await onMediaChange?.();
            }
            await onSave({
              name: name.trim(),
              nameEn: nameEn.trim(),
              description: description.trim(),
              descriptionEn: descriptionEn.trim(),
              basePrice: Number(price),
              specs,
              isActive,
            });
          } catch (cause) {
            const message =
              cause instanceof Error
                ? cause.message
                : cause && typeof cause === 'object' && 'message' in cause
                  ? String(cause.message)
                  : en
                    ? 'Could not save product changes.'
                    : 'Không thể lưu thay đổi sản phẩm.';
            setError(message);
          } finally {
            setSaving(false);
          }
        }}
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="product-editor-title" className="text-xl font-bold">
              {en ? 'Edit product listing' : 'Chỉnh sửa thông tin sản phẩm'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {en ? 'Price changes affect future orders only.' : 'Giá mới chỉ áp dụng cho đơn trong tương lai.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            aria-label={en ? 'Close editor' : 'Đóng trình sửa'}
            className="grid size-10 place-items-center rounded-xl hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800"
          >
            ×
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
          >
            {error}
          </p>
        )}

        <section className="mt-5" aria-labelledby="product-gallery-title">
          <h3 id="product-gallery-title" className="text-sm font-semibold">
            {en ? 'Product gallery' : 'Thư viện ảnh sản phẩm'}
          </h3>
          {galleryItems.length ? (
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {galleryItems.map((item, index) => (
                <div key={item.id ?? `${item.url}-${index}`} className="group relative">
                  <img
                    src={item.url}
                    alt={en ? `Product image ${index + 1}` : `Ảnh sản phẩm ${index + 1}`}
                    className="aspect-square w-full rounded-xl border border-slate-200 object-cover dark:border-slate-700"
                  />
                  {onDeleteImage && item.id && (
                    <button
                      type="button"
                      disabled={uploading || Boolean(deletingImageId) || (isActive && galleryItems.length <= 1)}
                      title={
                        isActive && galleryItems.length <= 1
                          ? (en ? 'Active products must keep at least one image.' : 'Sản phẩm đang mở bán cần giữ lại ít nhất 1 ảnh.')
                          : undefined
                      }
                      onClick={() => void deleteExistingImage(item.id!)}
                      aria-label={en ? `Delete image ${index + 1}` : `Xóa ảnh ${index + 1}`}
                      className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-slate-950/75 text-xs font-bold text-white shadow hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {deletingImageId === item.id ? '…' : '×'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">
              {en ? 'No gallery images yet.' : 'Chưa có ảnh thư viện.'}
            </p>
          )}

          <label className="mt-4 block text-sm font-medium">
            {en ? 'Add gallery images' : 'Thêm ảnh vào thư viện'}
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => updateSelectedFiles(event.currentTarget)}
              className="mt-1 block w-full rounded-xl border border-slate-200 p-2 text-sm dark:border-slate-700"
            />
          </label>
          <p className="mt-1 text-xs text-slate-500">
            {en
              ? 'JPEG, PNG, or WebP · up to 6 images per upload · 5 MB each'
              : 'JPEG, PNG hoặc WebP · tối đa 6 ảnh mỗi lần · 5 MB mỗi ảnh'}
          </p>
          {previewUrls.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {previewUrls.map((url, index) => (
                <img
                  key={url}
                  src={url}
                  alt={en ? `Upload preview ${index + 1}` : `Xem trước ảnh tải lên ${index + 1}`}
                  className="aspect-square w-full rounded-xl border border-brand-300 object-cover dark:border-brand-700"
                />
              ))}
            </div>
          )}
          {imageError && (
            <p role="alert" className="mt-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200">
              {imageError}
            </p>
          )}
          <button
            type="button"
            onClick={() => void uploadSelectedImages()}
            disabled={uploading}
            className="mt-3 min-h-10 rounded-xl border border-brand-700 px-4 text-sm font-semibold text-brand-700 disabled:opacity-50 dark:border-brand-400 dark:text-brand-300"
          >
            {uploading
              ? en ? 'Uploading…' : 'Đang tải ảnh…'
              : en
                ? `Upload images${selectedFiles.length ? ` (${selectedFiles.length})` : ''}`
                : `Tải ảnh lên${selectedFiles.length ? ` (${selectedFiles.length})` : ''}`}
          </button>
        </section>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label={en ? 'Vietnamese product name' : 'Tên sản phẩm tiếng Việt'} value={name} onChange={setName} />
          <Field label={en ? 'English product name' : 'Tên sản phẩm tiếng Anh'} value={nameEn} onChange={setNameEn} />
          <Field label={en ? 'Listed price (VND)' : 'Giá niêm yết (VND)'} type="number" value={price} onChange={setPrice} />

          <label className="flex min-h-11 items-center gap-2 self-end text-sm font-medium">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="size-4 accent-brand-700"
            />
            {en ? 'Visible in catalog' : 'Hiển thị trong danh mục'}
          </label>

          <label className="text-sm font-medium">
            {en ? 'Vietnamese description' : 'Mô tả tiếng Việt'}
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <label className="text-sm font-medium">
            {en ? 'English description' : 'Mô tả tiếng Anh'}
            <textarea
              value={descriptionEn}
              onChange={(event) => setDescriptionEn(event.target.value)}
              className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 p-3 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>

          <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 sm:col-span-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {en ? 'Ergonomics & fit measurements (optional)' : 'Thông số công thái học (tùy chọn)'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {en
                ? 'Updates known keys inside specs.ergonomics while preserving all other JSON keys.'
                : 'Tự động cập nhật các khóa đã biết trong specs.ergonomics và giữ nguyên các khóa khác.'}
            </p>
            {specJsonInvalid ? (
              <p role="alert" className="mt-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                {en
                  ? 'Fix invalid JSON below before editing structured fields.'
                  : 'JSON bên dưới đang chưa hợp lệ — hãy sửa JSON trước khi dùng các ô nhập nhanh.'}
              </p>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field
                  label={en ? 'Seat reference height (mm)' : 'Chiều cao yên tham chiếu (mm)'}
                  type="number"
                  value={ergonomics.seatReferenceHeightMm != null ? String(ergonomics.seatReferenceHeightMm) : ''}
                  onChange={(v) => updateErgonomicsField('seatReferenceHeightMm', v, true)}
                />
                <Field
                  label={en ? 'Front seat width (mm)' : 'Độ rộng yên trước (mm)'}
                  type="number"
                  value={ergonomics.frontSeatWidthMm != null ? String(ergonomics.frontSeatWidthMm) : ''}
                  onChange={(v) => updateErgonomicsField('frontSeatWidthMm', v, true)}
                />
                <label className="text-sm font-medium">
                  {en ? 'Measurement source type' : 'Loại nguồn đo'}
                  <select
                    value={typeof ergonomics.measurementSourceType === 'string' ? ergonomics.measurementSourceType : ''}
                    onChange={(event) => updateErgonomicsField('measurementSourceType', event.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="">{en ? '— Not set —' : '— Chưa chọn —'}</option>
                    <option value="MANUFACTURER">{en ? 'Manufacturer specification (MANUFACTURER)' : 'Hãng sản xuất (MANUFACTURER)'}</option>
                    <option value="REVHUB_MEASURED">{en ? 'RevHub showroom measurement (REVHUB_MEASURED)' : 'Đo thực tế tại RevHub (REVHUB_MEASURED)'}</option>
                  </select>
                </label>
                <Field
                  label={en ? 'Measurement checked date' : 'Ngày kiểm tra đo đạc'}
                  type="date"
                  value={typeof ergonomics.measurementCheckedAt === 'string' ? ergonomics.measurementCheckedAt.slice(0, 10) : ''}
                  onChange={(v) => updateErgonomicsField('measurementCheckedAt', v)}
                />
                <Field
                  label={en ? 'Measurement source name' : 'Tên nguồn đo'}
                  value={typeof ergonomics.measurementSourceName === 'string' ? ergonomics.measurementSourceName : ''}
                  onChange={(v) => updateErgonomicsField('measurementSourceName', v)}
                />
                <Field
                  label={en ? 'Measurement method' : 'Phương pháp đo'}
                  value={typeof ergonomics.measurementMethod === 'string' ? ergonomics.measurementMethod : ''}
                  onChange={(v) => updateErgonomicsField('measurementMethod', v)}
                />
                <Field
                  label={en ? 'Measurement source URL' : 'URL nguồn đo'}
                  value={typeof ergonomics.measurementSourceUrl === 'string' ? ergonomics.measurementSourceUrl : ''}
                  onChange={(v) => updateErgonomicsField('measurementSourceUrl', v)}
                />
              </div>
            )}
          </section>

          <details open className="sm:col-span-2">
            <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-200">
              {en ? 'Advanced JSON specifications' : 'Chỉnh sửa JSON thông số nâng cao'}
            </summary>
            <label className="mt-2 block text-sm font-medium">
              {en ? 'Public specifications (JSON)' : 'Thông số công khai (JSON)'}
              <span className="mt-1 block text-xs font-normal text-slate-500">
                {en
                  ? 'Optional fit data belongs under specs.ergonomics. Enter sourced measurements only.'
                  : 'Dữ liệu vừa vặn là tùy chọn, đặt trong specs.ergonomics. Chỉ nhập số đo có nguồn.'}
              </span>
              <textarea
                value={specText}
                onChange={(event) => setSpecText(event.target.value)}
                spellCheck={false}
                className="mt-1 min-h-40 w-full rounded-xl border border-slate-200 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </details>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-semibold dark:border-slate-700"
          >
            {en ? 'Cancel' : 'Hủy'}
          </button>
          <button
            disabled={saving || uploading}
            className="min-h-11 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {saving ? (en ? 'Saving…' : 'Đang lưu…') : en ? 'Save product' : 'Lưu sản phẩm'}
          </button>
        </div>
      </form>
    </div>
  );
};

const Field = ({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) => (
  <label className="text-sm font-medium">
    {label}
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 dark:border-slate-700 dark:bg-slate-950"
    />
  </label>
);
