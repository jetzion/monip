import type { Access, CollectionBeforeChangeHook, CollectionConfig } from "payload";

import { isAdminField, isAdminUser } from "../access/roles";

/** Photo types accepted; an allow-list also makes Payload read uploads in full (see Media). */
export const PROFILE_PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

const signedIn: Access = ({ req }) => Boolean(req.user);

/** Admins change any photo; others only the photos they uploaded. */
const adminOrOwner: Access = ({ req }) => {
  if (isAdminUser(req)) return true;
  if (!req.user) return false;
  return { owner: { equals: req.user.id } };
};

/** Records who uploaded the photo, so they can replace or remove it later. */
const setOwner: CollectionBeforeChangeHook = ({ data, operation, req }) =>
  operation === "create" && req.user ? { ...data, owner: req.user.id } : data;

/**
 * Profile photos for user accounts, kept apart from the public Media library. Files are
 * served only through Payload's file route, which requires a signed-in user; in Blob each
 * file gets a random name (payload.config.ts), so its direct link cannot be guessed.
 */
export const ProfilePhotos: CollectionConfig = {
  slug: "profile-photos",
  labels: { singular: "Profile photo", plural: "Profile photos" },
  admin: {
    group: "Settings",
    hidden: ({ user }) => (user as { role?: string } | null)?.role !== "admin",
  },
  access: {
    read: signedIn,
    create: signedIn,
    update: adminOrOwner,
    delete: adminOrOwner,
  },
  hooks: { beforeChange: [setOwner] },
  upload: {
    mimeTypes: PROFILE_PHOTO_MIME_TYPES,
    // A square, small enough for avatars; the original is not kept larger than this.
    resizeOptions: { width: 400, height: 400, fit: "cover" },
    formatOptions: { format: "webp", options: { quality: 85 } },
    adminThumbnail: ({ doc }) => (typeof doc.url === "string" ? doc.url : null),
  },
  fields: [
    {
      name: "owner",
      type: "relationship",
      relationTo: "users",
      // Set by setOwner on create; only admins may change it afterwards.
      access: { update: isAdminField },
      admin: { readOnly: true, position: "sidebar", description: "Who uploaded the photo." },
    },
  ],
};
