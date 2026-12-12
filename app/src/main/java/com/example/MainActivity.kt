package com.example

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Block
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.example.notification.NotificationHelper
import com.example.notification.NotificationSyncWorker
import com.example.notification.NotificationTracker
import com.example.notification.PushNotificationService
import com.example.script.ScriptManager
import com.example.security.AppMaintenanceInfo
import com.example.security.AppUpdateInfo
import com.example.security.PushNotificationItem
import com.example.security.SecurityManager
import com.example.ui.AdminControlDialog
import com.example.ui.AdminPinDialog
import com.example.ui.BrowserScreen
import com.example.ui.GlobalUpdateDialog
import com.example.update.UpdateManager
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.GoldenAccent
import com.example.ui.theme.MyApplicationTheme
import com.example.ui.theme.TextMuted
import com.example.ui.theme.TextPrimary
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private lateinit var securityManager: SecurityManager
    private lateinit var scriptManager: ScriptManager
    private lateinit var notificationHelper: NotificationHelper
    private lateinit var updateManager: UpdateManager
    private var pushNotificationListener: ListenerRegistration? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    private val requestNotificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        securityManager = SecurityManager.getInstance(this)
        scriptManager = ScriptManager(this)
        notificationHelper = NotificationHelper(this)
        updateManager = UpdateManager(this)

        // Request Android 13+ notification permission silently so admin notifications can deliver
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestNotificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }

        // Start lightweight cloud notification sync (no SMS tracking, no startup popups)
        PushNotificationService.start(this)
        PushNotificationService.checkPendingNotifications(this)
        NotificationSyncWorker.schedulePeriodicSync(this)
        NotificationSyncWorker.enqueueImmediateSync(this)
        setupForegroundPushListener()
        registerNetworkMonitor()

        setContent {
            MyApplicationTheme {
                var blockReason by remember { mutableStateOf(securityManager.getBlockReason()) }
                var maintenanceInfo by remember { mutableStateOf(securityManager.getMaintenanceInfo()) }
                var appUpdateInfo by remember { mutableStateOf(securityManager.getAppUpdateInfo()) }
                var dismissedUpdateVersion by remember { mutableStateOf(0) }
                var showManualUpdateDialog by remember { mutableStateOf(false) }
                var showAdminPin by remember { mutableStateOf(false) }
                var showAdminPanel by remember { mutableStateOf(false) }

                DisposableEffect(securityManager) {
                    val blockListener: (String?) -> Unit = { reason -> blockReason = reason }
                    val maintListener: (AppMaintenanceInfo) -> Unit = { info -> maintenanceInfo = info }
                    val updateListener: (AppUpdateInfo) -> Unit = { info -> appUpdateInfo = info }
                    securityManager.addBlockListener(blockListener)
                    securityManager.addMaintenanceListener(maintListener)
                    securityManager.addAppUpdateListener(updateListener)
                    onDispose {
                        securityManager.removeBlockListener(blockListener)
                        securityManager.removeMaintenanceListener(maintListener)
                        securityManager.removeAppUpdateListener(updateListener)
                    }
                }

                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = DarkBackground
                ) {
                    val isAdmin = securityManager.isPermanentUnlocked()
                    val activeBlock = when {
                        !isAdmin && blockReason != null -> blockReason
                        !isAdmin && maintenanceInfo.isActive -> maintenanceInfo.message
                        else -> null
                    }

                    if (activeBlock != null) {
                        BlockedScreen(
                            message = activeBlock,
                            onAdminClick = { showAdminPin = true }
                        )
                    } else {
                        BrowserScreen(
                            securityManager = securityManager,
                            scriptManager = scriptManager,
                            onCheckUpdate = { showManualUpdateDialog = true }
                        )
                    }

                    val hasNewGlobalUpdate = appUpdateInfo.isUpdateAvailable(BuildConfig.VERSION_CODE)
                    val shouldShowGlobalUpdate = showManualUpdateDialog ||
                        (hasNewGlobalUpdate && (appUpdateInfo.isMandatory(BuildConfig.VERSION_CODE) || dismissedUpdateVersion != appUpdateInfo.latestVersionCode))

                    if (shouldShowGlobalUpdate && hasNewGlobalUpdate) {
                        GlobalUpdateDialog(
                            updateInfo = appUpdateInfo,
                            updateManager = updateManager,
                            onDismiss = {
                                showManualUpdateDialog = false
                                dismissedUpdateVersion = appUpdateInfo.latestVersionCode
                            }
                        )
                    } else if (showManualUpdateDialog) {
                        val fallbackInfo = AppUpdateInfo(
                            latestVersionCode = BuildConfig.VERSION_CODE + 1,
                            latestVersionName = "Latest",
                            downloadUrl = SecurityManager.DIRECT_APK_DOWNLOAD_URL,
                            releaseNotes = "Download the latest PW DHYAN APK from GitHub Releases."
                        )
                        GlobalUpdateDialog(
                            updateInfo = fallbackInfo,
                            updateManager = updateManager,
                            onDismiss = { showManualUpdateDialog = false }
                        )
                    }

                    if (showAdminPin) {
                        AdminPinDialog(
                            securityManager = securityManager,
                            onSuccess = {
                                showAdminPin = false
                                blockReason = securityManager.getBlockReason()
                                showAdminPanel = true
                            },
                            onDismiss = { showAdminPin = false }
                        )
                    }

                    if (showAdminPanel) {
                        AdminControlDialog(
                            securityManager = securityManager,
                            onDismiss = { showAdminPanel = false }
                        )
                    }
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        securityManager.ensureDeviceRegistered()
        PushNotificationService.checkPendingNotifications(this)
        PushNotificationService.recoverMissedNotificationsFromServer(this)
    }

    override fun onStop() {
        super.onStop()
        securityManager.setDeviceOffline()
    }

    private fun registerNetworkMonitor() {
        try {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
            val request = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            networkCallback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    securityManager.ensureDeviceRegistered()
                    PushNotificationService.recoverMissedNotificationsFromServer(this@MainActivity)
                }
            }
            cm.registerNetworkCallback(request, networkCallback!!)
        } catch (_: Exception) {}
    }

    private fun setupForegroundPushListener() {
        try {
            val fs = FirebaseFirestore.getInstance()
            val myDeviceId = securityManager.getDeviceId()
            val cutoff = System.currentTimeMillis() - 48 * 60 * 60 * 1000L

            pushNotificationListener?.remove()
            pushNotificationListener = fs.collection("push_notifications")
                .whereGreaterThan("timestamp", cutoff)
                .addSnapshotListener { snapshot, error ->
                    if (error != null || snapshot == null) return@addSnapshotListener
                    val curPasskey = securityManager.getCurrentUserSession().passkey
                    val rawCode = securityManager.getActiveSessionCode()

                    snapshot.documents.mapNotNull { doc ->
                        doc.data?.let { PushNotificationItem.fromFirestoreMap(it, doc.id) }
                    }.filter { it.isActive }.forEach { item ->
                        if (item.matchesTarget(myDeviceId, curPasskey, rawCode) &&
                            !NotificationTracker.isProcessed(this, item.id)
                        ) {
                            NotificationTracker.markProcessed(this, item.id)
                            lifecycleScope.launch(Dispatchers.Main) {
                                try {
                                    if (item.isBurst || item.burstCount > 1) {
                                        notificationHelper.sendBurstNotification(item.title, item.message, item.burstCount)
                                    } else {
                                        notificationHelper.sendCustomNotification(item.title, item.message)
                                    }
                                } catch (_: Exception) {}
                            }
                        }
                    }
                }
        } catch (_: Exception) {}
    }

    override fun onDestroy() {
        super.onDestroy()
        securityManager.setDeviceOffline()
        pushNotificationListener?.remove()
        networkCallback?.let {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            try { cm?.unregisterNetworkCallback(it) } catch (_: Exception) {}
        }
    }
}

@Composable
private fun BlockedScreen(
    message: String,
    onAdminClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(DarkBackground)
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Surface(
                shape = CircleShape,
                color = CrimsonAlert.copy(alpha = 0.16f),
                border = BorderStroke(1.5.dp, CrimsonAlert),
                modifier = Modifier.size(72.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.Default.Block, contentDescription = null, tint = CrimsonAlert, modifier = Modifier.size(34.dp))
                }
            }

            Text(
                text = "ACCESS RESTRICTED",
                style = MaterialTheme.typography.titleLarge.copy(color = TextPrimary, fontWeight = FontWeight.Bold)
            )

            Text(
                text = message,
                style = MaterialTheme.typography.bodyMedium.copy(color = TextMuted),
                textAlign = TextAlign.Center
            )

            Spacer(Modifier.height(8.dp))

            Button(
                onClick = onAdminClick,
                colors = ButtonDefaults.buttonColors(containerColor = GoldenAccent)
            ) {
                Text("Admin Control", color = DarkBackground, fontWeight = FontWeight.Bold)
            }
        }
    }
}
