"use client";

import { useEffect } from "react";
import { RotateCw } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";

/** Shown when a page breaks or the database can't be reached. "Try again" loads the same page once more. */
export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] flex-1 flex-col items-center justify-center px-5 py-10 text-center">
      <title>Something went wrong · Pilott</title>
      <LogoMark size="lg" className="animate-fade-in" />
      <h1 className="mt-8 text-[2.2rem] animate-fade-up">That didn&apos;t load</h1>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-secondary animate-fade-up stagger-1">Something went wrong on our side, not yours. Try again in a moment.</p>
      <div className="mt-9 flex w-full max-w-xs flex-col gap-2 animate-fade-up stagger-2">
        <Button variant="gradient" size="xl" onClick={() => retry()}>
          <RotateCw /> Try again
        </Button>
        <ButtonLink href="/" variant="ghost">
          Back to home
        </ButtonLink>
      </div>
      {error.digest ? <p className="mt-6 text-[12px] text-ink-muted">If it keeps happening, tell your branch this code: {error.digest}</p> : null}
    </div>
  );
}
