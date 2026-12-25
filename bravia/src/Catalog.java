package tv.afterburn.preview;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import javax.net.ssl.HttpsURLConnection;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** User-submitted catalog searches only. Call from a worker thread. */
public final class Catalog {
    private Catalog() {}
    private static final int MAX_BYTES = 256 * 1024;
    private static final int MAX_ITEMS = 12;
    private static final long TTL_MS = 5 * 60_000L;
    private static final Map<String, Entry> cache = new LinkedHashMap<>(16, .75f, true);
    private static final ArrayDeque<Long> appleCalls = new ArrayDeque<>();
    private static final ArrayDeque<Long> mazeCalls = new ArrayDeque<>();
    private static final ArrayDeque<Long> wikiCalls = new ArrayDeque<>();
    // Match a film itself. Reject descriptions of soundtracks, film series and people.
    private static final Pattern FILM = Pattern.compile(
            "^(?:(?:Upcoming|Lost|Unreleased) )?(?:((?:18|19|20)\\d{2}) )?"
            + "(?:[\\p{L}\\p{N}–'-]+ ){0,10}film(?: (?:directed )?by (.+))?$",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern SUFFIX = Pattern.compile(
            " \\((?:((?:18|19|20)\\d{2}) )?[^()]*?\\bfilm\\)$", Pattern.CASE_INSENSITIVE);

    private static final class Entry {
        final String json;
        final long time = now();
        Entry(String json) { this.json = json; }
    }

    private static long now() { return System.nanoTime() / 1_000_000L; }

    public static String search(String query, String category, String country) {
        final String term = query == null ? "" : query.trim();
        final boolean shows = "shows".equals(category);
        final boolean music = "music".equals(category);
        if (!shows && !music && !"movies".equals(category)) return error("Unknown category");
        if (term.isEmpty() || term.length() > 120 || term.matches("(?s).*\\p{Cntrl}.*"))
            return error("Enter a title or artist up to 120 characters");
        if (music && (country == null || !country.matches("[a-zA-Z]{2}")))
            return error("Choose a two-letter country code");
        final String region = music ? country.toUpperCase(Locale.ROOT) : "";
        final String key = category + "/" + region + "/" + term;
        synchronized (cache) {
            long t = now();
            cache.values().removeIf(entry -> t - entry.time >= TTL_MS);
            Entry cached = cache.get(key);
            if (cached != null) return cached.json;
            ArrayDeque<Long> calls = shows ? mazeCalls : music ? appleCalls : wikiCalls;
            long window = shows ? 10_000L : 60_000L;
            while (!calls.isEmpty() && t - calls.peekFirst() >= window) calls.removeFirst();
            if (calls.size() >= 20) return error("Search limit reached. Try again shortly");
            calls.addLast(t);
        }

        try {
            String q = URLEncoder.encode(term, "UTF-8").replace("+", "%20");
            String endpoint = shows ? "https://api.tvmaze.com/search/shows?q=" + q
                    : music ? "https://itunes.apple.com/search?term=" + q
                    + "&media=music&entity=song&country=" + region + "&limit=" + MAX_ITEMS
                    : "https://en.wikipedia.org/w/rest.php/v1/search/page?q=" + q
                    + (term.matches("(?i).*\\bfilm$") ? "" : "%20film") + "&limit=20";
            String raw = request(endpoint);
            if (raw == null) return error("Search limit reached. Try again shortly");
            JSONArray rows = shows ? new JSONArray(raw)
                    : new JSONObject(raw).getJSONArray(music ? "results" : "pages");
            JSONArray results = new JSONArray();
            Set<Long> seen = new HashSet<>();
            for (int i = 0; i < rows.length() && results.length() < MAX_ITEMS; i++) {
                JSONObject row = rows.optJSONObject(i);
                if (shows && row != null) row = row.optJSONObject("show");
                if (row == null) continue;
                String title = text(row, shows ? "name" : music ? "trackName" : "title");
                long id = row.optLong(music ? "trackId" : "id", 0L);
                if (id <= 0 || title.isEmpty() || !seen.add(id)) continue;
                String date = text(row, shows ? "premiered" : "releaseDate");
                String year = date.matches("[0-9]{4}-.*") ? date.substring(0, 4) : "";
                String art = "", artist, genre;
                if (shows) {
                    JSONObject network = row.optJSONObject("network");
                    if (network == null) network = row.optJSONObject("webChannel");
                    artist = text(network, "name");
                    JSONArray genres = row.optJSONArray("genres");
                    genre = genres == null ? "" : clean(genres.opt(0));
                    String image = text(row.optJSONObject("image"), "medium");
                    if (image.matches("https://static\\.tvmaze\\.com/uploads/images/medium_portrait/[0-9]+/[0-9]+\\.(jpg|png|webp)"))
                        art = image;
                } else if (music) {
                    // Apple's promotional artwork and previews require a store promotion.
                    artist = text(row, "artistName");
                    genre = text(row, "primaryGenreName");
                } else {
                    Matcher film = FILM.matcher(text(row, "description"));
                    if (!film.matches()) continue;
                    year = film.group(1) == null ? "" : film.group(1);
                    artist = film.group(2) == null ? "" : film.group(2);
                    Matcher suffix = SUFFIX.matcher(title);
                    if (suffix.find()) {
                        if (year.isEmpty() && suffix.group(1) != null) year = suffix.group(1);
                        title = title.substring(0, suffix.start());
                    }
                    genre = "Film";
                }
                results.put(new JSONObject().put("title", title).put("artist", artist)
                        .put("year", year).put("art", art).put("genre", genre)
                        .put("id", Long.toString(id)).put("kind", shows ? "show" : music ? "song" : "movie"));
            }
            String json = new JSONObject().put("results", results).put("error", "").toString();
            synchronized (cache) {
                cache.put(key, new Entry(json));
                if (cache.size() > 16) cache.remove(cache.keySet().iterator().next());
            }
            return json;
        } catch (SocketTimeoutException e) {
            return error("Search timed out. Try again");
        } catch (IOException | JSONException | RuntimeException e) {
            return error("Catalog unavailable. Try again");
        }
    }

    private static String request(String endpoint) throws IOException { return request(endpoint, MAX_BYTES); }
    static String request(String endpoint, int most) throws IOException {
        HttpsURLConnection http = (HttpsURLConnection) new URL(endpoint).openConnection();
        long deadline = now() + 6000L;
        try {
            http.setConnectTimeout(2500);
            http.setReadTimeout(3000);
            http.setInstanceFollowRedirects(false);
            http.setUseCaches(false);
            http.setRequestProperty("Accept", "application/json");
            http.setRequestProperty("User-Agent", "AfterburnTV/1.0");
            int status = http.getResponseCode();
            if (status == 429) return null;
            if (status != 200 || http.getContentLengthLong() > most) throw new IOException();
            try (InputStream in = http.getInputStream()) {
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                while (true) {
                    if (now() >= deadline || Thread.currentThread().isInterrupted()) throw new SocketTimeoutException();
                    int n = in.read(buf);
                    if (n == -1) break;
                    if (bytes.size() + n > most) throw new IOException();
                    bytes.write(buf, 0, n);
                }
                return new String(bytes.toByteArray(), StandardCharsets.UTF_8);
            }
        } finally {
            http.disconnect();
        }
    }

    static String text(JSONObject row, String key) {
        return row == null ? "" : clean(row.opt(key));
    }

    static String clean(Object value) {
        if (!(value instanceof String)) return "";
        String s = ((String)value).replaceAll("[<>\\p{Cntrl}]", " ").trim();
        return s.substring(0, Math.min(s.length(), 180));
    }

    private static String error(String message) {
        return "{\"results\":[],\"error\":" + JSONObject.quote(message) + "}";
    }
}
