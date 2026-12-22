"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, Loader2 } from "lucide-react";
import { removeAvatar, uploadAvatar } from "@/actions/profile";
import { Avatar, type AvatarUser } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { safely } from "@/lib/safely";
import { cn } from "@/lib/utils";

const SIZE = 320;

/** Centre-crops any photo to a square and shrinks it to 320px before it leaves the browser. */
async function toSquareImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That file isn't an image we can read."));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    const encode = (type: string, quality: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
    const webp = await encode("image/webp", 0.88);
    if (webp && webp.type === "image/webp") return webp;
    const jpeg = await encode("image/jpeg", 0.9);
    if (!jpeg) throw new Error("Couldn't process that photo.");
    return jpeg;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AvatarUpload({ user, size = "2xl", className }: { user: AvatarUser; size?: "lg" | "xl" | "2xl"; className?: string }) {
  const router = useRouter();
  const input = React.useRef<HTMLInputElement>(null);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const shown = { ...user, avatarUrl: preview ?? user.avatarUrl };

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file.");
      return;
    }
    let blob: Blob;
    try {
      blob = await toSquareImage(file);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't read that photo.");
      return;
    }
    const local = URL.createObjectURL(blob);
    setPreview(local);
    start(async () => {
      const fd = new FormData();
      fd.set("avatar", new File([blob], blob.type === "image/webp" ? "avatar.webp" : "avatar.jpg", { type: blob.type }));
      const res = await safely(() => uploadAvatar(fd));
      if (res?.ok) {
        toast.success(res.message ?? "Photo updated.");
        router.refresh();
      } else {
        setPreview(null);
        toast.error(res?.error ?? "Upload failed.");
      }
    });
  }

  function onRemove() {
    start(async () => {
      const res = await safely(() => removeAvatar());
      if (res?.ok) {
        setPreview(null);
        toast.success(res.message ?? "Photo removed.");
        router.refresh();
      } else toast.error(res?.error ?? "Couldn't remove the photo.");
    });
  }

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={pending}
        className="group relative rounded-full focus-visible:outline-none"
        aria-label={shown.avatarUrl ? "Change photo" : "Add a photo"}
      >
        <Avatar user={shown} size={size} />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-scrim/60 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          {pending ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
        </span>
        {pending ? (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-scrim/55 text-white">
            <Loader2 className="size-6 animate-spin" />
          </span>
        ) : null}
        <span className="absolute bottom-0.5 right-0.5 flex size-7 items-center justify-center rounded-full border-2 border-surface bg-primary text-white">
          <Camera className="size-3.5" />
        </span>
      </button>
      {/* The two buttons open this. Hidden, so a screen reader does not also find an unnamed "Choose file". */}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/*" hidden onChange={onPick} />
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="xs" onClick={() => input.current?.click()} disabled={pending} className="text-primary-text">
          {shown.avatarUrl ? "Change photo" : "Add a photo"}
        </Button>
        {shown.avatarUrl && !pending ? (
          <Button variant="ghost" size="xs" onClick={onRemove} aria-label="Remove photo">
            Remove
          </Button>
        ) : null}
      </div>
    </div>
  );
}
