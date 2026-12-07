import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { DirectoryPerson } from "../personDirectory.js";
import { formatDisplayName } from "../i18n.js";

interface SearchablePersonSelectProps {
  id: string;
  value: string;
  people: DirectoryPerson[];
  placeholder: string;
  noResultsMessage: string;
  disabled?: boolean;
  onChange: (personId: string) => void;
}

const getPersonDisplayName = (person: DirectoryPerson, language: string) =>
  person.name
    ? `${formatDisplayName(person.name, language)} (#${person.id})`
    : `#${person.id}`;

export default function SearchablePersonSelect({
  id,
  value,
  people,
  placeholder,
  noResultsMessage,
  disabled = false,
  onChange,
}: SearchablePersonSelectProps) {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const sortedPeople = useMemo(
    () =>
      [...people].sort(
        (firstPerson, secondPerson) => Number(firstPerson.id) - Number(secondPerson.id),
      ),
    [people],
  );
  const filteredPeople = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return sortedPeople;
    return sortedPeople.filter(
      (person) =>
        person.name.toLocaleLowerCase().includes(normalizedQuery) ||
        formatDisplayName(person.name, i18n.language)
          .toLocaleLowerCase()
          .includes(normalizedQuery) ||
        person.id.toLocaleLowerCase().includes(normalizedQuery),
    );
  }, [i18n.language, query, sortedPeople]);
  const selectedPerson = sortedPeople.find((person) => person.id === value);
  const inputValue = isOpen
    ? query
    : selectedPerson
      ? getPersonDisplayName(selectedPerson, i18n.language)
      : "";

  const selectPerson = (person: DirectoryPerson) => {
    onChange(person.id);
    setQuery("");
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        dir="auto"
        role="combobox"
        aria-autocomplete="list"
        aria-controls={`${id}-options`}
        aria-activedescendant={
          isOpen && filteredPeople[activeIndex]
            ? `${id}-option-${activeIndex}`
            : undefined
        }
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-required="true"
        autoComplete="off"
        disabled={disabled}
        value={inputValue}
        onFocus={() => {
          setQuery("");
          setActiveIndex(0);
          setIsOpen(true);
        }}
        onBlur={() => {
          window.setTimeout(() => setIsOpen(false), 100);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
          setIsOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setIsOpen(false);
          if (event.key === "ArrowDown" && isOpen && filteredPeople.length) {
            event.preventDefault();
            setActiveIndex((index) => Math.min(index + 1, filteredPeople.length - 1));
          }
          if (event.key === "ArrowUp" && isOpen && filteredPeople.length) {
            event.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          }
          if (event.key === "Enter" && isOpen) {
            event.preventDefault();
            if (filteredPeople[activeIndex]) {
              selectPerson(filteredPeople[activeIndex]);
            }
          }
        }}
        placeholder={placeholder}
        className="ui-control bg-surface text-start disabled:cursor-not-allowed disabled:opacity-60"
      />
      {isOpen && !disabled && (
        <ul
          id={`${id}-options`}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-outline-variant bg-white py-1 shadow-md"
        >
          {filteredPeople.length ? (
            filteredPeople.map((person, index) => (
              <li key={person.id} role="presentation">
                <button
                  id={`${id}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={person.id === value}
                  dir="auto"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectPerson(person)}
                  className={`min-h-10 w-full px-3.5 py-2 text-start text-sm text-on-surface transition-colors hover:bg-primary/5 focus:bg-primary/5 focus:outline-none ${
                    index === activeIndex ? "bg-primary/5" : ""
                  }`}
                >
                  {getPersonDisplayName(person, i18n.language)}
                </button>
              </li>
            ))
          ) : (
            <li className="px-3.5 py-2 text-sm text-secondary" role="status">
              {noResultsMessage}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
