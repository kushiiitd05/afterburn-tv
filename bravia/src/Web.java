package tv.afterburn.preview;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.TextView;
import android.widget.Toast;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import java.io.ByteArrayInputStream;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * TV browser for directory links. Runs in its own process with its own WebView profile,
 * so third-party pages never share storage or a bridge with the local hub.
 * No JS interface, no file access, no downloads, no popups, no non-web schemes.
 */
public final class Web extends Activity {
    static final String EXTRA_URL="url", EXTRA_QUERY="q";
    private static boolean profileSet;
    static final Set<String> ADS=new HashSet<>(Arrays.asList(
        "doubleclick.net","googlesyndication.com","googleadservices.com","adservice.google.com",
        "popads.net","popcash.net","propellerads.com","adsterra.com","exoclick.com","exosrv.com",
        "juicyads.com","trafficjunky.net","adcash.com","hilltopads.net","clickadu.com","onclkds.com",
        "onclickads.net","a-ads.com","ad-maven.com","admaven.com","mgid.com","taboola.com","outbrain.com",
        "revcontent.com","zeropark.com","pushwhy.com","richpush.co","pushame.com","bidgear.com",
        "yllix.com","highperformanceformat.com","profitableratecpm.com","effectivegatecpm.com",
        "realsrv.com","tsyndicate.com","adskeeper.com","coinzilla.com","dtscout.com","acint.net",
        "histats.com","amung.us","whos.amung.us","disqusads.com","ad.plus","admanmedia.com"));

    WebView w;
    CursorView cursor;
    TextView bar;
    FrameLayout root;
    View fullView;
    WebChromeClient.CustomViewCallback fullCallback;
    String home, query, lastBlocked;
    final Handler ui=new Handler(Looper.getMainLooper());
    final Runnable hideBar=()->{if(bar!=null)bar.animate().alpha(0f).setDuration(400).start();};
    long centerDownAt;
    boolean menuShown,centerArmed,backArmed;

    @Override protected void onCreate(Bundle b){
        super.onCreate(b);
        Uri start=parse(getIntent().getStringExtra(EXTRA_URL));
        if(start==null){finish();return;}
        home=site(start.getHost());
        loadList(getAssets());
        query=clip(getIntent().getStringExtra(EXTRA_QUERY),90);
        if(!profileSet){
            try{WebView.setDataDirectorySuffix("web");}catch(RuntimeException ignored){}
            profileSet=true;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root=new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(14,14,17));
        w=new WebView(this);
        configure(w);
        root.addView(w,new FrameLayout.LayoutParams(-1,-1));
        cursor=new CursorView(this);
        int box=dp(CursorView.BOX);
        root.addView(cursor,new FrameLayout.LayoutParams(box,box));
        root.post(()->cursor.moveTo(root.getWidth()/2f,root.getHeight()/2f));
        bar=new TextView(this);
        bar.setTextColor(Color.WHITE);
        bar.setTextSize(15);
        bar.setBackgroundColor(Color.argb(205,14,14,17));
        int pad=dp(14);
        bar.setPadding(pad,dp(8),pad,dp(8));
        FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(-2,-2,Gravity.TOP|Gravity.CENTER_HORIZONTAL);
        lp.topMargin=dp(12);
        root.addView(bar,lp);
        setContentView(root);
        w.loadUrl(start.toString());
        ui.postDelayed(sweeper,1500);
        say(start.getHost()+"  ·  D-pad moves pointer  ·  OK clicks  ·  CH± scrolls  ·  Menu for options");
    }

    void configure(WebView v){
        v.setBackgroundColor(Color.WHITE);
        WebSettings s=v.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString().replace("; wv",""));
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(v,true);
        v.setDownloadListener((url,agent,disposition,mime,length)->say("Downloads are disabled in Afterburn"));
        v.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                String h=req.getUrl().getHost();
                if(h!=null&&blocked(h.toLowerCase(Locale.ROOT)))
                    return new WebResourceResponse("text/plain","UTF-8",204,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
                return null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                Uri u=req.getUrl();
                String scheme=u.getScheme();
                if(!"https".equals(scheme)&&!"http".equals(scheme)){say("Blocked "+scheme+": link");return true;}
                if(!req.isForMainFrame())return false;
                String h=u.getHost();
                if(h==null||blocked(h.toLowerCase(Locale.ROOT))){say("Blocked ad page");return true;}
                String from=view.getUrl()==null?null:Uri.parse(view.getUrl()).getHost();
                if(req.isRedirect()||site(h).equals(home)||isSearch(h)||(from!=null&&isSearch(from)&&req.hasGesture()))return false;
                lastBlocked=u.toString();
                say("Stopped jump to "+h+"  ·  Menu → Open anyway");
                return true;
            }
            @Override public void onPageStarted(WebView view,String url,Bitmap icon){
                Uri u=Uri.parse(url);
                if(u.getHost()!=null&&!isSearch(u.getHost()))home=site(u.getHost());
            }
            @Override public void onPageCommitVisible(WebView view,String url){if(view==w)sweep();}
            @Override public void onPageFinished(WebView view,String url){if(view==w)sweep();}
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail d){
                Toast.makeText(Web.this,"Page crashed. Closing browser.",Toast.LENGTH_SHORT).show();
                if(view.getParent()!=null)((ViewGroup)view.getParent()).removeView(view);
                view.destroy();
                if(view==w)w=null;
                finish();
                return true;
            }
        });
        v.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onCreateWindow(WebView view,boolean dialog,boolean gesture,android.os.Message m){
                // Click-jack overlays stay until their pop-under "opens". Give them a sink that loads nothing.
                WebView sink=new WebView(Web.this);
                sink.getSettings().setJavaScriptEnabled(false);
                sink.setWebViewClient(new WebViewClient(){
                    @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){remember(r.getUrl());return true;}
                    @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                        return new WebResourceResponse("text/plain","UTF-8",204,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
                    }
                    @Override public void onPageStarted(WebView v,String url,Bitmap icon){if(url!=null)remember(Uri.parse(url));}
                });
                ((WebView.WebViewTransport)m.obj).setWebView(sink);
                m.sendToTarget();
                ui.postDelayed(()->{sink.stopLoading();sink.destroy();},1500);
                say("Pop-up blocked");
                return true;
            }
            @Override public void onCloseWindow(WebView view){}
            @Override public void onShowCustomView(View view,CustomViewCallback cb){
                if(fullView!=null){cb.onCustomViewHidden();return;}
                fullView=view;fullCallback=cb;
                root.addView(view,root.indexOfChild(cursor),new FrameLayout.LayoutParams(-1,-1));
                w.setVisibility(View.INVISIBLE);
                cursor.setVisibility(View.INVISIBLE);
                say("Fullscreen  ·  OK shows pointer  ·  Back exits");
            }
            @Override public void onHideCustomView(){exitFull();}
            @Override public void onPermissionRequest(PermissionRequest r){r.deny();}
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){cb.invoke(origin,false,false);}
            @Override public boolean onJsAlert(WebView view,String url,String msg,JsResult r){r.cancel();return true;}
            @Override public boolean onJsConfirm(WebView view,String url,String msg,JsResult r){r.cancel();return true;}
            @Override public boolean onJsPrompt(WebView view,String url,String msg,String def,JsPromptResult r){r.cancel();return true;}
            @Override public boolean onJsBeforeUnload(WebView view,String url,String msg,JsResult r){r.confirm();return true;}
        });
    }

    void exitFull(){
        if(fullView==null)return;
        root.removeView(fullView);
        fullView=null;
        if(fullCallback!=null)fullCallback.onCustomViewHidden();
        fullCallback=null;
        if(w!=null)w.setVisibility(View.VISIBLE);
        cursor.setVisibility(View.VISIBLE);
    }

    void remember(Uri u){
        String h=u==null?null:u.getHost();
        if(h==null||!("https".equals(u.getScheme())||"http".equals(u.getScheme()))||blocked(h))return;
        ui.post(()->lastBlocked=u.toString());
    }
    private static volatile String[] LIST;
    static void loadList(android.content.res.AssetManager assets){
        if(LIST!=null)return;
        new Thread(()->{
            java.util.ArrayList<String> rows=new java.util.ArrayList<>(80000);
            try(java.io.BufferedReader r=new java.io.BufferedReader(new java.io.InputStreamReader(assets.open("blocklist.txt")))){
                for(String line;(line=r.readLine())!=null;)if(!line.isEmpty())rows.add(line);
            }catch(java.io.IOException ex){android.util.Log.w("AfterburnWeb","blocklist missing");}
            String[] a=rows.toArray(new String[0]);
            Arrays.sort(a);
            LIST=a;
            android.util.Log.i("AfterburnWeb","blocklist "+a.length);
        },"blocklist").start();
    }
    static boolean blocked(String host){
        String[] list=LIST;
        for(String h=host;h.contains(".");h=h.substring(h.indexOf('.')+1)){
            if(ADS.contains(h))return true;
            if(list!=null&&Arrays.binarySearch(list,h)>=0)return true;
        }
        return false;
    }
    /** Removes max-z / full-cover overlays appended to the page. Leaves anything holding video or in fullscreen. */
    static final String SWEEP="(function(){if(!window.__abSweep){window.__abSweep=function(){"+
        "var b=document.body;if(!b)return 0;var n=0,H=location.hostname,A=innerWidth*innerHeight;"+
        "var c=[].slice.call(b.children).concat([].slice.call(document.documentElement.children),[].slice.call(document.querySelectorAll('iframe')));"+
        "for(var i=0;i<c.length;i++){var e=c[i];if(!e||e===b||e.tagName==='HEAD'||e.tagName==='VIDEO'||e.tagName==='SCRIPT'||e.tagName==='STYLE')continue;"+
        "if(e===document.fullscreenElement||(e.contains&&document.fullscreenElement&&e.contains(document.fullscreenElement)))continue;"+
        "if(e.tagName!=='IFRAME'&&e.querySelector('video'))continue;"+
        "var s=getComputedStyle(e);if(s.position!=='fixed'&&s.position!=='absolute')continue;var z=parseInt(s.zIndex)||0;"+
        "var r=e.getBoundingClientRect(),cov=Math.max(0,Math.min(r.right,innerWidth)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0))/A;"+
        "var src=e.tagName==='IFRAME'?(e.src||''):'',foreign=e.tagName==='IFRAME'&&(!src||src.indexOf('about:')===0||src.indexOf(H)<0);"+
        "if(z>=2147480000||(foreign&&s.position==='fixed'&&z>=1000)||(s.position==='fixed'&&z>=99999&&cov>0.3)){e.remove();n++}}"+
        "if(n&&getComputedStyle(b).overflow==='hidden')b.style.overflow='auto';return n};"+
        "new MutationObserver(function(){clearTimeout(window.__abT);window.__abT=setTimeout(window.__abSweep,60)}).observe(document.documentElement,{childList:true,subtree:true})}"+
        "return window.__abSweep()})()";
    void sweep(){
        if(w!=null)w.evaluateJavascript(SWEEP,r->{if(r!=null&&!"0".equals(r)&&!"null".equals(r))android.util.Log.i("AfterburnWeb","removed overlays "+r);});
    }
    final Runnable sweeper=new Runnable(){public void run(){sweep();ui.postDelayed(this,3000);}};
    static boolean isSearch(String host){return host.endsWith("bing.com")||host.endsWith("duckduckgo.com");}

    /** Registrable-domain approximation; good enough to tell a site from an ad jump. */
    static String site(String host){
        if(host==null)return "";
        String[] p=host.toLowerCase(Locale.ROOT).split("\\.");
        if(p.length<=2)return host.toLowerCase(Locale.ROOT);
        String two=p[p.length-2]+"."+p[p.length-1];
        boolean wide=p[p.length-2].length()<=3&&p[p.length-1].length()==2||
            Arrays.asList("pages.dev","github.io","netlify.app","vercel.app","blogspot.com").contains(two);
        return wide?p[p.length-3]+"."+two:two;
    }
    static Uri parse(String s){
        if(s==null)return null;
        Uri u=Uri.parse(s.trim());
        if(!"https".equals(u.getScheme())&&!"http".equals(u.getScheme()))return null;
        if(u.getHost()==null||u.getUserInfo()!=null)return null;
        return u;
    }
    static String clip(String s,int n){
        if(s==null)return "";
        String t=s.trim();
        return t.substring(0,Math.min(n,t.length()));
    }
    int dp(int v){return (int)(v*getResources().getDisplayMetrics().density);}

    void say(String text){
        if(bar==null)return;
        bar.setText(text);
        bar.animate().cancel();
        bar.setAlpha(1f);
        ui.removeCallbacks(hideBar);
        ui.postDelayed(hideBar,4500);
    }

    // ---- remote control ----

    @Override public boolean dispatchKeyEvent(KeyEvent e){
        if(w==null)return super.dispatchKeyEvent(e);
        int k=e.getKeyCode();
        boolean down=e.getAction()==KeyEvent.ACTION_DOWN;
        if(fullView!=null&&cursor.getVisibility()!=View.VISIBLE){
            if(k==KeyEvent.KEYCODE_BACK){if(!down)exitFullFromPage();return true;}
            if(k==KeyEvent.KEYCODE_DPAD_CENTER||k==KeyEvent.KEYCODE_ENTER){
                if(down&&e.getRepeatCount()==0){cursor.setVisibility(View.VISIBLE);cursor.bringToFront();}
                return true;
            }
            return super.dispatchKeyEvent(e);
        }
        switch(k){
            case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_DPAD_DOWN:
            case KeyEvent.KEYCODE_DPAD_LEFT: case KeyEvent.KEYCODE_DPAD_RIGHT:
                if(down)move(k,e.getRepeatCount());
                return true;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER:
                if(down&&e.getRepeatCount()==0){centerDownAt=SystemClock.uptimeMillis();centerArmed=true;}
                else if(down&&e.getRepeatCount()>0&&centerArmed&&SystemClock.uptimeMillis()-centerDownAt>650&&!menuShown){menu();}
                else if(!down&&centerArmed&&!menuShown)click();
                if(!down){menuShown=false;centerArmed=false;}
                return true;
            case KeyEvent.KEYCODE_CHANNEL_UP: case KeyEvent.KEYCODE_PAGE_UP:
                if(down)scroll(0,-0.8f);return true;
            case KeyEvent.KEYCODE_CHANNEL_DOWN: case KeyEvent.KEYCODE_PAGE_DOWN:
                if(down)scroll(0,0.8f);return true;
            case KeyEvent.KEYCODE_MENU: case KeyEvent.KEYCODE_PROG_RED: case KeyEvent.KEYCODE_INFO:
                if(down&&e.getRepeatCount()==0)menu();return true;
            case KeyEvent.KEYCODE_BACK:
                if(down&&e.getRepeatCount()==0)backArmed=true;
                else if(!down&&backArmed&&!e.isCanceled()){backArmed=false;back();}
                return true;
        }
        return super.dispatchKeyEvent(e);
    }

    void exitFullFromPage(){
        w.evaluateJavascript("document.fullscreenElement&&document.exitFullscreen()",null);
        ui.postDelayed(this::exitFull,250);
    }

    void back(){
        if(fullView!=null){exitFullFromPage();return;}
        if(w.canGoBack())w.goBack();
        else finish();
    }

    void move(int key,int repeat){
        float step=dp(Math.min(14+repeat*4,56));
        float dx=0,dy=0;
        if(key==KeyEvent.KEYCODE_DPAD_UP)dy=-step;
        if(key==KeyEvent.KEYCODE_DPAD_DOWN)dy=step;
        if(key==KeyEvent.KEYCODE_DPAD_LEFT)dx=-step;
        if(key==KeyEvent.KEYCODE_DPAD_RIGHT)dx=step;
        float nx=cursor.x+dx, ny=cursor.y+dy;
        float edge=dp(6);
        float maxX=root.getWidth()-edge, maxY=root.getHeight()-edge;
        if(ny<edge){scroll(0,-Math.max(.12f,step/root.getHeight()*2));ny=edge;}
        if(ny>maxY){scroll(0,Math.max(.12f,step/root.getHeight()*2));ny=maxY;}
        if(nx<edge){scroll(-.2f,0);nx=edge;}
        if(nx>maxX){scroll(.2f,0);nx=maxX;}
        cursor.moveTo(nx,ny);
    }

    /** Scrolls the nearest scrollable element under the pointer, else the page. Fractions of the viewport. */
    private long lastScroll;
    void scroll(float fx,float fy){
        // One press glides. Quick or held presses jump: restarting a glide each time only drops frames.
        long now=SystemClock.uptimeMillis();
        String how=now-lastScroll<350?"auto":"smooth";lastScroll=now;
        float d=getResources().getDisplayMetrics().density;
        String js="(function(x,y,fx,fy){var e=document.elementFromPoint(x,y),dx=fx*innerWidth,dy=fy*innerHeight;"+
            "while(e&&e!==document.body&&e!==document.documentElement){var s=getComputedStyle(e);"+
            "if((dy&&/(auto|scroll)/.test(s.overflowY)&&e.scrollHeight>e.clientHeight)||(dx&&/(auto|scroll)/.test(s.overflowX)&&e.scrollWidth>e.clientWidth)){e.scrollBy({left:dx,top:dy,behavior:'"+how+"'});return 1}e=e.parentElement}"+
            "window.scrollBy({left:dx,top:dy,behavior:'"+how+"'});return 0})("+
            (cursor.x/d)+","+(cursor.y/d)+","+fx+","+fy+")";
        w.evaluateJavascript(js,null);
    }

    void click(){
        long t=SystemClock.uptimeMillis();
        float x=cursor.x, y=cursor.y;
        sweep();
        cursor.pulse();
        View target=fullView!=null?fullView:w;
        // Real touch tap: DOWN now, UP ~60 ms later with matching times, like a finger.
        MotionEvent dn=finger(t,t,MotionEvent.ACTION_DOWN,x,y);
        target.dispatchTouchEvent(dn);dn.recycle();
        ui.postDelayed(()->{
            long now=SystemClock.uptimeMillis();
            MotionEvent up=finger(t,now,MotionEvent.ACTION_UP,x,y);
            target.dispatchTouchEvent(up);up.recycle();
        },60);
    }
    static MotionEvent finger(long down,long at,int action,float x,float y){
        MotionEvent.PointerProperties p=new MotionEvent.PointerProperties();
        p.id=0;p.toolType=MotionEvent.TOOL_TYPE_FINGER;
        MotionEvent.PointerCoords c=new MotionEvent.PointerCoords();
        c.x=x;c.y=y;c.pressure=1f;c.size=1f;
        return MotionEvent.obtain(down,at,action,1,new MotionEvent.PointerProperties[]{p},
            new MotionEvent.PointerCoords[]{c},0,0,1f,1f,0,0,android.view.InputDevice.SOURCE_TOUCHSCREEN,0);
    }
    void menu(){
        menuShown=true;
        String page=w.getUrl()==null?"":w.getUrl();
        final java.util.ArrayList<String> labels=new java.util.ArrayList<>();
        final java.util.ArrayList<Runnable> acts=new java.util.ArrayList<>();
        if(!query.isEmpty()){labels.add("Find “"+query+"” on "+home);acts.add(()->findOnSite(query));}
        labels.add("Find a title on "+home+"…");acts.add(()->askAndFind());
        if(lastBlocked!=null){labels.add("Open anyway: "+Uri.parse(lastBlocked).getHost());acts.add(()->{home=site(Uri.parse(lastBlocked).getHost());w.loadUrl(lastBlocked);lastBlocked=null;});}
        labels.add("Back");acts.add(()->{if(w.canGoBack())w.goBack();});
        labels.add("Forward");acts.add(()->{if(w.canGoForward())w.goForward();});
        labels.add("Reload");acts.add(()->w.reload());
        labels.add("Zoom in");acts.add(()->w.zoomIn());
        labels.add("Zoom out");acts.add(()->w.zoomOut());
        labels.add("Pointer to centre");acts.add(()->cursor.moveTo(root.getWidth()/2f,root.getHeight()/2f));
        labels.add("Send page to phone (QR)");acts.add(()->qr(page));
        labels.add("Close browser");acts.add(this::finish);
        new AlertDialog.Builder(this).setTitle(Uri.parse(page).getHost())
            .setItems(labels.toArray(new String[0]),(d,i)->acts.get(i).run())
            .setOnDismissListener(d->{})
            .show();
    }

    /** Site search URLs verified on the device or headless; others fall back to a Bing site: query. */
    static String siteSearch(String site,String title){
        String q=Uri.encode(title);
        switch(site){
            case "example.com": return "https://example.com/search?q="+q;
            default: return null;
        }
    }
    void findOnSite(String title){
        String host=Uri.parse(w.getUrl()==null?"https://"+home:w.getUrl()).getHost();
        String s=isSearch(host==null?"":host)?home:site(host);
        String direct=siteSearch(s,title);
        w.loadUrl(direct!=null?direct:"https://www.bing.com/search?q="+Uri.encode("site:"+s+" "+title));
    }

    void askAndFind(){
        android.widget.EditText field=new android.widget.EditText(this);
        field.setSingleLine(true);
        field.setText(query);field.selectAll();
        new AlertDialog.Builder(this).setTitle("Find on "+home).setView(field)
            .setPositiveButton("Search",(d,i)->{String t=clip(field.getText().toString(),90);if(!t.isEmpty()){query=t;findOnSite(t);}})
            .setNegativeButton("Cancel",null).show();
    }

    void qr(String url){
        if(url.isEmpty())return;
        try{
            BitMatrix code=new QRCodeWriter().encode(url,BarcodeFormat.QR_CODE,384,384);
            int[] px=new int[384*384];
            for(int y=0;y<384;y++)for(int x=0;x<384;x++)px[y*384+x]=code.get(x,y)?Color.BLACK:Color.WHITE;
            ImageView image=new ImageView(this);
            image.setImageBitmap(Bitmap.createBitmap(px,384,384,Bitmap.Config.ARGB_8888));
            image.setAdjustViewBounds(true);image.setMaxHeight(420);
            new AlertDialog.Builder(this).setTitle(Uri.parse(url).getHost()).setMessage("Scan to open this page on your phone.")
                .setView(image).setNegativeButton("Back",null).show();
        }catch(Exception ex){say("QR unavailable");}
    }

    @Override protected void onPause(){ui.removeCallbacks(sweeper);if(w!=null)w.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(w!=null){w.onResume();ui.removeCallbacks(sweeper);ui.postDelayed(sweeper,800);}}
    @Override protected void onDestroy(){
        ui.removeCallbacksAndMessages(null);
        exitFull();
        if(w!=null){
            w.stopLoading();
            ((ViewGroup)w.getParent()).removeView(w);
            w.destroy();w=null;
        }
        super.onDestroy();
    }
    @Override public void onTrimMemory(int level){
        super.onTrimMemory(level);
        if(level>=TRIM_MEMORY_RUNNING_CRITICAL&&w!=null)w.clearCache(false);
    }

    /** Small pointer moved by translation: moving it costs no redraw of the page or overlay. */
    static final class CursorView extends View{
        static final int BOX=64;
        float x,y,ring;
        final float half;
        final Paint fill=new Paint(Paint.ANTI_ALIAS_FLAG), edge=new Paint(Paint.ANTI_ALIAS_FLAG), halo=new Paint(Paint.ANTI_ALIAS_FLAG);
        CursorView(Context c){
            super(c);
            float d=c.getResources().getDisplayMetrics().density;
            half=BOX*d/2f;
            fill.setColor(Color.rgb(255,92,40));
            edge.setColor(Color.WHITE);edge.setStyle(Paint.Style.STROKE);edge.setStrokeWidth(3*d);
            halo.setColor(Color.argb(110,255,92,40));halo.setStyle(Paint.Style.STROKE);halo.setStrokeWidth(4*d);
        }
        void moveTo(float nx,float ny){x=nx;y=ny;setTranslationX(nx-half);setTranslationY(ny-half);}
        void pulse(){
            ring=1f;
            post(new Runnable(){public void run(){ring-=.12f;invalidate();if(ring>0)postDelayed(this,16);}});
        }
        @Override protected void onDraw(Canvas c){
            float d=getResources().getDisplayMetrics().density, r=9*d;
            if(ring>0)c.drawCircle(half,half,r+(1-ring)*20*d,halo);
            c.drawCircle(half,half,r,fill);
            c.drawCircle(half,half,r,edge);
        }
    }
}
