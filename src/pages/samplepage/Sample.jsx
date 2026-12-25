import { useEffect, useState } from "react";
import "../rgpage/style.css";
import { addMeasurement } from "../../lib/indexedDb";
import { copyMeasurementToClipboard } from "../../lib/measurementClipboard";
import { getSampleFields, SAMPLE_TYPES } from "../../lib/sampleMeasurement";
import "./style.css";

const DRAFT_KEY = "sample-form-draft-sample";

function readStoredMeasurement(key) {
  try {
    const storedValue = localStorage.getItem(key);
    return storedValue ? JSON.parse(storedValue) : null;
  } catch {
    return null;
  }
}

function isSampleType(value) {
  return SAMPLE_TYPES.some((sampleType) => sampleType.value === value);
}

export default function Sample() {
  const [draft] = useState(() => readStoredMeasurement(DRAFT_KEY));
  const [type, setType] = useState(() => isSampleType(draft?.type) ? draft.type : "sgu");
  const [values, setValues] = useState(() => draft?.values ?? {});
  const [stage, setStage] = useState(() => draft?.stage ?? "");
  const [saveStatus, setSaveStatus] = useState({ type: "idle", message: "" });
  const fields = getSampleFields(type);

  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ type, values, stage }));
  }, [type, values, stage]);

  useEffect(() => {
    const loadedData = localStorage.getItem("sample-load-data");
    if (!loadedData) return;

    try {
      const measurement = JSON.parse(loadedData);
      if (!isSampleType(measurement.type)) {
        throw new Error("Saved sample has an unsupported type.");
      }

      setType(measurement.type);
      setValues(
        Object.fromEntries(
          getSampleFields(measurement.type).map(({ key }) => [key, measurement[key] ?? ""]),
        ),
      );
      setStage(measurement.stage ?? "");
    } catch (error) {
      console.error("Failed to load sample data:", error);
      setSaveStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Could not load sample data.",
      });
    } finally {
      localStorage.removeItem("sample-load-data");
    }
  }, []);

  const onSave = async () => {
    setSaveStatus({ type: "idle", message: "" });

    if (!stage.trim()) {
      setSaveStatus({ type: "error", message: "Please enter Stage." });
      return;
    }

    const emptyField = fields.find(({ key }) => !String(values[key] ?? "").trim());
    if (emptyField) {
      setSaveStatus({ type: "error", message: `Please enter ${emptyField.label}.` });
      return;
    }

    const measurement = {
      time: new Date().toISOString(),
      type,
      stage: stage.trim().toUpperCase(),
      ...Object.fromEntries(fields.map(({ key }) => [key, String(values[key]).trim()])),
    };

    try {
      await addMeasurement(measurement, "sample");
      const copied = await copyMeasurementToClipboard(measurement, "sample");
      setSaveStatus({
        type: "success",
        message: copied ? "Saved to IndexedDB and copied to clipboard." : "Saved to IndexedDB. Copy failed.",
      });
      setValues({});
      setStage("");
      localStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      setSaveStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Save failed.",
      });
    }
  };

  const onClear = () => {
    setValues({});
    setStage("");
    setSaveStatus({ type: "idle", message: "" });
    localStorage.removeItem(DRAFT_KEY);
  };

  return (
    <div className="set-page-root m3-form">
      <div className="m3-actions m3-actions--top">
        <button
          type="button"
          className="m3-button m3-button--filled m3-button--clear m3-button--full"
          onClick={onClear}
        >
          Clear
        </button>
      </div>

      <div className="sample-type-select">
        <label htmlFor="sample-type">Type</label>
        <select
          id="sample-type"
          className="m3-outlined-text-field__input"
          value={type}
          onChange={(event) => {
            setType(event.target.value);
            setSaveStatus({ type: "idle", message: "" });
          }}
        >
          {SAMPLE_TYPES.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      <div className="m3-outlined-text-field">
        <input
          id="sample-stage"
          className="m3-outlined-text-field__input"
          type="text"
          placeholder=" "
          value={stage}
          onChange={(event) => setStage(event.target.value.toUpperCase())}
          autoComplete="off"
          required
        />
        <label htmlFor="sample-stage" className="m3-outlined-text-field__label">
          Stage
        </label>
      </div>

      {fields.map(({ key, label, inputType }) => (
        <div className="m3-outlined-text-field" key={key}>
          <input
            id={`sample-${key}`}
            className="m3-outlined-text-field__input"
            type={inputType}
            placeholder=" "
            value={values[key] ?? ""}
            onChange={(event) => {
              const nextValue = inputType === "text"
                ? event.target.value.toUpperCase()
                : event.target.value;
              setValues((currentValues) => ({ ...currentValues, [key]: nextValue }));
            }}
            autoComplete="off"
          />
          <label htmlFor={`sample-${key}`} className="m3-outlined-text-field__label">
            {label}
          </label>
        </div>
      ))}

      <div className="m3-actions">
        <button
          type="button"
          className="m3-button m3-button--filled m3-button--save m3-button--full"
          onClick={onSave}
        >
          Save
        </button>
        {saveStatus.message ? (
          <div
            className={`m3-status m3-status--${saveStatus.type}`}
            role={saveStatus.type === "error" ? "alert" : "status"}
          >
            {saveStatus.message}
          </div>
        ) : null}
      </div>
    </div>
  );
}
