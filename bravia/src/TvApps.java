package tv.afterburn.preview;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.Uri;
import android.view.*;
import android.widget.*;
import java.util.*;

/** Discover launcher activities each time, scoped to the active Android user. */
final class TvApps {
    private final Hub host;
    private final PackageManager pm;
    TvApps(Hub host){this.host=host;pm=host.getPackageManager();}
    // Icons and labels are slow to load on this TV; keep them for the activity's life.
    private final Map<String,Drawable> icons=new HashMap<>();
    private final Map<String,CharSequence> labels=new HashMap<>();
    private Drawable icon(String pkg,ResolveInfo row){
        Drawable d=icons.get(pkg);
        if(d==null){d=row.loadIcon(pm);icons.put(pkg,d);}
        return d;
    }
    private CharSequence label(String pkg,ResolveInfo row){
        CharSequence l=labels.get(pkg);
        if(l==null){l=row.loadLabel(pm);labels.put(pkg,l);}
        return l;
    }
    static final String SP="com.spotify.tv.android", YT="com.google.android.youtube.tv",
        NF="com.netflix.ninja", CR="com.crunchyroll.crunchyroid", AT="com.apple.atve.androidtv.appletv";
    static final List<String> priority=Arrays.asList(SP,NF,YT,"com.amazon.amazonvideo.livingroom",
        "in.startv.hotstar","com.sonyliv",CR,AT,YT+"music","com.graymatrix.did",
        "com.suntv.sunnxt","com.sonypicturescore","com.tataskymore.open.uat",
        "com.mxtech.videoplayer.ad","com.viacom18.tv.voot","com.google.android.play.games");
    private int rank(String pkg){
        int i=priority.indexOf(pkg);
        return i==-1?priority.size():i;
    }
    private Map<String,ResolveInfo> installed(){
        Intent tv=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER);
        Map<String,ResolveInfo> rows=new LinkedHashMap<>();
        for(ResolveInfo info:pm.queryIntentActivities(tv,0)){
            String p=info.activityInfo.packageName;
            if(info.activityInfo.exported&&!host.getPackageName().equals(p))rows.putIfAbsent(p,info);
        }
        return rows;
    }
    private Intent searchIntent(String p,String text){
        if(text.isEmpty())return null;
        Intent search=new Intent(Intent.ACTION_SEARCH).setPackage(p).putExtra(SearchManager.QUERY,text);
        for(ResolveInfo handler:pm.queryIntentActivities(search,0)){
            ActivityInfo activity=handler.activityInfo;
            if(activity.exported&&activity.packageName.equals(p)&&activity.permission==null)
                return search.setClassName(p,activity.name);
        }
        String s=Uri.encode(text);
        String url;
        switch(p){
            case SP:url="https://open.spotify.com/search/"+s;break;
            case YT:url="https://www.youtube.com/results?search_query="+s;break;
            case YT+"music":url="https://music.youtube.com/search?q="+s;break;
            case AT:url="https://tv.apple.com/search?term="+s;break;
            case "com.graymatrix.did":url="https://www.zee5.com/search?q="+s;break;
            case "com.sonyliv":url="https://www.sonyliv.com/search/"+s;break;
            default:return null;
        }
        Intent view=new Intent(Intent.ACTION_VIEW,Uri.parse(url)).setPackage(p);
        return view.resolveActivity(pm)!=null?view:null;
    }
    private boolean start(Intent i){
        if(i!=null)try{host.startActivity(new Intent(i).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));return true;}catch(RuntimeException ignored){}
        return false;
    }
    private void launch(String pkg){
        if(!start(pm.getLeanbackLaunchIntentForPackage(pkg)))
            Toast.makeText(host,"App unavailable on this TV",Toast.LENGTH_SHORT).show();
    }
    void direct(String pkg,String query){
        if(!priority.contains(pkg))return;
        ResolveInfo app=installed().get(pkg);
        if(app==null){Toast.makeText(host,"App unavailable on this TV",Toast.LENGTH_SHORT).show();return;}
        if(query.isEmpty()){launch(pkg);return;}
        Intent search=searchIntent(pkg,query);
        String name=app.loadLabel(pm).toString();
        new AlertDialog.Builder(host).setTitle(name)
          .setMessage(search==null?"Search inside "+name+" for “"+query+"”. This shortcut opens the app home screen.":"Send “"+query+"” to "+name+"? The app decides which results to show.")
          .setPositiveButton(search==null?"Open app":"Search",(d,i)->{
            if(search==null)launch(pkg);
            else if(!start(search))fallback(pkg,null);
          }).setNegativeButton("Back",null).show();
    }
    void fallback(String pkg,Uri url){
        AlertDialog.Builder b=new AlertDialog.Builder(host).setTitle("Link unavailable on TV")
          .setMessage("Open the app and search there, or return to Afterburn.")
          .setNegativeButton("Back",null);
        if(pm.getLeanbackLaunchIntentForPackage(pkg)!=null)b.setPositiveButton("Open app",(d,i)->launch(pkg));
        if(url!=null)b.setNeutralButton("Phone QR",(d,i)->host.phone(url));
        b.show();
    }
    int dp(int n){return Math.round(host.getResources().getDisplayMetrics().density*n);}
    void show(String query,boolean music){
        Map<String,ResolveInfo> entries=installed();
        ArrayList<String> keys=new ArrayList<>(entries.keySet());
        if(!query.isEmpty())keys.retainAll(priority);
        if(!query.isEmpty()&&!music)keys.removeAll(Arrays.asList(SP,YT+"music","com.google.android.play.games"));
        if(!query.isEmpty()&&music)keys.retainAll(Arrays.asList(SP,YT,YT+"music"));
        keys.sort(Comparator.comparingInt(this::rank));
        if(keys.isEmpty()){Toast.makeText(host,"No TV apps found",Toast.LENGTH_SHORT).show();return;}
        GridView grid=new GridView(host);
        grid.setNumColumns(4);
        grid.setPadding(dp(6),dp(4),dp(6),dp(4));
        grid.setVerticalSpacing(dp(6));grid.setHorizontalSpacing(dp(6));
        grid.setSelector(new ColorDrawable(Color.rgb(255,221,58)));
        grid.setAdapter(new BaseAdapter(){
            public int getCount(){return keys.size();}
            public Object getItem(int i){return keys.get(i);}
            public long getItemId(int i){return i;}
            public View getView(int pos,View old,ViewGroup parent){
                String pkg=keys.get(pos);
                ResolveInfo row=entries.get(pkg);
                FrameLayout edge=new FrameLayout(host);
                edge.setPadding(dp(3),dp(3),dp(3),dp(3));
                edge.setLayoutParams(new AbsListView.LayoutParams(-1,dp(92)));
                LinearLayout tile=new LinearLayout(host);
                tile.setOrientation(LinearLayout.VERTICAL);tile.setGravity(Gravity.CENTER);
                tile.setBackgroundColor(Color.rgb(52,47,63));
                ImageView icon=new ImageView(host);icon.setImageDrawable(icon(pkg,row));
                tile.addView(icon,dp(40),dp(40));
                TextView name=new TextView(host);name.setText(label(pkg,row));
                name.setTextColor(Color.rgb(255,248,233));name.setTextSize(14);name.setTypeface(host.getResources().getFont(R.font.barlow),android.graphics.Typeface.BOLD);name.setGravity(Gravity.CENTER);
                name.setSingleLine();name.setEllipsize(android.text.TextUtils.TruncateAt.END);
                tile.addView(name,-1,-2);
                if(!query.isEmpty()){
                    TextView sub=new TextView(host);sub.setTextSize(11);sub.setGravity(Gravity.CENTER);
                    sub.setTextColor(Color.rgb(255,221,58));
                    sub.setText(searchIntent(pkg,query)==null?"Open app":"Try search");
                    tile.addView(sub,-1,-2);
                }
                edge.addView(tile,-1,-1);
                return edge;
            }
        });
        AlertDialog dialog=new AlertDialog.Builder(host)
          .setTitle(query.isEmpty()?"TV apps":"Find “"+query+"”")
          .setView(grid).setNegativeButton("Back",null).create();
        grid.setOnItemClickListener((a,v,i,id)->{
            dialog.dismiss();
            if(query.isEmpty())launch(keys.get(i));else direct(keys.get(i),query);
        });
        dialog.show();dialog.getWindow().setLayout(dp(690),dp(408));
        grid.requestFocus();grid.setSelection(0);
    }
}
