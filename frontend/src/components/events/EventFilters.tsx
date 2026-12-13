import { useId, useMemo, useState, type FormEvent } from 'react';
import type { EventSearchFilters } from '../../types/event';
import { formatCurrencyCents, rupeesToCents } from '../../utils/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export interface EventFiltersProps {
  activeFilters: EventSearchFilters;
  availableCategories?: string[];
  loading: boolean;
  onSearch: (filters: EventSearchFilters) => void;
  onClear: () => void;
}

const DEFAULT_CATEGORIES = [
  'Conference',
  'Concert',
  'Workshop',
  'Sports',
  'Comedy',
  'Theatre',
];

export function EventFilters({
  activeFilters,
  availableCategories = [],
  loading,
  onSearch,
  onClear,
}: EventFiltersProps) {
  const categorySelectId = useId();
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPriceRupees, setMinPriceRupees] = useState('');
  const [maxPriceRupees, setMaxPriceRupees] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const categoryOptions = useMemo(() => {
    const merged = new Map<string, string>();
    for (const item of [...DEFAULT_CATEGORIES, ...availableCategories]) {
      const trimmed = item.trim();
      if (trimmed && !merged.has(trimmed.toLowerCase())) {
        merged.set(trimmed.toLowerCase(), trimmed);
      }
    }
    return Array.from(merged.values());
  }, [availableCategories]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    let minPriceCents: number | undefined;
    if (minPriceRupees.trim() !== '') {
      const parsed = rupeesToCents(minPriceRupees);
      if (parsed === null) {
        setValidationError('Minimum price must be a valid non-negative INR amount');
        return;
      }
      minPriceCents = parsed;
    }

    let maxPriceCents: number | undefined;
    if (maxPriceRupees.trim() !== '') {
      const parsed = rupeesToCents(maxPriceRupees);
      if (parsed === null) {
        setValidationError('Maximum price must be a valid non-negative INR amount');
        return;
      }
      maxPriceCents = parsed;
    }

    if (
      minPriceCents !== undefined &&
      maxPriceCents !== undefined &&
      minPriceCents > maxPriceCents
    ) {
      setValidationError('Minimum price cannot exceed maximum price');
      return;
    }

    if (startDate && endDate && startDate > endDate) {
      setValidationError('Start date cannot be after end date');
      return;
    }

    const nextFilters: EventSearchFilters = {};
    if (name.trim()) nextFilters.name = name.trim();
    if (venue.trim()) nextFilters.venue = venue.trim();
    if (category.trim()) nextFilters.category = category.trim();
    if (startDate) nextFilters.startDate = startDate;
    if (endDate) nextFilters.endDate = endDate;
    if (minPriceCents !== undefined) nextFilters.minPriceCents = minPriceCents;
    if (maxPriceCents !== undefined) nextFilters.maxPriceCents = maxPriceCents;

    onSearch(nextFilters);
  };

  const handleClear = () => {
    setName('');
    setVenue('');
    setCategory('');
    setStartDate('');
    setEndDate('');
    setMinPriceRupees('');
    setMaxPriceRupees('');
    setValidationError(null);
    onClear();
  };

  const activeBadges: string[] = [];
  if (activeFilters.name) activeBadges.push(`Name: ${activeFilters.name}`);
  if (activeFilters.venue) activeBadges.push(`Venue: ${activeFilters.venue}`);
  if (activeFilters.category) activeBadges.push(`Category: ${activeFilters.category}`);
  if (activeFilters.startDate) activeBadges.push(`From: ${activeFilters.startDate}`);
  if (activeFilters.endDate) activeBadges.push(`To: ${activeFilters.endDate}`);
  if (activeFilters.minPriceCents !== undefined) {
    activeBadges.push(`Min Price: ${formatCurrencyCents(activeFilters.minPriceCents)}`);
  }
  if (activeFilters.maxPriceCents !== undefined) {
    activeBadges.push(`Max Price: ${formatCurrencyCents(activeFilters.maxPriceCents)}`);
  }

  return (
    <section
      aria-label="Event Search Filters"
      className="surface-panel rounded-2xl p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Search &amp; Filter Events
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCategory('');
              setValidationError(null);
              const { category: _removedCategory, ...remaining } = activeFilters;
              if (Object.keys(remaining).length > 0) {
                onSearch(remaining);
              } else {
                onClear();
              }
            }}
            className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-bold transition-all ${
              category === '' && !activeFilters.category
                ? 'border-stroke bg-accent-primary text-ink-primary shadow-brutal-xs'
                : 'border-stroke bg-surface text-ink-primary hover:bg-accent-butter'
            }`}
          >
            All
          </button>
          {categoryOptions.map((quickCategory) => (
            <button
              key={quickCategory}
              type="button"
              onClick={() => {
                setCategory(quickCategory);
                setValidationError(null);
                onSearch({ ...activeFilters, category: quickCategory });
              }}
              className={`min-h-[32px] rounded-full border px-3 py-1 text-xs font-bold transition-all ${
                category.toLowerCase() === quickCategory.toLowerCase()
                  ? 'border-stroke bg-accent-primary text-ink-primary shadow-brutal-xs'
                  : 'border-stroke bg-surface text-ink-primary hover:bg-accent-butter'
              }`}
            >
              #{quickCategory}
            </button>
          ))}
        </div>
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <Input
            label="Search by name"
            type="text"
            shape="pill"
            placeholder="e.g. AI Summit"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Venue"
            type="text"
            shape="pill"
            placeholder="e.g. Delhi, Mumbai"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
          />
          <div className="w-full">
            <label
              htmlFor={categorySelectId}
              className="mb-1.5 block text-sm font-semibold text-ink-primary"
            >
              Category
            </label>
            <div className="relative">
              <select
                id={categorySelectId}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[44px] w-full appearance-none rounded-full border border-stroke bg-surface px-5 py-2.5 pr-10 text-base text-ink-primary transition-colors focus:border-ink-primary focus:outline-none focus:ring-2 focus:ring-accent-primary/65 sm:text-sm"
              >
                <option value="">All categories</option>
                {categoryOptions.map((optionCategory) => (
                  <option key={optionCategory} value={optionCategory}>
                    {`${optionCategory} events`}
                  </option>
                ))}
              </select>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-xs font-bold text-ink-secondary"
              >
                ▾
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
            <Input
              label="Min price (INR)"
              type="text"
              shape="pill"
              inputMode="decimal"
              placeholder="0"
              value={minPriceRupees}
              onChange={(e) => setMinPriceRupees(e.target.value)}
            />
            <Input
              label="Max price (INR)"
              type="text"
              shape="pill"
              inputMode="decimal"
              placeholder="5000"
              value={maxPriceRupees}
              onChange={(e) => setMaxPriceRupees(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3.5 sm:grid-cols-2 lg:max-w-md">
            <Input
              label="Start date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="End date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              type="button"
              variant="secondary"
              onClick={handleClear}
              className="w-full sm:w-auto"
            >
              Clear Filters
            </Button>
            <Button
              type="submit"
              isLoading={loading}
              className="w-full sm:w-auto"
            >
              Apply Filters
            </Button>
          </div>
        </div>

        {validationError && (
          <p role="alert" className="text-xs font-semibold text-status-error">
            {validationError}
          </p>
        )}
      </form>

      {activeBadges.length > 0 && (
        <div className="divider-dashed mt-4 flex flex-wrap items-center gap-2 pt-3">
          <span className="text-xs font-bold text-ink-secondary">Active filters:</span>
          {activeBadges.map((badge) => (
            <span
              key={badge}
              className="rounded border border-stroke bg-accent-primary px-2.5 py-0.5 text-xs font-semibold text-ink-primary"
            >
              {badge}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
