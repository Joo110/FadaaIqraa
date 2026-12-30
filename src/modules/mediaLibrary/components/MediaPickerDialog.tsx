import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Dialog, DialogBody, EmptyState, ErrorState, FilterSelect, Pagination, SearchInput, Spinner } from '@/shared/ui';

import { useMediaList } from '../hooks/useMediaLibrary';
import { isMediaKind, MEDIA_KINDS } from '../types/media.types';
import type { MediaAsset, MediaKind, MediaType } from '../types/media.types';
import { MediaTile, MediaTileList, PICKER_TILE_SIZES } from './MediaTile';

const PAGE_SIZE = 20;

export interface MediaPickerDialogProps {
  open: boolean;
  /** The kind the field asks for; the list starts with it and can be widened to every image. */
  kind: MediaKind;
  /** Pictures unless the field takes audio or video files. */
  type?: MediaType;
  onClose: () => void;
  onSelect: (asset: MediaAsset) => void;
}

/** Choose an image that is already in the library instead of uploading it again. */
export function MediaPickerDialog({ open, kind, type = 'Image', onClose, onSelect }: MediaPickerDialogProps) {
  const { t } = useTranslation(['admin', 'common']);
  const [search, setSearch] = useState('');
  const [chosenKind, setChosenKind] = useState<string>(kind === 'General' ? '' : kind);
  const [page, setPage] = useState(1);
  const pictures = type === 'Image';
  const images = useMediaList(
    { search: search || undefined, kind: pictures && isMediaKind(chosenKind) ? chosenKind : undefined, type: pictures ? undefined : type, page, pageSize: PAGE_SIZE },
    open,
  );

  return (
    <Dialog open={open} onClose={onClose} title={pictures ? t('media.picker.title') : t('media.picker.fileTitle')} size="xl">
      <DialogBody className="flex flex-col gap-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <SearchInput
            value={search}
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            label={t('media.searchLabel')}
            className="sm:max-w-sm"
          />
          {pictures ? (
            <FilterSelect
              label={t('media.kind')}
              value={chosenKind}
              onValueChange={(value) => {
                setChosenKind(value);
                setPage(1);
              }}
              allLabel={t('common:fields.all')}
              options={MEDIA_KINDS.map((value) => ({ value, label: t(`media.kinds.${value}`) }))}
            />
          ) : null}
        </div>

        {images.isError ? (
          <ErrorState error={images.error} onRetry={() => void images.refetch()} />
        ) : images.isPending ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : images.data.items.length === 0 ? (
          <EmptyState title={search || (pictures && chosenKind) ? t('common:state.emptyFiltered') : pictures ? t('media.empty') : t('media.emptyFiles')} />
        ) : (
          <>
            <MediaTileList label={t('nav.media')}>
              {images.data.items.map((asset) => (
                <MediaTile key={asset.id} asset={asset} onOpen={onSelect} actionLabel={t('media.picker.select')} sizes={PICKER_TILE_SIZES} />
              ))}
            </MediaTileList>
            <Pagination page={images.data.page} totalPages={images.data.totalPages} totalCount={images.data.totalCount} onPageChange={setPage} />
          </>
        )}
      </DialogBody>
    </Dialog>
  );
}
