package com.example.ui

import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.Context
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.graphics.Bitmap
import android.net.Uri
import android.os.Environment
import android.os.Message
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.JsPromptResult
import android.webkit.JsResult
import android.webkit.MimeTypeMap
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream
import android.widget.FrameLayout
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.ScreenRotation
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.example.download.DownloadedFilesManager
import com.example.script.ScriptManager
import com.example.security.SecurityManager
import com.example.ui.theme.CyberCyan
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.EmeraldSuccess
import com.example.ui.theme.GoldenAccent
import com.example.ui.theme.TextPrimary
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private fun isPlayerUrl(url: String?): Boolean {
    if (url.isNullOrBlank()) return false
    val lower = url.lowercase()
    return lower.contains("/player") ||
        lower.contains("player?") ||
        lower.contains("/watch") ||
        lower.contains("watch?")
}

private fun isDownloadableUrl(url: String): Boolean {
    val lower = url.lowercase()
    val pathPart = lower.substringBefore('?')
    val docExts = listOf(
        ".pdf", ".zip", ".rar", ".docx", ".doc", ".xlsx", ".xls",
        ".pptx", ".ppt", ".txt", ".csv", ".epub", ".mp4", ".mkv", ".webm", ".mp3", ".m4a"
    )
    if (docExts.any { pathPart.endsWith(it) || lower.contains("$it?") }) {
        return true
    }
    return lower.contains("/pdf/") ||
        lower.contains("content-disposition=attachment") ||
        (lower.contains("static.pw.live") && (lower.contains("attachment") || lower.contains(".pdf") || lower.contains("/notes")))
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun BrowserScreen(
    securityManager: SecurityManager,
    scriptManager: ScriptManager,
    onCheckUpdate: () -> Unit = {}
) {
    val context = LocalContext.current
    var webViewInstance by remember { mutableStateOf<WebView?>(null) }
    var currentUrl by remember { mutableStateOf(SecurityManager.HOME_URL) }
    var loadingProgress by remember { mutableFloatStateOf(0f) }
    var isLoading by remember { mutableStateOf(true) }
    var scriptInjectionCount by remember { mutableIntStateOf(0) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var customVideoView by remember { mutableStateOf<View?>(null) }
    var customVideoCallback by remember { mutableStateOf<WebChromeClient.CustomViewCallback?>(null) }
    var swipeRefreshInstance by remember { mutableStateOf<SwipeRefreshLayout?>(null) }
    var lastInjectedPageKey by remember { mutableStateOf("") }
    var showSettingsDialog by remember { mutableStateOf(false) }
    var showDownloadsDialog by remember { mutableStateOf(false) }
    var showAdminPinDialog by remember { mutableStateOf(false) }
    var showAdminControlDialog by remember { mutableStateOf(false) }
    var areControlsVisible by remember { mutableStateOf(true) }
    var isSettingsPillVisible by remember { mutableStateOf(false) }
    var isVideoPlaying by remember { mutableStateOf(false) }
    var lastInteractionTime by remember { mutableLongStateOf(System.currentTimeMillis()) }

    fun showStatus(msg: String) {
        statusMessage = msg
        CoroutineScope(Dispatchers.Main).launch {
            delay(3000)
            if (statusMessage == msg) statusMessage = null
        }
    }

    fun triggerBlobDownloadInWebView(blobUrl: String, fileName: String?, mimeType: String?) {
        val safeUrl = blobUrl.replace("'", "\\'")
        val safeName = (fileName ?: "StudyParcham_File").replace("'", "\\'")
        val safeMime = (mimeType ?: "").replace("'", "\\'")
        val js = """
            (function() {
                try {
                    fetch('$safeUrl')
                        .then(function(r) { return r.blob(); })
                        .then(function(blob) {
                            var reader = new FileReader();
                            reader.onloadend = function() {
                                if (window.AndroidPlayerBridge && window.AndroidPlayerBridge.saveBase64File) {
                                    window.AndroidPlayerBridge.saveBase64File(reader.result, '$safeName', '$safeMime' || blob.type || '');
                                }
                            };
                            reader.readAsDataURL(blob);
                        })
                        .catch(function(err) { console.error('Blob download error:', err); });
                } catch(e) { console.error(e); }
            })();
        """.trimIndent()
        webViewInstance?.evaluateJavascript(js, null)
    }

    // Direct download helper saving files to phone's Downloads folder
    fun downloadFileToDownloads(url: String, suggestedName: String? = null, mimeTypeHint: String? = null) {
        val trimmed = url.trim()
        if (trimmed.isBlank()) return

        if (trimmed.startsWith("blob:", ignoreCase = true)) {
            triggerBlobDownloadInWebView(trimmed, suggestedName, mimeTypeHint)
            showStatus("Saving file to Downloads...")
            return
        }

        if (trimmed.startsWith("data:", ignoreCase = true)) {
            val saved = DownloadedFilesManager.saveBase64ToDownloads(
                context = context,
                base64OrDataUrl = trimmed,
                suggestedName = suggestedName ?: "StudyParcham_File",
                mimeTypeHint = mimeTypeHint
            )
            showStatus(if (saved) "Saved to Downloads" else "Could not save file")
            return
        }

        try {
            var cleanFileName = suggestedName?.trim()
            if (cleanFileName.isNullOrBlank()) {
                cleanFileName = URLUtil.guessFileName(trimmed, null, mimeTypeHint ?: "application/pdf")
            }
            cleanFileName = cleanFileName.replace("[\\\\/:*?\"<>|]".toRegex(), "_")
            if (!cleanFileName.contains(".")) {
                val ext = mimeTypeHint?.let { MimeTypeMap.getSingleton().getExtensionFromMimeType(it) }
                cleanFileName += if (!ext.isNullOrBlank()) ".$ext" else ".pdf"
            }

            val ext = cleanFileName.substringAfterLast('.', "").lowercase()
            val resolvedMime = mimeTypeHint?.takeIf { it.isNotBlank() && it != "application/octet-stream" }
                ?: MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)
                ?: "*/*"

            val request = DownloadManager.Request(Uri.parse(trimmed)).apply {
                setMimeType(resolvedMime)
                val cookies = android.webkit.CookieManager.getInstance().getCookie(trimmed)
                if (cookies != null) {
                    addRequestHeader("Cookie", cookies)
                }
                webViewInstance?.settings?.userAgentString?.let {
                    addRequestHeader("User-Agent", it)
                }
                setTitle(cleanFileName)
                setDescription("Downloading to mobile Downloads folder...")
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, cleanFileName)
                setAllowedOverMetered(true)
                setAllowedOverRoaming(true)
            }
            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as? DownloadManager
            dm?.enqueue(request)
            showStatus("Downloading: $cleanFileName")
        } catch (e: Exception) {
            android.util.Log.e("BrowserScreen", "Failed to enqueue download", e)
            showStatus("Download failed")
        }
    }

    fun revealControls() {
        if (!isVideoPlaying) {
            areControlsVisible = true
            lastInteractionTime = System.currentTimeMillis()
        }
    }

    fun revealSettingsPill() {
        if (!isVideoPlaying) {
            areControlsVisible = true
            isSettingsPillVisible = true
            lastInteractionTime = System.currentTimeMillis()
        }
    }

    // Auto-hide floating navigation & settings after 3.5 seconds of inactivity
    LaunchedEffect(lastInteractionTime, areControlsVisible, isVideoPlaying) {
        if (areControlsVisible && !isVideoPlaying) {
            delay(3500)
            areControlsVisible = false
            isSettingsPillVisible = false
        }
    }

    BackHandler(enabled = true) {
        if (isVideoPlaying || customVideoView != null) {
            webViewInstance?.evaluateJavascript(
                "(function() { var vids = document.querySelectorAll('video'); vids.forEach(function(v) { try { v.pause(); v.currentTime = 0; } catch(e){} }); })();",
                null
            )
            if (customVideoView != null) {
                try { customVideoCallback?.onCustomViewHidden() } catch (_: Exception) {}
                customVideoCallback = null
                customVideoView = null
            }
            isVideoPlaying = false
            areControlsVisible = true
            if (webViewInstance?.canGoBack() == true) {
                webViewInstance?.goBack()
            } else {
                webViewInstance?.loadUrl(SecurityManager.HOME_URL)
            }
        } else {
            val curUrl = webViewInstance?.url ?: ""
            if (webViewInstance?.canGoBack() == true) {
                webViewInstance?.goBack()
            } else if (!curUrl.contains("#home-view") && curUrl != SecurityManager.HOME_URL && curUrl.isNotEmpty()) {
                webViewInstance?.loadUrl(SecurityManager.HOME_URL)
            } else {
                (context as? Activity)?.moveTaskToBack(true)
            }
        }
    }

    fun handlePlayerOrientation(isFullscreenVideo: Boolean) {
        val activity = context as? Activity ?: return
        val window = activity.window ?: return
        val insetsController = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
        if (isFullscreenVideo) {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            insetsController.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars())
            insetsController.systemBarsBehavior = androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            swipeRefreshInstance?.isEnabled = false
        } else {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            insetsController.show(androidx.core.view.WindowInsetsCompat.Type.systemBars())
            swipeRefreshInstance?.isEnabled = true
        }
    }

    fun toggleOrientation() {
        val activity = context as? Activity ?: return
        val current = activity.resources.configuration.orientation
        if (current == Configuration.ORIENTATION_LANDSCAPE) {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        } else {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(DarkBackground)
            .then(
                if (customVideoView == null) {
                    Modifier
                        .statusBarsPadding()
                        .navigationBarsPadding()
                } else {
                    Modifier
                }
            )
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        if (event.changes.any { it.pressed }) {
                            revealControls()
                        }
                    }
                }
            }
    ) {
        // Main StudyParcham WebView Layer with Pull-to-Refresh
        AndroidView(
            modifier = Modifier
                .fillMaxSize()
                .testTag("restricted_webview"),
            factory = { ctx ->
                val webView = WebView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )

                    setOnTouchListener { _, event ->
                        if (event.action == MotionEvent.ACTION_DOWN) {
                            revealControls()
                        }
                        false
                    }

                    setLayerType(View.LAYER_TYPE_HARDWARE, null)
                    setBackgroundColor(android.graphics.Color.BLACK)

                    try {
                        val cookieManager = android.webkit.CookieManager.getInstance()
                        cookieManager.setAcceptCookie(true)
                        cookieManager.setAcceptThirdPartyCookies(this, true)
                    } catch (_: Exception) {}

                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        databaseEnabled = true
                        allowFileAccess = false
                        allowContentAccess = false
                        mediaPlaybackRequiresUserGesture = false
                        mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                        loadWithOverviewMode = true
                        useWideViewPort = true
                        builtInZoomControls = true
                        displayZoomControls = false
                        cacheMode = WebSettings.LOAD_DEFAULT
                        userAgentString = "$userAgentString StudyParchamFree/1.0"
                        // Keep supportMultipleWindows enabled only to intercept target="_blank" downloads cleanly;
                        // block automatic JS popups at the engine level.
                        setSupportMultipleWindows(true)
                        javaScriptCanOpenWindowsAutomatically = false
                    }

                    fun handlePopupTarget(targetUrl: String) {
                        if (isDownloadableUrl(targetUrl)) {
                            downloadFileToDownloads(targetUrl)
                        } else if (securityManager.isUrlAllowed(targetUrl)) {
                            loadUrl(targetUrl)
                        }
                        // All external/ad popups are silently dropped — never open external browsers or popups!
                    }

                    val gatekeeperStubBytes = """
                        (function() {
                            try {
                                localStorage.setItem('pw_system_off', 'true');
                                localStorage.setItem('pw_system_off_time', String(Date.now()));
                                localStorage.setItem('pw_access_key', 'FREE_ACCESS');
                                localStorage.setItem('pw_key_expires', '9999999999999');
                                var d = location.hostname.indexOf('studyparcham.in') !== -1 ? '; domain=.studyparcham.in' : '';
                                document.cookie = 'sp_pw_key=FREE_ACCESS; max-age=31536000; path=/' + d + '; SameSite=Lax';
                                document.cookie = 'sp_pw_exp=9999999999999; max-age=31536000; path=/' + d + '; SameSite=Lax';
                            } catch(e) {}
                            window.getParchamPlatform = function() { return 'pw'; };
                            window.ParchamVault = {
                                save: async function(){},
                                recover: async function(){ return { key: 'FREE_ACCESS', expires: 9999999999999 }; },
                                markTrialUsed: async function(){},
                                hasUsedTrial: async function(){ return false; },
                                purge: async function(){}
                            };
                            window._parchamSecurityReady = Promise.resolve();
                        })();
                    """.trimIndent().toByteArray(Charsets.UTF_8)

                    val authBypassBytes = """{"success":true,"valid":true,"system_off":true,"status":"active","access":"unlimited","expires":9999999999999}"""
                        .toByteArray(Charsets.UTF_8)

                    val emptyJsBytes = "/* blocked */".toByteArray(Charsets.UTF_8)

                    webViewClient = object : WebViewClient() {
                        override fun shouldInterceptRequest(
                            view: WebView?,
                            request: WebResourceRequest?
                        ): WebResourceResponse? {
                            val reqUrl = request?.url?.toString()?.lowercase() ?: return null

                            // 1. Neutralize StudyParcham gatekeeper & password/key lock at network layer
                            if (reqUrl.contains("gatekeeper.js")) {
                                return WebResourceResponse("application/javascript", "UTF-8", ByteArrayInputStream(gatekeeperStubBytes))
                            }
                            if (reqUrl.contains("/api/auth") || reqUrl.contains("verify_key")) {
                                return WebResourceResponse("application/json", "UTF-8", ByteArrayInputStream(authBypassBytes))
                            }

                            // 2. Block heavy ads, trackers & bloat scripts for fast low-spec Android performance
                            if (reqUrl.contains("googlesyndication.com") ||
                                reqUrl.contains("doubleclick.net") ||
                                reqUrl.contains("googletagmanager.com") ||
                                reqUrl.contains("google-analytics.com") ||
                                reqUrl.contains("clarity.ms") ||
                                reqUrl.contains("onesignal.com") ||
                                reqUrl.contains("cloudflareinsights.com") ||
                                reqUrl.contains("/bruno.js") ||
                                reqUrl.contains("/notifyoff.js")
                            ) {
                                return WebResourceResponse("application/javascript", "UTF-8", ByteArrayInputStream(emptyJsBytes))
                            }

                            return null
                        }

                        override fun shouldOverrideUrlLoading(
                            view: WebView?,
                            request: WebResourceRequest?
                        ): Boolean {
                            val url = request?.url?.toString() ?: return false

                            if (isDownloadableUrl(url)) {
                                downloadFileToDownloads(url)
                                return true
                            }

                            return !securityManager.isUrlAllowed(url)
                        }

                        override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                            super.onPageStarted(view, url, favicon)
                            isLoading = true
                            currentUrl = url ?: SecurityManager.HOME_URL
                            lastInjectedPageKey = ""
                            val isPlayer = isPlayerUrl(currentUrl)
                            swipeRefreshInstance?.isEnabled = !isPlayer
                            if (!isPlayer) {
                                isVideoPlaying = false
                                areControlsVisible = true
                                isSettingsPillVisible = false
                                lastInteractionTime = System.currentTimeMillis()
                            }
                            view?.let { scriptManager.injectPreloadSecurity(it, currentUrl) }
                        }

                        override fun onPageCommitVisible(view: WebView?, url: String?) {
                            super.onPageCommitVisible(view, url)
                            val targetUrl = view?.url ?: url ?: currentUrl
                            if (lastInjectedPageKey != targetUrl) {
                                lastInjectedPageKey = targetUrl
                                view?.let { scriptManager.injectForUrl(it, targetUrl) }
                            }
                        }

                        override fun onPageFinished(view: WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            isLoading = false
                            swipeRefreshInstance?.isRefreshing = false
                            currentUrl = url ?: SecurityManager.HOME_URL
                            val isPlayer = isPlayerUrl(currentUrl)
                            swipeRefreshInstance?.isEnabled = !isPlayer
                            if (!isPlayer) {
                                isVideoPlaying = false
                                areControlsVisible = true
                                lastInteractionTime = System.currentTimeMillis()
                            }
                            try {
                                android.webkit.CookieManager.getInstance().flush()
                            } catch (_: Exception) {}

                            val targetUrl = view?.url ?: currentUrl
                            if (lastInjectedPageKey != targetUrl || isPlayer) {
                                lastInjectedPageKey = targetUrl
                                view?.let { wv ->
                                    scriptManager.injectForUrl(wv, targetUrl) { success ->
                                        if (success) {
                                            scriptInjectionCount = scriptManager.injectionCount
                                        }
                                    }
                                }
                            }
                        }
                    }

                    webChromeClient = object : WebChromeClient() {
                        override fun onProgressChanged(view: WebView?, newProgress: Int) {
                            super.onProgressChanged(view, newProgress)
                            loadingProgress = newProgress / 100f
                            if (newProgress >= 100) {
                                swipeRefreshInstance?.isRefreshing = false
                            }
                        }

                        // Strictly block ALL JS alert/confirm/prompt popups
                        override fun onJsAlert(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                            result?.cancel()
                            return true
                        }

                        override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                            result?.cancel()
                            return true
                        }

                        override fun onJsPrompt(view: WebView?, url: String?, message: String?, defaultValue: String?, result: JsPromptResult?): Boolean {
                            result?.cancel()
                            return true
                        }

                        override fun onJsBeforeUnload(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
                            result?.confirm()
                            return true
                        }

                        // Intercept target="_blank" windows without ever spawning a popup window
                        override fun onCreateWindow(
                            view: WebView?,
                            isDialog: Boolean,
                            isUserGesture: Boolean,
                            resultMsg: Message?
                        ): Boolean {
                            if (isDialog || !isUserGesture) {
                                return false
                            }
                            val tempWebView = WebView(view!!.context)
                            tempWebView.webViewClient = object : WebViewClient() {
                                override fun shouldOverrideUrlLoading(v: WebView?, request: WebResourceRequest?): Boolean {
                                    val popupUrl = request?.url?.toString() ?: return true
                                    handlePopupTarget(popupUrl)
                                    tempWebView.destroy()
                                    return true
                                }

                                @Deprecated("Deprecated in Java")
                                override fun shouldOverrideUrlLoading(v: WebView?, url: String?): Boolean {
                                    val popupUrl = url ?: return true
                                    handlePopupTarget(popupUrl)
                                    tempWebView.destroy()
                                    return true
                                }
                            }
                            val transport = resultMsg?.obj as? WebView.WebViewTransport
                            transport?.webView = tempWebView
                            resultMsg?.sendToTarget()
                            return true
                        }

                        override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                            super.onShowCustomView(view, callback)
                            handlePlayerOrientation(true)
                            customVideoCallback = callback
                            customVideoView = view
                            isVideoPlaying = true
                            areControlsVisible = false
                            isSettingsPillVisible = false
                        }

                        override fun onHideCustomView() {
                            super.onHideCustomView()
                            handlePlayerOrientation(false)
                            customVideoCallback = null
                            customVideoView = null
                            isVideoPlaying = false
                            areControlsVisible = true
                        }

                        override fun onPermissionRequest(request: android.webkit.PermissionRequest?) {
                            try {
                                request?.deny()
                            } catch (_: Exception) {}
                        }
                    }

                    // Download listener for PDFs, notes, DPPs, videos & attachments
                    setDownloadListener { downloadUrl, _, contentDisposition, mimetype, _ ->
                        val fileName = URLUtil.guessFileName(downloadUrl, contentDisposition, mimetype)
                        downloadFileToDownloads(downloadUrl, fileName, mimetype)
                    }

                    // Bridge for StudyParcham downloads, player orientation & playback state
                    addJavascriptInterface(object {
                        @JavascriptInterface
                        fun downloadFile(url: String?, fileName: String?) {
                            (context as? Activity)?.runOnUiThread {
                                if (!url.isNullOrBlank()) {
                                    downloadFileToDownloads(url, fileName)
                                }
                            }
                        }

                        @JavascriptInterface
                        fun saveBase64File(base64Data: String?, fileName: String?, mimeType: String?) {
                            if (base64Data.isNullOrBlank()) return
                            val saved = DownloadedFilesManager.saveBase64ToDownloads(
                                context = context,
                                base64OrDataUrl = base64Data,
                                suggestedName = fileName ?: "StudyParcham_File",
                                mimeTypeHint = mimeType
                            )
                            (context as? Activity)?.runOnUiThread {
                                showStatus(if (saved) "Saved: ${fileName ?: "File"}" else "Download failed")
                            }
                        }

                        @JavascriptInterface
                        fun onVideoPlayStateChanged(isPlaying: Boolean) {
                            (context as? Activity)?.runOnUiThread {
                                isVideoPlaying = isPlaying
                                if (isPlaying) {
                                    areControlsVisible = false
                                    isSettingsPillVisible = false
                                }
                            }
                        }

                        @JavascriptInterface
                        fun onLecturePlayerDetected(isPlayer: Boolean) {
                            (context as? Activity)?.runOnUiThread {
                                isVideoPlaying = isPlayer
                                if (isPlayer) {
                                    areControlsVisible = false
                                    isSettingsPillVisible = false
                                }
                            }
                        }

                        @JavascriptInterface
                        fun toggleOrientation() {
                            (context as? Activity)?.runOnUiThread {
                                toggleOrientation()
                            }
                        }

                        @JavascriptInterface
                        fun logWatchProgress(
                            lectureTitle: String?,
                            subjectName: String?,
                            chapterName: String?,
                            currentTime: Double,
                            duration: Double,
                            progressPercent: Double
                        ) {
                            try {
                                securityManager.recordWatchProgress(
                                    lectureTitle = lectureTitle ?: "",
                                    subjectName = subjectName ?: "",
                                    chapterName = chapterName ?: "",
                                    currentTime = currentTime.toLong(),
                                    duration = duration.toLong(),
                                    progressPercent = progressPercent.toInt()
                                )
                            } catch (_: Exception) {}
                        }

                        @JavascriptInterface
                        fun updateCurrentActivity(url: String?, title: String?, lecture: String?) {
                            // No-op: privacy-first free mode
                        }
                    }, "AndroidPlayerBridge")

                    // Load StudyParcham directly
                    loadUrl(SecurityManager.HOME_URL)
                    webViewInstance = this
                }

                object : SwipeRefreshLayout(ctx) {
                    override fun canChildScrollUp(): Boolean {
                        return webView.scrollY > 0 || webView.canScrollVertically(-1)
                    }
                }.apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    setColorSchemeColors(
                        android.graphics.Color.parseColor("#38BDF8"),
                        android.graphics.Color.parseColor("#10B981")
                    )
                    setProgressBackgroundColorSchemeColor(android.graphics.Color.parseColor("#0F172A"))
                    addView(webView)
                    setOnRefreshListener {
                        webView.reload()
                    }
                    swipeRefreshInstance = this
                }
            },
            update = { srl ->
                swipeRefreshInstance = srl
            }
        )

        // Custom HTML5 Fullscreen Video Overlay
        if (customVideoView != null) {
            AndroidView(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black),
                factory = {
                    FrameLayout(it).apply {
                        addView(customVideoView)
                    }
                }
            )
        }

        // Top Loading Progress Indicator
        if (isLoading && loadingProgress < 1.0f) {
            LinearProgressIndicator(
                progress = { loadingProgress },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp)
                    .align(Alignment.TopCenter),
                color = CyberCyan,
                trackColor = Color.Transparent
            )
        }

        // Subtle Non-Intrusive Download/Action Pill (only for download feedback)
        AnimatedVisibility(
            visible = statusMessage != null,
            enter = slideInVertically(initialOffsetY = { -it }) + fadeIn(),
            exit = slideOutVertically(targetOffsetY = { -it }) + fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(top = 14.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = DarkSurface.copy(alpha = 0.94f),
                border = BorderStroke(1.dp, CyberCyan.copy(alpha = 0.5f))
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.CheckCircle,
                        contentDescription = null,
                        tint = EmeraldSuccess,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = statusMessage.orEmpty(),
                        style = MaterialTheme.typography.labelMedium.copy(
                            color = TextPrimary,
                            fontWeight = FontWeight.Medium
                        )
                    )
                }
            }
        }

        // Floating Quick Controls (Top-Right, auto-fades after 3.5s)
        AnimatedVisibility(
            visible = areControlsVisible && !isVideoPlaying && customVideoView == null,
            enter = fadeIn() + slideInVertically(initialOffsetY = { -it / 2 }),
            exit = fadeOut() + slideOutVertically(targetOffsetY = { -it / 2 }),
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 10.dp, end = 12.dp)
        ) {
            Box {
                AnimatedVisibility(
                    visible = isSettingsPillVisible,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically()
                ) {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = DarkSurface.copy(alpha = 0.94f),
                        border = BorderStroke(1.dp, CyberCyan.copy(alpha = 0.45f)),
                        modifier = Modifier.clickable { revealControls() }
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = CyberCyan.copy(alpha = 0.16f),
                                border = BorderStroke(1.dp, CyberCyan.copy(alpha = 0.45f)),
                                modifier = Modifier
                                    .clickable {
                                        revealControls()
                                        showSettingsDialog = true
                                    }
                                    .testTag("browser_settings_btn")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Settings,
                                        contentDescription = "Settings",
                                        tint = CyberCyan,
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Text(
                                        text = "Settings",
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            color = CyberCyan,
                                            fontWeight = FontWeight.Bold
                                        )
                                    )
                                }
                            }

                            IconButton(
                                onClick = {
                                    revealControls()
                                    showDownloadsDialog = true
                                },
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Folder,
                                    contentDescription = "My Downloads",
                                    tint = EmeraldSuccess,
                                    modifier = Modifier.size(16.dp)
                                )
                            }

                            IconButton(
                                onClick = {
                                    revealControls()
                                    toggleOrientation()
                                },
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.ScreenRotation,
                                    contentDescription = "Rotate Screen",
                                    tint = GoldenAccent,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                    }
                }

                AnimatedVisibility(
                    visible = !isSettingsPillVisible,
                    enter = fadeIn(),
                    exit = fadeOut()
                ) {
                    Surface(
                        shape = CircleShape,
                        color = DarkSurface.copy(alpha = 0.80f),
                        border = BorderStroke(1.dp, CyberCyan.copy(alpha = 0.45f)),
                        modifier = Modifier
                            .size(36.dp)
                            .clickable { revealSettingsPill() }
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.Default.Settings,
                                contentDescription = "Show Settings",
                                tint = CyberCyan.copy(alpha = 0.90f),
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                }
            }
        }

        // Floating Mini Navigation Bar (with 1-tap Downloads button)
        AnimatedVisibility(
            visible = areControlsVisible && !isVideoPlaying && customVideoView == null && !isPlayerUrl(currentUrl),
            enter = fadeIn() + slideInVertically(initialOffsetY = { it / 2 }),
            exit = fadeOut() + slideOutVertically(targetOffsetY = { it / 2 }),
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 14.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(999.dp),
                color = Color(0xFF070B16).copy(alpha = 0.94f),
                border = BorderStroke(1.dp, CyberCyan.copy(alpha = 0.35f)),
                shadowElevation = 10.dp
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    IconButton(
                        onClick = {
                            revealControls()
                            if (webViewInstance?.canGoBack() == true) {
                                webViewInstance?.goBack()
                            }
                        },
                        enabled = webViewInstance?.canGoBack() == true,
                        modifier = Modifier.size(32.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.ArrowBack,
                            contentDescription = "Back",
                            tint = if (webViewInstance?.canGoBack() == true) CyberCyan else Color.Gray.copy(alpha = 0.4f),
                            modifier = Modifier.size(16.dp)
                        )
                    }

                    IconButton(
                        onClick = {
                            revealControls()
                            if (webViewInstance?.canGoForward() == true) {
                                webViewInstance?.goForward()
                            }
                        },
                        enabled = webViewInstance?.canGoForward() == true,
                        modifier = Modifier.size(32.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.ArrowForward,
                            contentDescription = "Forward",
                            tint = if (webViewInstance?.canGoForward() == true) CyberCyan else Color.Gray.copy(alpha = 0.4f),
                            modifier = Modifier.size(16.dp)
                        )
                    }

                    IconButton(
                        onClick = {
                            revealControls()
                            webViewInstance?.loadUrl(SecurityManager.HOME_URL)
                        },
                        modifier = Modifier.size(32.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Home,
                            contentDescription = "Home",
                            tint = GoldenAccent,
                            modifier = Modifier.size(16.dp)
                        )
                    }

                    IconButton(
                        onClick = {
                            revealControls()
                            showDownloadsDialog = true
                        },
                        modifier = Modifier.size(32.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Folder,
                            contentDescription = "Downloads",
                            tint = EmeraldSuccess,
                            modifier = Modifier.size(16.dp)
                        )
                    }

                    IconButton(
                        onClick = {
                            revealControls()
                            webViewInstance?.reload()
                        },
                        modifier = Modifier.size(32.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Reload",
                            tint = CyberCyan,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }
        }

        // Settings Dialog
        if (showSettingsDialog) {
            AppSettingsDialog(
                webView = webViewInstance,
                securityManager = securityManager,
                scriptManager = scriptManager,
                onOpenDownloads = {
                    showSettingsDialog = false
                    showDownloadsDialog = true
                },
                onOpenAdminControl = {
                    showSettingsDialog = false
                    if (securityManager.isPermanentUnlocked()) {
                        showAdminControlDialog = true
                    } else {
                        showAdminPinDialog = true
                    }
                },
                onCheckUpdate = {
                    showSettingsDialog = false
                    onCheckUpdate()
                },
                onReloadPortal = {
                    webViewInstance?.reload()
                },
                onDismiss = { showSettingsDialog = false }
            )
        }

        // Downloaded Files Dialog
        if (showDownloadsDialog) {
            DownloadedFilesDialog(
                onDismiss = { showDownloadsDialog = false }
            )
        }

        // Admin PIN Gate (for Controlling Phones & Sending Notifications)
        if (showAdminPinDialog) {
            AdminPinDialog(
                securityManager = securityManager,
                onSuccess = {
                    showAdminPinDialog = false
                    showAdminControlDialog = true
                },
                onDismiss = { showAdminPinDialog = false }
            )
        }

        // Lightweight Admin Control Menu
        if (showAdminControlDialog) {
            AdminControlDialog(
                securityManager = securityManager,
                onDismiss = { showAdminControlDialog = false }
            )
        }

        DisposableEffect(Unit) {
            onDispose {
                (context as? Activity)?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                webViewInstance?.destroy()
                webViewInstance = null
                swipeRefreshInstance = null
            }
        }
    }
}
