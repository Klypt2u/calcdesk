"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { apiRequest, WorkspaceApiError } from "@/lib/workspace-api";
import Modal from "./Modal";

type ReportDialogProps = {
  reportedUserId: string;
  reportedName: string;
  messageId?: string | null;
  onClose: () => void;
};

export default function ReportDialog({
  reportedUserId,
  reportedName,
  messageId,
  onClose,
}: ReportDialogProps) {
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await apiRequest("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          reportedUserId,
          messageId: messageId ?? null,
          reason,
          details,
        }),
      });
      setSent(true);
    } catch (caught) {
      setError(caught instanceof WorkspaceApiError ? caught.message : "Could not submit the report.");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <Modal title="Report submitted" onClose={onClose} width="sm">
        <div className="p-5 text-center">
          <CheckCircle2 size={26} className="mx-auto text-[#4d7c5b]" strokeWidth={1.6} />
          <p className="mt-3 text-[11px] leading-5 text-ink-500 dark:text-ink-400">
            Thank you. The report about {reportedName} was recorded for review.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="focus-ring mt-4 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 dark:bg-navy-600"
          >
            Close
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Report user" subtitle={`Report ${reportedName} for review.`} onClose={onClose} width="sm">
      <form onSubmit={submit} className="space-y-3 p-4">
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-ink-700 dark:text-ink-200">Reason</span>
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-[11px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
          >
            <option value="spam">Spam</option>
            <option value="harassment">Harassment</option>
            <option value="hate">Hateful content</option>
            <option value="impersonation">Impersonation</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-ink-700 dark:text-ink-200">
            Details <span className="font-normal text-ink-400">(optional)</span>
          </span>
          <textarea
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={1000}
            rows={4}
            className="focus-ring w-full resize-none rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-[11px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
            placeholder="Add context for the review."
          />
        </label>
        {error && <p className="text-[10px] text-[#a83232] dark:text-[#e08c8c]">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="focus-ring flex w-full items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 disabled:opacity-60 dark:bg-navy-600"
        >
          {loading && <Loader2 size={13} className="animate-spin" />}
          Submit report
        </button>
      </form>
    </Modal>
  );
}
