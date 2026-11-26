const QR_FORMAT = "matrix-qc-measurement";
const QR_VERSION = 1;
const MAX_QR_BYTES = 2000;

const MEASUREMENT_FIELDS = {
  rg: [
    "sfo",
    "customer",
    "standerd",
    "glassType",
    "glassThickness",
    "glassCategory",
    "width",
    "height",
  ],
  cp: [
    "sfo",
    "customer",
    "standerd",
    "glassType",
    "glassThickness",
    "glassCategory",
    "width",
    "height",
  ],
  temp: [
    "sfo",
    "customer",
    "project",
    "standerd",
    "width",
    "height",
    "specThickness",
    "glassType",
    "glassTemp",
    "glassProcessing",
    "zebra",
    "rollerwave",
    "rollerwaveInput",
    "edgeLift",
    "edgeLiftInput",
    "overallBow",
    "overallBowInput",
    "fragmentation",
    "fragmentationInput",
    "stress",
    "stressInput",
    "handoverTo",
    "operator",
  ],
  dgu: [
    "sfo",
    "customer",
    "project",
    "standerd",
    "glassType",
    "firstGlass",
    "spacerThickness",
    "bite",
    "secondGlass",
    "interlayerType",
    "interlayerThickness",
    "thirdGlass",
    "width",
    "height",
    "edgeDeletion",
    "edgeDeletionInput",
    "parallelism",
    "parallelismInput",
    "measuredSiliconeBite",
    "measuredSiliconeBiteInput",
    "totalBite",
    "totalBiteInput",
    "make",
    "deltaT",
    "deltaTInput",
    "base",
    "catlist",
  ],
};

const MEANINGFUL_FIELDS = {
  rg: ["sfo", "customer", "standerd", "glassType", "width", "height"],
  cp: ["sfo", "customer", "standerd", "glassType", "width", "height"],
  temp: [
    "sfo",
    "customer",
    "project",
    "standerd",
    "width",
    "height",
    "glassType",
    "rollerwave",
    "edgeLift",
    "overallBow",
    "fragmentation",
    "stress",
  ],
  dgu: [
    "sfo",
    "customer",
    "project",
    "standerd",
    "firstGlass",
    "spacerThickness",
    "bite",
    "secondGlass",
    "interlayerType",
    "interlayerThickness",
    "thirdGlass",
    "width",
    "height",
    "edgeDeletion",
    "parallelism",
    "measuredSiliconeBite",
    "totalBite",
    "deltaT",
    "base",
    "catlist",
  ],
};

function normalizeCategory(category) {
  return typeof category === "string" ? category.trim().toLowerCase() : "";
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function getUtf8Length(value) {
  return new TextEncoder().encode(value).length;
}

function pickMeasurementFields(category, values) {
  if (!isPlainObject(values)) {
    throw new Error("QR code does not contain valid measurement values.");
  }

  const pickedValues = {};
  for (const field of MEASUREMENT_FIELDS[category]) {
    if (!Object.hasOwn(values, field)) continue;

    const value = values[field];
    if (
      value !== null &&
      typeof value !== "string" &&
      typeof value !== "number" &&
      typeof value !== "boolean"
    ) {
      throw new Error(`QR code contains an invalid value for ${field}.`);
    }
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new Error(`QR code contains an invalid value for ${field}.`);
    }

    pickedValues[field] = value;
  }

  if (Object.keys(pickedValues).length === 0) {
    throw new Error("QR code does not contain supported measurement fields.");
  }
  return pickedValues;
}

export function hasMeaningfulMeasurementValues(category, values) {
  const normalizedCategory = normalizeCategory(category);
  const fields = MEANINGFUL_FIELDS[normalizedCategory];
  if (!fields || !isPlainObject(values)) return false;

  return fields.some((field) => {
    const value = values[field];
    if (typeof value === "number") return value > 0;
    return typeof value === "string" && value.trim() !== "";
  });
}

export function createMeasurementQrText(category, values) {
  const normalizedCategory = normalizeCategory(category);
  if (!MEASUREMENT_FIELDS[normalizedCategory]) {
    throw new Error("This measurement type cannot be shared with a QR code.");
  }

  const payload = JSON.stringify({
    format: QR_FORMAT,
    version: QR_VERSION,
    category: normalizedCategory,
    values: pickMeasurementFields(normalizedCategory, values),
  });

  if (getUtf8Length(payload) > MAX_QR_BYTES) {
    throw new Error("These values are too large to fit in a QR code.");
  }
  return payload;
}

export function parseMeasurementQrText(text) {
  if (typeof text !== "string" || getUtf8Length(text) > MAX_QR_BYTES) {
    throw new Error("QR code data is too large or invalid.");
  }

  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("This QR code is not valid Matrix QC measurement data.");
  }

  const category = normalizeCategory(payload?.category);
  if (
    payload?.format !== QR_FORMAT ||
    payload?.version !== QR_VERSION ||
    !MEASUREMENT_FIELDS[category]
  ) {
    throw new Error("This QR code is not a supported Matrix QC measurement.");
  }

  return {
    category,
    values: pickMeasurementFields(category, payload.values),
  };
}

export function getMeasurementDraftStorageKey(category) {
  const normalizedCategory = normalizeCategory(category);
  if (normalizedCategory === "rg" || normalizedCategory === "cp") {
    return "rg-form-draft-rg";
  }
  if (normalizedCategory === "temp" || normalizedCategory === "dgu") {
    return `${normalizedCategory}-form-draft-${normalizedCategory}`;
  }
  throw new Error("This measurement type has no set form.");
}

export function getMeasurementSetRoute(category) {
  const normalizedCategory = normalizeCategory(category);
  if (normalizedCategory === "cp") return "/rg/set";
  if (normalizedCategory === "rg" || normalizedCategory === "temp" || normalizedCategory === "dgu") {
    return `/${normalizedCategory}/set`;
  }
  throw new Error("This measurement type has no set form.");
}
