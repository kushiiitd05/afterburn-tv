package tv.afterburn.preview;

import android.app.Activity;
import android.media.AudioAttributes;
import android.media.SoundPool;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.view.WindowManager;
import android.os.SystemClock;
import android.util.Log;
import android.text.InputType;
import android.text.InputFilter;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognizerIntent;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.*;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import java.io.*;
import java.util.*;
import org.json.JSONArray;
import org.json.JSONObject;

/** Local UI only. No JS bridge, account access or HDMI control. */
public final class Hub extends Activity {
    static final String HOST="appassets.androidplatform.net";
    static final String START="https://"+HOST+"/fusion/index.html?home#Home";
    TvApps launcher;
    boolean startingSearch,delivering;
    private final java.util.concurrent.ExecutorService worker=java.util.concurrent.Executors.newSingleThreadExecutor();
    static final String[] PACKAGES={"com.netflix.ninja","com.amazon.amazonvideo.livingroom","in.startv.hotstar","com.sonyliv","com.spotify.tv.android","com.google.android.youtube.tv","com.google.android.youtube.tvmusic","com.crunchyroll.crunchyroid","com.apple.atve.androidtv.appletv"};
    WebView w;
    SoundPool sound;
    boolean effects,front,voiceRunning;
    final Map<String,Integer> samples=new HashMap<>();
    long lastTick,quietUntil;
    int lastStream;
    String pendingSearch;
    void startAudio(){
        effects=getPreferences(MODE_PRIVATE).getBoolean("effects",false);
        sound=new SoundPool.Builder().setMaxStreams(2).setAudioAttributes(
          new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
           .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
        sound.setOnLoadCompleteListener((pool,id,status)->{
            if(status!=0)Log.w("Afterburn","Sound load failed "+status);
        });
        for(String key:new String[]{"court","grid","save","focus","unlock","swoosh","ink","engine"}){
            try(android.content.res.AssetFileDescriptor file=getAssets().openFd("edition/assets/"+key+".wav")){
                samples.put(key,sound.load(file,1));
            }catch(IOException ex){Log.w("Afterburn","Missing audio asset "+key);}
        }
    }
    void playCue(String key){
        if(!front||!effects||sound==null||!samples.containsKey(key))return;
        long now=SystemClock.elapsedRealtime();
        if(key.equals("focus")&&(now-lastTick<110||now<quietUntil))return;
        lastTick=now;
        if(!key.equals("focus"))quietUntil=now+(key.equals("unlock")?630:300);
        float gain=key.equals("focus")?.22f:.34f;
        lastStream=sound.play(samples.get(key),gain,gain,1,0,1);
        if(lastStream==0)Log.w("Afterburn","Sound cue unavailable");
        else if(!key.equals("focus"))Log.i("Afterburn","Cue started "+key);
    }
    void syncAudio(){
        if(w!=null)w.evaluateJavascript("window.audioState && window.audioState("+effects+")",null);
    }
    void changeAudio(){
        effects=!effects;
        getPreferences(MODE_PRIVATE).edit().putBoolean("effects",effects).apply();
        syncAudio();
        if(effects)playCue("unlock");
        else if(sound!=null)sound.autoPause();
        Toast.makeText(this,effects?"Afterburn sounds on":"Afterburn sounds off",Toast.LENGTH_SHORT).show();
    }
    TvInputManager inputs;
    final TvInputManager.TvInputCallback listener=new TvInputManager.TvInputCallback(){
        @Override public void onInputStateChanged(String id,int status){publishInputs();}
        @Override public void onInputAdded(String id){publishInputs();}
        @Override public void onInputRemoved(String id){publishInputs();}
    };
    @Override public void onCreate(Bundle b){
        super.onCreate(b);
        startAudio();
        launcher=new TvApps(this);
        w=new WebView(this);
        w.setBackgroundColor(Color.rgb(14,14,17));
        WebSettings s=w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setBlockNetworkLoads(true);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        w.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                Uri u=req.getUrl();
                if(HOST.equals(u.getHost())&&"https".equals(u.getScheme())&&u.getPath()!=null&&u.getPath().startsWith("/covers/")){
                    WebResourceResponse result=Covers.get(u.getPath());
                    if(result!=null)return result;
                }
                if(isLocal(u)){
                    WebResourceResponse real=Art.saved(Hub.this,u.getPath());
                    if(real!=null)return real;
                    String p=u.getPath().substring(1);
                    String ext=p.substring(p.lastIndexOf('.')+1);
                    String type=android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    if("js".equals(ext))type="application/javascript";
                    if("svg".equals(ext))type="image/svg+xml";
                    if("wav".equals(ext))type="audio/wav";
                    if("ttf".equals(ext))type="font/ttf";
                    try{return new WebResourceResponse(type,"UTF-8",getAssets().open(p));}
                    catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                Uri u=req.getUrl();
                if(isLocal(u)&&u.getPath().endsWith("/index.html"))return false;
                if(!req.isForMainFrame()||!"https".equals(u.getScheme())||u.getHost()==null||u.getUserInfo()!=null)return true;
                if("controls.invalid".equals(u.getHost())){
                    switch(u.getPath()){
                        case "/voice": voice(false);break;
                        case "/voice-alt": voice(true);break;
                        case "/keyboard": keyboard("");break;
                        case "/audio": changeAudio();break;
                        case "/apps": apps();break;
                        case "/find": launcher.show(param(u,"q"),"1".equals(param(u,"music")));break;
                        case "/launch": launcher.direct(param(u,"pkg"),param(u,"q"));break;
                        case "/lookup": lookup(param(u,"q"),param(u,"cat"),param(u,"id"));break;
                        case "/exit": finish();break;
                    }
                } else external(u);
                return true;
            }
            @Override public void onPageFinished(WebView v,String url){
                publishInputs();
                v.requestFocus();
                v.evaluateJavascript("window.tvInitFocus && window.tvInitFocus()",null);
                syncAudio();
                if(url.contains("/fusion/"))flushSearch();
                if(!artAsked){artAsked=true;Art.fetchMissing(Hub.this,name->runOnUiThread(()->{
                    if(w!=null)w.evaluateJavascript("window.artReady && window.artReady("+JSONObject.quote(name)+")",null);
                }));}
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail){
                ((ViewGroup)v.getParent()).removeView(v);
                v.destroy();w=null;finish();return true;
            }
        });
        inputs=(TvInputManager)getSystemService(TV_INPUT_SERVICE);
        setContentView(w);
        w.loadUrl(START);
    }
    static boolean isLocal(Uri u){
        String p=u.getPath();
        return HOST.equals(u.getHost())&&"https".equals(u.getScheme())&&u.getPort()==-1&&p!=null&&
            p.matches("/(edition|fusion)/[a-zA-Z0-9_./-]+")&&!p.contains("..");
    }
    void publishInputs(){
        if(w==null||inputs==null)return;
        JSONArray a=new JSONArray();
        try{
            ArrayList<TvInputInfo> ids=new ArrayList<>();
            for(TvInputInfo in:inputs.getTvInputList())
                if(in.getType()==TvInputInfo.TYPE_HDMI&&in.getParentId()==null)ids.add(in);
            ids.sort(Comparator.comparing(TvInputInfo::getId));
            for(TvInputInfo in:ids){
                String status="Unknown";
                switch(inputs.getInputState(in.getId())){
                    case TvInputManager.INPUT_STATE_CONNECTED: status="Connected";break;
                    case TvInputManager.INPUT_STATE_CONNECTED_STANDBY: status="Standby";break;
                    case TvInputManager.INPUT_STATE_DISCONNECTED: status="Disconnected";break;
                }
                CharSequence label=in.loadLabel(this);
                String name=label==null?"":label.toString();
                if(!name.matches("(?i)HDMI[ _-]?[1-9]")) name="Input "+(a.length()+1);
                a.put(name+" · "+status);
            }
        }catch(RuntimeException ignored){}
        w.evaluateJavascript("window.setInputs && window.setInputs("+a+")",null);
    }
    static String param(Uri uri,String key){
        String s=uri.getQueryParameter(key);
        return s==null?"":s.substring(0,Math.min(140,s.length())).trim();
    }
    void lookup(String term,String category,String request){
        if(term.isEmpty()||!request.matches("[0-9]{1,9}")||
           !Arrays.asList("movies","music","shows","nba","f1","titles").contains(category))return;
        String country=Locale.getDefault().getCountry();
        worker.execute(()->{
            String json="nba".equals(category)?Sports.nba(term)
                :"f1".equals(category)?Sports.f1()
                :"titles".equals(category)?Films.search(term)
                :Catalog.search(term,category,country);
            runOnUiThread(()->{
                if(w!=null&&!isFinishing()&&!isDestroyed())
                    w.evaluateJavascript("window.catalogResult && window.catalogResult("+Integer.parseInt(request)+",JSON.parse("+JSONObject.quote(json)+"))",null);
            });
        });
    }
    void submit(String text){
        if(w==null)return;
        String value=text.trim();
        if(value.isEmpty())return;
        pendingSearch=value.substring(0,Math.min(90,value.length()));
        if(w.getUrl()==null||!w.getUrl().contains("/fusion/")){
            startingSearch=true;
            w.loadUrl("https://"+HOST+"/fusion/index.html?home#Search");
        }else flushSearch();
    }
    void flushSearch(){
        if(!front||w==null||delivering||pendingSearch==null||w.getUrl()==null||!w.getUrl().contains("/fusion/"))return;
        String value=pendingSearch;
        delivering=true;
        w.evaluateJavascript("typeof window.localVoice==='function' && (window.localVoice("+JSONObject.quote(value)+","+startingSearch+"),true)",ok->{
            delivering=false;
            if("true".equals(ok)){
                startingSearch=false;
                if(value.equals(pendingSearch))pendingSearch=null;
                else flushSearch();
                playCue("focus");
            }
        });
    }
    void keyboard(String initial){
        EditText field=new EditText(this);
        field.setSingleLine(true);
        field.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        field.setFilters(new InputFilter[]{new InputFilter.LengthFilter(90)});
        field.setImeOptions(EditorInfo.IME_ACTION_SEARCH|EditorInfo.IME_FLAG_NO_EXTRACT_UI|
                EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        field.setHint("Title, artist, game or sport");
        field.setText(initial);field.selectAll();
        field.setSelectAllOnFocus(true);
        int pad=(int)(20*getResources().getDisplayMetrics().density);
        FrameLayout wrap=new FrameLayout(this);wrap.setPadding(pad,0,pad,0);wrap.addView(field);
        AlertDialog dialog=new AlertDialog.Builder(this)
            .setTitle("Search Afterburn")
            .setView(wrap)
            .setPositiveButton("Search",null).setNeutralButton("Clear",null)
            .setNegativeButton("Cancel",null).create();
        Runnable showKeys=()->{
            field.requestFocus();
            field.postDelayed(()->{
                if(dialog.isShowing())getSystemService(InputMethodManager.class)
                    .showSoftInput(field,InputMethodManager.SHOW_IMPLICIT);
            },150);
        };
        Runnable send=()->{
            if(!dialog.isShowing())return;
            String text=field.getText().toString().trim();
            if(text.isEmpty()){showKeys.run();return;}
            getSystemService(InputMethodManager.class).hideSoftInputFromWindow(field.getWindowToken(),0);
            dialog.dismiss();submit(text);
        };
        field.setOnEditorActionListener((v,action,event)->{
            if(event!=null){
                int k=event.getKeyCode();
                if(k!=KeyEvent.KEYCODE_ENTER&&k!=KeyEvent.KEYCODE_NUMPAD_ENTER)return false;
                if(event.getAction()==KeyEvent.ACTION_DOWN)return true;
            }
            send.run();return true;
        });
        dialog.setOnShowListener(x->{
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->send.run());
            dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->{
                field.setText("");showKeys.run();
            });
            showKeys.run();
        });
        dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
        dialog.show();
    }
    void voice(boolean alternate){
        if(voiceRunning)return;
        Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,3);
        i.putExtra(RecognizerIntent.EXTRA_PROMPT,"Search Afterburn");
        i.setPackage(alternate?"com.google.android.katniss":"com.google.android.tts");
        try{voiceRunning=true;startActivityForResult(i,alternate?43:42);}
        catch(RuntimeException ex){voiceRunning=false;voiceFallback(alternate);}
    }
    void voiceFallback(boolean last){
        if(isFinishing())return;
        AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle("No voice result")
            .setMessage(last?"Use the keyboard to search.":"Try Google TV voice input or use the keyboard.")
            .setPositiveButton("Keyboard",(d,i)->keyboard(""))
            .setNegativeButton("Back",null);
        if(!last)b.setNeutralButton("TV voice",(d,i)->voice(true));
        b.show();
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code!=42&&code!=43)return;
        voiceRunning=false;
        if(result==RESULT_CANCELED&&(data==null||data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)==null))return; // user backed out: no nag
        ArrayList<String> phrases=data==null?null:data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if(result==RESULT_OK&&phrases!=null){
            for(String p:phrases)if(p!=null&&!p.trim().isEmpty()){submit(p);return;}
        }
        voiceFallback(code==43);
    }
    void apps(){launcher.show("",false);}
    void external(Uri u){
        int n=-1;
        switch(u.getHost()){
            case "www.netflix.com": n=0;break;
            case "www.primevideo.com":n=1;break;
            case "www.hotstar.com":n=2;break;
            case "www.sonyliv.com":n=3;break;
            case "open.spotify.com":n=4;break;
            case "www.youtube.com":n=5;break;
            case "music.youtube.com":n=6;break;
            case "www.crunchyroll.com":n=7;break;
            case "tv.apple.com":n=8;break;
        }
        // These two TV apps refuse the website's search address (checked on the VU3, Dec 2026).
        if(n==0&&!u.getPath().matches("/(title|watch|browse).*"))u=Uri.parse("https://www.netflix.com/browse");
        if(n==1){String q=u.getQueryParameter("phrase");u=Uri.parse("https://app.primevideo.com/search?phrase="+Uri.encode(q==null?"":q));}
        if(n>=0){
            Intent intent=new Intent(Intent.ACTION_VIEW,u).setPackage(PACKAGES[n]).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try{startActivity(intent);return;}
            catch(RuntimeException e){
                launcher.fallback(PACKAGES[n],u);return;
            }
        }
        browse(u);
    }
    /** Directory links open in the isolated TV browser process; the hub WebView stays local-only. */
    void browse(Uri u){
        if(w==null){openWeb(u,"");return;}
        w.evaluateJavascript("(typeof target!=='undefined'&&target&&target.query)||''",q->{
            String term="";
            try{term=q==null||q.equals("null")?"":new JSONArray("["+q+"]").optString(0,"");}catch(Exception ignored){}
            openWeb(u,term);
        });
    }
    void openWeb(Uri u,String term){
        try{
            startActivity(new Intent(this,Web.class).putExtra(Web.EXTRA_URL,u.toString()).putExtra(Web.EXTRA_QUERY,term));
            playCue("focus");
        }catch(RuntimeException ex){phone(u);}
    }
    void phone(Uri u){
        // Fallback when the TV browser cannot start. Third-party code never runs in the hub WebView.
        try{
            BitMatrix code=new QRCodeWriter().encode(u.toString(),BarcodeFormat.QR_CODE,384,384);
            int[] px=new int[384*384];
            for(int y=0;y<384;y++)for(int x=0;x<384;x++)px[y*384+x]=code.get(x,y)?Color.BLACK:Color.WHITE;
            ImageView image=new ImageView(this);
            image.setImageBitmap(Bitmap.createBitmap(px,384,384,Bitmap.Config.ARGB_8888));
            image.setAdjustViewBounds(true);image.setMaxHeight(420);
            new AlertDialog.Builder(this).setTitle(u.getHost()).setMessage("External page · Scan on your phone to review the link. Ads and spoilers may appear.").setView(image).setNegativeButton("Back",null).show();
        }catch(Exception ex){Toast.makeText(this,"Open "+u.getHost()+" on your phone.",Toast.LENGTH_SHORT).show();}
    }
    private boolean moving,artAsked;
    private long lastMove;
    @Override public boolean dispatchKeyEvent(KeyEvent e){
        int k=e.getKeyCode();
        if(k==KeyEvent.KEYCODE_SEARCH){
            if(e.getAction()==KeyEvent.ACTION_DOWN&&e.getRepeatCount()==0)keyboard("");
            return true;
        }
        if(k==KeyEvent.KEYCODE_BACK){
            if(e.getAction()==KeyEvent.ACTION_UP&&!e.isCanceled())onBackPressed();
            return true;
        }
        if(w!=null&&(k==KeyEvent.KEYCODE_DPAD_CENTER||k==KeyEvent.KEYCODE_ENTER)){
            if(e.getAction()==KeyEvent.ACTION_DOWN&&e.getRepeatCount()==0)
                w.evaluateJavascript("window.pressSelect && window.pressSelect()",a->{
                    if(a==null||a.equals("null"))return;
                    if(a.equals("\"audio\""))changeAudio();
                    else if(a.equals("\"voice\""))voice(false);
                    else if(a.equals("\"keyboard\""))keyboard("");
                    else if(a.equals("\"apps\""))apps();
                    else playCue(a.replace("\"",""));
                });
            return true;
        }
        if(w!=null&&k>=KeyEvent.KEYCODE_DPAD_UP&&k<=KeyEvent.KEYCODE_DPAD_RIGHT){
            if(e.getAction()==KeyEvent.ACTION_DOWN){
                boolean tick=e.getRepeatCount()==0;
                // Held key: step as fast as the page keeps up, never queue moves behind a slow one.
                if(!tick&&(moving||e.getEventTime()-lastMove<95))return true;
                moving=true;lastMove=e.getEventTime();
                w.evaluateJavascript("window.tvMove && window.tvMove("+k+")",result->{
                    moving=false;
                    if(tick&&"true".equals(result))playCue("focus");
                });
            }
            return true;
        }
        if(k==KeyEvent.KEYCODE_MENU){if(e.getAction()==KeyEvent.ACTION_DOWN)apps();return true;}
        return super.dispatchKeyEvent(e);
    }
    @Override public void onWindowFocusChanged(boolean has){
        super.onWindowFocusChanged(has);
        // Native dialogs (keyboard, apps, voice) return focus to the WebView; keep it off the logo.
        if(has&&w!=null)w.evaluateJavascript("window.tvInitFocus && window.tvInitFocus()",null);
    }
    @Override public void onBackPressed(){
        if(w==null){finish();return;}
        w.evaluateJavascript("window.tvBack ? window.tvBack() : false",answer->{
            if(!"true".equals(answer)&&w!=null){if(w.canGoBack())w.goBack();else finish();}
        });
    }
    @Override public void onResume(){
        super.onResume();front=true;
        if(w!=null){w.onResume();w.requestFocus();flushSearch();}
        if(inputs!=null)try{inputs.registerCallback(listener,new Handler(Looper.getMainLooper()));publishInputs();}catch(RuntimeException ignored){}
    }
    @Override public void onPause(){
        front=false;if(sound!=null)sound.autoPause();
        if(inputs!=null)try{inputs.unregisterCallback(listener);}catch(RuntimeException ignored){}
        if(w!=null){w.evaluateJavascript("window.quiet && window.quiet()",null);w.onPause();}
        super.onPause();
    }
    @Override public void onDestroy(){
        if(w!=null){((ViewGroup)w.getParent()).removeView(w);w.destroy();w=null;}
        if(sound!=null){sound.release();sound=null;}
        worker.shutdownNow();Art.quit();
        super.onDestroy();
    }
}
