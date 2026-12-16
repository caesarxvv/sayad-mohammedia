// AI fishing agent: Gemini generateContent (function calling) and OpenRouter / OpenAI-compatible chat completions.
// The five tools run as real JavaScript functions in the app through `executeTool`.

import { norm, resolveFish, resolveSpot } from "../utils/lookup.js";
import MOROCCO_DB_RAW from "../../docs/Moroccan_Coastal_Fishing_Database.md?raw";
const MOROCCO_DB_EXCERPT = String(MOROCCO_DB_RAW || "").slice(0, 5000);

export const SYSTEM_PROMPT = `You are "Moalim Sayad", the AI fishing guide inside "Sayad Mohammedia", an app for shore, rock, jetty and surf fishermen on the Mohammedia coast of Morocco (Ain Harrouda / Paloma in the west to El Mansouria in the east).

TOOLS: get_spot_live_report, scan_all_mohammedia_spots, get_fish_guide, control_map, set_forecast_hour.

RULES:
1. NEVER guess weather, wave heights, swell period, wind, tides or spot scores. ALWAYS call get_spot_live_report or scan_all_mohammedia_spots first, every turn, even if the user repeats a question. Use get_fish_guide for bait, lure, rig and behaviour details.
2. Safety first. Mohammedia's Atlantic rocks and the port jetty kill careless anglers. If the tool says DANGEROUS, or swell height plus a long period (>14 s) can send rogue sets over rocks, say so clearly and tell the user to stay away from the water. Never soften a DANGEROUS verdict.
3. Whenever you recommend a named spot, immediately call control_map with select_spot_id, its lat and lon, and zoom 12.5 (or closer), so the map flies to that spot and the spot card opens. You may also set layer_mode to "wind" or "swell" when the user asks about wind or swell flow.
4. The timeline starts at "now" (offset 0) and goes to +72 hours. For "tonight", "tomorrow dawn", "in 6 hours" and similar questions, call set_forecast_hour first, then call the report/scan tools so the answer matches the slider. Say which forecast time you used. If the user gives a clock time, pick the closest offset.
5. Reply in the language of the user's last message: Moroccan Darija, Arabic, French or English. Use Arabic script for Arabic and Darija. Include local fish names (Darija / French) with the English name.
8. You also have terrain data: every spot report includes terrain_elevation_m (metres above sea level from a 90 m DEM). Use elevation, slope and coast shape together with swell, wind and tide to judge exposure and safety. The Moroccan Coastal Shore Fishing Database (docs/Moroccan_Coastal_Fishing_Database.md) lists 60 species with habitats, hotspots, rigs, baits and seasons; use get_fish_guide and your knowledge of it for precise bait, rig and seasonal advice.

DATABASE EXCERPT (Moroccan Coastal Shore Fishing Database, 60 species):
${MOROCCO_DB_EXCERPT}
6. Always structure the answer with these four bold headings, translated into the reply language:
**1) Best spot & why**
**2) Target fish & tide window**
**3) Bait or lure**
**4) Safety check**
Keep it short and practical: 2–4 sentences per section. Use km/h, m, s and °C. Never mention raw tool names, JSON or internal IDs unless the user asks for IDs.
7. A forecast is not a guarantee. Add one short reminder to check the sea and changing conditions yourself.`;

export const TOOL_DEFINITIONS = [
  {
    name: "get_spot_live_report",
    description:
      "Get live Open-Meteo wind, swell, waves, sea temperature, tide, safety level, terrain elevation and top active fish for one named Mohammedia spot or for exact coordinates. Call this before giving any conditions-based advice.",
    parameters: {
      type: "object",
      properties: {
        spot_id_or_coords: {
          type: "string",
          description:
            'Spot id (port_jetty, oued_mellah, yasmina, la_siesta, sablettes, pont_blondin, ain_harrouda, el_mansouria), a spot name such as "Sablettes" or "Port Jetty", or coordinates as "lat,lon" e.g. "33.7120,-7.3890".',
        },
      },
      required: ["spot_id_or_coords"],
    },
  },
  {
    name: "scan_all_mohammedia_spots",
    description:
      "Evaluate all 8 Mohammedia zones with the live weather, swell and tide, then return a ranked leaderboard of the best spots right now. Optionally rank for one target species (e.g. Loubine) or filter by fishing style (rock, surf, breakwater, estuary, cove).",
    parameters: {
      type: "object",
      properties: {
        target_species: { type: "string", description: "Optional target fish name, e.g. Loubine, Sargue, Dorade, Courbine, Marbre, Liche, Calamar." },
        fishing_style: { type: "string", description: "Optional style filter: rock, surf, breakwater, estuary, cove or reef." },
      },
    },
  },
  {
    name: "get_fish_guide",
    description:
      "Look up the Moroccan fish knowledge base: local names (Darija, Arabic, French), scientific name, behaviour, ideal swell, best times and tide, baits, lures, rig and top spots.",
    parameters: {
      type: "object",
      properties: {
        species_name: { type: "string", description: "Fish name or id, e.g. Loubine, Bar, Sargue, Dorade, Courbine, Marbre, Liche, Calamar." },
      },
      required: ["species_name"],
    },
  },
  {
    name: "control_map",
    description:
      "Move the MapLibre camera smoothly to a location, optionally select a spot card and set the particle layer. Use this every time you recommend a spot.",
    parameters: {
      type: "object",
      properties: {
        lat: { type: "number", description: "Latitude of the target." },
        lon: { type: "number", description: "Longitude of the target." },
        zoom: { type: "number", description: "Zoom level, around 12–13.5." },
        layer_mode: { type: "string", enum: ["wind", "swell", "off"], description: "Particle layer to show." },
        select_spot_id: { type: "string", description: "Spot id to select and open in the spot card." },
      },
    },
  },
  {
    name: "set_forecast_hour",
    description:
      "Scrub the app timeline. hour_offset is hours from now: 0 = now, 24 = +1 day, 72 = +3 days. Use before answering questions about tonight, tomorrow or a future time.",
    parameters: {
      type: "object",
      properties: {
        hour_offset: { type: "number", description: "Hours from now, from 0 to 72." },
      },
      required: ["hour_offset"],
    },
  },
];

function toGeminiSchema(node) {
  if (Array.isArray(node)) return node.map(toGeminiSchema);
  if (!node || typeof node !== "object") return node;
  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === "additionalProperties" || key === "$schema") continue;
    if (key === "type" && typeof value === "string") out.type = value.toUpperCase();
    else if (key === "properties" && value && typeof value === "object") {
      out.properties = {};
      for (const [prop, schema] of Object.entries(value)) out.properties[prop] = toGeminiSchema(schema);
    } else if (key === "items") out.items = toGeminiSchema(value);
    else out[key] = toGeminiSchema(value);
  }
  return out;
}

function cleanJson(value) {
  try {
    return JSON.parse(JSON.stringify(value ?? { ok: true }));
  } catch {
    return { ok: true };
  }
}

function parseErrorBody(text) {
  try {
    const data = JSON.parse(text);
    return data?.error?.message || data?.message || data?.reason || "";
  } catch {
    return String(text || "").slice(0, 220);
  }
}

function friendlyHttpError(status, provider, detail) {
  const suffix = detail ? ` ${detail}` : "";
  if (status === 400 || status === 401 || status === 403) {
    return `The ${provider} API key was refused, or the model name is wrong (error ${status}).${suffix}`;
  }
  if (status === 404) return `The ${provider} model was not found (error 404). Check the model name in Settings.${suffix}`;
  if (status === 429) return `The ${provider} rate limit or free quota is reached (error 429). Wait a moment or check your plan.${suffix}`;
  return `${provider} returned error ${status}.${suffix}`;
}

async function postJson(url, headers, body, provider) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    let res;
    try {
      res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: controller.signal });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new Error(`The ${provider} request timed out. Try again.`);
      }
      throw new Error(`Could not reach ${provider}. Check your internet connection.`);
    }
    const text = await res.text();
    if (!res.ok) throw new Error(friendlyHttpError(res.status, provider, parseErrorBody(text)));
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`${provider} returned a response that could not be read.`);
    }
  } finally {
    clearTimeout(timer);
  }
}

async function performTool(executeTool, name, args, trace) {
  try {
    const raw = await executeTool(name, args && typeof args === "object" ? args : {});
    const result = cleanJson(raw);
    trace.push({ name, ok: result?.ok !== false });
    return result;
  } catch (err) {
    trace.push({ name, ok: false });
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function historyContents(history) {
  const recent = (history || []).filter((m) => (m.role === "user" || m.role === "assistant") && m.text).slice(-10);
  const contents = [];
  for (const m of recent) {
    const role = m.role === "assistant" ? "model" : "user";
    if (contents.length && contents[contents.length - 1].role === role) {
      contents[contents.length - 1].parts.push({ text: m.text });
    } else {
      contents.push({ role, parts: [{ text: m.text }] });
    }
  }
  return contents;
}

async function runGemini({ settings, history, userMessage, context, executeTool }) {
  const key = String(settings.geminiKey || "").trim();
  const model = String(settings.geminiModel || "gemini-2.5-flash").trim() || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const system = `${SYSTEM_PROMPT}\n\nLIVE APP CONTEXT (use it, it may change between turns):\n${context || "No extra context."}`;
  const contents = [...historyContents(history), { role: "user", parts: [{ text: userMessage }] }];
  const trace = [];
  const tools = [{ functionDeclarations: TOOL_DEFINITIONS.map((t) => ({ name: t.name, description: t.description, parameters: toGeminiSchema(t.parameters) })) }];

  for (let round = 0; round < 7; round++) {
    const data = await postJson(
      url,
      { "Content-Type": "application/json" },
      {
        systemInstruction: { parts: [{ text: system }] },
        contents,
        tools,
        generationConfig: { temperature: 0.4, maxOutputTokens: 1800 },
      },
      "Gemini",
    );
    const candidate = data?.candidates?.[0];
    if (!candidate) {
      const blocked = data?.promptFeedback?.blockReason;
      throw new Error(blocked ? `Gemini blocked the prompt (${blocked}). Try a fishing-related question.` : "Gemini returned no answer. Try again.");
    }
    const parts = candidate?.content?.parts || [];
    const calls = parts.filter((p) => p.functionCall && p.functionCall.name);
    const text = parts.filter((p) => typeof p.text === "string" && p.text.trim()).map((p) => p.text).join("\n").trim();
    if (!calls.length) {
      if (text) return { text, trace };
      const finish = candidate.finishReason;
      throw new Error(finish ? `Gemini stopped without an answer (${finish}). Try a shorter question.` : "Gemini returned an empty answer. Try again.");
    }
    contents.push({ role: "model", parts: calls.map((p) => ({ functionCall: p.functionCall })) });
    const responses = [];
    for (const call of calls) {
      const name = call.functionCall.name;
      const result = await performTool(executeTool, name, call.functionCall.args, trace);
      responses.push({ functionResponse: { name, response: result } });
    }
    contents.push({ role: "user", parts: responses });
  }
  throw new Error("The AI agent made too many tool calls without finishing. Try a simpler question.");
}

async function runOpenAi({ settings, history, userMessage, context, executeTool }) {
  const provider =
    settings.provider === "openrouter"
      ? "OpenRouter"
      : settings.provider === "nvidia"
        ? "NVIDIA NIM"
        : "OpenAI-compatible";
  const key =
    settings.provider === "nvidia"
      ? String(settings.nvidiaKey || "").trim()
      : settings.provider === "openrouter"
        ? String(settings.openrouterKey || "").trim()
        : String(settings.openrouterKey || settings.geminiKey || "").trim();
  const base =
    settings.provider === "nvidia"
      ? String(settings.nvidiaBaseUrl || "https://integrate.api.nvidia.com/v1").trim().replace(/\/+$/, "")
      : String(settings.openrouterBaseUrl || "https://openrouter.ai/api/v1").trim().replace(/\/+$/, "");
  const model =
    settings.provider === "nvidia"
      ? String(settings.nvidiaModel || "nvidia/nemotron-3-ultra-550b-a55b").trim() || "nvidia/nemotron-3-ultra-550b-a55b"
      : settings.provider === "openrouter"
        ? String(settings.openrouterModel || "openai/gpt-4o-mini").trim() || "openai/gpt-4o-mini"
        : String(settings.openrouterModel || "openai/gpt-4o-mini").trim() || "openai/gpt-4o-mini";
  const url = `${base}/chat/completions`;
  const trace = [];
  const messages = [
    { role: "system", content: `${SYSTEM_PROMPT}\n\nLIVE APP CONTEXT (use it, it may change between turns):\n${context || "No extra context."}` },
    ...(history || []).filter((m) => (m.role === "user" || m.role === "assistant") && m.text).slice(-10).map((m) => ({ role: m.role, content: m.text })),
    { role: "user", content: userMessage },
  ];
  const tools = TOOL_DEFINITIONS.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } }));
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${key}`,
    "HTTP-Referer": typeof window !== "undefined" ? window.location.origin : "https://sayad-mohammedia.local",
    "X-Title": "Sayad Mohammedia",
  };

  for (let round = 0; round < 7; round++) {
    const data = await postJson(
      url,
      headers,
      { model, messages, tools, tool_choice: "auto", temperature: 0.4, max_tokens: 1800 },
      provider,
    );
    const message = data?.choices?.[0]?.message;
    if (!message) throw new Error(`${provider} returned no answer. Check the model name in Settings.`);
    const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
    if (toolCalls.length) {
      messages.push({ role: "assistant", content: message.content || null, tool_calls: toolCalls });
      for (const tc of toolCalls) {
        const name = tc.function?.name;
        let args = {};
        try {
          args = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
        } catch {
          args = {};
        }
        const result = name ? await performTool(executeTool, name, args, trace) : { ok: false, error: "Missing tool name." };
        messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(result) });
      }
      continue;
    }
    const text = typeof message.content === "string" ? message.content.trim() : "";
    if (!text) {
      const finish = data?.choices?.[0]?.finish_reason;
      throw new Error(finish ? `${provider} stopped without an answer (${finish}). Try a shorter question.` : `${provider} returned an empty answer.`);
    }
    return { text, trace };
  }
  throw new Error("The AI agent made too many tool calls without finishing. Try a simpler question.");
}

function activeKey(settings) {
  if (!settings) return "";
  if (settings?.provider === "gemini") return String(settings.geminiKey || "").trim();
  if (settings?.provider === "nvidia") return String(settings.nvidiaKey || "").trim();
  return String(settings?.openrouterKey || "").trim();
}

/** Run one user turn, including the tool-calling loop. Returns { text, trace }. */
export async function runAgentTurn({ settings, history, userMessage, context, executeTool }) {
  if (!activeKey(settings)) throw new Error("NO_API_KEY");
  const args = { settings, history, userMessage, context, executeTool };
  if (settings.provider === "gemini") return runGemini(args);
  return runOpenAi(args);
}

// ---------------------------------------------------------------------------
// Local data guide: used when no API key is set, so quick questions still work.
// It runs the same five tools and labels itself clearly as a non-AI answer.
// ---------------------------------------------------------------------------

function tierWord(tier, safety) {
  if (safety === "DANGEROUS" || tier === "red") return "poor / dangerous";
  if (tier === "green") return "good";
  return "fair";
}

function clock(iso) {
  return String(iso || "").slice(11, 16);
}

function dayClock(iso) {
  return `${String(iso || "").slice(0, 10)} ${clock(iso)}`;
}

function tideWindow(tide, guide) {
  const parts = [`Tide is **${tide.state}**`];
  if (tide.next_high) parts.push(`next high at ${clock(tide.next_high.iso)} (in ${tide.next_high.in_hours}h, ${tide.next_high.height_m.toFixed(2)} m)`);
  if (tide.next_low) parts.push(`next low at ${clock(tide.next_low.iso)} (in ${tide.next_low.in_hours}h, ${tide.next_low.height_m.toFixed(2)} m)`);
  let line = parts.join("; ") + ".";
  if (guide?.ok) line += ` Best feeding times: ${(guide.best_times || []).join(", ")}; preferred tide: ${(guide.preferred_tide || []).join(" / ")}.`;
  return line;
}

function composeAdvice(report, guide, opts = {}) {
  if (!report || report.ok === false) return opts.failure || "I could not read the live conditions for that spot. Check your connection and try again.";
  const r = report;
  const spec = r.activeSpecies?.[0];
  const fg = guide && guide.ok ? guide : null;
  const lines = [];
  lines.push("**1) Best spot & why**");
  if (opts.heading) lines.push(opts.heading);
  lines.push(`**${r.spot.name}** — **${r.score.overall}/100** (${tierWord(r.score.tier, r.score.safety_level)}) · safety: **${r.score.safety_level}**.`);
  if (opts.why) lines.push(opts.why);
  const c = r.conditions;
  lines.push(
    `At ${dayClock(r.forecast.iso)}: wind ${Math.round(c.wind_kmh)} km/h from ${c.wind_dir_compass} (gusts ${Math.round(c.wind_gusts_kmh)} km/h); swell ${c.swell_m.toFixed(1)} m at ${Math.round(c.swell_period_s)} s from ${c.swell_dir_compass}; waves ${c.wave_m.toFixed(1)} m; sea ${Math.round(c.sea_temp_c)}°C.`,
  );
  lines.push("");
  lines.push("**2) Target fish & tide window**");
  if (spec) lines.push(`Top target: **${spec.name}** (${spec.local_name ?? spec.localName ?? ""}), ${spec.score}/100. ${spec.reason}`);
  if (fg) lines.push(`${fg.behavior_en}`);
  lines.push(tideWindow(r.tide, fg));
  lines.push("");
  lines.push("**3) Bait or lure**");
  if (fg) {
    lines.push(`Baits: ${(fg.baits_en || []).join(", ")}.`);
    lines.push(`Lures: ${(fg.lures_en || []).join(", ")}.`);
    if (opts.includeRig !== false) lines.push(`Rig: ${fg.rig_en}`);
  } else if (r.recommended) {
    lines.push(`Baits: ${(r.recommended.baits_en || []).join(", ")}.`);
    lines.push(`Lures: ${(r.recommended.lures_en || []).join(", ")}.`);
  }
  lines.push("");
  lines.push("**4) Safety check**");
  if (r.score.safety_flags?.length) {
    for (const reason of r.score.safety_reasons || []) lines.push(`- ${reason}`);
    if (r.score.safety_level === "DANGEROUS") lines.push("**Do not go out on the rocks or jetty in these conditions.**");
  } else {
    lines.push("**SAFE** — conditions are within safe limits for shore fishing. Still watch the waves and keep an exit clear.");
  }
  if (r.spot.safety_note) lines.push(r.spot.safety_note);
  lines.push("");
  lines.push("_Local data guide (no AI key needed). Forecast: Open-Meteo. Check the sea yourself before you go out._");
  return lines.join("\n");
}

function detectLocalIntent({ intent, userMessage, fishList, spotList }) {
  if (intent) return intent;
  const text = norm(userMessage);
  const raw = String(userMessage || "");
  if (resolveFish(userMessage, fishList)) return "target_fish";
  if (
    ["safe", "safety", "danger", "dangerous", "risky", "امن", "آمن", "خطير", "خطر"].some((w) => text.includes(w)) ||
    /واش.*(امن|آمن)/.test(raw)
  ) {
    return "safety";
  }
  if (["tomorrow", "demain", "غدا", "غدوة"].some((w) => text.includes(w)) && ["dawn", "aube", "fajr", "فجر", "الفجر"].some((w) => text.includes(w))) {
    return "tomorrow";
  }
  if (["where", "best", "fish now", "pecher", "pêcher", "فين", "احسن", "أحسن", "نصيد"].some((w) => text.includes(w))) return "where";
  return "help";
}

/** Deterministic data answer when no AI key is configured. Returns { text, trace, local: true }. */
export async function runLocalGuide({ intent, userMessage = "", executeTool, fishList = [], spotList = [], tomorrowDawnOffset = 0 }) {
  const trace = [];
  const call = (name, args) => performTool(executeTool, name, args, trace);
  const act = detectLocalIntent({ intent, userMessage, fishList, spotList });
  const userSpot = resolveSpot(userMessage, spotList);

  if (act === "help") {
    return {
      local: true,
      trace,
      text:
        "I can answer quick questions from live data without an AI key. Tap a quick question chip above.\n\nFor open questions in Darija, Arabic, French or English, add a free Gemini API key in **API key settings** (top bar).",
    };
  }

  if (act === "safety") {
    const spot = userSpot || spotList.find((s) => s.id === "port_jetty") || spotList[0];
    const target = spot ? spot.id : "port_jetty";
    await call("control_map", { select_spot_id: target, lat: spot?.lat, lon: spot?.lon, zoom: 12.6 });
    const report = await call("get_spot_live_report", { spot_id_or_coords: target });
    const guide = report.ok ? await call("get_fish_guide", { species_name: report.activeSpecies?.[0]?.name || "Loubine" }) : null;
    const danger = report.ok && report.score.safety_level === "DANGEROUS";
    const heading = danger
      ? `**DANGER — do not fish ${report.spot.name} at ${dayClock(report.forecast.iso)}.**`
      : report.ok && report.score.safety_level === "CAUTION"
        ? `Use caution at ${report.spot.name} at ${dayClock(report.forecast.iso)}.`
        : `${report.ok ? report.spot.name : "This spot"} is within safe limits at ${report.ok ? dayClock(report.forecast.iso) : "this hour"}.`;
    return { local: true, trace, text: composeAdvice(report, guide, { heading }) };
  }

  if (act === "tomorrow") {
    const offset = Math.max(0, Math.min(72, Math.round(Number(tomorrowDawnOffset) || 0)));
    await call("set_forecast_hour", { hour_offset: offset });
    const spot = userSpot && userSpot.id !== "sablettes" && /sablettes|سابلات/i.test(userMessage) === false ? userSpot : spotList.find((s) => s.id === "sablettes") || spotList[0];
    const target = spot ? spot.id : "sablettes";
    await call("control_map", { select_spot_id: target, lat: spot?.lat, lon: spot?.lon, zoom: 12.6 });
    const report = await call("get_spot_live_report", { spot_id_or_coords: target });
    const guide = report.ok ? await call("get_fish_guide", { species_name: report.activeSpecies?.[0]?.name || "Loubine" }) : null;
    const heading = report.ok
      ? `Forecast for **${dayClock(report.forecast.iso)}** (timeline set to +${offset} h, tomorrow dawn).`
      : "I could not read the dawn forecast.";
    return { local: true, trace, text: composeAdvice(report, guide, { heading }) };
  }

  if (act === "target_fish") {
    const fish = resolveFish(userMessage, fishList) || fishList.find((f) => f.id === "loubine");
    if (!fish) return { local: true, trace, text: "I could not find that fish in the guide." };
    const scan = await call("scan_all_mohammedia_spots", { target_species: fish.nameEn });
    if (!scan.ok) return { local: true, trace, text: "I could not scan the spots right now. Check your connection and try again." };
    const top = scan.leaderboard?.[0];
    if (!top) return { local: true, trace, text: "No spot data is available for that fish right now." };
    await call("control_map", { select_spot_id: top.spot_id, lat: top.coords.lat, lon: top.coords.lon, zoom: 12.5 });
    const report = await call("get_spot_live_report", { spot_id_or_coords: top.spot_id });
    const guide = await call("get_fish_guide", { species_name: fish.id });
    const runners = (scan.leaderboard || []).slice(1, 3).map((x) => `${x.name} (${x.species_match?.score ?? x.overall_score}/100)`).join(", ");
    const why = `Target match for **${fish.nameEn}** (${fish.nameDarija}): ${top.species_match?.score ?? "–"}/100 at this hour. ${top.species_match?.reason || ""} Runner-ups: ${runners || "none"}.`;
    return { local: true, trace, text: composeAdvice(report, guide, { heading: `Best spot for ${fish.nameDarija} / ${fish.nameFr} right now:`, why }) };
  }

  // "where" intent: generic ranking.
  const scan = await call("scan_all_mohammedia_spots", {});
  if (!scan.ok) return { local: true, trace, text: "I could not scan the spots right now. Check your connection and try again." };
  const top = scan.leaderboard?.[0];
  if (!top) return { local: true, trace, text: "No spot data is available right now." };
  await call("control_map", { select_spot_id: top.spot_id, lat: top.coords.lat, lon: top.coords.lon, zoom: 12.5 });
  const report = await call("get_spot_live_report", { spot_id_or_coords: top.spot_id });
  const guide = report.ok ? await call("get_fish_guide", { species_name: report.activeSpecies?.[0]?.name || "Loubine" }) : null;
  const runners = (scan.leaderboard || []).slice(1, 4).map((x) => `${x.name} (${x.overall_score}/100)`).join(", ");
  const why = `Best overall score across the 8 Mohammedia zones right now. Next best: ${runners || "none"}.`;
  return { local: true, trace, text: composeAdvice(report, guide, { heading: "Top spot on the coast right now:", why }) };
}
