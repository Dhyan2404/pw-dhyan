package com.example.ui

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Devices
import androidx.compose.material.icons.filled.Key
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.PauseCircle
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.example.security.AppMaintenanceInfo
import com.example.security.SecurityManager
import com.example.security.UserSession
import com.example.ui.theme.CrimsonAlert
import com.example.ui.theme.CyberCyan
import com.example.ui.theme.DarkBackground
import com.example.ui.theme.DarkSurface
import com.example.ui.theme.DarkSurfaceVariant
import com.example.ui.theme.EmeraldSuccess
import com.example.ui.theme.GlassBorder
import com.example.ui.theme.GoldenAccent
import com.example.ui.theme.TextMuted
import com.example.ui.theme.TextPrimary

@Composable
fun AdminPinDialog(
    securityManager: SecurityManager,
    onSuccess: () -> Unit,
    onDismiss: () -> Unit
) {
    var pinInput by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(22.dp),
            color = DarkSurface.copy(alpha = 0.98f),
            border = BorderStroke(1.dp, GoldenAccent.copy(alpha = 0.45f)),
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Default.Key, contentDescription = null, tint = GoldenAccent, modifier = Modifier.size(20.dp))
                        Text(
                            text = "Admin Control",
                            style = MaterialTheme.typography.titleMedium.copy(color = TextPrimary, fontWeight = FontWeight.Bold)
                        )
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextMuted, modifier = Modifier.size(16.dp))
                    }
                }

                OutlinedTextField(
                    value = pinInput,
                    onValueChange = {
                        pinInput = it
                        errorMsg = null
                    },
                    label = { Text("Enter Admin PIN / Password", fontSize = 12.sp) },
                    singleLine = true,
                    visualTransformation = if (passwordVisible) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    trailingIcon = {
                        IconButton(onClick = { passwordVisible = !passwordVisible }) {
                            Icon(
                                imageVector = if (passwordVisible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                                contentDescription = if (passwordVisible) "Hide Password" else "Show Password",
                                tint = TextMuted
                            )
                        }
                    },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = GoldenAccent,
                        unfocusedBorderColor = GlassBorder,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )

                if (errorMsg != null) {
                    Text(
                        text = errorMsg.orEmpty(),
                        style = MaterialTheme.typography.labelSmall.copy(color = CrimsonAlert)
                    )
                }

                Button(
                    onClick = {
                        if (securityManager.verifyAdminPassword(pinInput)) {
                            securityManager.setPermanentUnlocked(true)
                            onSuccess()
                        } else {
                            errorMsg = "Incorrect PIN"
                            pinInput = ""
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = GoldenAccent),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(44.dp)
                ) {
                    Text("Unlock Controls", color = DarkBackground, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
fun AdminControlDialog(
    securityManager: SecurityManager,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var selectedTab by remember { mutableIntStateOf(0) } // 0 = Phones, 1 = Notify & Control
    var sessions by remember { mutableStateOf(listOf(securityManager.getCurrentUserSession())) }
    var searchQuery by remember { mutableStateOf("") }
    var maintenanceInfo by remember { mutableStateOf(securityManager.getMaintenanceInfo()) }
    var maintMsgInput by remember { mutableStateOf(maintenanceInfo.message) }

    // Notification form state
    var notifTitle by remember { mutableStateOf("StudyParcham Alert") }
    var notifMessage by remember { mutableStateOf("") }
    var targetDeviceId by remember { mutableStateOf<String?>(null) } // null = ALL
    var targetDeviceLabel by remember { mutableStateOf("ALL PHONES") }
    var burstCount by remember { mutableIntStateOf(1) }

    DisposableEffect(securityManager) {
        val sessReg = securityManager.listenToUserSessions { list ->
            sessions = list
        }
        val maintListener: (AppMaintenanceInfo) -> Unit = { info ->
            maintenanceInfo = info
            if (maintMsgInput.isBlank()) maintMsgInput = info.message
        }
        securityManager.addMaintenanceListener(maintListener)
        onDispose {
            sessReg?.remove()
            securityManager.removeMaintenanceListener(maintListener)
        }
    }

    val filteredSessions = remember(sessions, searchQuery) {
        val q = searchQuery.trim()
        if (q.isBlank()) sessions
        else sessions.filter {
            it.deviceModel.contains(q, ignoreCase = true) ||
                it.deviceId.contains(q, ignoreCase = true)
        }
    }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = DarkSurface.copy(alpha = 0.98f),
            border = BorderStroke(1.dp, GoldenAccent.copy(alpha = 0.4f)),
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 650.dp)
                .padding(10.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = GoldenAccent.copy(alpha = 0.16f),
                            modifier = Modifier.size(34.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(Icons.Default.Key, contentDescription = null, tint = GoldenAccent, modifier = Modifier.size(18.dp))
                            }
                        }
                        Column {
                            Text(
                                text = "Admin Control",
                                style = MaterialTheme.typography.titleMedium.copy(color = TextPrimary, fontWeight = FontWeight.Bold)
                            )
                            Text(
                                text = "${sessions.count { it.isCurrentlyOnline }} online • ${sessions.size} phones",
                                style = MaterialTheme.typography.labelSmall.copy(color = TextMuted)
                            )
                        }
                    }

                    IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = TextMuted, modifier = Modifier.size(18.dp))
                    }
                }

                // Compact 2-Tab Bar
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf(
                        Pair(Icons.Default.Devices, "Phones (${sessions.size})"),
                        Pair(Icons.Default.NotificationsActive, "Notify & Global")
                    ).forEachIndexed { idx, (icon, label) ->
                        val active = selectedTab == idx
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = if (active) CyberCyan.copy(alpha = 0.2f) else DarkSurfaceVariant.copy(alpha = 0.6f),
                            border = BorderStroke(1.dp, if (active) CyberCyan else GlassBorder),
                            modifier = Modifier
                                .weight(1f)
                                .clickable { selectedTab = idx }
                        ) {
                            Row(
                                modifier = Modifier.padding(vertical = 8.dp),
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(icon, contentDescription = null, tint = if (active) CyberCyan else TextMuted, modifier = Modifier.size(15.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = label,
                                    style = MaterialTheme.typography.labelMedium.copy(
                                        color = if (active) CyberCyan else TextMuted,
                                        fontWeight = FontWeight.Bold
                                    )
                                )
                            }
                        }
                    }
                }

                if (selectedTab == 0) {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = { Text("Search phone model or ID...", fontSize = 12.sp, color = TextMuted) },
                        singleLine = true,
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = CyberCyan,
                            unfocusedBorderColor = GlassBorder,
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )

                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f, fill = false),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(filteredSessions, key = { it.deviceId }) { session ->
                            val isSelf = session.deviceId == securityManager.getDeviceId()
                            PhoneControlRow(
                                session = session,
                                isSelf = isSelf,
                                onToggleBlock = {
                                    val newState = !session.isRevoked
                                    securityManager.setDeviceBlocked(session.deviceId, newState) { ok ->
                                        Toast.makeText(
                                            context,
                                            if (ok) (if (newState) "Blocked ${session.deviceModel}" else "Unblocked ${session.deviceModel}") else "Failed",
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    }
                                },
                                onTimeout5m = {
                                    securityManager.suspendDevice(session.deviceId, 5) { ok ->
                                        Toast.makeText(
                                            context,
                                            if (ok) "Paused ${session.deviceModel} for 5 min" else "Failed",
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    }
                                },
                                onNotify = {
                                    targetDeviceId = session.deviceId
                                    targetDeviceLabel = session.deviceModel
                                    selectedTab = 1
                                }
                            )
                        }
                    }
                } else {
                    // Tab 1: Send Notification + Global Pause Control
                    Column(
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        // Target chip
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Target: $targetDeviceLabel",
                                style = MaterialTheme.typography.labelMedium.copy(
                                    color = if (targetDeviceId == null) CyberCyan else GoldenAccent,
                                    fontWeight = FontWeight.Bold
                                ),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            if (targetDeviceId != null) {
                                Text(
                                    text = "Switch to ALL",
                                    style = MaterialTheme.typography.labelSmall.copy(color = CyberCyan, fontWeight = FontWeight.Bold),
                                    modifier = Modifier.clickable {
                                        targetDeviceId = null
                                        targetDeviceLabel = "ALL PHONES"
                                    }
                                )
                            }
                        }

                        OutlinedTextField(
                            value = notifTitle,
                            onValueChange = { notifTitle = it },
                            label = { Text("Notification Title", fontSize = 11.sp) },
                            singleLine = true,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = CyberCyan,
                                unfocusedBorderColor = GlassBorder,
                                focusedTextColor = TextPrimary,
                                unfocusedTextColor = TextPrimary
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )

                        OutlinedTextField(
                            value = notifMessage,
                            onValueChange = { notifMessage = it },
                            label = { Text("Message", fontSize = 11.sp) },
                            maxLines = 3,
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = CyberCyan,
                                unfocusedBorderColor = GlassBorder,
                                focusedTextColor = TextPrimary,
                                unfocusedTextColor = TextPrimary
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )

                        // Burst count selector
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text("Burst:", style = MaterialTheme.typography.labelSmall.copy(color = TextMuted))
                            listOf(1, 3, 5).forEach { count ->
                                val active = burstCount == count
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = if (active) CyberCyan.copy(alpha = 0.22f) else DarkSurfaceVariant,
                                    border = BorderStroke(1.dp, if (active) CyberCyan else GlassBorder),
                                    modifier = Modifier.clickable { burstCount = count }
                                ) {
                                    Text(
                                        text = "${count}x",
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            color = if (active) CyberCyan else TextMuted,
                                            fontWeight = FontWeight.Bold
                                        ),
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                                    )
                                }
                            }
                        }

                        Button(
                            onClick = {
                                if (notifMessage.isBlank()) {
                                    Toast.makeText(context, "Enter a message", Toast.LENGTH_SHORT).show()
                                    return@Button
                                }
                                val type = if (targetDeviceId == null) "ALL" else "DEVICE"
                                val value = targetDeviceId ?: "ALL"
                                securityManager.sendPushNotification(
                                    title = notifTitle,
                                    message = notifMessage,
                                    targetType = type,
                                    targetValue = value,
                                    burstCount = burstCount
                                ) { ok ->
                                    if (ok) {
                                        notifMessage = ""
                                        Toast.makeText(context, "Notification sent to $targetDeviceLabel!", Toast.LENGTH_SHORT).show()
                                    } else {
                                        Toast.makeText(context, "Failed to send notification", Toast.LENGTH_SHORT).show()
                                    }
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = CyberCyan),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(44.dp)
                        ) {
                            Icon(Icons.Default.Send, contentDescription = null, tint = DarkBackground, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Send Notification", color = DarkBackground, fontWeight = FontWeight.Bold)
                        }

                        // Global Maintenance / Pause Control
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = if (maintenanceInfo.isActive) CrimsonAlert.copy(alpha = 0.14f) else DarkSurfaceVariant.copy(alpha = 0.55f),
                            border = BorderStroke(1.dp, if (maintenanceInfo.isActive) CrimsonAlert else GlassBorder),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Pause All Student Phones",
                                            style = MaterialTheme.typography.bodySmall.copy(color = TextPrimary, fontWeight = FontWeight.Bold)
                                        )
                                        Text(
                                            text = if (maintenanceInfo.isActive) "Paused for non-admin phones" else "All phones open & free",
                                            style = MaterialTheme.typography.labelSmall.copy(
                                                color = if (maintenanceInfo.isActive) CrimsonAlert else EmeraldSuccess,
                                                fontSize = 10.sp
                                            )
                                        )
                                    }
                                    Switch(
                                        checked = maintenanceInfo.isActive,
                                        onCheckedChange = { checked ->
                                            securityManager.setMaintenanceMode(checked, maintMsgInput)
                                        },
                                        colors = SwitchDefaults.colors(
                                            checkedThumbColor = Color.White,
                                            checkedTrackColor = CrimsonAlert
                                        )
                                    )
                                }

                                OutlinedTextField(
                                    value = maintMsgInput,
                                    onValueChange = { maintMsgInput = it },
                                    label = { Text("Pause Message", fontSize = 11.sp) },
                                    singleLine = true,
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedBorderColor = GoldenAccent,
                                        unfocusedBorderColor = GlassBorder,
                                        focusedTextColor = TextPrimary,
                                        unfocusedTextColor = TextPrimary
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PhoneControlRow(
    session: UserSession,
    isSelf: Boolean,
    onToggleBlock: () -> Unit,
    onTimeout5m: () -> Unit,
    onNotify: () -> Unit
) {
    val isBlocked = session.isRevoked
    val isPaused = session.isSuspended()

    Surface(
        shape = RoundedCornerShape(14.dp),
        color = if (isBlocked) CrimsonAlert.copy(alpha = 0.10f) else DarkSurfaceVariant.copy(alpha = 0.55f),
        border = BorderStroke(1.dp, if (isBlocked) CrimsonAlert.copy(alpha = 0.6f) else GlassBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(9.dp)
                            .clip(CircleShape)
                            .background(
                                when {
                                    isBlocked -> CrimsonAlert
                                    session.isCurrentlyOnline -> EmeraldSuccess
                                    else -> TextMuted.copy(alpha = 0.4f)
                                }
                            )
                    )
                    Column {
                        Text(
                            text = session.deviceModel + if (isSelf) " (This Phone)" else "",
                            style = MaterialTheme.typography.bodySmall.copy(color = TextPrimary, fontWeight = FontWeight.Bold),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${session.androidVersion} • ${session.deviceId.take(10)} • ${session.getLastSeenFormatted()}",
                            style = MaterialTheme.typography.labelSmall.copy(
                                color = TextMuted,
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                if (isBlocked) {
                    Text(
                        text = "BLOCKED",
                        style = MaterialTheme.typography.labelSmall.copy(color = CrimsonAlert, fontWeight = FontWeight.ExtraBold, fontSize = 10.sp)
                    )
                } else if (isPaused) {
                    Text(
                        text = session.getRemainingSuspensionFormatted(),
                        style = MaterialTheme.typography.labelSmall.copy(color = GoldenAccent, fontWeight = FontWeight.Bold, fontSize = 10.sp)
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                // Block / Unblock
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = if (isBlocked) EmeraldSuccess.copy(alpha = 0.18f) else CrimsonAlert.copy(alpha = 0.18f),
                    border = BorderStroke(1.dp, if (isBlocked) EmeraldSuccess.copy(alpha = 0.5f) else CrimsonAlert.copy(alpha = 0.5f)),
                    modifier = Modifier
                        .weight(1f)
                        .clickable(enabled = !isSelf) { onToggleBlock() }
                ) {
                    Row(
                        modifier = Modifier.padding(vertical = 6.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = if (isBlocked) Icons.Default.CheckCircle else Icons.Default.Block,
                            contentDescription = null,
                            tint = if (isSelf) TextMuted else if (isBlocked) EmeraldSuccess else CrimsonAlert,
                            modifier = Modifier.size(13.dp)
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = if (isBlocked) "Unblock" else "Block",
                            style = MaterialTheme.typography.labelSmall.copy(
                                color = if (isSelf) TextMuted else if (isBlocked) EmeraldSuccess else CrimsonAlert,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        )
                    }
                }

                // 5m Timeout
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = GoldenAccent.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, GoldenAccent.copy(alpha = 0.45f)),
                    modifier = Modifier
                        .weight(1f)
                        .clickable(enabled = !isSelf) { onTimeout5m() }
                ) {
                    Row(
                        modifier = Modifier.padding(vertical = 6.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.PauseCircle,
                            contentDescription = null,
                            tint = if (isSelf) TextMuted else GoldenAccent,
                            modifier = Modifier.size(13.dp)
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = "5m Pause",
                            style = MaterialTheme.typography.labelSmall.copy(
                                color = if (isSelf) TextMuted else GoldenAccent,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        )
                    }
                }

                // Notify this phone
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = CyberCyan.copy(alpha = 0.15f),
                    border = BorderStroke(1.dp, CyberCyan.copy(alpha = 0.45f)),
                    modifier = Modifier
                        .weight(1f)
                        .clickable { onNotify() }
                ) {
                    Row(
                        modifier = Modifier.padding(vertical = 6.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.NotificationsActive,
                            contentDescription = null,
                            tint = CyberCyan,
                            modifier = Modifier.size(13.dp)
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            text = "Notify",
                            style = MaterialTheme.typography.labelSmall.copy(
                                color = CyberCyan,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        )
                    }
                }
            }
        }
    }
}
