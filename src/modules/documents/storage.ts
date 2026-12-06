import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export interface StoredFileResult {
  storageDriver: "local" | "s3";
  storageKey: string;
}

export interface StorageProvider {
  driver: "local" | "s3";
  putObject(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    employeeCode: string;
  }): Promise<StoredFileResult>;
  getObject(storageKey: string): Promise<Buffer>;
  deleteObject(storageKey: string): Promise<void>;
}

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateUploadFile(file: { size: number; type: string; name: string }) {
  if (file.size <= 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    throw new Error("File exceeds the 10 MB maximum upload limit.");
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("Unsupported file type. Allowed formats: PDF, PNG, JPEG, WEBP.");
  }
}

class LocalStorageProvider implements StorageProvider {
  driver = "local" as const;

  private getBaseDir(): string {
    return path.resolve(process.cwd(), process.env.LOCAL_UPLOAD_DIR || "./storage/uploads");
  }

  private resolveSafePath(storageKey: string): string {
    const baseDir = this.getBaseDir();
    const safeKey = path.basename(storageKey);
    const resolved = path.resolve(baseDir, safeKey);
    if (!resolved.startsWith(baseDir)) {
      throw new Error("Invalid storage key path.");
    }
    return resolved;
  }

  async putObject(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    employeeCode: string;
  }): Promise<StoredFileResult> {
    const baseDir = this.getBaseDir();
    await fs.mkdir(baseDir, { recursive: true });

    const ext = path.extname(params.originalName).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10) || ".bin";
    const safeEmp = params.employeeCode.replace(/[^a-zA-Z0-9_-]/g, "");
    const storageKey = `${safeEmp}-${crypto.randomUUID()}${ext}`;
    const fullPath = this.resolveSafePath(storageKey);

    await fs.writeFile(fullPath, params.buffer);

    return {
      storageDriver: "local",
      storageKey,
    };
  }

  async getObject(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(storageKey);
    return fs.readFile(fullPath);
  }

  async deleteObject(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    await fs.unlink(fullPath).catch(() => undefined);
  }
}

/**
 * S3-Ready Storage Provider adapter.
 * Plug in @aws-sdk/client-s3 PutObjectCommand / GetObjectCommand / DeleteObjectCommand
 * using S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_ENDPOINT.
 */
class S3StorageProvider implements StorageProvider {
  driver = "s3" as const;

  private ensureConfigured() {
    if (!process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
      throw new Error(
        "S3 storage driver selected, but S3_BUCKET / S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY are not configured."
      );
    }
  }

  async putObject(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    employeeCode: string;
  }): Promise<StoredFileResult> {
    this.ensureConfigured();
    const ext = path.extname(params.originalName).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10);
    const storageKey = `employees/${params.employeeCode}/${crypto.randomUUID()}${ext}`;
    throw new Error(
      `S3 putObject adapter ready for key "${storageKey}". Install @aws-sdk/client-s3 and wire PutObjectCommand for production S3 deployment.`
    );
  }

  async getObject(): Promise<Buffer> {
    this.ensureConfigured();
    throw new Error("S3 getObject adapter requires @aws-sdk/client-s3 in production.");
  }

  async deleteObject(): Promise<void> {
    this.ensureConfigured();
    throw new Error("S3 deleteObject adapter requires @aws-sdk/client-s3 in production.");
  }
}

export function getStorageProvider(driverOverride?: string): StorageProvider {
  const driver = (driverOverride || process.env.STORAGE_DRIVER || "local").toLowerCase();
  if (driver === "s3") {
    return new S3StorageProvider();
  }
  return new LocalStorageProvider();
}
