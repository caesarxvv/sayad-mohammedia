import type { FishSpecies, Lang } from '../types';
import { fishName } from '../i18n.js';
import { FEATURED_FILTER_FISH, getFishMedia } from '../utils/fishMedia';

type Props = {
  lang: Lang;
  fishList: FishSpecies[];
  activeFishId: string | null;
  onSelectFish: (id: string | null) => void;
};

export default function FishFilterBar({ lang, fishList, activeFishId, onSelectFish }: Props) {
  const items = FEATURED_FILTER_FISH
    .map((id) => fishList.find((f) => f.id === id))
    .filter((f): f is FishSpecies => Boolean(f));

  if (!items.length) return null;

  return (
    <div className="fish-filter-bar" role="toolbar" aria-label={lang === 'ar' ? 'تصفية حسب السمك' : lang === 'fr' ? 'Filtrer par espèce' : 'Filter by fish'}>
      {items.map((fish) => {
        const media = getFishMedia(fish);
        const active = activeFishId === fish.id;
        const shortLabel = fishName(fish, lang).split('/')[0].split(' ')[0];
        return (
          <button
            key={fish.id}
            type="button"
            className={`fish-filter-pill${active ? ' active' : ''}`}
            aria-pressed={active}
            onClick={() => onSelectFish(active ? null : fish.id)}
            title={fishName(fish, lang)}
          >
            <span className="fish-filter-avatar">
              <img src={media.src} alt="" loading="lazy" decoding="async" />
            </span>
            <span className="fish-filter-name">{shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
