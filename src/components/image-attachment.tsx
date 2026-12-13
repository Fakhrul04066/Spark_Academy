"use client";
import { workspaceApi } from "@/lib/workspace-api";
import { useState } from "react";
export function ImageAttachment({
  onUploaded,
  onBusyChange,
  initialId = "",
  endpoint = "/api/question-images",
}: {
  onUploaded: (id: string) => void;
  onBusyChange?: (busy: boolean) => void;
  initialId?: string;
  endpoint?: string;
}) {
  const [id, setId] = useState(initialId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="image-attachment stack">
      <p className="image-attachment-title">Question image (optional)</p>
      <label className="image-attachment-picker">
        <span className="btn secondary small">{id ? "Choose another image" : "Choose image"}</span>
        <input
          className="sr-only"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setError("");
            if (file.size > 2 * 1024 * 1024) {
              setError("Image must be under 2 MB");
              return;
            }
            setBusy(true);
            onBusyChange?.(true);
            try {
              const form = new FormData();
              form.append("image", file);
              const response = await fetch(workspaceApi(endpoint), {
                method: "POST",
                body: form,
              });
              const body = await response.json();
              if (!response.ok) throw new Error(body.error);
              setId(body.data.id);
              onUploaded(body.data.id);
            } catch (e) {
              setError(e instanceof Error ? e.message : "Upload failed");
            } finally {
              setBusy(false);
              onBusyChange?.(false);
            }
          }}
        />
      </label>
      <p className="footnote">
        PNG, JPEG or WebP · max 2 MB
        {endpoint === "/api/question-images" && " · Avoid names or personal details in the image."}
      </p>
      {busy && <p role="status">Uploading image…</p>}
      {id && (
        <>
          <img
            className="doubt-image"
            src={endpoint + "/" + encodeURIComponent(id)}
            alt="Image attachment preview"
          />
          <button
            type="button"
            className="btn secondary small"
            onClick={() => {
              setId("");
              onUploaded("");
            }}
          >
            Remove image
          </button>
          <p role="status">Image attached</p>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
