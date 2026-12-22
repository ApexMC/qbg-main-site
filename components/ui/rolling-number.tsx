const DIGITS = "0123456789";

/** Digits that roll to their new value when the page updates in place. */
export function RollingNumber({ value }: { value: string }) {
  const characters = [...value];
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex select-none tabular-nums">
        {characters.map((character, index) => {
          // Counted from the right, so each digit keeps its column when the number gets longer.
          const place = characters.length - index;
          if (!DIGITS.includes(character)) return <span key={`${place}-symbol`}>{character}</span>;
          return (
            <span key={place} className="h-[1lh] overflow-hidden">
              <span
                className="flex flex-col transition-transform duration-250 ease-out"
                style={{ transform: `translateY(-${character}lh)` }}
              >
                {[...DIGITS].map((digit) => <span key={digit}>{digit}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </>
  );
}
