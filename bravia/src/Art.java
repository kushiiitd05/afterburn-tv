package tv.afterburn.preview;
import android.app.Activity;
import android.graphics.*;
import android.webkit.WebResourceResponse;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

/**
 * This repository ships placeholder pictures only. The real ones are fetched on the viewer's own TV from open
 * services (see art-online.txt), one at a time, scaled down and kept, so each is asked for once.
 * A build without art-online.txt never goes online for pictures.
 */
final class Art {
    interface Ready { void picture(String name); }
    private static final String AGENT="AfterburnTV/0.7 (Android TV launcher)";
    private static final int LIMIT=6_000_000;
    private static File dir;
    private static volatile boolean stop;

    static WebResourceResponse saved(Activity host,String path){
        if(!on(host)||!path.matches("/(fusion/art|fusion/thumb|edition/assets)/[a-zA-Z0-9_-]+\\.(jpg|png)"))return null;
        File f=new File(folder(host),(path.contains("/thumb/")?"t-":"")+path.substring(path.lastIndexOf('/')+1));
        if(!f.isFile())return null;
        try{return new WebResourceResponse(path.endsWith("png")?"image/png":"image/jpeg",null,new FileInputStream(f));}catch(IOException e){return null;}
    }
    private static synchronized File folder(Activity host){
        if(dir==null){dir=new File(host.getFilesDir(),"pictures");dir.mkdirs();}
        return dir;
    }
    private static Boolean online;
    private static synchronized boolean on(Activity host){
        if(online==null)try(InputStream in=host.getAssets().open("art-online.txt")){online=true;}catch(IOException none){online=false;}
        return online;
    }
    static void quit(){stop=true;}

    static void fetchMissing(Activity host,Ready ready){
        stop=false;
        Map<String,String[]> todo=new LinkedHashMap<>();
        try(BufferedReader in=new BufferedReader(new InputStreamReader(host.getAssets().open("art-online.txt"),StandardCharsets.UTF_8))){
            for(String line;(line=in.readLine())!=null;){
                String[] row=line.split("\\|",3);
                if(row.length==3&&!new File(folder(host),"t-"+row[0]).isFile())todo.put(row[0],new String[]{row[1],row[2]});
            }
        }catch(IOException none){return;}
        if(todo.isEmpty())return;
        Thread t=new Thread(()->run(host,todo,ready),"art");
        t.setPriority(Thread.MIN_PRIORITY);t.start();
    }
    private static void run(Activity host,Map<String,String[]> todo,Ready ready){
        try{
            Map<String,String> wiki=wikipedia(todo);
            for(Map.Entry<String,String[]> e:todo.entrySet()){
                String name=e.getKey(),kind=e.getValue()[0],value=e.getValue()[1],url=null;
                if(kind.equals("wiki"))url=wiki.get(value);
                if(kind.equals("film"))url="https://images.metahub.space/poster/medium/"+value+"/img";
                if(kind.equals("isbn"))url="https://covers.openlibrary.org/b/isbn/"+value+"-L.jpg?default=false";
                if(kind.equals("caa"))url="https://coverartarchive.org/release-group/"+value+"/front-500";
                if(kind.equals("tvmaze"))url="https://static.tvmaze.com/uploads/images/original_untouched/"+value;
                if(url==null)continue;
                for(int go=0;go<3&&!stop;go++){
                    byte[] b=null;
                    try{b=download(url,0);}
                    catch(Busy wait){Thread.sleep(15000L*(go+1));continue;}
                    catch(IOException ignored){}
                    if(b!=null&&keep(host,name,b))ready.picture(name);
                    break;
                }
                if(stop)return;
                Thread.sleep(700);
            }
        }catch(InterruptedException|RuntimeException ignored){}
    }
    /** One question for all titles, following renamed pages. */
    private static Map<String,String> wikipedia(Map<String,String[]> todo){
        Map<String,String> out=new HashMap<>();
        StringBuilder titles=new StringBuilder();
        for(String[] v:todo.values())if(v[0].equals("wiki")){if(titles.length()>0)titles.append('|');titles.append(v[1]);}
        if(titles.length()==0)return out;
        try{
            byte[] b=download("https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=1000&pilicense=any&pilimit=50&titles="+android.net.Uri.encode(titles.toString()),0);
            JSONObject q=new JSONObject(new String(b,StandardCharsets.UTF_8)).getJSONObject("query");
            Map<String,String> moved=new HashMap<>(),pic=new HashMap<>();
            for(String k:new String[]{"normalized","redirects"}){
                JSONArray a=q.optJSONArray(k);
                for(int i=0;a!=null&&i<a.length();i++)moved.put(a.getJSONObject(i).getString("from"),a.getJSONObject(i).getString("to"));
            }
            JSONArray pages=q.getJSONArray("pages");
            for(int i=0;i<pages.length();i++){
                JSONObject thumb=pages.getJSONObject(i).optJSONObject("thumbnail");
                if(thumb!=null)pic.put(pages.getJSONObject(i).getString("title"),thumb.getString("source"));
            }
            for(String[] v:todo.values())if(v[0].equals("wiki")){
                String t=v[1];
                for(int hop=0;hop<4&&moved.containsKey(t);hop++)t=moved.get(t);
                if(pic.containsKey(t))out.put(v[1],pic.get(t));
            }
        }catch(IOException|JSONException ignored){}
        return out;
    }
    private static final class Busy extends IOException{}
    private static boolean allowed(String h){
        return h!=null&&(h.equals("en.wikipedia.org")||h.equals("upload.wikimedia.org")||h.equals("thumb.wikimedia.org")||h.equals("coverartarchive.org")||h.equals("images.metahub.space")||
            h.equals("covers.openlibrary.org")||h.equals("static.tvmaze.com")||h.equals("archive.org")||h.endsWith(".archive.org"));
    }
    private static byte[] download(String url,int hops)throws IOException{
        URL u=new URL(url.replaceFirst("^http:","https:"));
        if(hops>5||!allowed(u.getHost()))throw new IOException("host");
        HttpsURLConnection c=(HttpsURLConnection)u.openConnection();
        try{
            c.setConnectTimeout(8000);c.setReadTimeout(12000);c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent",AGENT);
            int code=c.getResponseCode();
            if(code>=300&&code<400&&c.getHeaderField("Location")!=null)return download(new URL(u,c.getHeaderField("Location")).toString(),hops+1);
            if(code==429||code==503)throw new Busy();
            if(code!=200)throw new IOException("status "+code);
            try(InputStream in=c.getInputStream()){
                ByteArrayOutputStream b=new ByteArrayOutputStream();
                byte[] buf=new byte[16384];
                for(int n;(n=in.read(buf))!=-1;){if(b.size()+n>LIMIT)throw new IOException("size");b.write(buf,0,n);}
                return b.toByteArray();
            }
        }finally{c.disconnect();}
    }
    private static boolean keep(Activity host,String name,byte[] b){
        BitmapFactory.Options o=new BitmapFactory.Options();
        o.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(b,0,b.length,o);
        int side=Math.max(o.outWidth,o.outHeight),bound=name.startsWith("rb19")?1600:1000;
        if(side<=0)return false;
        o.inJustDecodeBounds=false;o.inSampleSize=1;
        while(side/(o.inSampleSize*2)>=bound)o.inSampleSize*=2;
        Bitmap full=BitmapFactory.decodeByteArray(b,0,b.length,o);
        if(full==null)return false;
        full=fit(full,Math.min(1f,bound/(float)Math.max(full.getWidth(),full.getHeight())));
        Bitmap small=fit(full,Math.min(1f,Math.max(170f/full.getWidth(),240f/full.getHeight())));
        // The small copy is written last: its presence means the pair is complete.
        return save(full,new File(folder(host),name))&&save(small,new File(folder(host),"t-"+name));
    }
    private static Bitmap fit(Bitmap a,float by){
        return by>=1f?a:Bitmap.createScaledBitmap(a,Math.max(1,Math.round(a.getWidth()*by)),Math.max(1,Math.round(a.getHeight()*by)),true);
    }
    private static boolean save(Bitmap a,File to){
        File tmp=new File(to.getPath()+".part");
        try(FileOutputStream out=new FileOutputStream(tmp)){
            if(!a.compress(a.hasAlpha()?Bitmap.CompressFormat.PNG:Bitmap.CompressFormat.JPEG,88,out))return false;
        }catch(IOException e){tmp.delete();return false;}
        return tmp.renameTo(to);
    }
}
