"use client";

import React from "react";
import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function PrintToolbar({ backHref, title }: { backHref: string; title: string }) {
  return (
    <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4 print:hidden">
      <Button variant="outline" size="sm" asChild>
        <Link href={backHref}>
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      </Button>
      <div className="flex items-center gap-3">
        <span className="text-xs font-medium text-slate-500">{title}</span>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print / Save as PDF
        </Button>
      </div>
    </div>
  );
}
