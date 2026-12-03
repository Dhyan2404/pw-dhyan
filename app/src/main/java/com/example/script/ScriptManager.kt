package com.example.script

import android.content.Context
import android.util.Log
import android.webkit.WebView

class ScriptManager(private val context: Context) {
    companion object {
        private const val TAG = "ScriptManager"
        private const val MASTERKEY_PATH = "scripts/masterkey.js"
        private const val LIQUID_PLAYER_PATH = "scripts/liquid_player.js"
    }

    private var masterkeyCache: String? = null
    private var liquidPlayerCache: String? = null

    var lastInjectionTime: Long = 0
        private set
    var injectionCount: Int = 0
        private set

    /**
     * Loads the StudyParcham portal script from assets.
     */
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

    /**
     * Loads the Liquid Glass Player script from assets (for StudyParcham player routes).
     */
    fun getLiquidPlayerScript(): String {
        return liquidPlayerCache ?: run {
            try {
                context.assets.open(LIQUID_PLAYER_PATH).bufferedReader().use { it.readText() }.also {
                    liquidPlayerCache = it
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to read $LIQUID_PLAYER_PATH", e)
                ""
            }
        }
    }

    /**
     * Checks if current URL is a StudyParcham video player route.
     */
    fun isPlayerRoute(url: String?): Boolean {
        val u = url?.lowercase() ?: return false
        return u.contains("/player") ||
                u.contains("player?") ||
                u.contains("/watch") ||
                u.contains("watch?")
    }

    /**
     * Injects StudyParcham scripts for the given URL.
     * - masterkey.js: Always injected on StudyParcham pages for free access, ad/popup blocking & UI.
     * - liquid_player.js: Strictly injected ONLY on player routes (/player, /watch).
     */
    fun injectForUrl(webView: WebView, url: String?, onResult: ((Boolean) -> Unit)? = null) {
        val currentUrl = (url ?: webView.url)?.lowercase() ?: ""
        val isPlayer = isPlayerRoute(currentUrl)
        val masterkey = getMasterkeyScript()

        webView.post {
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
                val liquidPlayer = getLiquidPlayerScript()
                if (liquidPlayer.isNotBlank()) {
                    webView.evaluateJavascript(
                        """
                        (function() {
                            try {
                                $liquidPlayer
                            } catch(e) {
                                console.error('[LiquidPlayer Injection Error]:', e);
                            }
                        })();
                        """.trimIndent()
                    ) { result ->
                        lastInjectionTime = System.currentTimeMillis()
                        injectionCount++
                        Log.d(TAG, "LiquidPlayer injected on player route (#$injectionCount), result: $result")
                        onResult?.invoke(true)
                    }
                } else {
                    onResult?.invoke(true)
                }
            } else {
                lastInjectionTime = System.currentTimeMillis()
                injectionCount++
                onResult?.invoke(true)
            }
        }
    }

    fun injectAll(webView: WebView, onResult: ((Boolean) -> Unit)? = null) {
        injectForUrl(webView, webView.url, onResult)
    }

    /**
     * Injects early portal script on onPageStarted so popups, lock screens,
     * and auth endpoints are intercepted before the DOM renders.
     */
    fun injectPreloadSecurity(webView: WebView, url: String? = null) {
        val masterkey = getMasterkeyScript()
        if (masterkey.isBlank()) return

        webView.post {
            webView.evaluateJavascript(
                """
                (function() {
                    try {
                        $masterkey
                    } catch(e) {
                        console.warn('[Preload Warning]:', e);
                    }
                })();
                """.trimIndent(),
                null
            )
        }
    }
}
