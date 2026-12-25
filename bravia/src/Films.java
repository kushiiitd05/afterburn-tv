package tv.afterburn.preview;

import java.io.IOException;
import java.net.URLEncoder;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** Any film or series by name, with poster, IMDb rating, cast and story, from the open Cinemeta catalogue. Worker thread only. */
final class Films {
    private Films() {}
    private static final String HOST="https://v3-cinemeta.strem.io";
    private static final int MOST=10;
    private static final Map<String,String> cache=Collections.synchronizedMap(new LinkedHashMap<String,String>(16,.75f,true){
        @Override protected boolean removeEldestEntry(Map.Entry<String,String> e){return size()>20;}
    });

    static String search(String query){
        String term=query.trim();
        if(term.isEmpty()||term.length()>120)return fail("Type a film or series name");
        String saved=cache.get(term.toLowerCase(Locale.ROOT));
        if(saved!=null)return saved;
        ExecutorService pool=Executors.newFixedThreadPool(4);
        try{
            String q=URLEncoder.encode(term,"UTF-8").replace("+","%20");
            Future<List<JSONObject>> films=pool.submit(()->list("movie",q)),shows=pool.submit(()->list("series",q));
            List<JSONObject> a=take(films),b=take(shows);
            if(a==null&&b==null)return fail("The film database did not answer. Try again");
            List<JSONObject> best=merge(term,a==null?new ArrayList<>():a,b==null?new ArrayList<>():b);
            List<Future<JSONObject>> full=new ArrayList<>();
            for(JSONObject m:best)full.add(pool.submit(()->detail(m)));
            // Entries nobody has rated are mostly strays; keep them only when the name matches or nothing else does.
            JSONArray out=new JSONArray(),rest=new JSONArray();
            String want=plain(term);
            for(int i=0;i<best.size();i++){
                JSONObject d=null;
                try{d=full.get(i).get(5,TimeUnit.SECONDS);}catch(ExecutionException|TimeoutException ignored){}
                if(d==null)d=best.get(i);
                (!d.optString("rating").isEmpty()||plain(d.optString("title")).equals(want)&&!d.optString("story").isEmpty()?out:rest).put(d);
            }
            if(out.length()==0)out=rest;
            String json=new JSONObject().put("results",out).put("error","").toString();
            if(out.length()>0)cache.put(term.toLowerCase(Locale.ROOT),json);
            return json;
        }catch(IOException|JSONException e){return fail("The film database did not answer. Try again");}
        catch(InterruptedException e){Thread.currentThread().interrupt();return fail("Search stopped");}
        finally{pool.shutdownNow();}
    }
    private static List<JSONObject> take(Future<List<JSONObject>> f)throws InterruptedException{
        try{return f.get(7,TimeUnit.SECONDS);}catch(ExecutionException|TimeoutException e){return null;}
    }
    private static List<JSONObject> list(String kind,String q)throws IOException,JSONException{
        String raw=Catalog.request(HOST+"/catalog/"+kind+"/top/search="+q+".json",1<<20);
        if(raw==null)throw new IOException("busy");
        JSONArray rows=new JSONObject(raw).optJSONArray("metas");
        List<JSONObject> out=new ArrayList<>();
        for(int i=0;rows!=null&&i<rows.length()&&out.size()<MOST;i++){
            JSONObject r=rows.optJSONObject(i);
            String id=Catalog.text(r,"id"),name=Catalog.text(r,"name"),year=Catalog.text(r,"releaseInfo");
            // No year means an unfinished or stray entry.
            if(!id.matches("tt[0-9]{5,10}")||name.isEmpty()||year.isEmpty())continue;
            out.add(new JSONObject().put("id",id).put("kind",kind).put("title",name).put("year",year.replace('–','-')));
        }
        return out;
    }
    /** Exact names first (films before series), then both lists in turn, in the database's own order. */
    private static List<JSONObject> merge(String term,List<JSONObject> films,List<JSONObject> shows){
        LinkedHashMap<String,JSONObject> all=new LinkedHashMap<>();
        String want=plain(term);
        for(List<JSONObject> from:Arrays.asList(films,shows))for(JSONObject m:from)
            if(plain(m.optString("title")).equals(want)||plain(m.optString("title")+" "+m.optString("year")).equals(want))all.putIfAbsent(m.optString("id"),m);
        for(int i=0;i<MOST;i++){
            if(i<films.size())all.putIfAbsent(films.get(i).optString("id"),films.get(i));
            if(i<shows.size())all.putIfAbsent(shows.get(i).optString("id"),shows.get(i));
        }
        List<JSONObject> out=new ArrayList<>(all.values());
        return out.subList(0,Math.min(MOST,out.size()));
    }
    static String plain(String s){
        return java.text.Normalizer.normalize(s,java.text.Normalizer.Form.NFD).replaceAll("\\p{M}+","").toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+"," ").trim();
    }
    private static JSONObject detail(JSONObject m)throws IOException,JSONException{
        String raw=Catalog.request(HOST+"/meta/"+m.getString("kind")+"/"+m.getString("id")+".json",3<<20);
        if(raw==null)return m;
        JSONObject d=new JSONObject(raw).optJSONObject("meta");
        if(d==null)return m;
        JSONObject out=new JSONObject(m.toString());
        String rating=Catalog.text(d,"imdbRating");
        String story=d.optString("description","").replaceAll("[<>\\p{Cntrl}]"," ").trim();
        return out.put("rating",rating.matches("[0-9](\\.[0-9])?|10(\\.0)?")?rating:"").put("time",Catalog.text(d,"runtime"))
            .put("genre",join(d.optJSONArray("genres"),2)).put("cast",join(d.optJSONArray("cast"),3)).put("by",join(d.optJSONArray("director"),1))
            .put("story",story.substring(0,Math.min(story.length(),400)));
    }
    private static String join(JSONArray a,int most){
        StringBuilder s=new StringBuilder();
        for(int i=0;a!=null&&i<a.length()&&i<most;i++){String x=Catalog.clean(a.opt(i));if(!x.isEmpty())s.append(s.length()>0?", ":"").append(x);}
        return s.toString();
    }
    private static String fail(String why){return "{\"results\":[],\"error\":"+JSONObject.quote(why)+"}";}
}
