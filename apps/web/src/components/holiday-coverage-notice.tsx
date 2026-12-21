'use client';

import { Badge } from './ui';

export type Coverage = { countryCode: string; source: string; note: string | null };

/**
 * Surfaces where each country's holiday data came from. Nager.Date does not
 * cover India or most of the Gulf, and a lead who cannot see that will trust
 * dates that were never checked.
 */
export function HolidayCoverageNotice({ coverage }: { coverage: Coverage[] }) {
  const needsAttention = coverage.filter((c) => c.source !== 'nager');
  if (needsAttention.length === 0) return null;

  return (
    <div className="rounded-[10px] border border-flag-line bg-flag-soft px-5 py-4">
      <p className="text-[13px] font-semibold text-flag">
        Holiday data needs checking for {needsAttention.length}{' '}
        {needsAttention.length === 1 ? 'country' : 'countries'}
      </p>
      <ul className="mt-2.5 space-y-1.5">
        {needsAttention.map((c) => (
          <li key={c.countryCode} className="flex items-start gap-2 text-[13px] text-ink">
            <span className="mt-px">
              <Badge tone={c.source === 'none' ? 'danger' : 'flag'}>{c.countryCode}</Badge>
            </span>
            <span className="text-ink-muted">{c.note}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] text-flag">
        Add the missing dates on the Holidays page, then generate again.
      </p>
    </div>
  );
}
