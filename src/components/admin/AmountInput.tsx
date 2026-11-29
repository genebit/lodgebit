"use client";

// Responsive contract: a TextInput at the width the parent gives it (full width in the form
// grids), with a "₱" prefix. Same at every width.
// Behaviour: digits only, with thousands separators added as you type ("1000" reads "1,000")
// and at most two decimal places; the caret stays where you were typing. On blur a value is
// padded to two decimals ("1,000.00"). Phones get the decimal keypad (inputMode="decimal").
// Emits a number, or null when empty.

import { useLayoutEffect, useRef, useState } from "react";
import { TextInput } from "@astryxdesign/core/TextInput";

interface AmountInputProps {
  label: string;
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  isRequired?: boolean;
  status?: { type: "error" | "warning" | "success"; message?: string };
  description?: string;
  width?: string | number;
}

const MAX_DECIMALS = 2;

/** Keeps digits and the first ".", trims leading zeros, caps decimals, adds commas. */
export function formatAmountTyping(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  if (cleaned === "") return "";
  const dot = cleaned.indexOf(".");
  const intRaw = dot === -1 ? cleaned : cleaned.slice(0, dot);
  const decRaw = dot === -1 ? null : cleaned.slice(dot + 1).replace(/\./g, "").slice(0, MAX_DECIMALS);
  const intPart = (intRaw.replace(/^0+(?=\d)/, "") || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decRaw === null ? intPart : `${intPart}.${decRaw}`;
}

/** A committed amount: commas and exactly two decimals ("1,000.00"). */
export function formatAmountFixed(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "";
  return value.toLocaleString("en-PH", { minimumFractionDigits: MAX_DECIMALS, maximumFractionDigits: MAX_DECIMALS });
}

export function parseAmount(text: string): number | null {
  const digits = text.replace(/,/g, "");
  if (digits === "" || digits === ".") return null;
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

/** How many digits or dots come before `index` in `text`. */
function significantBefore(text: string, index: number): number {
  return text.slice(0, index).replace(/[^\d.]/g, "").length;
}

/** The index in `text` just after its `count`-th digit or dot. */
function indexAfterSignificant(text: string, count: number): number {
  if (count === 0) return 0;
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (/[\d.]/.test(text[i]) && ++seen === count) return i + 1;
  }
  return text.length;
}

export default function AmountInput({
  label,
  value,
  onChange,
  isRequired,
  status,
  description,
  width = "100%",
}: AmountInputProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(() => formatAmountFixed(value));
  const [isFocused, setIsFocused] = useState(false);
  const [caret, setCaret] = useState<number | null>(null);
  const [syncedValue, setSyncedValue] = useState(value);

  // The value changed from outside (an OCR scan, a past-guest fill, a reset): show it, unless
  // the user is typing, in which case the text already is the value.
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (!isFocused && parseAmount(text) !== (value ?? null)) setText(formatAmountFixed(value));
  }

  // Put the caret back after re-formatting moved the commas around it.
  useLayoutEffect(() => {
    if (caret === null) return;
    const input = wrapperRef.current?.querySelector("input");
    if (input && document.activeElement === input) input.setSelectionRange(caret, caret);
  }, [caret, text]);

  function handleChange(next: string) {
    const input = wrapperRef.current?.querySelector("input");
    const typedCaret = input?.selectionStart ?? next.length;
    const formatted = formatAmountTyping(next);
    setText(formatted);
    setCaret(indexAfterSignificant(formatted, significantBefore(next, typedCaret)));
    const parsed = parseAmount(formatted);
    setSyncedValue(parsed);
    onChange(parsed);
  }

  return (
    <div ref={wrapperRef}>
      <TextInput
        label={label}
        isRequired={isRequired}
        description={description}
        status={status}
        width={width}
        inputMode="decimal"
        autoComplete="off"
        startIcon={<span className="text-muted-foreground">₱</span>}
        placeholder="0.00"
        value={text}
        onChange={handleChange}
        onFocus={() => setIsFocused(true)}
        onBlur={() => {
          setIsFocused(false);
          setCaret(null);
          setText(formatAmountFixed(parseAmount(text)));
        }}
      />
    </div>
  );
}
