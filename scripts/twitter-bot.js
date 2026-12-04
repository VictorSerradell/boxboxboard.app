// scripts/twitter-bot.js
// BoxBoxBoard Twitter bot. Runs from GitHub Actions
// (.github/workflows/twitter-bot.yml): Tuesdays, Fridays and on demand.
//
// Env:
//   TWITTER_API_KEY, TWITTER_API_SECRET,
//   TWITTER_ACCESS_TOKEN, TWITTER_ACCESS_TOKEN_SECRET  X (Twitter) app keys
//   BBB_API_URL   BoxBoxBoard base URL (default https://www.boxboxboard.app)
//   DRY_RUN=true  print the tweet without posting it (no keys needed)
//   BOT_DAY       force the day of week (0-6, UTC) to test Tuesday/Friday logic
//
// Weeks: the API gives race_week 0-indexed (0 = Week 1). Logs and tweets both
// show the 1-indexed number people see in iRacing.
//
// Real data: without an iRacing session the site only has demo series, with
// made-up tracks. Those are dropped, and any tweet that names tracks is only
// sent when real series for the current season are available. Otherwise the
// bot sends a tweet that names no tracks, or nothing.

"use strict";

const BBB_URL = (process.env.BBB_API_URL || "https://www.boxboxboard.app").replace(/\/$/, "");
const SITE_URL = "https://boxboxboard.app";
const DRY_RUN = process.env.DRY_RUN === "true";
const MAX_TWEET_LENGTH = 280;
const TWITTER_ENV = [
  "TWITTER_API_KEY",
  "TWITTER_API_SECRET",
  "TWITTER_ACCESS_TOKEN",
  "TWITTER_ACCESS_TOKEN_SECRET",
];

// ── BoxBoxBoard data ────────────────────────────────────────────────────────

async function getJson(path) {
  const res = await fetch(`${BBB_URL}${path}`, {
    headers: { Accept: "application/json", "User-Agent": "BoxBoxBoard-bot/1.0" },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`${path} → ${res.status} ${res.statusText}`);
  return res.json();
}

// Season and week come from BoxBoxBoard itself, the single source of truth
// for the iRacing calendar.
async function loadCurrentSeason() {
  const data = await getJson("/api/iracing/current-season");
  return {
    year: data.season_year,
    quarter: data.season_quarter,
    week: data.race_week, // 0-indexed, null outside the 12 race weeks
    source: data.source ?? "unknown", // "iracing" or "rule" (calendar fallback)
  };
}

// Without an iRacing session the site answers with demo series (is_demo),
// whose tracks are made up. Those are dropped so the bot never tweets them.
async function fetchRealSeries(year, quarter) {
  const data = await getJson(
    `/api/iracing/series-seasons?season_year=${year}&season_quarter=${quarter}`,
  );
  const all = Array.isArray(data) ? data : [];
  const real = all.filter(
    (s) =>
      !s.is_demo &&
      (s.season_year === undefined || Number(s.season_year) === Number(year)) &&
      (s.season_quarter === undefined || Number(s.season_quarter) === Number(quarter)),
  );
  console.log(
    `Series: ${all.length} received, ${real.length} real for ${year} S${quarter}` +
      (real.length ? "" : " (demo data only: tweets will not name tracks)"),
  );
  return real;
}

function trackName(s, weekNum) {
  const w = s.schedules?.find((x) => x.race_week_num === weekNum) ?? s.schedules?.[weekNum];
  return w?.track?.track_name ?? null;
}

// ── Track facts ─────────────────────────────────────────────────────────────

const TRACK_FACTS = [
  { match: ["Spa-Francorchamps", "Spa Francorchamps"], fact: "At just over 7 km, Spa-Francorchamps is the longest circuit on the current F1 calendar, home of the famous Eau Rouge/Raidillon." },
  { match: ["Nordschleife"], fact: "The Nürburgring Nordschleife is about 20.8 km long. Jackie Stewart nicknamed it \"The Green Hell\"." },
  { match: ["Monza"], fact: "Monza opened in 1922 and is known as the Temple of Speed, home of the fastest average lap speeds in F1." },
  { match: ["Suzuka"], fact: "Suzuka is one of the few figure-eight circuits in the world: the track crosses over itself on a bridge." },
  { match: ["Daytona"], fact: "Daytona's oval is banked at 31 degrees in the turns, and its road course uses most of the oval, banking included." },
  { match: ["Talladega"], fact: "Talladega is NASCAR's longest oval at 2.66 miles, with 33-degree banking in the turns." },
  { match: ["Le Mans", "24 Heures"], fact: "The Circuit de la Sarthe at Le Mans is about 13.6 km long. Two chicanes were added to the Mulsanne Straight in 1990." },
  { match: ["Watkins Glen"], fact: "Watkins Glen hosted the United States Grand Prix from 1961 to 1980." },
  { match: ["Road Atlanta"], fact: "Road Atlanta has hosted Petit Le Mans, a 10-hour endurance classic, since 1998." },
  { match: ["Interlagos", "Carlos Pace"], fact: "Interlagos (Autódromo José Carlos Pace) is one of the few anticlockwise circuits that hosts Formula 1." },
  { match: ["Silverstone"], fact: "Silverstone hosted the very first race of the Formula 1 World Championship, in May 1950." },
  { match: ["Laguna Seca"], fact: "Laguna Seca's Corkscrew drops about 18 metres, roughly five and a half storeys, in a few hundred metres." },
  { match: ["Mount Panorama", "Bathurst"], fact: "Mount Panorama at Bathurst is a public road when it isn't a race track, with a 174-metre height difference between its lowest and highest points." },
];

function findTrackFact(series, weekNum) {
  for (const s of series) {
    const track = trackName(s, weekNum);
    if (!track) continue;
    const hit = TRACK_FACTS.find((f) =>
      f.match.some((m) => track.toLowerCase().includes(m.toLowerCase())),
    );
    if (hit) return { track, fact: hit.fact, thisWeek: true };
  }
  const f = TRACK_FACTS[Math.floor(Math.random() * TRACK_FACTS.length)];
  return { track: null, fact: f.fact, thisWeek: false };
}

// ── Tweets ──────────────────────────────────────────────────────────────────

const CATEGORY_LABEL = {
  sports_car: "Sports Car",
  formula_car: "Formula",
  oval: "Oval",
  dirt_oval: "Dirt Oval",
  dirt_road: "Dirt Road",
};
const CATEGORY_EMOJI = {
  "Sports Car": "🏎️",
  Formula: "🏎️",
  Oval: "🏁",
  "Dirt Oval": "🟤",
  "Dirt Road": "🌿",
};

function categoryOf(s, weekNum) {
  const raw = s.schedules?.[weekNum]?.category ?? s.category ?? "";
  const key = String(raw).toLowerCase().replace(/\s+/g, "_");
  return CATEGORY_LABEL[key] ?? (raw || "Other");
}

// Drops whole lines from the end of the body until it fits, instead of
// cutting a word in half.
function fitTweet(head, body, tail) {
  const lines = [...body];
  const build = () => [head, ...lines, tail].join("\n");
  while (lines.length > 1 && build().length > MAX_TWEET_LENGTH) lines.pop();
  const text = build();
  return text.length <= MAX_TWEET_LENGTH ? text : text.slice(0, MAX_TWEET_LENGTH - 1) + "…";
}

function weekChangeTweet(season, series) {
  const { year, quarter, week } = season;
  const head = `🗓️ iRacing ${year} Season ${quarter}, Week ${week + 1} is LIVE!\n`;
  const byCategory = new Map();
  for (const s of series) {
    const track = trackName(s, week);
    if (!track) continue;
    const cat = categoryOf(s, week);
    if (!byCategory.has(cat)) byCategory.set(cat, track);
  }
  const body = [...byCategory].map(
    ([cat, track]) => `${CATEGORY_EMOJI[cat] ?? "🏁"} ${cat}: ${track}`,
  );
  if (!body.length) body.push("New tracks for every series this week.");
  return fitTweet(head, body, `\nPlan your week → ${SITE_URL}\n#iRacing #SimRacing`);
}

function weeklyHighlightTweet(season, series) {
  const { quarter, week } = season;
  const featured = series
    .filter((s) => trackName(s, week))
    .sort((a, b) => (b.official ? 1 : 0) - (a.official ? 1 : 0))
    .slice(0, 3);
  if (!featured.length) return null;
  const body = featured.map((s) => `• ${s.series_name ?? s.season_name} @ ${trackName(s, week)}`);
  return fitTweet(
    `🏁 This weekend in iRacing (S${quarter} W${week + 1}):\n`,
    body,
    `\nFull planner → ${SITE_URL}\n#iRacing #SimRacing`,
  );
}

function trackFactTweet({ fact, thisWeek }) {
  const cta = thisWeek
    ? `Which series race here this week? → ${SITE_URL}`
    : `Find where to race this week → ${SITE_URL}`;
  return fitTweet("🏟️ Did you know?\n", [fact], `\n${cta}\n\n#iRacing #SimRacing #TrackFacts`);
}

function newSeasonTweet({ year, quarter }) {
  return fitTweet(
    `🚀 iRacing ${year} Season ${quarter} has started!\n`,
    ["Explore all series, track rotations & schedules on BoxBoxBoard.", "No login required."],
    `→ ${SITE_URL}\n\n#iRacing #SimRacing`,
  );
}

// ── Main ────────────────────────────────────────────────────────────────────

async function postTweet(text) {
  const missing = TWITTER_ENV.filter((k) => !process.env[k]);
  if (missing.length) {
    throw new Error(`Missing GitHub secrets: ${missing.join(", ")}`);
  }
  const { TwitterApi } = require("twitter-api-v2");
  const client = new TwitterApi({
    appKey: process.env.TWITTER_API_KEY,
    appSecret: process.env.TWITTER_API_SECRET,
    accessToken: process.env.TWITTER_ACCESS_TOKEN,
    accessSecret: process.env.TWITTER_ACCESS_TOKEN_SECRET,
  });
  try {
    const { data } = await client.readWrite.v2.tweet(text);
    console.log(`✅ Tweet published, id ${data.id}`);
  } catch (err) {
    console.error("❌ Error posting tweet:", err.message);
    if (err.code === 429) console.error("Rate limit reached for this X API tier.");
    if (err.code === 401 || err.code === 403) {
      console.error(
        "Check that the four keys belong to the same app and that the app has Read and Write permission (regenerate the access token after changing it).",
      );
    }
    if (err.data) console.error("API response:", JSON.stringify(err.data, null, 2));
    throw err;
  }
}

// Picks the tweet for the day. Only Tuesday, the day the week changes, may
// announce that a week "is LIVE". Tweets that name tracks need real series.
function chooseTweet(day, season, series) {
  if (day === 2) {
    if (season.week === 0) return newSeasonTweet(season);
    if (season.week % 2 === 1) return trackFactTweet(findTrackFact(series, season.week));
    return weekChangeTweet(season, series);
  }
  // Friday (and manual runs on other days): weekend highlight with real
  // tracks, or else a track fact that does not claim to be about this week.
  return weeklyHighlightTweet(season, series) ?? trackFactTweet(findTrackFact([], season.week));
}

function validWeek(week) {
  return Number.isInteger(week) && week >= 0 && week < 12;
}

async function main() {
  const day = process.env.BOT_DAY ? Number(process.env.BOT_DAY) : new Date().getUTCDay();
  const season = await loadCurrentSeason();
  const weekLabel = validWeek(season.week) ? `week ${season.week + 1} of 12` : "no race week";
  console.log(
    `Bot start | day ${day} | ${season.year} S${season.quarter} | ${weekLabel} | season source: ${season.source}${DRY_RUN ? " | DRY RUN" : ""}`,
  );

  if (!validWeek(season.week)) {
    console.log("Outside the 12 race weeks, no tweet today.");
    return;
  }

  let series = [];
  try {
    series = await fetchRealSeries(season.year, season.quarter);
  } catch (err) {
    console.error("Could not fetch series, tweets will not name tracks:", err.message);
  }

  const text = chooseTweet(day, season, series);

  console.log(`📝 Tweet (${text.length} chars):\n${text}\n`);
  if (DRY_RUN) {
    console.log("DRY_RUN=true, not posting.");
    return;
  }
  await postTweet(text);
}

if (require.main === module) {
  main().catch((err) => {
    console.error("💥 Bot failed:", err.message);
    process.exit(1);
  });
}

module.exports = { chooseTweet, weekChangeTweet, weeklyHighlightTweet };
