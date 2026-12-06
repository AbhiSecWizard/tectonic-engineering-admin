import { useEffect, useState } from "react";
import { FaXmark, FaFilePdf, FaDownload, FaTrash } from "react-icons/fa6";
import {
  APPLICATION_STATUSES,
  STATUS_STYLES,
  applicationsApi,
} from "../../api/applicationsApi";

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "-";

const formatSize = (bytes = 0) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(Math.round(bytes / 1024), 1)} KB`;

const Info = ({ label, children }) => (
  <div className="min-w-0">
    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
    <div className="mt-1 break-words text-sm text-heading">{children || "-"}</div>
  </div>
);

const MailState = ({ label, sent }) => (
  <p className={`text-sm ${sent ? "text-green-700" : "text-amber-600"}`}>
    {label}: {sent ? "sent" : "not sent"}
  </p>
);

const ApplicationDrawer = ({ id, onClose, onChanged, onDeleted }) => {
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null); // { type: "success" | "error", text }
  const [busy, setBusy] = useState(""); // "status" | "note" | "delete" | "cv"
  const [noteText, setNoteText] = useState("");

  // Load the full record (it also holds the notes)
  useEffect(() => {
    let ignore = false;

    setLoading(true);
    setError("");

    applicationsApi
      .get(id)
      .then((res) => {
        if (!ignore) setApplication(res.data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [id]);

  // Esc closes the panel
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const changeStatus = async (nextStatus) => {
    if (nextStatus === application.status) return;

    setBusy("status");
    setNotice(null);
    try {
      const res = await applicationsApi.setStatus(id, nextStatus);
      setApplication((current) => ({ ...current, status: res.data.status }));
      setNotice({ type: "success", text: `Status changed to ${nextStatus}` });
      onChanged();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  const addNote = async (event) => {
    event.preventDefault();

    const text = noteText.trim();
    if (!text) return;

    setBusy("note");
    setNotice(null);
    try {
      const res = await applicationsApi.addNote(id, text);
      setApplication((current) => ({ ...current, notes: res.data }));
      setNoteText("");
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  const handleCv = async (download) => {
    setBusy("cv");
    setNotice(null);
    try {
      await applicationsApi.openCv(application, { download });
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Delete the application of ${application.name}? The CV file is deleted too. This cannot be undone.`
    );
    if (!confirmed) return;

    setBusy("delete");
    setNotice(null);
    try {
      await applicationsApi.remove(id);
      onDeleted();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
      setBusy("");
    }
  };

  // Newest note first (the server adds new notes at the end)
  const notes = application ? [...(application.notes || [])].reverse() : [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Application details"
    >
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />

      <aside className="relative flex h-full w-full max-w-lg flex-col bg-surface shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-heading">
              {application?.name || "Application"}
            </h2>
            {application && (
              <p className="truncate text-sm text-muted">{application.openingTitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-2 text-muted transition hover:bg-background hover:text-heading"
          >
            <FaXmark size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {loading && <p className="text-sm text-muted">Loading application...</p>}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className={`rounded-lg border px-4 py-3 text-sm ${
                notice.type === "error"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-green-200 bg-green-50 text-green-700"
              }`}
            >
              {notice.text}
            </div>
          )}

          {application && (
            <>
              {/* Status */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Status
                  </p>
                  <select
                    value={application.status}
                    onChange={(event) => changeStatus(event.target.value)}
                    disabled={busy === "status"}
                    aria-label="Application status"
                    className={`mt-1 rounded-full border px-3 py-1 text-xs font-semibold outline-none disabled:opacity-50 ${
                      STATUS_STYLES[application.status]
                    }`}
                  >
                    {APPLICATION_STATUSES.map((item) => (
                      <option key={item} value={item}>
                        {cap(item)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Applied on
                  </p>
                  <p className="mt-1 text-sm text-heading">{formatDateTime(application.createdAt)}</p>
                </div>
              </div>

              {/* Details */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                <Info label="Email">
                  <a href={`mailto:${application.email}`} className="hover:text-secondary hover:underline">
                    {application.email}
                  </a>
                </Info>
                <Info label="Phone">
                  <a
                    href={`tel:${application.phone.replace(/\s/g, "")}`}
                    className="hover:text-secondary hover:underline"
                  >
                    {application.phone}
                  </a>
                </Info>
                <Info label="City">{application.city}</Info>
                <Info label="Experience">
                  {application.experienceYears}{" "}
                  {application.experienceYears === 1 ? "year" : "years"}
                </Info>
                <Info label="Notice period">{application.noticePeriod}</Info>
                <Info label="LinkedIn">
                  {application.linkedin && (
                    <a
                      href={application.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-secondary hover:underline"
                    >
                      Open profile
                    </a>
                  )}
                </Info>
              </div>

              {application.message && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Message from applicant
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-background px-4 py-3 text-sm text-heading">
                    {application.message}
                  </p>
                </div>
              )}

              {/* CV */}
              <div className="rounded-lg border border-border p-4">
                <div className="flex items-center gap-3">
                  <FaFilePdf size={22} className="shrink-0 text-red-600" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-heading">
                      {application.cv?.originalName}
                    </p>
                    <p className="text-xs text-muted">{formatSize(application.cv?.size)}</p>
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleCv(false)}
                    disabled={busy === "cv"}
                    className="flex-1 rounded-lg bg-footer px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                  >
                    View CV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCv(true)}
                    disabled={busy === "cv"}
                    className="flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-heading transition hover:bg-background disabled:opacity-60"
                  >
                    <FaDownload size={13} />
                    Download
                  </button>
                </div>
              </div>

              {/* Emails */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Emails
                </p>
                <div className="mt-1">
                  <MailState label="Alert to company" sent={application.emailsSent?.admin} />
                  <MailState label="Receipt to applicant" sent={application.emailsSent?.applicant} />
                </div>
              </div>

              {/* Notes */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Internal notes
                </p>

                <form onSubmit={addNote} className="mt-2 space-y-2">
                  <textarea
                    rows={3}
                    value={noteText}
                    onChange={(event) => setNoteText(event.target.value)}
                    maxLength={1000}
                    placeholder="Write a note for your team. The applicant cannot see it."
                    aria-label="New note"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-heading outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20"
                  />
                  <button
                    type="submit"
                    disabled={busy === "note" || !noteText.trim()}
                    className="rounded-lg bg-footer px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                  >
                    {busy === "note" ? "Adding..." : "Add note"}
                  </button>
                </form>

                {notes.length === 0 ? (
                  <p className="mt-4 text-sm text-muted">No notes yet.</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {notes.map((note) => (
                      <li key={note._id} className="rounded-lg bg-background px-4 py-3">
                        <p className="whitespace-pre-wrap break-words text-sm text-heading">
                          {note.text}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {note.author}, {formatDateTime(note.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Delete */}
              <div className="border-t border-border pt-5">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy === "delete"}
                  className="flex items-center gap-2 text-sm font-medium text-red-600 transition hover:text-red-700 disabled:opacity-50"
                >
                  <FaTrash size={13} />
                  {busy === "delete" ? "Deleting..." : "Delete this application"}
                </button>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};

export default ApplicationDrawer;