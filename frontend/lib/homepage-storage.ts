import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import type {
  HomepageContent,
  HomepageAdminState,
  HomepageRevision,
} from "@/types/homepage";
import { DEFAULT_HOMEPAGE_CONTENT } from "./homepage-defaults";

const PRIMARY_STORAGE_DIR = path.join(process.cwd(), "data");
const FALLBACK_STORAGE_DIR = path.join(os.tmpdir(), "lumora-homepage-data");
const STORAGE_FILENAME = "homepage-store.json";

function resolveWritableDir(): string {
  for (const dir of [PRIMARY_STORAGE_DIR, FALLBACK_STORAGE_DIR]) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next storage directory (e.g. /tmp on read-only serverless hosts like Vercel)
    }
  }
  return FALLBACK_STORAGE_DIR;
}

function resolveExistingFile(): string | null {
  for (const dir of [PRIMARY_STORAGE_DIR, FALLBACK_STORAGE_DIR]) {
    const candidate = path.join(dir, STORAGE_FILENAME);
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore inaccessible path
    }
  }
  return null;
}

function getInitialState(): HomepageAdminState {
  return {
    lockVersion: 1,
    draftUpdatedAt: new Date().toISOString(),
    draftUpdatedByName: "Sistem (Inisialisasi)",
    draftContent: DEFAULT_HOMEPAGE_CONTENT,
    revisions: [],
  };
}

export function readHomepageStore(): HomepageAdminState {
  try {
    const existingFile = resolveExistingFile();
    if (!existingFile) {
      const initial = getInitialState();
      try {
        writeHomepageStore(initial);
      } catch {
        // Return in-memory default if filesystem is completely read-only
      }
      return initial;
    }
    const data = fs.readFileSync(existingFile, "utf-8");
    const parsed = JSON.parse(data) as HomepageAdminState;
    if (!parsed || !parsed.draftContent) {
      return getInitialState();
    }
    return parsed;
  } catch (err) {
    console.error("Gagal membaca homepage storage, menggunakan default:", err);
    return getInitialState();
  }
}

function writeHomepageStore(state: HomepageAdminState): void {
  const dir = resolveWritableDir();
  const targetFile = path.join(dir, STORAGE_FILENAME);
  const tempFile = `${targetFile}.tmp.${Date.now()}`;
  fs.writeFileSync(tempFile, JSON.stringify(state, null, 2), "utf-8");
  fs.renameSync(tempFile, targetFile);
}

// Get content for the public landing page (published revision or fallback)
export function getHomepagePublicContent(): {
  content: HomepageContent;
  isPublished: boolean;
  publishedAt?: string;
} {
  const store = readHomepageStore();
  if (store.publishedRevisionId && store.revisions.length > 0) {
    const published = store.revisions.find(
      (r) => r.id === store.publishedRevisionId
    );
    if (published) {
      return {
        content: published.content,
        isPublished: true,
        publishedAt: published.publishedAt,
      };
    }
  }
  return {
    content: DEFAULT_HOMEPAGE_CONTENT,
    isPublished: false,
  };
}

export function getHomepageAdminState(): HomepageAdminState {
  return readHomepageStore();
}

export function getHomepageRevisions(): HomepageRevision[] {
  return readHomepageStore().revisions;
}

// Save draft content (does NOT publish to public)
export function saveHomepageDraft(
  draft: HomepageContent,
  adminName: string
): HomepageAdminState {
  const store = readHomepageStore();
  store.draftContent = draft;
  store.lockVersion += 1;
  store.draftUpdatedAt = new Date().toISOString();
  store.draftUpdatedByName = adminName || "Administrator";
  writeHomepageStore(store);
  return store;
}

// Publish current draft to public live site
export function publishHomepageDraft(adminName: string): {
  state: HomepageAdminState;
  revision: HomepageRevision;
} {
  const store = readHomepageStore();
  const revisionId = crypto.randomUUID();
  const publishedAt = new Date().toISOString();

  const newRevision: HomepageRevision = {
    id: revisionId,
    publishedAt,
    publishedByName: adminName || "Administrator",
    content: JSON.parse(JSON.stringify(store.draftContent)),
  };

  store.publishedRevisionId = revisionId;
  store.lastPublishedAt = publishedAt;
  store.lastPublishedByName = adminName || "Administrator";
  store.lockVersion += 1;
  // Prepend to revisions history, keep up to 20 latest revisions
  store.revisions = [newRevision, ...store.revisions].slice(0, 20);

  writeHomepageStore(store);
  return { state: store, revision: newRevision };
}

// Restore an older revision into the draft (admin must preview & publish separately)
export function restoreHomepageRevision(
  revisionId: string,
  adminName: string
): HomepageAdminState {
  const store = readHomepageStore();
  const target = store.revisions.find((r) => r.id === revisionId);
  if (!target) {
    throw new Error("Revisi tidak ditemukan");
  }

  store.draftContent = JSON.parse(JSON.stringify(target.content));
  store.lockVersion += 1;
  store.draftUpdatedAt = new Date().toISOString();
  store.draftUpdatedByName = `${adminName || "Administrator"} (Pemulihan Revisi ${new Date(target.publishedAt).toLocaleDateString("id-ID")})`;

  writeHomepageStore(store);
  return store;
}
