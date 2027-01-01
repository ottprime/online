package app.ottprime.navi.account;

import org.json.JSONObject;

import java.io.IOException;
import java.util.concurrent.TimeUnit;
import app.ottprime.navi.backend.WebBackend;
import app.ottprime.navi.backend.ProviderException;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;

public final class NaviHttp {
    public static final String API_HOST = "api.ottprime.workers.dev";
    public static final String API_BASE = "https://" + API_HOST;

    private static final OkHttpClient DIRECT = new OkHttpClient.Builder()
        .connectTimeout(12,TimeUnit.SECONDS).readTimeout(25,TimeUnit.SECONDS)
        .followRedirects(false).followSslRedirects(false).build();
    private static volatile String session;
    static {
        app.ottprime.navi.backend.HttpFetcher.catalogGuide = (url,cancel,reader) -> {
            String access=session;
            if(access==null || !url.matches("https://api[.]ottprime[.]workers[.]dev/v1/catalog/[a-f0-9-]{36}[?]format=xmltv&v=[0-9]+"))
                throw new ProviderException(401,"Sign in");
            if(cancel!=null)cancel.check();
            Request req=new Request.Builder().url(url).header("Authorization",access).build();
            try(Response reply=DIRECT.newCall(req).execute()){
                okhttp3.ResponseBody body=reply.body();
                if(!reply.isSuccessful() || body==null || body.contentLength()>16777216)
                    throw new ProviderException(502,"Guide unavailable");
                if(cancel!=null)cancel.check();
                reader.read(body.byteStream(),body.contentLength());
            }catch(IOException e){throw new ProviderException(502,"Guide unavailable");}
        };
        WebBackend.directoryReader = url -> {
            String access = session;
            if (access==null || !url.matches("https://api[.]ottprime[.]workers[.]dev/v1/catalog/[a-f0-9-]{36}[?]format=m3u&v=[0-9]+"))
                throw new ProviderException(401,"Sign in");
            try {
                Result reply = call(DIRECT,new Request.Builder().url(url).header("Authorization",access).build());
                if (reply.status!=200) throw new ProviderException(reply.status,"Unavailable");
                return reply.body;
            } catch (IOException e) { throw new ProviderException(502,"Unavailable"); }
        };
    }

    public static final class Result {
        public final int status;
        public final String body;

        Result(int status, String body) {
            this.status = status;
            this.body = body == null ? "" : body;
        }
    }

    public static Result exchange(String method, String path, String body, String clientHeader, String authorization) throws IOException {
        if (path == null || !path.startsWith("/v1/") || path.contains("..") || path.contains("://")) {
            throw new IOException("refused");
        }
        String verb = method == null ? "GET" : method.toUpperCase();
        Request.Builder builder = new Request.Builder().url(API_BASE + path);
        if (clientHeader != null && !clientHeader.isEmpty()) builder.header("X-OTTPrime-Client", clientHeader);
        if (authorization != null && authorization.startsWith("Bearer ")) builder.header("Authorization", authorization);
        builder.header("Accept", "application/json");
        RequestBody payload = null;
        if (!"GET".equals(verb) && !"DELETE".equals(verb)) {
            payload = RequestBody.create(body == null ? "{}" : body, MediaType.get("application/json"));
        }
        builder.method(verb, payload);
        Request direct = builder.build();
        if (path.startsWith("/v1/auth/") || path.startsWith("/v1/pair/start")) session=null;
        Result result=call(DIRECT,direct);
        if(result.status==401)session=null;
        if(path.equals("/v1/catalog") && result.status==200)session=direct.header("Authorization");
        return result;
    }

    private static Result call(OkHttpClient client, Request request) throws IOException {
        try (Response response = client.newCall(request).execute()) {
            String text = response.body() == null ? "" : response.body().string();
            return new Result(response.code(), text);
        }
    }

    public static JSONObject resultJson(Result result) throws org.json.JSONException {
        return new JSONObject().put("status", result.status).put("body", result.body);
    }

}
