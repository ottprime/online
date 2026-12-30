package app.ottprime.navi;

/**
 * The one place the update address lives. Replace it when the file moves off GitHub.
 * The address is not shown in the interface.
 */
public final class NaviConfig {
    private NaviConfig() {}

    public static final String UPDATE_MANIFEST_URL =
        "https://github.com/ottprime/online/releases/download/navi-latest/navi-latest.json";

    public static final String APK_FILE_NAME = "OTTPrime-Navi.apk";
    public static final long UPDATE_INTERVAL_MS = 4L * 60L * 60L * 1000L;
}
