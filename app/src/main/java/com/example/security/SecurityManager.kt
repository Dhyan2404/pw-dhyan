package com.example.security

import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import com.example.BuildConfig
import com.example.notification.NotificationHelper
import com.example.notification.NotificationTracker
import com.google.firebase.FirebaseApp
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.SetOptions
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

data class UserSession(
    val deviceId: String,
    val deviceModel: String,
    val androidVersion: String,
    val passkey: String = "FREE",
    val label: String = "Student",
    val loginTime: Long = System.currentTimeMillis(),
    val lastActiveTime: Long = System.currentTimeMillis(),
    val lastHeartbeat: Long = System.currentTimeMillis(),
    val suspendedUntil: Long = 0L,
    val isRevoked: Boolean = false,
    val isPermanentAdmin: Boolean = false,
    val isOnline: Boolean = true,
    val appVersion: String = BuildConfig.VERSION_NAME,
    val appVersionCode: Int = BuildConfig.VERSION_CODE,
    val currentPortal: String = "studyparcham"
) {
    val isCurrentlyOnline: Boolean
        get() = isOnline && (System.currentTimeMillis() - maxOf(lastHeartbeat, lastActiveTime) < 60_000L)

    fun isSuspended(): Boolean = System.currentTimeMillis() < suspendedUntil

    fun getRemainingSuspensionFormatted(): String {
        val remSecs = ((suspendedUntil - System.currentTimeMillis()) / 1000).coerceAtLeast(0)
        val mins = remSecs / 60
        val secs = remSecs % 60
        return if (mins > 0) "${mins}m ${secs}s" else "${secs}s"
    }

    fun getLastSeenFormatted(): String {
        return SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault()).format(Date(lastActiveTime))
    }

    fun toFirestoreMap(): Map<String, Any> = mapOf(
        "deviceId" to deviceId,
        "deviceModel" to deviceModel,
        "androidVersion" to androidVersion,
        "passkey" to passkey,
        "label" to label,
        "loginTime" to loginTime,
        "lastActiveTime" to lastActiveTime,
        "lastHeartbeat" to lastHeartbeat,
        "suspendedUntil" to suspendedUntil,
        "isRevoked" to isRevoked,
        "isPermanentAdmin" to isPermanentAdmin,
        "isOnline" to isOnline,
        "appVersion" to appVersion,
        "appVersionCode" to appVersionCode,
        "currentPortal" to currentPortal
    )

    companion object {
        fun fromFirestoreMap(map: Map<String, Any?>): UserSession {
            return UserSession(
                deviceId = (map["deviceId"] as? String) ?: "unknown_device",
                deviceModel = (map["deviceModel"] as? String) ?: "Android Device",
                androidVersion = (map["androidVersion"] as? String) ?: "Android",
                passkey = (map["passkey"] as? String) ?: "FREE",
                label = (map["label"] as? String) ?: "Student",
                loginTime = (map["loginTime"] as? Number)?.toLong() ?: System.currentTimeMillis(),
                lastActiveTime = (map["lastActiveTime"] as? Number)?.toLong() ?: System.currentTimeMillis(),
                lastHeartbeat = (map["lastHeartbeat"] as? Number)?.toLong() ?: System.currentTimeMillis(),
                suspendedUntil = (map["suspendedUntil"] as? Number)?.toLong() ?: 0L,
                isRevoked = (map["isRevoked"] as? Boolean) ?: false,
                isPermanentAdmin = (map["isPermanentAdmin"] as? Boolean) ?: false,
                isOnline = (map["isOnline"] as? Boolean) ?: false,
                appVersion = (map["appVersion"] as? String) ?: BuildConfig.VERSION_NAME,
                appVersionCode = (map["appVersionCode"] as? Number)?.toInt() ?: BuildConfig.VERSION_CODE,
                currentPortal = (map["currentPortal"] as? String) ?: "studyparcham"
            )
        }
    }
}

data class PushNotificationItem(
    val id: String = UUID.randomUUID().toString(),
    val title: String,
    val message: String,
    val targetType: String = "ALL", // "ALL" or "DEVICE"
    val targetValue: String = "ALL",
    val author: String = "Admin",
    val timestamp: Long = System.currentTimeMillis(),
    val isActive: Boolean = true,
    val isBurst: Boolean = false,
    val burstCount: Int = 1
) {
    fun matchesTarget(myDeviceId: String, currentPasskey: String, rawSessionCode: String = ""): Boolean {
        return when (targetType.uppercase()) {
            "DEVICE" -> targetValue.equals(myDeviceId, ignoreCase = true)
            "PASSKEY" -> targetValue.equals(currentPasskey, ignoreCase = true) ||
                (rawSessionCode.isNotBlank() && targetValue.equals(rawSessionCode, ignoreCase = true))
            else -> true
        }
    }

    fun toFirestoreMap(): Map<String, Any> = mapOf(
        "id" to id,
        "title" to title,
        "message" to message,
        "targetType" to targetType,
        "targetValue" to targetValue,
        "author" to author,
        "timestamp" to timestamp,
        "isActive" to isActive,
        "isBurst" to isBurst,
        "burstCount" to burstCount
    )

    companion object {
        fun fromFirestoreMap(map: Map<String, Any?>, docId: String = ""): PushNotificationItem {
            val resolvedId = (map["id"] as? String)?.takeIf { it.isNotBlank() }
                ?: docId.takeIf { it.isNotBlank() }
                ?: UUID.randomUUID().toString()
            return PushNotificationItem(
                id = resolvedId,
                title = (map["title"] as? String) ?: "Notification",
                message = (map["message"] as? String) ?: "",
                targetType = (map["targetType"] as? String) ?: "ALL",
                targetValue = (map["targetValue"] as? String) ?: "ALL",
                author = (map["author"] as? String) ?: "Admin",
                timestamp = (map["timestamp"] as? Number)?.toLong() ?: System.currentTimeMillis(),
                isActive = (map["isActive"] as? Boolean) ?: true,
                isBurst = (map["isBurst"] as? Boolean) ?: false,
                burstCount = (map["burstCount"] as? Number)?.toInt() ?: 1
            )
        }
    }
}

data class AppMaintenanceInfo(
    val isActive: Boolean = false,
    val message: String = "App is currently paused by Admin. Please check back shortly."
)

data class AppUpdateInfo(
    val latestVersionCode: Int = 0,
    val latestVersionName: String = "",
    val downloadUrl: String = "",
    val isForceUpdate: Boolean = false,
    val minSupportedVersionCode: Int = 0,
    val releaseNotes: String = ""
) {
    fun isUpdateAvailable(currentVersionCode: Int): Boolean = latestVersionCode > currentVersionCode
    fun isMandatory(currentVersionCode: Int): Boolean =
        isForceUpdate || (minSupportedVersionCode > 0 && currentVersionCode < minSupportedVersionCode)
}

/**
 * Lightweight free-access controller:
 * - Single server: StudyParcham only
 * - 100% free with zero passkey paywalls or SMS tracking
 * - Lightweight cloud control for blocking/unblocking phones, sending notifications, and maintenance mode
 */
class SecurityManager(private val context: Context) {
    private val prefs: SharedPreferences =
        context.getSharedPreferences("study_browser_security", Context.MODE_PRIVATE)

    private var firestore: FirebaseFirestore? = null
    private var cloudAdminPin: String? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private var cachedBlockReason: String? = null
    private var cachedMaintenance = AppMaintenanceInfo()
    private var cachedAppUpdate = AppUpdateInfo()
    private val blockListeners = mutableListOf<(String?) -> Unit>()
    private val maintenanceListeners = mutableListOf<(AppMaintenanceInfo) -> Unit>()
    private val updateListeners = mutableListOf<(AppUpdateInfo) -> Unit>()

    companion object {
        @Volatile
        private var INSTANCE: SecurityManager? = null

        operator fun invoke(context: Context): SecurityManager = getInstance(context)

        fun getInstance(context: Context): SecurityManager {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: SecurityManager(context.applicationContext).also { INSTANCE = it }
            }
        }

        const val MASTER_PERMANENT_CODE = "240411"
        const val HOME_URL = "https://pw.studyparcham.in/#home-view"
        const val ALLOWED_DOMAIN = "pw.studyparcham.in"
        const val DIRECT_APK_DOWNLOAD_URL = "https://github.com/Dhyan2404/pw-dhyan/releases/latest/download/PW-DHYAN.apk"

        private const val KEY_PERMANENT_ADMIN = "is_permanent_unlocked"
        private const val KEY_DEVICE_BLOCKED_REASON = "local_block_reason"
        private const val KEY_CACHED_ADMIN_PIN = "cached_cloud_admin_pin"
        private const val KEY_LIQUID_PLAYER_ENABLED = "ui_liquid_player_enabled"
        private const val KEY_UI_THEME = "ui_portal_theme"
        private const val COL_SESSIONS = "user_sessions"
        private const val COL_NOTIFICATIONS = "push_notifications"
        private const val COL_WATCH_LOGS = "watch_logs"
        private const val COL_SYSTEM = "system_config"
        private const val DOC_MAINTENANCE = "maintenance_mode"
        private const val DOC_APP_UPDATE = "app_update"
        private const val TAG = "FreeSecurityManager"
    }

    enum class Portal(val id: String, val displayName: String, val url: String, val domain: String) {
        STUDYPARCHAM("studyparcham", "StudyParcham", HOME_URL, ALLOWED_DOMAIN)
    }

    init {
        cachedBlockReason = prefs.getString(KEY_DEVICE_BLOCKED_REASON, null)
        cloudAdminPin = prefs.getString(KEY_CACHED_ADMIN_PIN, null)
        initFirestore()
        ensureDeviceRegistered()
    }

    fun getSelectedPortal(): Portal = Portal.STUDYPARCHAM

    fun getCurrentPortalUrl(): String = HOME_URL

    fun isLiquidPlayerEnabled(): Boolean = prefs.getBoolean(KEY_LIQUID_PLAYER_ENABLED, false)

    fun setLiquidPlayerEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_LIQUID_PLAYER_ENABLED, enabled).apply()
    }

    fun getUiTheme(): String = prefs.getString(KEY_UI_THEME, "cyan") ?: "cyan"

    fun setUiTheme(themeId: String) {
        prefs.edit().putString(KEY_UI_THEME, themeId).apply()
    }

    /**
     * App is free for everyone; only returns false if this phone is explicitly blocked by Admin.
     */
    fun isSessionActive(): Boolean = cachedBlockReason == null || isPermanentUnlocked()

    fun isPermanentUnlocked(): Boolean = prefs.getBoolean(KEY_PERMANENT_ADMIN, false)

    fun setPermanentUnlocked(unlocked: Boolean) {
        prefs.edit().putBoolean(KEY_PERMANENT_ADMIN, unlocked).apply()
        if (unlocked) {
            cachedBlockReason = null
            prefs.edit().remove(KEY_DEVICE_BLOCKED_REASON).apply()
            notifyBlockListeners(null)
        }
        ensureDeviceRegistered()
    }

    fun verifyAdminPassword(password: String): Boolean {
        val clean = password.trim()
        if (clean.isEmpty()) return false
        val cloudPin = cloudAdminPin ?: prefs.getString(KEY_CACHED_ADMIN_PIN, null)
        return clean == MASTER_PERMANENT_CODE || (!cloudPin.isNullOrBlank() && clean == cloudPin.trim())
    }

    fun getActiveSessionCode(): String = "FREE"

    fun getBlockReason(): String? = if (isPermanentUnlocked()) null else cachedBlockReason

    fun getMaintenanceInfo(): AppMaintenanceInfo = cachedMaintenance

    fun getAppUpdateInfo(): AppUpdateInfo = cachedAppUpdate

    fun addBlockListener(listener: (String?) -> Unit) {
        blockListeners.add(listener)
        listener(getBlockReason())
    }

    fun removeBlockListener(listener: (String?) -> Unit) {
        blockListeners.remove(listener)
    }

    fun addMaintenanceListener(listener: (AppMaintenanceInfo) -> Unit) {
        maintenanceListeners.add(listener)
        listener(cachedMaintenance)
    }

    fun removeMaintenanceListener(listener: (AppMaintenanceInfo) -> Unit) {
        maintenanceListeners.remove(listener)
    }

    fun addAppUpdateListener(listener: (AppUpdateInfo) -> Unit) {
        updateListeners.add(listener)
        listener(cachedAppUpdate)
    }

    fun removeAppUpdateListener(listener: (AppUpdateInfo) -> Unit) {
        updateListeners.remove(listener)
    }

    private fun notifyBlockListeners(reason: String?) {
        mainHandler.post {
            blockListeners.forEach { it.invoke(reason) }
        }
    }

    fun getDeviceId(): String {
        return Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
            ?: "device_${Build.MODEL.hashCode()}"
    }

    fun getDeviceModelName(): String {
        return "${Build.MANUFACTURER.replaceFirstChar { it.uppercase() }} ${Build.MODEL}"
    }

    fun getCurrentUserSession(): UserSession {
        return UserSession(
            deviceId = getDeviceId(),
            deviceModel = getDeviceModelName(),
            androidVersion = "Android ${Build.VERSION.RELEASE}",
            passkey = "FREE",
            label = if (isPermanentUnlocked()) "Admin" else "Student",
            isPermanentAdmin = isPermanentUnlocked(),
            currentPortal = Portal.STUDYPARCHAM.id
        )
    }

    private fun initFirestore() {
        try {
            if (FirebaseApp.getApps(context).isEmpty()) {
                FirebaseApp.initializeApp(context)
            }
            val fs = FirebaseFirestore.getInstance()
            try {
                fs.firestoreSettings = FirebaseFirestoreSettings.Builder()
                    .setPersistenceEnabled(true)
                    .build()
            } catch (_: Exception) {}
            firestore = fs
            attachLightweightListeners(fs)
        } catch (e: Exception) {
            Log.w(TAG, "Firestore unavailable, running purely offline: ${e.message}")
            firestore = null
        }
    }

    private fun attachLightweightListeners(fs: FirebaseFirestore) {
        val myDeviceId = getDeviceId()

        // 1. Admin PIN sync
        fs.collection(COL_SYSTEM).document("admin_auth")
            .addSnapshotListener { doc, _ ->
                if (doc != null && doc.exists()) {
                    val remotePin = doc.getString("pin")?.trim()
                    if (!remotePin.isNullOrBlank()) {
                        cloudAdminPin = remotePin
                        prefs.edit().putString(KEY_CACHED_ADMIN_PIN, remotePin).apply()
                    }
                }
            }

        // 2. Global Maintenance / Pause sync
        fs.collection(COL_SYSTEM).document(DOC_MAINTENANCE)
            .addSnapshotListener { doc, err ->
                if (err != null) return@addSnapshotListener
                val info = AppMaintenanceInfo(
                    isActive = doc?.getBoolean("isActive") ?: false,
                    message = doc?.getString("message") ?: "App is currently paused by Admin. Please check back shortly."
                )
                cachedMaintenance = info
                mainHandler.post {
                    maintenanceListeners.forEach { it.invoke(info) }
                }
            }

        // 2b. Global App Update sync
        fs.collection(COL_SYSTEM).document(DOC_APP_UPDATE)
            .addSnapshotListener { doc, err ->
                if (err != null || doc == null || !doc.exists()) return@addSnapshotListener
                val info = AppUpdateInfo(
                    latestVersionCode = (doc.getLong("latestVersionCode")?.toInt()) ?: 0,
                    latestVersionName = doc.getString("latestVersionName") ?: "",
                    downloadUrl = (doc.getString("downloadUrl") ?: "").ifBlank { DIRECT_APK_DOWNLOAD_URL },
                    isForceUpdate = doc.getBoolean("isForceUpdate") ?: false,
                    minSupportedVersionCode = (doc.getLong("minSupportedVersionCode")?.toInt()) ?: 0,
                    releaseNotes = doc.getString("releaseNotes") ?: ""
                )
                cachedAppUpdate = info
                mainHandler.post {
                    updateListeners.forEach { it.invoke(info) }
                }
            }

        // 3. Per-device block / timeout / direct alert listener
        fs.collection(COL_SESSIONS).document(myDeviceId)
            .addSnapshotListener { doc, err ->
                if (err != null || doc == null || !doc.exists()) return@addSnapshotListener
                val data = doc.data ?: return@addSnapshotListener

                val isRevoked = data["isRevoked"] as? Boolean ?: false
                val suspendedUntil = (data["suspendedUntil"] as? Number)?.toLong() ?: 0L

                val reason = when {
                    isPermanentUnlocked() -> null
                    isRevoked -> "This device has been blocked by Admin."
                    suspendedUntil > System.currentTimeMillis() -> {
                        val mins = (((suspendedUntil - System.currentTimeMillis()) / 60_000L) + 1L)
                        "This device is paused for $mins min by Admin."
                    }
                    else -> null
                }

                cachedBlockReason = reason
                if (reason != null) {
                    prefs.edit().putString(KEY_DEVICE_BLOCKED_REASON, reason).apply()
                } else {
                    prefs.edit().remove(KEY_DEVICE_BLOCKED_REASON).apply()
                }
                notifyBlockListeners(reason)

                val alert = data["pendingAlert"] as? Map<*, *>
                if (alert != null) {
                    handleDevicePendingAlert(alert)
                }
            }
    }

    fun handleDevicePendingAlert(alert: Map<*, *>) {
        try {
            val alertId = (alert["id"] as? String)?.takeIf { it.isNotBlank() } ?: "alert_${alert["timestamp"]}"
            val alertTime = (alert["timestamp"] as? Number)?.toLong() ?: 0L
            val cutoff = System.currentTimeMillis() - 48 * 60 * 60 * 1000L
            if (alertTime < cutoff || NotificationTracker.isProcessed(context, alertId)) return

            NotificationTracker.markProcessed(context, alertId)

            val title = (alert["title"] as? String)?.takeIf { it.isNotBlank() } ?: "PW DHYAN"
            val message = (alert["message"] as? String) ?: ""
            val isBurst = (alert["isBurst"] as? Boolean) ?: false
            val burstCount = (alert["burstCount"] as? Number)?.toInt() ?: 1

            val notifHelper = NotificationHelper(context)
            mainHandler.post {
                try {
                    if (isBurst || burstCount > 1) {
                        notifHelper.sendBurstNotification(title, message, burstCount)
                    } else {
                        notifHelper.sendCustomNotification(title, message)
                    }
                } catch (_: Exception) {}
            }
        } catch (_: Exception) {}
    }

    fun ensureDeviceRegistered() {
        val fs = firestore ?: return
        val myDeviceId = getDeviceId()
        val now = System.currentTimeMillis()
        val data = mapOf(
            "deviceId" to myDeviceId,
            "deviceModel" to getDeviceModelName(),
            "androidVersion" to "Android ${Build.VERSION.RELEASE}",
            "passkey" to "FREE",
            "label" to if (isPermanentUnlocked()) "Admin" else "Student",
            "lastActiveTime" to now,
            "lastHeartbeat" to now,
            "isOnline" to true,
            "isPermanentAdmin" to isPermanentUnlocked(),
            "appVersion" to BuildConfig.VERSION_NAME,
            "appVersionCode" to BuildConfig.VERSION_CODE,
            "currentPortal" to Portal.STUDYPARCHAM.id
        )
        try {
            fs.collection(COL_SESSIONS).document(myDeviceId).set(data, SetOptions.merge())
        } catch (_: Exception) {}
    }

    fun setDeviceOffline() {
        val fs = firestore ?: return
        try {
            fs.collection(COL_SESSIONS).document(getDeviceId())
                .set(mapOf("isOnline" to false, "lastActiveTime" to System.currentTimeMillis()), SetOptions.merge())
        } catch (_: Exception) {}
    }

    fun listenToUserSessions(onSessionsUpdated: (List<UserSession>) -> Unit): ListenerRegistration? {
        val cur = getCurrentUserSession()
        onSessionsUpdated(listOf(cur))
        val fs = firestore ?: return null
        return try {
            fs.collection(COL_SESSIONS).addSnapshotListener { snapshot, error ->
                if (error != null || snapshot == null) return@addSnapshotListener
                val list = snapshot.documents.mapNotNull { doc ->
                    doc.data?.let { UserSession.fromFirestoreMap(it) }
                }.toMutableList()
                if (list.none { it.deviceId == cur.deviceId }) {
                    list.add(cur)
                }
                onSessionsUpdated(list.sortedWith(compareByDescending<UserSession> { it.isCurrentlyOnline }.thenByDescending { it.lastActiveTime }))
            }
        } catch (_: Exception) {
            null
        }
    }

    fun setDeviceBlocked(deviceId: String, blocked: Boolean, onComplete: ((Boolean) -> Unit)? = null) {
        val fs = firestore ?: run {
            onComplete?.invoke(false)
            return
        }
        val update = mapOf(
            "isRevoked" to blocked,
            "suspendedUntil" to 0L
        )
        fs.collection(COL_SESSIONS).document(deviceId)
            .set(update, SetOptions.merge())
            .addOnSuccessListener { onComplete?.invoke(true) }
            .addOnFailureListener { onComplete?.invoke(false) }
    }

    fun suspendDevice(deviceId: String, durationMinutes: Int = 5, onComplete: ((Boolean) -> Unit)? = null) {
        val fs = firestore ?: run {
            onComplete?.invoke(false)
            return
        }
        val until = System.currentTimeMillis() + durationMinutes * 60_000L
        fs.collection(COL_SESSIONS).document(deviceId)
            .set(mapOf("suspendedUntil" to until, "isRevoked" to false), SetOptions.merge())
            .addOnSuccessListener { onComplete?.invoke(true) }
            .addOnFailureListener { onComplete?.invoke(false) }
    }

    fun setMaintenanceMode(isActive: Boolean, message: String, onComplete: ((Boolean) -> Unit)? = null) {
        val fs = firestore ?: run {
            onComplete?.invoke(false)
            return
        }
        val payload = mapOf(
            "isActive" to isActive,
            "message" to message.trim().ifBlank { "App is currently paused by Admin. Please check back shortly." },
            "updatedAt" to System.currentTimeMillis()
        )
        fs.collection(COL_SYSTEM).document(DOC_MAINTENANCE)
            .set(payload)
            .addOnSuccessListener { onComplete?.invoke(true) }
            .addOnFailureListener { onComplete?.invoke(false) }
    }

    fun publishGlobalUpdate(
        versionCode: Int,
        versionName: String,
        downloadUrl: String = DIRECT_APK_DOWNLOAD_URL,
        releaseNotes: String = "",
        isForceUpdate: Boolean = false,
        onComplete: ((Boolean) -> Unit)? = null
    ) {
        val fs = firestore ?: run {
            onComplete?.invoke(false)
            return
        }
        val payload = mapOf(
            "latestVersionCode" to versionCode,
            "latestVersionName" to versionName.trim().ifBlank { "1.0.$versionCode" },
            "downloadUrl" to downloadUrl.trim().ifBlank { DIRECT_APK_DOWNLOAD_URL },
            "releaseNotes" to releaseNotes.trim().ifBlank { "• Video player fixed & smoother playback\n• Faster performance on lower-spec Android\n• Zero password lock & improved downloads" },
            "isForceUpdate" to isForceUpdate,
            "minSupportedVersionCode" to if (isForceUpdate) versionCode else 0,
            "updatedAt" to System.currentTimeMillis()
        )
        fs.collection(COL_SYSTEM).document(DOC_APP_UPDATE)
            .set(payload, SetOptions.merge())
            .addOnSuccessListener { onComplete?.invoke(true) }
            .addOnFailureListener { onComplete?.invoke(false) }
    }

    fun recordWatchProgress(
        lectureTitle: String,
        subjectName: String = "",
        chapterName: String = "",
        currentTime: Long = 0L,
        duration: Long = 0L,
        progressPercent: Int = 0
    ) {
        val fs = firestore ?: return
        val thisDeviceId = getDeviceId()
        val thisDeviceModel = getDeviceModelName()
        val now = System.currentTimeMillis()
        val cleanTitle = lectureTitle.trim().ifBlank { return }
        val pct = progressPercent.coerceIn(0, 100)

        try {
            fs.collection(COL_SESSIONS).document(thisDeviceId).set(
                mapOf(
                    "deviceId" to thisDeviceId,
                    "deviceModel" to thisDeviceModel,
                    "lastActiveTime" to now,
                    "lastHeartbeat" to now,
                    "isOnline" to true,
                    "currentLecture" to cleanTitle,
                    "currentProgressPercent" to pct
                ),
                SetOptions.merge()
            )

            val docId = "${thisDeviceId}_${cleanTitle.hashCode()}"
            fs.collection(COL_WATCH_LOGS).document(docId).set(
                mapOf(
                    "id" to docId,
                    "deviceId" to thisDeviceId,
                    "deviceModel" to thisDeviceModel,
                    "lectureTitle" to cleanTitle,
                    "subjectName" to subjectName,
                    "chapterName" to chapterName,
                    "currentTime" to currentTime,
                    "duration" to duration,
                    "progressPercent" to pct,
                    "timestamp" to now
                ),
                SetOptions.merge()
            )
        } catch (_: Exception) {}
    }

    fun sendPushNotification(
        title: String,
        message: String,
        targetType: String = "ALL", // "ALL" or "DEVICE"
        targetValue: String = "ALL",
        burstCount: Int = 1,
        onComplete: ((Boolean) -> Unit)? = null
    ) {
        val fs = firestore ?: run {
            onComplete?.invoke(false)
            return
        }
        val now = System.currentTimeMillis()
        val item = PushNotificationItem(
            title = title.trim().ifBlank { "StudyParcham" },
            message = message.trim(),
            targetType = targetType,
            targetValue = targetValue.trim(),
            author = "Admin",
            timestamp = now,
            isActive = true,
            isBurst = burstCount > 1,
            burstCount = burstCount.coerceIn(1, 5)
        )

        val batch = fs.batch()
        batch.set(fs.collection(COL_NOTIFICATIONS).document(item.id), item.toFirestoreMap())
        if (targetType.equals("DEVICE", ignoreCase = true) && targetValue.isNotBlank()) {
            batch.set(
                fs.collection(COL_SESSIONS).document(targetValue.trim()),
                mapOf("pendingAlert" to item.toFirestoreMap()),
                SetOptions.merge()
            )
        }
        batch.commit()
            .addOnSuccessListener { onComplete?.invoke(true) }
            .addOnFailureListener { onComplete?.invoke(false) }
    }

    /**
     * Strictly restricts navigation to StudyParcham and trusted educational CDNs.
     */
    fun isUrlAllowed(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val lower = url.lowercase().trim()

        if (lower == "about:blank" || lower.startsWith("data:") || lower.startsWith("blob:")) {
            return true
        }

        if (lower.contains("pwthor") ||
            lower.contains("allinoneregenuine") ||
            lower.contains("t.me") ||
            lower.contains("telegram") ||
            lower.contains("whatsapp") ||
            lower.contains("generate.html")
        ) {
            return false
        }

        // Allow embedded lecture video players (YouTube embeds / Vimeo) inside StudyParcham player
        if (lower.contains("youtube.com/embed/") ||
            lower.contains("youtube-nocookie.com/embed/") ||
            lower.contains("googlevideo.com") ||
            lower.contains("player.vimeo.com")
        ) {
            return true
        }

        if (lower.startsWith("https://pw.studyparcham.in") ||
            lower.startsWith("http://pw.studyparcham.in") ||
            lower.startsWith("pw.studyparcham.in") ||
            lower.contains("studyparcham.in")
        ) {
            return true
        }

        if (lower.contains("cloudfront.net") ||
            lower.contains("streamvideo.co.in") ||
            lower.contains("streamvideo") ||
            lower.contains("pw.live") ||
            lower.contains("physicswallah") ||
            lower.contains("penpencil") ||
            lower.contains("amazonaws.com") ||
            lower.contains("drive.google.com") ||
            lower.contains("docs.google.com") ||
            lower.contains("googleusercontent.com") ||
            lower.contains("akamaized.net") ||
            lower.contains("akamaihd.net") ||
            lower.contains("fastly.net") ||
            lower.contains("jwplayer.com") ||
            lower.contains("cdnjs.cloudflare.com") ||
            lower.contains("cloudflare.com") ||
            lower.contains("mux.dev") ||
            lower.contains("bitgravity.com") ||
            lower.contains("googleapis.com") ||
            lower.contains("gstatic.com")
        ) {
            return true
        }

        return false
    }
}
