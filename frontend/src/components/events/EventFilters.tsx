import { useState, type FormEvent } from 'react';
import type { EventSearchFilters } from '../../types/event';
import { formatCurrencyCents, rupeesToCents } from '../../utils/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export interface EventFiltersProps {
  activeFilters: EventSearchFilters;
  loading: boolean;
  onSearch: (filters: EventSearchFilters) => void;
  onClear: () => void;
}

const QUICK_CATEGORIES = ['Conference', 'Concert', 'Workshop', 'Sports', 'Comedy'];

export function EventFilters({
  activeFilters,
  loading,
  onSearch,
  onClear,
}: EventFiltersProps) {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minPriceRupees, setMinPriceRupees] = useState('');
  const [maxPriceRupees, setMaxPriceRupees] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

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
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
          Search &amp; Filter Events
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_CATEGORIES.map((quickCategory) => (
            <button
              key={quickCategory}
              type="button"
              onClick={() => {
                setCategory(quickCategory);
                setValidationError(null);
                onSearch({ ...activeFilters, category: quickCategory });
              }}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                category.toLowerCase() === quickCategory.toLowerCase()
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
              }`}
            >
              #{quickCategory}
            </button>
          ))}
        </div>
      </div>

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search by name"
            type="text"
            placeholder="e.g. AI Summit"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Venue"
            type="text"
            placeholder="e.g. Delhi, Mumbai"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
          />
          <Input
            label="Category"
            type="text"
            placeholder="e.g. Conference"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="Min price (INR)"
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={minPriceRupees}
              onChange={(e) => setMinPriceRupees(e.target.value)}
            />
            <Input
              label="Max price (INR)"
              type="text"
              inputMode="decimal"
              placeholder="5000"
              value={maxPriceRupees}
              onChange={(e) => setMaxPriceRupees(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid flex-1 gap-4 sm:grid-cols-2 lg:max-w-md">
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

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" onClick={handleClear}>
              Clear Filters
            </Button>
            <Button type="submit" isLoading={loading}>
              Apply Filters
            </Button>
          </div>
        </div>

        {validationError && (
          <p role="alert" className="text-xs font-medium text-rose-600">
            {validationError}
          </p>
        )}
      </form>

      {activeBadges.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs font-semibold text-slate-500">Active filters:</span>
          {activeBadges.map((badge) => (
            <span
              key={badge}
              className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
            >
              {badge}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
