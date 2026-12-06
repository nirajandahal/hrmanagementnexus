"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DocumentCategory } from "@prisma/client";
import { Download, FileText, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatBytes } from "@/lib/utils";
import { formatDisplayDate } from "@/lib/date";
import { deleteDocumentAction } from "@/modules/employees/actions";

interface DocumentItem {
  id: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

interface DocumentVaultProps {
  employeeId: string;
  documents: DocumentItem[];
  canUpload: boolean;
}

export function DocumentVault({ employeeId, documents, canUpload }: DocumentVaultProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DocumentCategory>(DocumentCategory.OFFER_LETTER);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select a PDF or image file.");
      return;
    }

    setError("");
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("employeeId", employeeId);
      formData.append("title", title || file.name);
      formData.append("category", category);

      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || "Upload failed.");
        setUploading(false);
        return;
      }

      setTitle("");
      setFile(null);
      setUploading(false);
      router.refresh();
    } catch {
      setError("Network error while uploading file.");
      setUploading(false);
    }
  }

  function handleDelete(documentId: string) {
    startTransition(async () => {
      const res = await deleteDocumentAction(documentId);
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {canUpload && (
        <form
          onSubmit={handleUpload}
          className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Upload Employee Document</h4>
              <p className="text-xs text-slate-500">
                Supported formats: PDF, PNG, JPEG, WEBP (max 10 MB). Stored securely outside public assets.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="docTitle">Document Title</Label>
              <Input
                id="docTitle"
                placeholder="Signed Offer Letter"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as DocumentCategory)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DocumentCategory.CITIZENSHIP}>Citizenship / National ID</SelectItem>
                  <SelectItem value={DocumentCategory.IDENTITY}>Passport / Gov ID</SelectItem>
                  <SelectItem value={DocumentCategory.OFFER_LETTER}>Offer Letter</SelectItem>
                  <SelectItem value={DocumentCategory.CONTRACT}>Employment Contract</SelectItem>
                  <SelectItem value={DocumentCategory.CERTIFICATE}>Academic / Experience Cert</SelectItem>
                  <SelectItem value={DocumentCategory.EXPERIENCE_LETTER}>Experience Letter</SelectItem>
                  <SelectItem value={DocumentCategory.TAX}>Tax / PAN Form</SelectItem>
                  <SelectItem value={DocumentCategory.OTHER}>Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="docFile">File</Label>
              <Input
                id="docFile"
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={uploading || !file}>
              <Upload className="h-4 w-4" />
              {uploading ? "Uploading..." : "Attach to Vault"}
            </Button>
          </div>
        </form>
      )}

      {documents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
          No documents stored in this vault yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{doc.title}</p>
                    <Badge variant="secondary">{doc.category.replace("_", " ")}</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {doc.fileName} · {formatBytes(doc.sizeBytes)} · Uploaded{" "}
                    {formatDisplayDate(doc.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href={`/api/documents/${doc.id}/download`} target="_blank" rel="noreferrer">
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </Button>
                {canUpload && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isPending}
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    onClick={() => handleDelete(doc.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
