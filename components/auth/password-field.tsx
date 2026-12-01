"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type InputHTMLAttributes } from "react";

import Input from "@/components/ui/input";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
  id: string;
  label: string;
};

/** Input password dengan label tampak dan tombol tampil/sembunyikan. */
export default function PasswordField({ id, label, ...props }: Props) {
  const [terlihat, setTerlihat] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-green">
        {label}
      </label>
      <div className="relative">
        <Input id={id} type={terlihat ? "text" : "password"} className="pr-14" {...props} />
        <button
          type="button"
          aria-label="Tampilkan password"
          aria-pressed={terlihat}
          aria-controls={id}
          onClick={() => setTerlihat((v) => !v)}
          className="absolute inset-y-1 right-1.5 inline-flex w-10 items-center justify-center rounded-lg text-green hover:bg-green/5 focus-visible:outline-2"
        >
          {terlihat ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
        </button>
      </div>
    </div>
  );
}
