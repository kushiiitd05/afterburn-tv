package tv.afterburn.preview;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Live sports data for the NBA and F1 pages. No API keys, HTTPS only.
 *
 *  - NBA: ESPN public site API (site.api.espn.com), one small request per day.
 *  - F1 : Jolpica Ergast mirror (api.jolpi.ca), calendar + last race result.
 *
 * Both entry points block (call from a worker thread), never throw, and return a
 * small normalized JSON string, or {"error":"..."}.
 */
final class Sports {
    private static final String UA = "Afterburn-TV";
    private static final int TIMEOUT_MS = 8000;
    private static final int MAX_BYTES = 1500 * 1024;
    private static final int MAX_GAMES = 25;
    private static final long NBA_TTL_MS = 60 * 1000L;
    private static final long F1_TTL_MS = 30 * 60 * 1000L;
    private static final String ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=";
    private static final String JOLPICA = "https://api.jolpi.ca/ergast/f1/";
    private static final Pattern ISO_DATE = Pattern.compile("\\d{4}-\\d{2}-\\d{2}");

    private static final Object LOCK = new Object();
    private static String nbaKey, nbaJson;
    private static long nbaAt;
    private static String f1Json;
    private static long f1At;

    private Sports() {}

    // ------------------------------------------------------------------ NBA

    /** isoDate = TV-local date yyyy-MM-dd (null/invalid = today UTC). Covers -1..+3 days. */
    static String nba(String isoDate) {
        String day = (isoDate != null && ISO_DATE.matcher(isoDate).matches()) ? isoDate : utcDay(0);
        synchronized (LOCK) {
            if (nbaJson != null && day.equals(nbaKey) && System.currentTimeMillis() - nbaAt < NBA_TTL_MS) return nbaJson;
        }
        try {
            String out = buildNba(day);
            synchronized (LOCK) { nbaKey = day; nbaJson = out; nbaAt = System.currentTimeMillis(); }
            return out;
        } catch (Throwable t) {
            synchronized (LOCK) {
                if (nbaJson != null && day.equals(nbaKey)) return markStale(nbaJson);
            }
            return err(t);
        }
    }

    private static String buildNba(String day) throws Exception {
        final int n = 5; // day-1 .. day+3
        final String[] bodies = new String[n];
        final Throwable[] fails = new Throwable[n];
        Thread[] ts = new Thread[n];
        for (int i = 0; i < n; i++) {
            final int idx = i;
            final String ymd = shiftDay(day, i - 1).replace("-", "");
            ts[i] = new Thread(new Runnable() {
                public void run() {
                    try { bodies[idx] = get(ESPN + ymd); } catch (Throwable t) { fails[idx] = t; }
                }
            }, "sports-nba-" + i);
            ts[i].setDaemon(true);
            ts[i].start();
        }
        for (Thread t : ts) t.join(TIMEOUT_MS * 2L);

        List<JSONObject> games = new ArrayList<JSONObject>();
        Set<String> seen = new HashSet<String>();
        int ok = 0;
        Throwable firstFail = null;
        for (int i = 0; i < n; i++) {
            if (bodies[i] == null) { if (firstFail == null) firstFail = fails[i]; continue; }
            ok++;
            JSONArray events = new JSONObject(bodies[i]).optJSONArray("events");
            bodies[i] = null; // free the big string early
            if (events == null) continue;
            for (int k = 0; k < events.length(); k++) {
                JSONObject g = nbaGame(events.optJSONObject(k));
                if (g != null && seen.add(g.getString("id"))) games.add(g);
            }
        }
        if (ok == 0) throw firstFail != null ? new IOException(String.valueOf(firstFail.getMessage())) : new IOException("no response");

        // Keep the MAX_GAMES nearest to "now", then sort chronologically.
        final long now = System.currentTimeMillis();
        if (games.size() > MAX_GAMES) {
            Collections.sort(games, new Comparator<JSONObject>() {
                public int compare(JSONObject a, JSONObject b) {
                    return Long.compare(Math.abs(startMs(a) - now), Math.abs(startMs(b) - now));
                }
            });
            games = new ArrayList<JSONObject>(games.subList(0, MAX_GAMES));
        }
        Collections.sort(games, new Comparator<JSONObject>() {
            public int compare(JSONObject a, JSONObject b) { return Long.compare(startMs(a), startMs(b)); }
        });
        JSONArray arr = new JSONArray();
        for (JSONObject g : games) arr.put(g);
        JSONObject root = new JSONObject();
        root.put("source", "ESPN");
        root.put("updated", isoNow());
        root.put("games", arr);
        if (ok < n) root.put("partial", true);
        return root.toString();
    }

    /** Maps one ESPN event to the normalized game, or null if unusable. */
    private static JSONObject nbaGame(JSONObject ev) throws Exception {
        if (ev == null) return null;
        JSONArray comps = ev.optJSONArray("competitions");
        JSONObject comp = comps == null ? null : comps.optJSONObject(0);
        if (comp == null) return null;
        JSONObject st = ev.optJSONObject("status");
        JSONObject type = st == null ? null : st.optJSONObject("type");
        String state = type == null ? "pre" : type.optString("state", "pre");
        String name = type == null ? "" : type.optString("name", "");
        boolean completed = type != null && type.optBoolean("completed", false);
        String status;
        if (name.contains("POSTPONED") || name.contains("CANCELED")) status = "postponed";
        else if ("in".equals(state)) status = "live";
        else if ("post".equals(state) || completed) status = "final";
        else status = "scheduled";

        JSONObject home = null, away = null;
        JSONArray cs = comp.optJSONArray("competitors");
        if (cs == null) return null;
        for (int i = 0; i < cs.length(); i++) {
            JSONObject c = cs.optJSONObject(i);
            if (c == null) continue;
            JSONObject team = c.optJSONObject("team");
            JSONObject side = new JSONObject();
            side.put("name", team == null ? "" : team.optString("displayName", ""));
            side.put("tri", team == null ? "" : team.optString("abbreviation", ""));
            String score = c.optString("score", "");
            boolean hasScore = ("live".equals(status) || "final".equals(status)) && score.length() > 0;
            if (hasScore) side.put("score", parseIntOr(score, 0)); else side.put("score", JSONObject.NULL);
            if ("home".equals(c.optString("homeAway"))) home = side; else away = side;
        }
        if (home == null || away == null) return null;

        JSONObject g = new JSONObject();
        g.put("id", ev.optString("id", ""));
        g.put("start", normIso(ev.optString("date", "")));
        g.put("status", status);
        g.put("final", "final".equals(status));
        g.put("period", st == null ? 0 : st.optInt("period", 0));
        g.put("clock", "live".equals(status) && st != null ? st.optString("displayClock", "") : "");
        g.put("detail", type == null || "scheduled".equals(status) ? "" : type.optString("shortDetail", "")); // "Final/OT", "Q3 - 4:12"
        g.put("home", home);
        g.put("away", away);
        JSONObject venue = comp.optJSONObject("venue");
        g.put("arena", venue == null ? "" : venue.optString("fullName", ""));
        return g;
    }

    // ------------------------------------------------------------------- F1

    static String f1() {
        synchronized (LOCK) {
            if (f1Json != null && System.currentTimeMillis() - f1At < F1_TTL_MS) return f1Json;
        }
        try {
            String out = buildF1();
            synchronized (LOCK) { f1Json = out; f1At = System.currentTimeMillis(); }
            return out;
        } catch (Throwable t) {
            synchronized (LOCK) { if (f1Json != null) return markStale(f1Json); }
            return err(t);
        }
    }

    private static String buildF1() throws Exception {
        JSONObject cur = new JSONObject(get(JOLPICA + "current.json")).getJSONObject("MRData");
        JSONArray races = cur.getJSONObject("RaceTable").optJSONArray("Races");
        int season = parseIntOr(cur.getJSONObject("RaceTable").optString("season", ""), 0);
        long now = System.currentTimeMillis();
        JSONObject next = findNext(races, now);
        if (next == null && season > 0) {
            // Season finished: look at next year's calendar if it is already published.
            try {
                JSONObject nx = new JSONObject(get(JOLPICA + (season + 1) + ".json")).getJSONObject("MRData");
                JSONArray nr = nx.getJSONObject("RaceTable").optJSONArray("Races");
                if (nr != null && nr.length() > 0) { races = nr; season = season + 1; next = findNext(nr, now); }
            } catch (Throwable ignored) { /* keep current season's calendar */ }
        }

        JSONObject root = new JSONObject();
        root.put("source", "Jolpica-F1 (Ergast)");
        root.put("updated", isoNow());
        root.put("season", season);
        root.put("next", next == null ? JSONObject.NULL : f1Next(next));

        JSONObject last = null;
        try {
            JSONObject lr = new JSONObject(get(JOLPICA + "current/last/results.json")).getJSONObject("MRData");
            JSONArray lraces = lr.getJSONObject("RaceTable").optJSONArray("Races");
            if (lraces != null && lraces.length() > 0) last = f1Last(lraces.getJSONObject(0));
        } catch (Throwable ignored) { /* last result is optional */ }
        root.put("last", last == null ? JSONObject.NULL : last);

        JSONArray cal = new JSONArray();
        if (races != null) {
            for (int i = 0; i < races.length(); i++) {
                JSONObject r = races.getJSONObject(i);
                JSONObject c = new JSONObject();
                c.put("round", parseIntOr(r.optString("round", ""), 0));
                c.put("name", r.optString("raceName", ""));
                c.put("date", r.optString("date", ""));
                cal.put(c);
            }
        }
        root.put("calendar", cal);
        return root.toString();
    }

    /** First race whose start (+3h grace for a race in progress) is not yet past. */
    private static JSONObject findNext(JSONArray races, long now) throws Exception {
        if (races == null) return null;
        for (int i = 0; i < races.length(); i++) {
            JSONObject r = races.getJSONObject(i);
            long start = parseUtc(r.optString("date", ""), r.optString("time", "00:00:00Z"));
            if (start > 0 && start + 3 * 3600 * 1000L >= now) return r;
        }
        return null;
    }

    private static JSONObject f1Next(JSONObject r) throws Exception {
        JSONObject n = new JSONObject();
        JSONObject circuit = r.optJSONObject("Circuit");
        JSONObject loc = circuit == null ? null : circuit.optJSONObject("Location");
        n.put("round", parseIntOr(r.optString("round", ""), 0));
        n.put("name", r.optString("raceName", ""));
        n.put("circuit", circuit == null ? "" : circuit.optString("circuitName", ""));
        n.put("country", loc == null ? "" : loc.optString("country", ""));
        String[][] keys = {
            {"FirstPractice", "FP1"}, {"SecondPractice", "FP2"}, {"ThirdPractice", "FP3"},
            {"SprintQualifying", "Sprint Quali"}, {"Sprint", "Sprint"}, {"Qualifying", "Quali"}};
        List<JSONObject> ss = new ArrayList<JSONObject>();
        for (String[] k : keys) {
            JSONObject s = r.optJSONObject(k[0]);
            if (s != null) ss.add(session(k[1], s.optString("date", ""), s.optString("time", "00:00:00Z")));
        }
        ss.add(session("Race", r.optString("date", ""), r.optString("time", "00:00:00Z")));
        Collections.sort(ss, new Comparator<JSONObject>() {
            public int compare(JSONObject a, JSONObject b) { return a.optString("start").compareTo(b.optString("start")); }
        });
        JSONArray arr = new JSONArray();
        for (JSONObject s : ss) arr.put(s);
        n.put("sessions", arr);
        return n;
    }

    private static JSONObject session(String name, String date, String time) throws Exception {
        JSONObject s = new JSONObject();
        s.put("name", name);
        long ms = parseUtc(date, time);
        s.put("start", ms > 0 ? iso(ms) : date);
        return s;
    }

    private static JSONObject f1Last(JSONObject r) throws Exception {
        JSONObject l = new JSONObject();
        l.put("round", parseIntOr(r.optString("round", ""), 0));
        l.put("name", r.optString("raceName", ""));
        l.put("date", r.optString("date", ""));
        l.put("final", true);
        JSONArray podium = new JSONArray();
        JSONArray results = r.optJSONArray("Results");
        for (int i = 0; results != null && i < results.length() && i < 3; i++) {
            JSONObject x = results.getJSONObject(i);
            JSONObject d = x.optJSONObject("Driver");
            JSONObject c = x.optJSONObject("Constructor");
            JSONObject p = new JSONObject();
            p.put("pos", parseIntOr(x.optString("position", ""), i + 1));
            p.put("driver", d == null ? "" : (d.optString("givenName", "") + " " + d.optString("familyName", "")).trim());
            p.put("team", c == null ? "" : c.optString("name", ""));
            podium.put(p);
        }
        l.put("podium", podium);
        return l;
    }

    // -------------------------------------------------------------- helpers

    /** Blocking HTTPS GET with gzip support and a hard size cap. */
    private static String get(String url) throws IOException {
        HttpsURLConnection c = (HttpsURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(TIMEOUT_MS);
            c.setReadTimeout(TIMEOUT_MS);
            c.setRequestProperty("User-Agent", UA);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("Accept-Encoding", "gzip");
            int code = c.getResponseCode();
            if (code != 200) throw new IOException("HTTP " + code);
            InputStream in = c.getInputStream();
            if ("gzip".equalsIgnoreCase(c.getContentEncoding())) in = new GZIPInputStream(in);
            try {
                ByteArrayOutputStream bo = new ByteArrayOutputStream(32 * 1024);
                byte[] buf = new byte[8192];
                int r;
                while ((r = in.read(buf)) > 0) {
                    if (bo.size() + r > MAX_BYTES) throw new IOException("response too large");
                    bo.write(buf, 0, r);
                }
                return new String(bo.toByteArray(), "UTF-8");
            } finally {
                in.close();
            }
        } finally {
            c.disconnect();
        }
    }

    private static SimpleDateFormat fmt(String p) {
        SimpleDateFormat f = new SimpleDateFormat(p, Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f;
    }

    private static String iso(long ms) { return fmt("yyyy-MM-dd'T'HH:mm:ss'Z'").format(new Date(ms)); }
    private static String isoNow() { return iso(System.currentTimeMillis()); }
    private static String utcDay(int plus) { return shiftDay(fmt("yyyy-MM-dd").format(new Date()), plus); }

    private static String shiftDay(String ymd, int plus) {
        try {
            SimpleDateFormat f = fmt("yyyy-MM-dd");
            Calendar cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"), Locale.US);
            cal.setTime(f.parse(ymd));
            cal.add(Calendar.DAY_OF_MONTH, plus);
            return f.format(cal.getTime());
        } catch (Exception e) {
            return ymd;
        }
    }

    /** "2026-12-20T20:00Z" (ESPN, no seconds) or full ISO -> "2026-12-20T20:00:00Z". */
    private static String normIso(String s) {
        if (s.length() == 17 && s.endsWith("Z")) return s.substring(0, 16) + ":00Z";
        return s;
    }

    private static long parseUtc(String date, String time) {
        try {
            return fmt("yyyy-MM-dd'T'HH:mm:ss'Z'").parse(date + "T" + (time == null || time.length() == 0 ? "00:00:00Z" : time)).getTime();
        } catch (Exception e) {
            return -1;
        }
    }

    private static long startMs(JSONObject g) {
        String st = g.optString("start", "");
        return st.length() > 11 ? parseUtc(st.substring(0, 10), st.substring(11)) : -1;
    }

    private static int parseIntOr(String s, int d) {
        try { return Integer.parseInt(s.trim()); } catch (Exception e) { return d; }
    }

    private static String markStale(String json) {
        try { return new JSONObject(json).put("stale", true).toString(); } catch (Exception e) { return json; }
    }

    private static String err(Throwable t) {
        try {
            String m = t.getMessage();
            return new JSONObject().put("error", t.getClass().getSimpleName() + (m == null ? "" : ": " + m)).toString();
        } catch (Throwable e) {
            return "{\"error\":\"sports unavailable\"}";
        }
    }
}
