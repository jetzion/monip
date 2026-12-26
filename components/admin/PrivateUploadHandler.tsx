"use client";

import { createClientUploadHandler } from "@payloadcms/plugin-cloud-storage/client";
import { formatAdminURL } from "payload/shared";

type Place = { clientUploadContext: { prefix: string; signedReceipt: string }; contentType: string; filename: string; url: string };

/** Sends a product concept's file straight to the private store (lib/concepts/upload-endpoint.ts). */
export const PrivateUploadHandler = createClientUploadHandler({
  handler: async ({ apiRoute, collectionSlug, file, serverHandlerPath, serverURL, updateFilename }) => {
    const response = await fetch(formatAdminURL({ apiRoute, path: serverHandlerPath, serverURL }), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collectionSlug, filename: file.name, size: file.size }),
    });
    const place = (await response.json()) as Place & { errors?: { message: string }[] };
    if (!response.ok) throw new Error(place.errors?.[0]?.message ?? "The file could not be uploaded.");
    const stored = await fetch(place.url, {
      method: "PUT",
      headers: { "x-content-type": place.contentType, "x-vercel-blob-access": "private" },
      body: file,
    });
    if (!stored.ok) throw new Error("The file could not be uploaded. Try again.");
    updateFilename(place.filename);
    return place.clientUploadContext;
  },
});
