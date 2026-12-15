import "./style.css";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  deleteMeasurementsByIds,
  listMeasurements,
  MEASUREMENTS_CHANGED_EVENT,
  updateMeasurementById,
} from "../../lib/indexedDb";
import { formatMeasurementForClipboard } from "../../lib/measurementClipboard";
import { getSampleFields, SAMPLE_TYPES } from "../../lib/sampleMeasurement";
import MeasurementQrCode from "../../components/measurement/MeasurementQrCode";

function formatTime12hr(isoString) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(d);
}

function formatDateInputValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isSameLocalDate(isoString, dateValue) {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return false;
  return formatDateInputValue(d) === dateValue;
}

function formatSelectedDate(dateValue) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  if (Number.isNaN(d.getTime())) return dateValue;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

function sortOldestFirst(items) {
  return [...items].sort((a, b) => {
    const ta = new Date(a.time).getTime();
    const tb = new Date(b.time).getTime();
    const na = Number.isNaN(ta) ? 0 : ta;
    const nb = Number.isNaN(tb) ? 0 : tb;
    return na - nb;
  });
}

const EMPTY_DISPLAY_VALUES = new Set(["--", "—", "â€”", "Ã¢â‚¬â€"]);

function hasClipboardValue(value) {
  if (value == null) return false;
  const text = String(value).trim();
  return text !== "" && !EMPTY_DISPLAY_VALUES.has(text);
}

function cleanClipboardText(text) {
  return text
    .split(/\n\s*\n/)
    .filter((entry) => {
      const separatorIndex = entry.indexOf(":");
      if (separatorIndex === -1) return true;
      return hasClipboardValue(entry.slice(separatorIndex + 1));
    })
    .join("\n\n");
}

function getSearchableText(m) {
  return [
    m.sfo,
    m.customer,
    m.project,
    m.glassType,
    m.spec,
    ...Object.values(m),
  ]
    .filter((value) => value != null)
    .map((value) => String(value).toLowerCase())
    .join(" ");
}

function formatCardData(m, category) {
  if (category === "sample" || category === "temp") {
    return formatMeasurementForClipboard(m, category);
  } else if (category === "dgu") {
    return formatMeasurementForClipboard(m, category);
  }
  // Default RG / CP format
  return `SFO: ${m.sfo || "—"}

Customer: ${m.customer || "—"}

Standerd: ${m.standerd || "—"}

Glass Type: ${m.glassType || "—"}

Glass thickness: ${m.glassThickness != null ? m.glassThickness + " mm" : "—"}

Width: ${m.width} mm

Height: ${m.height} mm

Diagonal: ${m.diagonal != null ? Math.round(m.diagonal * 100) / 100 + " mm" : "—"}`;
}

function renderCardField(label, value) {
  return (
    <div className="m3-card__field" key={label}>
      <span className="m3-card__label">{label}</span>
      <span className="m3-card__value">{value}</span>
    </div>
  );
}

function renderCardRows(m, category) {
  let rows;

  if (category === "sample") {
    const typeLabel = SAMPLE_TYPES.find(({ value }) => value === m.type)?.label || m.type || "—";
    rows = [
      ["Type", typeLabel],
      ...getSampleFields(m.type).map(({ key, label }) => [label, m[key] || "—"]),
    ];
  } else if (category === "temp") {
    rows = [
      ["SFO", m.sfo || "—"],
      ["Customer", m.customer || "—"],
      ["Project", m.project || "—"],
      ["Standerd", m.standerd || "—"],
      ["Width", m.width || "—"],
      ["Height", m.height || "—"],
      ["Spec", m.spec || "—"],
      ["Zebra", m.zebra || "—"],
      ["Rollerwave", m.rollerwave || "—"],
      ["Edge Lift", m.edgeLift || "—"],
      ["Overall Bow", m.overallBow || "—"],
      ["Fragmentation", m.fragmentation || "—"],
      ["Stress", m.stress || "—"],
      ["Handover To", m.handoverTo || "—"],
      ["Operator", m.operator || "—"],
    ];
  } else if (category === "dgu") {
    rows = [
      ["SFO", m.sfo || "—"],
      ["Customer", m.customer || "—"],
      ["Project", m.project || "—"],
      ["Standerd", m.standerd || "—"],
      ["Glass Type", m.glassType || "—"],
      ["Spec", m.spec || "—"],
      ["Width", m.width || "—"],
      ["Height", m.height || "—"],
      ["Edge Deletion", m.edgeDeletion || "—"],
      ["Parallelism", m.parallelism || "—"],
      ["Measured Silicone Bite", m.measuredSiliconeBite || "—"],
      ["Total Bite", m.totalBite || "—"],
      ["Make", m.make || "—"],
      ["Delta T", m.deltaT || "—"],
      ["Base (batch no)", m.base || "—"],
      ["Catlist (batch no)", m.catlist || "—"],
    ];
  } else {
    rows = [
      ["SFO", m.sfo || "—"],
      ["Customer", m.customer || "—"],
      ["Standerd", m.standerd || "—"],
      ["Glass Type", m.glassType || "—"],
      ["Glass thickness", m.glassThickness != null ? `${m.glassThickness} mm` : "—"],
      ["Width", m.width],
      ["Height", m.height],
      ["Diagonal", m.diagonal != null ? m.diagonal : "—"],
    ];
  }

  return rows.map(([label, value]) => renderCardField(label, value));
}

function getDraftStorageKey(category) {
  const normalizedCategory = (category || "").trim().toLowerCase();
  switch (normalizedCategory) {
    case "temp":
      return `temp-form-draft-${normalizedCategory || "temp"}`;
    case "dgu":
      return `dgu-form-draft-${normalizedCategory || "dgu"}`;
    case "rg":
    case "cp":
      return `rg-form-draft-${normalizedCategory || "rg"}`;
    default:
      return `${normalizedCategory || "form"}-form-draft-${normalizedCategory || "default"}`;
  }
}

export default function Save({ category }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deletingSampleId, setDeletingSampleId] = useState(null);
  const [updatingSampleId, setUpdatingSampleId] = useState(null);
  const [sampleStageDrafts, setSampleStageDrafts] = useState({});
  const [sampleActionError, setSampleActionError] = useState("");
  const [copySuccess, setCopySuccess] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => formatDateInputValue());
  const [searchQuery, setSearchQuery] = useState("");
  const [submittedSearchQuery, setSubmittedSearchQuery] = useState("");

  function onLoadMeasurement(measurement) {
    const draftKey = getDraftStorageKey(category);
    localStorage.setItem(draftKey, JSON.stringify(measurement));
    localStorage.setItem(`${category}-load-data`, JSON.stringify(measurement));
    navigate(`/${category}/set`);
  }

  function copyToClipboard(text) {
    const clipboardText = cleanClipboardText(text);

    // Try modern Clipboard API first
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(clipboardText).then(() => {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      }).catch(err => {
        console.error('Failed to copy with Clipboard API: ', err);
        // Fallback to older method
        fallbackCopyTextToClipboard(clipboardText);
      });
    } else {
      // Fallback for browsers that don't support Clipboard API
      fallbackCopyTextToClipboard(clipboardText);
    }
  }

  function fallbackCopyTextToClipboard(text) {
    // Create a temporary textarea element
    const textArea = document.createElement('textarea');
    textArea.value = text;
    
    // Make it invisible but selectable
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    textArea.style.opacity = '0';
    
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    try {
      const successful = document.execCommand('copy');
      if (successful) {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      } else {
        console.error('Fallback copy failed');
        // Last resort - show alert with text
        alert('Copy failed. Here\'s the text to copy manually:\n\n' + text);
      }
    } catch (err) {
      console.error('Fallback copy error: ', err);
      // Last resort - show alert with text
      alert('Copy failed. Here\'s the text to copy manually:\n\n' + text);
    }
    
    document.body.removeChild(textArea);
  }

  useEffect(() => {
    let cancelled = false;
    let latestRequest = 0;

    const refreshMeasurements = async () => {
      const requestId = ++latestRequest;

      setLoading(true);
      setError("");
      try {
        const rows = await listMeasurements(category);
        if (!cancelled && requestId === latestRequest) {
          setItems(sortOldestFirst(rows));
        }
      } catch (err) {
        if (!cancelled && requestId === latestRequest) {
          setError(err instanceof Error ? err.message : "Could not load records.");
        }
      } finally {
        if (!cancelled && requestId === latestRequest) setLoading(false);
      }
    };

    refreshMeasurements();
    window.addEventListener(MEASUREMENTS_CHANGED_EVENT, refreshMeasurements);

    return () => {
      cancelled = true;
      window.removeEventListener(MEASUREMENTS_CHANGED_EVENT, refreshMeasurements);
    };
  }, [category]);

  const dateFilteredItems = items.filter((m) => isSameLocalDate(m.time, selectedDate));
  const normalizedSearchQuery = submittedSearchQuery.trim().toLowerCase();
  const isSearchActive = normalizedSearchQuery !== "";
  const filteredItems = isSearchActive
    ? items.filter((m) => getSearchableText(m).includes(normalizedSearchQuery))
    : dateFilteredItems;

  const onSearch = () => {
    setSubmittedSearchQuery(searchQuery.trim());
  };

  const onUpdateSampleStage = async (measurement) => {
    const stage = (sampleStageDrafts[measurement.id] ?? measurement.stage ?? "").trim();
    if (!stage) {
      setSampleActionError("Please enter a stage before updating.");
      return;
    }

    setUpdatingSampleId(measurement.id);
    setSampleActionError("");
    try {
      const updatedStage = stage.toUpperCase();
      await updateMeasurementById(measurement.id, { stage: updatedStage }, category);
      setItems((currentItems) =>
        currentItems.map((item) =>
          item.id === measurement.id ? { ...item, stage: updatedStage } : item,
        ),
      );
      setSampleStageDrafts((currentDrafts) => {
        const nextDrafts = { ...currentDrafts };
        delete nextDrafts[measurement.id];
        return nextDrafts;
      });
    } catch (err) {
      setSampleActionError(err instanceof Error ? err.message : "Could not update sample stage.");
    } finally {
      setUpdatingSampleId(null);
    }
  };

  const onDeleteSample = async (measurement) => {
    const confirmed = window.confirm("Delete this sample record? This cannot be undone.");
    if (!confirmed) return;

    setDeletingSampleId(measurement.id);
    setSampleActionError("");
    try {
      await deleteMeasurementsByIds([measurement.id], category);
      setItems((currentItems) => currentItems.filter((item) => item.id !== measurement.id));
      setSampleStageDrafts((currentDrafts) => {
        const nextDrafts = { ...currentDrafts };
        delete nextDrafts[measurement.id];
        return nextDrafts;
      });
    } catch (err) {
      setSampleActionError(err instanceof Error ? err.message : "Could not delete sample record.");
    } finally {
      setDeletingSampleId(null);
    }
  };

  const onDeleteAll = async () => {
    if (dateFilteredItems.length === 0) return;

    const selectedDateLabel = formatSelectedDate(selectedDate);
    const ok = window.confirm(
      `Delete all saved measurements for ${selectedDateLabel}? This cannot be undone.`,
    );
    if (!ok) return;

    setDeleting(true);
    setError("");
    try {
      const idsToDelete = dateFilteredItems.map((item) => item.id);
      await deleteMeasurementsByIds(idsToDelete, category);
      setItems((currentItems) => currentItems.filter((item) => !idsToDelete.includes(item.id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete records.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="save-page-root">
      <h2 className="m3-save-list__title">Saved measurements</h2>
      <p className="m3-save-list__hint">Oldest first · time shown in 12-hour format</p>
      
      {copySuccess && (
        <div className="m3-copy-success">
          ✓ Copied to clipboard!
        </div>
      )}

      <div className="m3-save-toolbar">
        <label className="m3-save-date-field">
          {/* <span className="m3-save-date-field__label">Date</span> */}
          <input
            type="date"
            className="m3-save-date-field__input"
            value={selectedDate}
            onChange={(event) => setSelectedDate(event.target.value || formatDateInputValue())}
          />
        </label>
        <label className="m3-save-search-field">
          <input
            type="search"
            className="m3-save-search-field__input"
            value={searchQuery}
            onChange={(event) => {
              const nextValue = event.target.value.toUpperCase();
              setSearchQuery(nextValue);
              if (nextValue.trim() === "") {
                setSubmittedSearchQuery("");
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                onSearch();
              }
            }}
            placeholder="Search SFO, project, customer, glass"
            aria-label="Search saved measurements"
          />
        </label>
        <button
          type="button"
          className="m3-save-search-btn"
          onClick={onSearch}
          disabled={loading || searchQuery.trim() === ""}
        >
          Search
        </button>
        <button
          type="button"
          className="m3-save-delete-all"
          onClick={onDeleteAll}
          disabled={
            loading ||
            dateFilteredItems.length === 0 ||
            deleting ||
            deletingSampleId !== null ||
            updatingSampleId !== null
          }
        >
          {deleting ? "Deleting…" : "Delete all"}
        </button>
      </div>

      {sampleActionError ? (
        <p className="m3-save-list__state m3-save-list__state--error" role="alert">
          {sampleActionError}
        </p>
      ) : null}

      {loading ? (
        <p className="m3-save-list__state">Loading…</p>
      ) : error ? (
        <p className="m3-save-list__state m3-save-list__state--error" role="alert">
          {error}
        </p>
      ) : items.length === 0 ? (
        <p className="m3-save-list__state">No records saved yet.</p>
      ) : !isSearchActive && dateFilteredItems.length === 0 ? (
        <p className="m3-save-list__state">No records saved for this date.</p>
      ) : filteredItems.length === 0 ? (
        <p className="m3-save-list__state">No matching records for this search.</p>
      ) : (
        <ul className="m3-card-list" aria-label="Saved measurements">
          {filteredItems.map((m) => (
            <li key={m.id} className="m3-card">
              <div className="m3-card__header">
                <p className="m3-card__time">{formatTime12hr(m.time)}</p>
                <div className="m3-card__actions">
                  <button
                    type="button"
                    className="m3-card__load-btn"
                    onClick={() => onLoadMeasurement(m)}
                    title="Load this measurement into the form"
                    aria-label="Load measurement data"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    className="m3-card__copy-btn"
                    onClick={() => copyToClipboard(formatCardData(m, category))}
                    title="Copy to clipboard"
                    aria-label="Copy measurement data to clipboard"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M16 1H4C2.9 1 2 1.9 2 3V17H4V3H16V1ZM19 5H8C6.9 5 6 5.9 6 7V21C6 22.1 6.9 23 8 23H19C20.1 23 21 22.1 21 21V7C21 5.9 20.1 5 19 5ZM19 21H8V7H19V21Z" fill="currentColor"/>
                    </svg>
                  </button>
                  {category === "sample" ? (
                    <button
                      type="button"
                      className="m3-card__delete-btn"
                      onClick={() => onDeleteSample(m)}
                      disabled={deletingSampleId !== null || updatingSampleId !== null}
                      aria-label={`Delete sample record ${m.id}`}
                      title="Delete this sample record"
                    >
                      {deletingSampleId === m.id ? "Deleting…" : "Delete"}
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="m3-card__rows">
                {renderCardRows(m, category)}
              </div>
              {category === "sample" ? (
                <div className="m3-sample-stage">
                  <label htmlFor={`sample-stage-${m.id}`}>Stage</label>
                  <div className="m3-sample-stage__controls">
                    <input
                      id={`sample-stage-${m.id}`}
                      className="m3-sample-stage__input"
                      type="text"
                      value={sampleStageDrafts[m.id] ?? m.stage ?? ""}
                      onChange={(event) =>
                        setSampleStageDrafts((currentDrafts) => ({
                          ...currentDrafts,
                          [m.id]: event.target.value.toUpperCase(),
                        }))
                      }
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="m3-sample-stage__button"
                      onClick={() => onUpdateSampleStage(m)}
                      disabled={
                        updatingSampleId !== null ||
                        deletingSampleId !== null ||
                        (sampleStageDrafts[m.id] ?? m.stage ?? "").trim() === ""
                      }
                    >
                      {updatingSampleId === m.id ? "Updating…" : "Update stage"}
                    </button>
                  </div>
                </div>
              ) : null}
              {category !== "sample" ? (
                <MeasurementQrCode
                  collapsible
                  category={category === "rg" && m.glassCategory === "cp" ? "cp" : category}
                  values={m}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
