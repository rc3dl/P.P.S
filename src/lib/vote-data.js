const DEFAULT_PAGE_SIZE = 500;
const DEFAULT_CONCURRENCY = 3;

function safeCount(value) {
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 ? count : 0;
}

export function buildVoteDashboardSummary(raw = {}) {
  const approvedByProposal = new Map();
  for (const row of Array.isArray(raw.approved_by_proposal) ? raw.approved_by_proposal : []) {
    if (!row?.proposal_id) continue;
    const count = safeCount(row.vote_count);
    approvedByProposal.set(
      row.proposal_id,
      (approvedByProposal.get(row.proposal_id) || 0) + count,
    );
  }

  const weeklyByDay = new Map();
  for (const row of Array.isArray(raw.weekly_approved) ? raw.weekly_approved : []) {
    if (typeof row?.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.day)) continue;
    const calendarDate = new Date(row.day + "T00:00:00.000Z");
    if (Number.isNaN(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== row.day) continue;
    weeklyByDay.set(row.day, (weeklyByDay.get(row.day) || 0) + safeCount(row.count));
  }

  const approvedUserIds = [...new Set(
    (Array.isArray(raw.approved_user_ids) ? raw.approved_user_ids : [])
      .filter((value) => typeof value === "string" && value.length > 0),
  )];

  return {
    totalCount: safeCount(raw.total_count),
    approvedCount: safeCount(raw.approved_count),
    pendingCount: safeCount(raw.pending_count),
    rejectedCount: safeCount(raw.rejected_count),
    reviewedCount: safeCount(raw.approved_count) + safeCount(raw.rejected_count),
    approvedUserIds,
    approvedByProposal: [...approvedByProposal].map(([proposalId, voteCount]) => ({
      proposal_id: proposalId,
      vote_count: voteCount,
    })),
    weeklyVotes: [...weeklyByDay].map(([day, count]) => ({ day, count })).sort((a, b) => a.day.localeCompare(b.day)),
  };
}

export async function fetchPagedRows(loadPage, totalCount, pageSize = DEFAULT_PAGE_SIZE, concurrency = DEFAULT_CONCURRENCY) {
  if (typeof loadPage !== "function") throw new TypeError("loadPage must be a function");
  const total = Number(totalCount);
  if (!Number.isSafeInteger(total) || total < 0) throw new RangeError("totalCount must be a non-negative safe integer");
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 1000) throw new RangeError("pageSize must be between 1 and 1000");
  if (!Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 8) throw new RangeError("concurrency must be between 1 and 8");

  const rows = [];
  for (let batchStart = 0; batchStart < total; batchStart += pageSize * concurrency) {
    const requests = [];
    for (let offset = batchStart; offset < Math.min(total, batchStart + pageSize * concurrency); offset += pageSize) {
      const limit = Math.min(pageSize, total - offset);
      requests.push(Promise.resolve().then(() => loadPage(offset, limit)));
    }
    const pages = await Promise.all(requests);
    for (const page of pages) {
      if (page?.error) throw page.error;
      if (!Array.isArray(page?.data)) throw new Error("A paginated query returned no row array");
      rows.push(...page.data);
    }
  }

  if (rows.length !== total) {
    throw new Error("Paginated query returned " + rows.length + " rows; expected " + total + ".");
  }
  return rows;
}

function isMissingSummaryRpc(error) {
  const code = String(error?.code || "");
  const message = String(error?.message || "");
  return code === "PGRST202" || code === "42883" ||
    /could not find the function|function .* does not exist/i.test(message);
}

async function loadFallbackVoteSummary(client) {
  const countQuery = (status) => {
    let query = client.from("votes").select("id", { count: "exact", head: true });
    if (status) query = query.eq("status", status);
    return query;
  };
  const [totalResult, pendingResult, approvedResult, rejectedResult, tallyResult] = await Promise.all([
    countQuery(null),
    countQuery("pending"),
    countQuery("approved"),
    countQuery("rejected"),
    client.from("vote_tallies").select("proposal_id, vote_count"),
  ]);
  for (const result of [totalResult, pendingResult, approvedResult, rejectedResult, tallyResult]) {
    if (result.error) throw result.error;
  }

  const panamaParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Panama", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const panamaToday = Object.fromEntries(panamaParts.map((part) => [part.type, part.value]));
  const weekStartDate = new Date(Date.UTC(
    Number(panamaToday.year), Number(panamaToday.month) - 1, Number(panamaToday.day) - 6, 5, 0, 0,
  ));
  const weekStartIso = weekStartDate.toISOString();
  const approvedCount = safeCount(approvedResult.count);
  const [approvedUserRows, weeklyRows] = await Promise.all([
    fetchPagedRows(
      (offset, limit) => client.from("votes").select("user_id")
        .eq("status", "approved").order("created_at", { ascending: false })
        .order("id", { ascending: true }).range(offset, offset + limit - 1),
      approvedCount,
    ),
    (async () => {
      const weeklyCount = await client.from("votes").select("id", { count: "exact", head: true })
        .eq("status", "approved").gte("created_at", weekStartIso);
      if (weeklyCount.error) throw weeklyCount.error;
      return fetchPagedRows(
        (offset, limit) => client.from("votes").select("created_at")
          .eq("status", "approved").gte("created_at", weekStartIso)
          .order("created_at", { ascending: true }).order("id", { ascending: true })
          .range(offset, offset + limit - 1),
        safeCount(weeklyCount.count),
      );
    })(),
  ]);

  const weeklyByDay = new Map();
  for (const row of weeklyRows) {
    const date = new Date(row.created_at);
    if (Number.isNaN(date.getTime())) continue;
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Panama", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const day = values.year + "-" + values.month + "-" + values.day;
    weeklyByDay.set(day, (weeklyByDay.get(day) || 0) + 1);
  }

  return buildVoteDashboardSummary({
    total_count: totalResult.count,
    pending_count: pendingResult.count,
    approved_count: approvedResult.count,
    rejected_count: rejectedResult.count,
    approved_user_ids: approvedUserRows.map((row) => row.user_id),
    weekly_approved: [...weeklyByDay].map(([day, count]) => ({ day, count })),
    approved_by_proposal: tallyResult.data || [],
  });
}

export async function loadVoteDashboardSummary(client) {
  if (!client?.rpc || typeof client.from !== "function") throw new TypeError("A Supabase client is required");
  const result = await client.rpc("admin_vote_dashboard_summary");
  if (!result.error) return buildVoteDashboardSummary(result.data || {});
  if (!isMissingSummaryRpc(result.error)) throw result.error;
  return loadFallbackVoteSummary(client);
}
