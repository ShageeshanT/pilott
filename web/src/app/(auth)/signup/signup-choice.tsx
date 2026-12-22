"use client";

import * as React from "react";
import { Mail } from "lucide-react";
import { OrDivider } from "@/components/auth/google-mark";
import { Button } from "@/components/ui/button";

/** Google first, with the email form one click away in the same place. */
export function SignUpChoice({ google, children }: { google: React.ReactNode; children: React.ReactNode }) {
  const [byEmail, setByEmail] = React.useState(false);
  if (byEmail) return children;
  return (
    <div className="mt-5 short:mt-3.5">
      {google}
      <OrDivider label="or" />
      <Button type="button" variant="outline" size="xl" className="w-full gap-3 light:bg-surface" onClick={() => setByEmail(true)}>
        <Mail /> Sign up with email
      </Button>
      <p className="mt-4 text-balance text-center text-[12.5px] text-ink-muted">Use your IEEE email and we find your membership for you.</p>
    </div>
  );
}
