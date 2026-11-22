import { listMeasurements } from "./indexedDb";

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const LAST_SYNC_KEY = "matrix-qc-data-sync-last-success";
const ENDPOINT_KEY = "matrix-qc-data-sync-endpoint";
const IN_PROGRESS_KEY = "matrix-qc-data-sync-in-progress";
const SUPABASE_URL_KEY = "matrix-qc-data-sync-supabase-url";
const SUPABASE_ANON_KEY_KEY = "matrix-qc-data-sync-supabase-anon-key";
const DEFAULT_SOURCE = "matrix-qc-browser";
const STALE_LOCK_MS = 10 * 60 * 1000;
const DEFAULT_SUPABASE_BATCHES_TABLE = "sync_batches";
const DEFAULT_SUPABASE_RECORDS_TABLE = "sync_records";

const SYNC_GROUPS = [
  {
    key: "cutting",
    label: "Cutting",
    categories: ["rg", "cp"],
  },
  {
    key: "tempering",
    label: "Tempering",
    categories: ["temp"],
  },
  {
    key: "iguDgu",
    label: "IGU/DGU",
    categories: ["dgu"],
  },
];

function readStorageValue(key) {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function writeStorageValue(key, value) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sync should never block measurement entry if browser storage is full.
  }
}

function removeStorageValue(key) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage failures; the next sync attempt can try again.
  }
}

function getConfiguredEndpoint(explicitEndpoint) {
  if (explicitEndpoint) return explicitEndpoint;

  const runtimeEndpoint = readStorageValue(ENDPOINT_KEY);
  if (runtimeEndpoint) return runtimeEndpoint;

  return import.meta.env.VITE_DATA_SYNC_ENDPOINT || "";
}

function getSupabaseConfig(options = {}) {
  const url = (
    options.supabaseUrl ||
    readStorageValue(SUPABASE_URL_KEY) ||
    import.meta.env.VITE_SUPABASE_URL ||
    ""
  ).trim();
  const anonKey = (
    options.supabaseAnonKey ||
    readStorageValue(SUPABASE_ANON_KEY_KEY) ||
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();

  return {
    url: url.replace(/\/+$/, ""),
    anonKey,
    batchesTable:
      options.batchesTable ||
      import.meta.env.VITE_SUPABASE_SYNC_BATCHES_TABLE ||
      DEFAULT_SUPABASE_BATCHES_TABLE,
    recordsTable:
      options.recordsTable ||
      import.meta.env.VITE_SUPABASE_SYNC_RECORDS_TABLE ||
      DEFAULT_SUPABASE_RECORDS_TABLE,
  };
}

function hasSupabaseConfig(options = {}) {
  const { url, anonKey } = getSupabaseConfig(options);
  return Boolean(url && anonKey);
}

function parseDateTime(value) {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

function shouldIncludeRecord(record, sinceIso) {
  const sinceTime = parseDateTime(sinceIso);
  if (!sinceTime) return true;

  const recordTime = parseDateTime(record?.time);
  if (!recordTime) return true;

  return recordTime > sinceTime;
}

function hasActiveSyncLock() {
  const lockTime = parseDateTime(readStorageValue(IN_PROGRESS_KEY));
  if (!lockTime) return false;

  return Date.now() - lockTime < STALE_LOCK_MS;
}

function normalizeRecord(record, category, group) {
  return {
    ...record,
    category,
    department: group.label,
  };
}

function buildSupabaseBatchRow(payload) {
  const counts = payload.counts || {};
  const syncWindow = payload.syncWindow || {};

  return {
    schema_version: payload.schemaVersion || 1,
    source: payload.source || DEFAULT_SOURCE,
    sent_at: payload.sentAt || new Date().toISOString(),
    window_from: syncWindow.from || null,
    window_to: syncWindow.to || payload.sentAt || new Date().toISOString(),
    total_count: counts.total || 0,
    cutting_count: counts.cutting || 0,
    tempering_count: counts.tempering || 0,
    igu_dgu_count: counts.iguDgu || 0,
    raw_payload: payload,
  };
}

function buildSupabaseRecordRows(payload, batchId) {
  const data = payload.data || {};
  const recordGroups = [
    ["cutting", "Cutting", data.cutting || []],
    ["tempering", "Tempering", data.tempering || []],
    ["iguDgu", "IGU/DGU", data.iguDgu || []],
  ];

  return recordGroups.flatMap(([groupKey, fallbackDepartment, records]) =>
    records.map((record) => ({
      batch_id: batchId,
      department: record.department || fallbackDepartment,
      category: record.category || groupKey,
      source_record_id: record.id == null ? null : String(record.id),
      record_time: record.time || null,
      sfo: record.sfo || null,
      customer: record.customer || null,
      project: record.project || null,
      payload: record,
    })),
  );
}

async function supabaseRequest(config, table, init = {}) {
  const response = await fetch(`${config.url}/rest/v1/${table}`, {
    ...init,
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `Supabase data sync failed with ${response.status} ${response.statusText}${
        errorText ? `: ${errorText}` : ""
      }`,
    );
  }

  if (response.status === 204) return null;
  return response.json().catch(() => null);
}

async function syncPayloadToSupabase(payload, options = {}) {
  const config = getSupabaseConfig(options);
  const batchRows = await supabaseRequest(config, config.batchesTable, {
    method: "POST",
    headers: {
      Prefer: "return=representation",
    },
    body: JSON.stringify(buildSupabaseBatchRow(payload)),
  });
  const batchId = Array.isArray(batchRows) ? batchRows[0]?.id : batchRows?.id;

  if (batchId == null) {
    throw new Error("Supabase did not return a sync batch id.");
  }

  const recordRows = buildSupabaseRecordRows(payload, batchId);

  if (recordRows.length > 0) {
    await supabaseRequest(config, config.recordsTable, {
      method: "POST",
      headers: {
        Prefer: "return=minimal",
      },
      body: JSON.stringify(recordRows),
    });
  }

  return {
    status: 201,
    batchId,
    recordsStored: recordRows.length,
  };
}

async function syncPayloadToEndpoint(payload, endpoint, options = {}) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Data sync failed with ${response.status} ${response.statusText}`);
  }

  return {
    status: response.status,
  };
}

async function collectGroupRecords(group, sinceIso) {
  const categoryResults = await Promise.all(
    group.categories.map(async (category) => {
      const rows = await listMeasurements(category);
      return rows
        .filter((row) => shouldIncludeRecord(row, sinceIso))
        .map((row) => normalizeRecord(row, category, group));
    }),
  );

  return categoryResults.flat();
}

export function setDataSyncEndpoint(endpoint) {
  const normalizedEndpoint = (endpoint || "").trim();
  if (normalizedEndpoint) {
    writeStorageValue(ENDPOINT_KEY, normalizedEndpoint);
  } else {
    removeStorageValue(ENDPOINT_KEY);
  }
}

export function getDataSyncEndpoint() {
  return getConfiguredEndpoint();
}

export function setDataSyncSupabaseConfig({ url, anonKey } = {}) {
  const normalizedUrl = (url || "").trim();
  const normalizedAnonKey = (anonKey || "").trim();

  if (normalizedUrl) {
    writeStorageValue(SUPABASE_URL_KEY, normalizedUrl);
  } else {
    removeStorageValue(SUPABASE_URL_KEY);
  }

  if (normalizedAnonKey) {
    writeStorageValue(SUPABASE_ANON_KEY_KEY, normalizedAnonKey);
  } else {
    removeStorageValue(SUPABASE_ANON_KEY_KEY);
  }
}

export function getDataSyncSupabaseConfig() {
  const { url, anonKey, batchesTable, recordsTable } = getSupabaseConfig();

  return {
    url,
    hasAnonKey: Boolean(anonKey),
    batchesTable,
    recordsTable,
  };
}

export function getLastSuccessfulDataSync() {
  return readStorageValue(LAST_SYNC_KEY);
}

export async function buildDataSyncPayload(options = {}) {
  const since = options.since ?? getLastSuccessfulDataSync();
  const sentAt = new Date().toISOString();
  const groups = {};
  const counts = {};

  for (const group of SYNC_GROUPS) {
    const records = await collectGroupRecords(group, since);
    groups[group.key] = records;
    counts[group.key] = records.length;
  }

  const totalRecords = Object.values(counts).reduce((sum, count) => sum + count, 0);

  return {
    schemaVersion: 1,
    source: options.source || DEFAULT_SOURCE,
    sentAt,
    syncWindow: {
      from: since || null,
      to: sentAt,
    },
    counts: {
      ...counts,
      total: totalRecords,
    },
    data: groups,
  };
}

export async function syncProductionData(options = {}) {
  const shouldUseSupabase = options.provider === "supabase" || hasSupabaseConfig(options);
  const endpoint = getConfiguredEndpoint(options.endpoint);

  if (!shouldUseSupabase && !endpoint) {
    return {
      ok: false,
      skipped: true,
      reason: "No Supabase config or data sync endpoint configured.",
    };
  }

  if (hasActiveSyncLock()) {
    return {
      ok: false,
      skipped: true,
      reason: "A data sync is already running.",
    };
  }

  writeStorageValue(IN_PROGRESS_KEY, new Date().toISOString());

  try {
    const payload = await buildDataSyncPayload(options);

    if (payload.counts.total === 0 && !options.force) {
      return {
        ok: true,
        skipped: true,
        reason: "No new production data to sync.",
        payload,
      };
    }

    const syncResult = shouldUseSupabase
      ? await syncPayloadToSupabase(payload, options)
      : await syncPayloadToEndpoint(payload, endpoint, options);

    writeStorageValue(LAST_SYNC_KEY, payload.syncWindow.to);

    return {
      ok: true,
      skipped: false,
      provider: shouldUseSupabase ? "supabase" : "endpoint",
      ...syncResult,
      payload,
    };
  } finally {
    removeStorageValue(IN_PROGRESS_KEY);
  }
}

export function startDataSyncScheduler(options = {}) {
  if (typeof window === "undefined") {
    return () => {};
  }

  let stopped = false;
  let timeoutId = null;
  const intervalMs = options.intervalMs || TWO_HOURS_MS;

  const runSync = async () => {
    if (stopped) return;

    try {
      const result = await syncProductionData(options);
      if (options.onSyncComplete) {
        options.onSyncComplete(result);
      }
    } catch (err) {
      console.error("Production data sync failed:", err);
      if (options.onSyncError) {
        options.onSyncError(err);
      }
    } finally {
      if (!stopped) {
        timeoutId = window.setTimeout(runSync, intervalMs);
      }
    }
  };

  timeoutId = window.setTimeout(runSync, options.syncImmediately ? 0 : intervalMs);

  return () => {
    stopped = true;
    if (timeoutId != null) {
      window.clearTimeout(timeoutId);
    }
  };
}
