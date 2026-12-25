package tv.afterburn.preview;
import android.webkit.WebResourceResponse;
import android.util.LruCache;
import javax.net.ssl.HttpsURLConnection;
import java.net.URL;
import java.io.*;
final class Covers {
    private static final LruCache<String,byte[]> cache=new LruCache<String,byte[]>(4*1024*1024){
        protected int sizeOf(String k,byte[] value){return value.length;}
    };
    static WebResourceResponse get(String path){
        // /covers/film/tt123.jpg is a poster from the film search, /covers/strip/tt123.jpg its small copy.
        boolean film=path.matches("/covers/(film|strip)/tt[0-9]{5,10}[.]jpg");
        if(!film&&!path.matches("/covers/[0-9]+/[0-9]+[.](jpg|webp|png)"))return null;
        HttpsURLConnection http=null;
        try{
            byte[] bytes=cache.get(path);
            if(bytes==null){
                http=(HttpsURLConnection)new URL(film?"https://images.metahub.space/poster/"+(path.contains("/film/")?"medium":"small")+"/"+path.substring(path.lastIndexOf('/')+1,path.length()-4)+"/img":"https://static.tvmaze.com/uploads/images/medium_portrait/"+path.substring(8)).openConnection();
                http.setConnectTimeout(2500);http.setReadTimeout(3000);http.setInstanceFollowRedirects(false);
                if(http.getResponseCode()!=200)return null;
                try(InputStream in=http.getInputStream()){
                    ByteArrayOutputStream b=new ByteArrayOutputStream();
                    byte[] buf=new byte[4096];
                    for(int count;(count=in.read(buf))!=-1;){
                        if(count+b.size()>600000)return null;
                        b.write(buf,0,count);
                    }
                    bytes=b.toByteArray();cache.put(path,bytes);
                }
            }
            return new WebResourceResponse(path.endsWith(".jpg")?"image/jpeg":path.endsWith(".png")?"image/png":"image/webp",null,new ByteArrayInputStream(bytes));
        }catch(IOException ignored){return null;}
        finally{if(http!=null)http.disconnect();}
    }
}
