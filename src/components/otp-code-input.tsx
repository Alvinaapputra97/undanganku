"use client";

import { useRef } from "react";
import { Input } from "@/components/ui/input";

const CODE_LENGTH = 6;

export default function OtpCodeInput({
  idPrefix,
  value,
  onChange,
}: {
  idPrefix: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function distributeDigits(index: number, input: string) {
    const digits = input.replace(/\D/g, "").slice(0, CODE_LENGTH - index);
    if (!digits) return;

    const next = Array.from({ length: CODE_LENGTH }, (_, position) => value[position] ?? "");
    for (const [offset, digit] of Array.from(digits).entries()) {
      next[index + offset] = digit;
    }
    onChange(next.join(""));
    inputRefs.current[Math.min(index + digits.length, CODE_LENGTH - 1)]?.focus();
  }

  return (
    <div role="group" aria-label="Kode OTP 6 digit" className="mt-1.5 flex gap-2">
      {Array.from({ length: CODE_LENGTH }, (_, index) => (
        <Input
          key={`${idPrefix}-${index}`}
          ref={(element) => { inputRefs.current[index] = element; }}
          id={`${idPrefix}-${index + 1}`}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          maxLength={index === 0 ? CODE_LENGTH : 1}
          required
          aria-label={`Digit ${index + 1} dari ${CODE_LENGTH}`}
          value={value[index] ?? ""}
          onChange={(event) => {
            const input = event.currentTarget.value;
            if (!input) {
              const next = Array.from({ length: CODE_LENGTH }, (_, position) =>
                position === index ? "" : value[position] ?? "",
              );
              onChange(next.join(""));
              return;
            }
            distributeDigits(index, input);
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
            if (!pasted) return;
            event.preventDefault();
            distributeDigits(index, pasted);
          }}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && !value[index] && index > 0) {
              inputRefs.current[index - 1]?.focus();
            } else if (event.key === "ArrowLeft" && index > 0) {
              inputRefs.current[index - 1]?.focus();
            } else if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
              inputRefs.current[index + 1]?.focus();
            }
          }}
          className="h-12 w-10 rounded-xl border-[#ded4c2] px-0 text-center text-lg font-semibold sm:w-12"
        />
      ))}
    </div>
  );
}
