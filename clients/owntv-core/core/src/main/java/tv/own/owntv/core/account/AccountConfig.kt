// Copyright (C) 2026 YAiPlayer authors. Original code, written for YAiPlayer.
package tv.own.owntv.core.account

/**
 * Where the account server and the cabinet site live. A rebrand / operator build changes only this file
 * (docs/REBRAND.md): the operator's server runs the same code on his domain (ottprime-cloud worker/deploy).
 */
object AccountConfig {
    const val API_BASE = "https://api.ottprime.workers.dev"
    const val SITE_URL = "https://ottprime.pages.dev"
    const val TENANT = "ottprime"

    /**
     * Shows the account tile on the profile chooser (TV and phone). On in the branch so the owner can try the
     * debug APK; switch to false to ship a release without it.
     */
    const val ENABLED = true
}
