import { useEffect, useId, useState } from "react";
import { Search } from "lucide-react";

export default function SearchableCoinSelect({
  options,
  value,
  onChange,
  label = "Search coin",
}) {
  const generatedId = useId().replace(/:/g, "");
  const inputId = `${generatedId}-input`;
  const listId = `${generatedId}-list`;
  const selectedOption = options.find((option) => option.id === value);
  const [query, setQuery] = useState(selectedOption?.label ?? "");
  const [expanded, setExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredOptions = options.filter(
    (option) =>
      !normalizedQuery ||
      option.label.toLocaleLowerCase().includes(normalizedQuery) ||
      option.id.toLocaleLowerCase().includes(normalizedQuery),
  );

  useEffect(() => {
    if (!expanded) {
      setQuery(selectedOption?.label ?? "");
    }
  }, [expanded, selectedOption?.id, selectedOption?.label]);

  function chooseOption(option) {
    setQuery(option.label);
    setExpanded(false);
    setActiveIndex(0);
    onChange(option.id);
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setExpanded(true);
      setActiveIndex((index) =>
        Math.min(index + 1, Math.max(filteredOptions.length - 1, 0)),
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setExpanded(true);
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Home" && expanded) {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End" && expanded) {
      event.preventDefault();
      setActiveIndex(Math.max(filteredOptions.length - 1, 0));
    } else if (
      event.key === "Enter" &&
      expanded &&
      filteredOptions[activeIndex]
    ) {
      event.preventDefault();
      chooseOption(filteredOptions[activeIndex]);
    } else if (event.key === "Escape") {
      setExpanded(false);
    }
  }

  const activeOptionId =
    expanded && filteredOptions[activeIndex]
      ? `${listId}-option-${activeIndex}`
      : undefined;

  return (
    <div className="searchable-coin-select">
      <label htmlFor={inputId}>{label}</label>
      <div className="searchable-coin-input-wrap">
        <Search aria-hidden="true" size={15} />
        <input
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          aria-controls={expanded ? listId : undefined}
          aria-expanded={expanded}
          aria-haspopup="listbox"
          autoComplete="off"
          id={inputId}
          onBlur={() => setExpanded(false)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
            setExpanded(true);
          }}
          onFocus={() => setExpanded(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search by coin name or ID"
          role="combobox"
          type="text"
          value={query}
        />
      </div>
      {expanded && (
        <div className="searchable-coin-options" id={listId} role="listbox">
          {filteredOptions.length ? (
            filteredOptions.map((option, index) => (
              <div
                aria-selected={option.id === value}
                className={
                  index === activeIndex
                    ? "searchable-coin-option is-active"
                    : "searchable-coin-option"
                }
                id={`${listId}-option-${index}`}
                key={option.id}
                onClick={() => chooseOption(option)}
                onPointerDown={(event) => event.preventDefault()}
                role="option"
              >
                <span>{option.label}</span>
                <small>{option.id}</small>
              </div>
            ))
          ) : (
            <p className="searchable-coin-no-results">No matching coins.</p>
          )}
        </div>
      )}
    </div>
  );
}
