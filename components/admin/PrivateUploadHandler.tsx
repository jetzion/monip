"use client";

import { createClientUploadHandler } from "@payloadcms/plugin-cloud-storage/client";
import { uploadPresigned } from "@vercel/blob/client";
import { formatAdminURL } from "payload/shared";

type Place = { clientUploadContext: { prefix: string; signedReceipt: string }; filename: string; pathname: string; contentType: string };

/** Sends a product concept's file straight to the private store (lib/concepts/upload-endpoint.ts). */
export const PrivateUploadHandler = createClientUploadHandler({
  handler: async ({ apiRoute, collectionSlug, file, serverHandlerPath, serverURL, updateFilename }) => {
    const url = formatAdminURL({ apiRoute, path: serverHandlerPath, serverURL });
    const response = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collectionSlug, filename: file.name }),
    });
    const result = (await response.json()) as Place & { errors?: { message: string }[] };
    if (!response.ok) throw new Error(result.errors?.[0]?.message ?? "The file could not be uploaded.");
    const { clientUploadContext, contentType, filename, pathname } = result;
    updateFilename(filename);
    await uploadPresigned(pathname, file, {
      access: "private",
      contentType,
      handleUploadUrl: url,
      clientPayload: JSON.stringify({ collectionSlug, signedReceipt: clientUploadContext.signedReceipt }),
    });
    return clientUploadContext;
  },
});
