package app.ottprime.shells.vizo

import android.content.Context
import android.content.pm.PackageManager
import android.content.res.Configuration

/** Only a touch handset may control another device. Fail closed on unknown screens. */
fun remoteAvailable(context: Context): Boolean {
    val config = context.resources.configuration
    val pm = context.packageManager
    return config.smallestScreenWidthDp in 1..599 &&
        (config.uiMode and Configuration.UI_MODE_TYPE_MASK) != Configuration.UI_MODE_TYPE_TELEVISION &&
        pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN) &&
        !pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK) &&
        !pm.hasSystemFeature(PackageManager.FEATURE_TELEVISION)
}

@androidx.compose.runtime.Composable
fun rememberRemoteAvailable(): Boolean {
    val config = androidx.compose.ui.platform.LocalConfiguration.current
    val context = androidx.compose.ui.platform.LocalContext.current
    return androidx.compose.runtime.remember(context, config.smallestScreenWidthDp, config.uiMode) {
        remoteAvailable(context)
    }
}
