import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaPlus, FaMagnifyingGlass, FaPen, FaTrash } from "react-icons/fa6";
import { DEPARTMENTS, STATUSES, openingsApi } from "../../api/openingsApi";
import OpeningForm from "../../components/admin/OpeningForm";

const LIMIT = 10;

const STATUS_STYLES = {
  open: "border-green-200 bg-green-50 text-green-700",
  draft: "border-amber-200 bg-amber-50 text-amber-700",
  closed: "border-slate-200 bg-slate-100 text-slate-600",
};

const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "No deadline";

const filterClass =
  "rounded-lg border border-border bg-surface px-3 py-2 text-sm text-heading outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/20";

const StatCard = ({ label, value, valueClass = "text-heading" }) => (
  <div className="rounded-xl border border-border bg-surface p-5 shadow-sm">
    <p className="text-sm text-muted">{label}</p>
    <p className={`mt-3 text-3xl font-bold ${valueClass}`}>{value}</p>
  </div>
);

const Openings = () => {
  const [openings, setOpenings] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [counts, setCounts] = useState({ total: 0, open: 0, draft: 0, closed: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null); // { type: "success" | "error", text }

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [department, setDepartment] = useState("");
  const [page, setPage] = useState(1);

  const [reloadKey, setReloadKey] = useState(0);
  const [modal, setModal] = useState({ open: false, opening: null });
  const [busyId, setBusyId] = useState(null);

  const refresh = () => setReloadKey((key) => key + 1);
  const hasFilters = Boolean(debouncedSearch || status || department);

  // Wait until the person stops typing before calling the server
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  // Table data
  useEffect(() => {
    let ignore = false;

    setLoading(true);
    setError("");

    openingsApi
      .list({ search: debouncedSearch, status, department, page, limit: LIMIT })
      .then((res) => {
        if (ignore) return;
        setOpenings(res.data);
        setPagination(res.pagination);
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
  }, [debouncedSearch, status, department, page, reloadKey]);

  // Cards at the top. The list is paginated, so each count comes from its own small request.
  useEffect(() => {
    let ignore = false;

    Promise.all(["", ...STATUSES].map((s) => openingsApi.list({ status: s, limit: 1 })))
      .then(([all, draft, open, closed]) => {
        if (ignore) return;
        setCounts({
          total: all.pagination.total,
          draft: draft.pagination.total,
          open: open.pagination.total,
          closed: closed.pagination.total,
        });
      })
      .catch(() => {});

    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  // Messages disappear by themselves
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const closeModal = () => setModal({ open: false, opening: null });

  const handleSaved = (message) => {
    closeModal();
    setNotice({ type: "success", text: message });
    refresh();
  };

  const changeStatus = async (opening, nextStatus) => {
    if (nextStatus === opening.status) return;

    setBusyId(opening._id);
    try {
      await openingsApi.setStatus(opening._id, nextStatus);
      setNotice({ type: "success", text: `${opening.title} is now ${nextStatus}` });
      refresh();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const removeOpening = async (opening) => {
    if (!window.confirm(`Delete "${opening.title}"? This cannot be undone.`)) return;

    setBusyId(opening._id);
    try {
      await openingsApi.remove(opening._id);
      setNotice({ type: "success", text: "Opening deleted" });

      // Last item on this page was deleted, so go back one page
      if (openings.length === 1 && page > 1) setPage((current) => current - 1);
      else refresh();
    } catch (err) {
      // For example: the opening already has applications
      setNotice({ type: "error", text: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const totalPages = Math.max(pagination.totalPages || 1, 1);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-heading">Career Openings</h1>
          <p className="mt-1 text-sm text-muted">
            Create the jobs shown on the Career page and see who applied.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModal({ open: true, opening: null })}
          className="flex items-center gap-2 rounded-lg bg-footer px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
        >
          <FaPlus size={13} />
          Add opening
        </button>
      </div>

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

      {/* Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total openings" value={counts.total} />
        <StatCard label="Open" value={counts.open} valueClass="text-green-700" />
        <StatCard label="Draft" value={counts.draft} valueClass="text-amber-600" />
        <StatCard label="Closed" value={counts.closed} valueClass="text-slate-500" />
      </div>

      {/* Table card */}
      <div className="rounded-xl border border-border bg-surface shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6">
          <div>
            <h2 className="text-lg font-bold text-heading">All openings</h2>
            <p className="text-sm text-muted">Change the status here to show or hide a job.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <FaMagnifyingGlass
                size={13}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search title or location"
                aria-label="Search openings"
                className={`${filterClass} w-56 pl-9`}
              />
            </div>

            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className={filterClass}
            >
              <option value="">All statuses</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {cap(item)}
                </option>
              ))}
            </select>

            <select
              value={department}
              onChange={(event) => {
                setDepartment(event.target.value);
                setPage(1);
              }}
              aria-label="Filter by department"
              className={filterClass}
            >
              <option value="">All departments</option>
              {DEPARTMENTS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="mx-6 mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" onClick={refresh} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}

        <div className={`overflow-x-auto ${loading && openings.length > 0 ? "opacity-60" : ""}`}>
          <table className="w-full min-w-[900px] text-left">
            <thead className="border-y border-border bg-background">
              <tr className="text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="px-6 py-3">Position</th>
                <th className="px-6 py-3">Department</th>
                <th className="px-6 py-3">Details</th>
                <th className="px-6 py-3">Applications</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Last date</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {openings.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-14 text-center text-sm text-muted">
                    {loading ? (
                      "Loading openings..."
                    ) : hasFilters ? (
                      "No openings match these filters."
                    ) : (
                      <>
                        <p>No openings yet.</p>
                        <button
                          type="button"
                          onClick={() => setModal({ open: true, opening: null })}
                          className="mt-2 font-semibold text-heading underline"
                        >
                          Add your first opening
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              )}

              {openings.map((opening) => (
                <tr key={opening._id} className="border-t border-border align-top">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-heading">{opening.title}</span>
                      {opening.isUrgent && (
                        <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">
                          Urgent
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">/{opening.slug}</p>
                  </td>

                  <td className="px-6 py-4 text-sm text-heading">{opening.department}</td>

                  <td className="px-6 py-4 text-sm text-heading">
                    <p>{opening.location}</p>
                    <p className="text-xs text-muted">
                      {opening.employmentType}, {opening.vacancies}{" "}
                      {opening.vacancies === 1 ? "vacancy" : "vacancies"}
                    </p>
                  </td>

                  <td className="px-6 py-4 text-sm">
                    <Link
                      to={`/admin/applications?opening=${opening._id}`}
                      className="font-semibold text-heading hover:text-secondary hover:underline"
                    >
                      {opening.applicationCount ?? 0}
                    </Link>
                  </td>

                  <td className="px-6 py-4">
                    <select
                      value={opening.status}
                      onChange={(event) => changeStatus(opening, event.target.value)}
                      disabled={busyId === opening._id}
                      aria-label={`Status of ${opening.title}`}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold outline-none disabled:opacity-50 ${
                        STATUS_STYLES[opening.status]
                      }`}
                    >
                      {STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {cap(item)}
                        </option>
                      ))}
                    </select>

                    {opening.status === "open" &&
                      (opening.isAcceptingApplications ? (
                        <p className="mt-1 text-xs text-green-700">Live on website</p>
                      ) : (
                        <p className="mt-1 text-xs text-amber-600">Deadline passed, hidden</p>
                      ))}
                  </td>

                  <td className="px-6 py-4 text-sm text-heading">{formatDate(opening.lastDate)}</td>

                  <td className="px-6 py-4">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setModal({ open: true, opening })}
                        aria-label={`Edit ${opening.title}`}
                        title="Edit"
                        className="rounded-md p-2 text-muted transition hover:bg-background hover:text-heading"
                      >
                        <FaPen size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => removeOpening(opening)}
                        disabled={busyId === opening._id}
                        aria-label={`Delete ${opening.title}`}
                        title="Delete"
                        className="rounded-md p-2 text-muted transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      >
                        <FaTrash size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col gap-3 border-t border-border px-6 py-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            Showing {openings.length} of {pagination.total} openings
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => current - 1)}
              disabled={page <= 1}
              className="rounded-lg border border-border px-3 py-1.5 font-medium text-heading transition hover:bg-background disabled:opacity-40"
            >
              Previous
            </button>

            <span>
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={page >= totalPages}
              className="rounded-lg border border-border px-3 py-1.5 font-medium text-heading transition hover:bg-background disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {modal.open && (
        <OpeningForm opening={modal.opening} onClose={closeModal} onSaved={handleSaved} />
      )}
    </div>
  );
};

export default Openings;