'use client';

export type Coverage = { countryCode: string; source: string; note: string | null };

/**
 * Surfaces where each country's holiday data came from. Nager.Date does not
 * cover India or most of the Gulf, and a lead who cannot see that will trust
 * dates nobody checked.
 *
 * Countries are grouped by the note they share. Printing one identical
 * paragraph per country turned the same sentence into a wall three times over
 * and pushed the rota itself below the fold, which is the opposite of a
 * warning: it gets scrolled past.
 */
export function HolidayCoverageNotice({ coverage }: { coverage: Coverage[] }) {
  const needsAttention = coverage.filter((c) => c.source !== 'nager');
  if (needsAttention.length === 0) return null;

  const grouped = new Map<string, string[]>();
  for (const c of needsAttention) {
    const note = c.note ?? 'No holiday data was found for this country.';
    grouped.set(note, [...(grouped.get(note) ?? []), c.countryCode]);
  }

  const missingEntirely = needsAttention.some((c) => c.source === 'none');

  return (
    <div
      className={`border-l-2 bg-surface py-3 pr-4 pl-3.5 ${
        missingEntirely ? 'border-danger' : 'border-holiday'
      }`}
    >
      <p className={`col-head ${missingEntirely ? 'text-danger' : 'text-holiday'}`}>
        Holiday data to check
      </p>

      <ul className="mt-2 space-y-1.5">
        {[...grouped].map(([note, codes]) => (
          <li key={note} className="text-[12.5px] leading-relaxed text-ink-muted">
            <span className="tabular font-medium text-ink">{codes.join(', ')}</span> {note}
          </li>
        ))}
      </ul>

      <p className="mt-2 text-[12px] text-ink-faint">
        Add the missing dates on the Holidays page, then generate again.
      </p>
    </div>
  );
}
