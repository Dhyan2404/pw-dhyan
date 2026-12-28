package com.example.script

import android.content.Context
import android.util.Log
import android.webkit.WebView
import com.example.security.SecurityManager

class ScriptManager(private val context: Context) {
    companion object {
        private const val TAG = "ScriptManager"
        private const val MASTERKEY_PATH = "scripts/masterkey.js"
        private const val FAST_PLAYER_PATH = "scripts/liquid_player.js"
        private const val LIQUID_GLASS_PLAYER_PATH = "scripts/liquid_player_glass.js"
        private const val DOCK_SCRIPT_PATH = "scripts/pw_dock.js"
    }

    private var masterkeyCache: String? = null
    private var fastPlayerCache: String? = null
    private var liquidGlassPlayerCache: String? = null
    private var dockScriptCache: String? = null

    var lastInjectionTime: Long = 0
        private set
    var injectionCount: Int = 0
        private set

    fun getMasterkeyScript(): String {
        return masterkeyCache ?: run {
            try {
                context.assets.open(MASTERKEY_PATH).bufferedReader().use { it.readText() }.also {
                    masterkeyCache = it
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to read $MASTERKEY_PATH", e)
                ""
            }
        }
    }

    fun getFastPlayerScript(): String {
        return fastPlayerCache ?: run {
            try {
                context.assets.open(FAST_PLAYER_PATH).bufferedReader().use { it.readText() }.also {
                    fastPlayerCache = it
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to read $FAST_PLAYER_PATH", e)
                ""
            }
        }
    }

    fun getLiquidGlassPlayerScript(): String {
        return liquidGlassPlayerCache ?: run {
            try {
                context.assets.open(LIQUID_GLASS_PLAYER_PATH).bufferedReader().use { it.readText() }.also {
                    liquidGlassPlayerCache = it
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to read $LIQUID_GLASS_PLAYER_PATH", e)
                ""
            }
        }
    }

    fun getDockScript(): String {
        return dockScriptCache ?: run {
            try {
                context.assets.open(DOCK_SCRIPT_PATH).bufferedReader().use { it.readText() }.also {
                    dockScriptCache = it
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to read $DOCK_SCRIPT_PATH", e)
                ""
            }
        }
    }

    fun isPlayerRoute(url: String?): Boolean {
        val u = url?.lowercase() ?: return false
        return u.contains("/player") ||
            u.contains("player?") ||
            u.contains("player.html") ||
            u.contains("/watch") ||
            u.contains("watch?")
    }

    fun applyTheme(webView: WebView, themeId: String) {
        val safeTheme = themeId.replace("'", "")
        webView.post {
            webView.evaluateJavascript(
                """
                (function() {
                    try {
                        localStorage.setItem('lq_portal_theme', '$safeTheme');
                        localStorage.setItem('lq_player_theme', '$safeTheme');
                        if (typeof window.applyPortalTheme === 'function') {
                            window.applyPortalTheme('$safeTheme');
                        }
                    } catch(e) {}
                })();
                """.trimIndent(),
                null
            )
        }
    }

    /**
     * Injects StudyParcham scripts for the given URL.
     * - masterkey.js: Injected on StudyParcham pages for free access, popup blocking & UI theme.
     * - On /player routes: injects either full Liquid Glass Player (when enabled in Settings)
     *   or the ultra-fast Native Player Companion (default for lower-spec Android).
     */
    fun injectForUrl(webView: WebView, url: String?, onResult: ((Boolean) -> Unit)? = null) {
        val currentUrl = (url ?: webView.url)?.lowercase() ?: ""
        val isPlayer = isPlayerRoute(currentUrl)
        val securityManager = SecurityManager.getInstance(context)
        val selectedTheme = securityManager.getUiTheme()
        val useLiquidPlayer = securityManager.isLiquidPlayerEnabled()
        val masterkey = getMasterkeyScript()

        webView.post {
            // Sync selected UI theme before running scripts
            webView.evaluateJavascript(
                "try{localStorage.setItem('lq_portal_theme','$selectedTheme');localStorage.setItem('lq_player_theme','$selectedTheme');}catch(e){}",
                null
            )

            if (masterkey.isNotBlank()) {
                webView.evaluateJavascript(
                    """
                    (function() {
                        try {
                            $masterkey
                        } catch(e) {
                            console.error('[StudyParcham Script Error]:', e);
                        }
                    })();
                    """.trimIndent(),
                    null
                )
            }

            if (isPlayer) {
                val playerScript = if (useLiquidPlayer) getLiquidGlassPlayerScript() else getFastPlayerScript()
                if (playerScript.isNotBlank()) {
                    webView.evaluateJavascript(
                        """
                        (function() {
                            try {
                                $playerScript
                            } catch(e) {
                                console.error('[Player Script Error]:', e);
                            }
                        })();
                        """.trimIndent()
                    ) { _ ->
                        lastInjectionTime = System.currentTimeMillis()
                        injectionCount++
                        onResult?.invoke(true)
                    }
                } else {
                    onResult?.invoke(true)
                }
            } else {
                val dockScript = getDockScript()
                if (dockScript.isNotBlank()) {
                    webView.evaluateJavascript(
                        """
                        (function() {
                            try {
                                $dockScript
                            } catch(e) {
                                console.error('[Dock Script Error]:', e);
                            }
                        })();
                        """.trimIndent()
                    ) { _ ->
                        lastInjectionTime = System.currentTimeMillis()
                        injectionCount++
                        onResult?.invoke(true)
                    }
                } else {
                    lastInjectionTime = System.currentTimeMillis()
                    injectionCount++
                    onResult?.invoke(true)
                }
            }
        }
    }

    fun injectPreloadSecurity(webView: WebView, url: String? = null) {
        val masterkey = getMasterkeyScript()
        if (masterkey.isBlank()) return
        val selectedTheme = SecurityManager.getInstance(context).getUiTheme()

        webView.post {
            webView.evaluateJavascript(
                """
                (function() {
                    try {
                        localStorage.setItem('lq_portal_theme', '$selectedTheme');
                        localStorage.setItem('lq_player_theme', '$selectedTheme');
                        $masterkey
                    } catch(e) {}
                })();
                """.trimIndent(),
                null
            )
        }
    }
}
