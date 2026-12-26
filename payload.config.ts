import { postgresAdapter } from "@payloadcms/db-postgres";
import { resendAdapter } from "@payloadcms/email-resend";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { cloudStoragePlugin } from "@payloadcms/plugin-cloud-storage";
import { initClientUploads } from "@payloadcms/plugin-cloud-storage/utilities";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import path from "path";
import { buildConfig } from "payload";
import sharp from "sharp";
import { fileURLToPath } from "url";

import { Categories } from "./collections/Categories";
import { Clients } from "./collections/Clients";
import { ConceptFiles } from "./collections/ConceptFiles";
import { ConceptQuotes } from "./collections/ConceptQuotes";
import { ConceptRevisions } from "./collections/ConceptRevisions";
import { CruiseSailings } from "./collections/CruiseSailings";
import { ExpenseReports } from "./collections/ExpenseReports";
import { Inquiries } from "./collections/Inquiries";
import { Media } from "./collections/Media";
import { Offices } from "./collections/Offices";
import { Pages } from "./collections/Pages";
import { PortTimeZones } from "./collections/PortTimeZones";
import { ProductConcepts } from "./collections/ProductConcepts";
import { Products } from "./collections/Products";
import { Services } from "./collections/Services";
import { SuccessStories } from "./collections/SuccessStories";
import { Trainers } from "./collections/Trainers";
import { TrainingSessions } from "./collections/TrainingSessions";
import { ProfilePhotos } from "./collections/ProfilePhotos";
import { Receipts } from "./collections/Receipts";
import { TrainingPlans } from "./collections/TrainingPlans";
import { Users } from "./collections/Users";
import { AiInstructions } from "./globals/AiInstructions";
import { ChatInvitation } from "./globals/ChatInvitation";
import { ExpensePolicy } from "./globals/ExpensePolicy";
import { TrainingCosts } from "./globals/TrainingCosts";
import { TrainingPlan } from "./globals/TrainingPlan";
import { TrainingPreferences } from "./globals/TrainingPreferences";
import { Home } from "./globals/Home";
import { MAX_FILE_MB } from "./lib/concepts/files";
import { DIRECT_UPLOADS, uploadEndpoint } from "./lib/concepts/upload-endpoint";
import { privateBlobAdapter } from "./lib/receipts/private-blob";

const dirname = path.dirname(fileURLToPath(import.meta.url));

const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See .env.example.`);
  return value;
};

// Vercel's filesystem is not persistent, so deployed media must use Blob.
if (process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN) {
  throw new Error("BLOB_READ_WRITE_TOKEN is required on Vercel.");
}

// The private Blob store for expense receipts and product concept files; connected to Production only.
const receiptsStoreId = process.env.RECEIPTS_STORE_ID;
if (process.env.VERCEL_ENV === "production" && !receiptsStoreId) {
  throw new Error("RECEIPTS_STORE_ID is required in production.");
}

const privateAdapter = receiptsStoreId ? privateBlobAdapter(receiptsStoreId) : null;

const resendKey = process.env.RESEND_API_KEY;

export default buildConfig({
  admin: {
    user: Users.slug,
    // The built-in icon, not Gravatar: Gravatar would send a hash of each user's email to an outside service.
    avatar: "default",
    // "25 Nov 2026, 11:18 AM" in lists and the edit header, matching the training lists.
    dateFormat: "d MMM yyyy, h:mm a",
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      // The avatar with a menu (Account, Log out); Payload's avatar link is hidden in custom.scss.
      actions: ["/components/admin/AccountMenu#AccountMenu"],
      // "Dashboard" at the top of the left menu.
      beforeNavLinks: ["/components/admin/DashboardNavLink#DashboardNavLink"],
      // Welcome, counts, and shortcuts above the dashboard cards.
      beforeDashboard: ["/components/admin/DashboardOverview#DashboardOverview"],
      // Eye buttons in every password field (login, Change Password, new user, reset) to show it.
      // TitleFont loads the website's typeface for page titles.
      providers: ["/components/admin/PasswordReveal#PasswordReveal", "/components/admin/TitleFont#TitleFont"],
      graphics: {
        Logo: "/components/admin/AdminLogo#AdminLogo",
        Icon: "/components/admin/AdminIcon#AdminIcon",
      },
      views: {
        trainingReport: {
          Component: "/components/admin/TrainingReportView#TrainingReportView",
          path: "/training-report",
        },
        trainingPlanner: {
          Component: "/components/admin/TrainingPlannerView#TrainingPlannerView",
          path: "/training-planner",
        },
        trainingPreferences: {
          Component: "/components/admin/TrainingPreferencesView#TrainingPreferencesView",
          path: "/training-preferences",
        },
        expenseSummary: {
          Component: "/components/admin/ExpenseSummaryView#ExpenseSummaryView",
          path: "/expense-summary",
        },
      },
    },
    meta: {
      titleSuffix: " - MONIP Admin",
      icons: [{ rel: "icon", type: "image/png", sizes: "48x48", url: "/admin-favicon.png" }],
    },
    livePreview: {
      breakpoints: [
        { label: "Mobile", name: "mobile", width: 390, height: 844 },
        { label: "Tablet", name: "tablet", width: 768, height: 1024 },
        { label: "Desktop", name: "desktop", width: 1440, height: 900 },
      ],
    },
  },
  // Order sets the admin menu: Inbox, Website, Training, Product Concepts, Expenses, then Settings.
  collections: [Inquiries, Pages, Products, Categories, Services, SuccessStories, Clients, Offices, Media, TrainingSessions, CruiseSailings, Trainers, PortTimeZones, ProductConcepts, ConceptFiles, ConceptQuotes, ConceptRevisions, ExpenseReports, Receipts, Users, ProfilePhotos, TrainingPlans],
  globals: [Home, ChatInvitation, TrainingCosts, TrainingPlan, TrainingPreferences, AiInstructions, ExpensePolicy],
  editor: lexicalEditor(),
  secret: requireEnv("PAYLOAD_SECRET"),
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },
  db: postgresAdapter({
    pool: {
      connectionString: requireEnv("DATABASE_URL"),
    },
  }),
  // Without a Resend key (local dev), Payload writes emails to the console.
  email: resendKey
    ? resendAdapter({
        apiKey: resendKey,
        defaultFromAddress: requireEnv("EMAIL_FROM"),
        defaultFromName: "MONIP Group",
      })
    : undefined,
  sharp,
  // Payload's own limit is 20 MB; a little over ours, so people see our message (lib/concepts/files.ts).
  upload: { limits: { fileSize: (MAX_FILE_MB + 1) * 1024 * 1024 } },
  plugins: [
    // Disabled (local disk) when no token is set. alwaysInsertFields keeps the
    // database schema identical with and without Blob, so migrations match.
    vercelBlobStorage({
      token: process.env.BLOB_READ_WRITE_TOKEN,
      collections: { media: true },
      alwaysInsertFields: true,
      clientUploads: true,
      // Uploads never overwrite in place (patches/@payloadcms__storage-vercel-blob@*.patch): each
      // gets its own folder. The 1-hour cache (default: 1 year) is kept as a safety margin;
      // images.minimumCacheTTL in next.config.ts matches it.
      cacheControlMaxAge: 60 * 60,
    }),
    // Profile photos: same store, but each file gets a random name so its direct link
    // cannot be guessed; Payload serves them only to signed-in users. Server uploads only
    // (photos are small after resizing).
    vercelBlobStorage({
      token: process.env.BLOB_READ_WRITE_TOKEN,
      collections: { "profile-photos": true },
      alwaysInsertFields: true,
      addRandomSuffix: true,
    }),
    // Expense receipts and product concept files: a separate private store (local disk without one).
    cloudStoragePlugin({
      enabled: Boolean(receiptsStoreId),
      alwaysInsertFields: true,
      collections: {
        receipts: { adapter: privateAdapter },
        "concept-files": { adapter: privateAdapter, ...DIRECT_UPLOADS["concept-files"] },
        "concept-quotes": { adapter: privateAdapter, ...DIRECT_UPLOADS["concept-quotes"] },
      },
    }),
    // Product concept files can be larger than Vercel passes on: the browser stores them directly.
    (config) => {
      initClientUploads({
        clientHandler: "/components/admin/PrivateUploadHandler#PrivateUploadHandler",
        collections: DIRECT_UPLOADS,
        config,
        enabled: Boolean(receiptsStoreId),
        serverHandler: uploadEndpoint(receiptsStoreId ?? ""),
        serverHandlerPath: "/private-upload",
      });
      return config;
    },
  ],
});
