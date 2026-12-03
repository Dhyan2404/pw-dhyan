package com.example.download

import android.app.DownloadManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.MimeTypeMap
import android.widget.Toast
import androidx.core.content.FileProvider
import java.io.File
import java.io.FileOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class DownloadedItem(
    val id: String,
    val name: String,
    val sizeFormatted: String,
    val dateFormatted: String,
    val extension: String,
    val lastModified: Long,
    val file: File? = null,
    val contentUri: Uri? = null,
    val isInProgress: Boolean = false,
    val progressPercent: Int = 100
)

object DownloadedFilesManager {

    /**
     * Lists downloaded study files (PDFs, notes, lectures, documents) from:
     * 1. Active/recent DownloadManager entries (shows in-progress downloads too)
     * 2. MediaStore.Downloads on Android 10+ (Scoped Storage reliable)
     * 3. Public Downloads directory fallback
     */
    fun getDownloadedFiles(context: Context): List<DownloadedItem> {
        val dateFormat = SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault())
        val itemsByName = LinkedHashMap<String, DownloadedItem>()

        // 1. Query DownloadManager for active & completed downloads
        try {
            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as? DownloadManager
            if (dm != null) {
                val query = DownloadManager.Query()
                dm.query(query)?.use { cursor ->
                    val idIdx = cursor.getColumnIndex(DownloadManager.COLUMN_ID)
                    val titleIdx = cursor.getColumnIndex(DownloadManager.COLUMN_TITLE)
                    val statusIdx = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS)
                    val totalIdx = cursor.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)
                    val downloadedIdx = cursor.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)
                    val localUriIdx = cursor.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI)
                    val modIdx = cursor.getColumnIndex(DownloadManager.COLUMN_LAST_MODIFIED_TIMESTAMP)

                    while (cursor.moveToNext()) {
                        val status = if (statusIdx >= 0) cursor.getInt(statusIdx) else 0
                        if (status == DownloadManager.STATUS_FAILED) continue

                        val dlId = if (idIdx >= 0) cursor.getLong(idIdx) else -1L
                        val title = if (titleIdx >= 0) cursor.getString(titleIdx) ?: "" else ""
                        val totalBytes = if (totalIdx >= 0) cursor.getLong(totalIdx) else 0L
                        val dlBytes = if (downloadedIdx >= 0) cursor.getLong(downloadedIdx) else 0L
                        val localUriStr = if (localUriIdx >= 0) cursor.getString(localUriIdx) else null
                        val modTime = if (modIdx >= 0) cursor.getLong(modIdx) else System.currentTimeMillis()

                        val isRunning = status == DownloadManager.STATUS_RUNNING ||
                            status == DownloadManager.STATUS_PENDING ||
                            status == DownloadManager.STATUS_PAUSED

                        val localFile = localUriStr?.let {
                            try {
                                val uri = Uri.parse(it)
                                if (uri.scheme == "file") uri.path?.let { p -> File(p) } else null
                            } catch (_: Exception) { null }
                        }

                        val displayName = localFile?.name ?: title
                        if (displayName.isBlank()) continue
                        if (!isRunning && localFile != null && !localFile.exists() && localUriStr?.startsWith("content://") != true) {
                            continue
                        }

                        val ext = displayName.substringAfterLast('.', "").lowercase()
                        val pct = if (isRunning && totalBytes > 0) {
                            ((dlBytes * 100L) / totalBytes).toInt().coerceIn(0, 99)
                        } else if (isRunning) 0 else 100

                        val contentUri = if (dlId >= 0) {
                            try { dm.getUriForDownloadedFile(dlId) } catch (_: Exception) { null }
                        } else null

                        val sizeVal = if (totalBytes > 0) totalBytes else (localFile?.length() ?: dlBytes)
                        itemsByName[displayName.lowercase()] = DownloadedItem(
                            id = "dm_$dlId",
                            name = displayName,
                            sizeFormatted = if (isRunning && totalBytes <= 0) "Downloading..." else formatFileSize(sizeVal),
                            dateFormatted = dateFormat.format(Date(modTime)),
                            extension = ext,
                            lastModified = modTime,
                            file = localFile,
                            contentUri = contentUri,
                            isInProgress = isRunning,
                            progressPercent = pct
                        )
                    }
                }
            }
        } catch (_: Exception) {}

        // 2. Query MediaStore.Downloads on Android 10+ (API 29+)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                val projection = arrayOf(
                    MediaStore.Downloads._ID,
                    MediaStore.Downloads.DISPLAY_NAME,
                    MediaStore.Downloads.SIZE,
                    MediaStore.Downloads.DATE_MODIFIED
                )
                context.contentResolver.query(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                    projection,
                    null,
                    null,
                    "${MediaStore.Downloads.DATE_MODIFIED} DESC"
                )?.use { cursor ->
                    val idCol = cursor.getColumnIndexOrThrow(MediaStore.Downloads._ID)
                    val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Downloads.DISPLAY_NAME)
                    val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Downloads.SIZE)
                    val dateCol = cursor.getColumnIndexOrThrow(MediaStore.Downloads.DATE_MODIFIED)

                    while (cursor.moveToNext()) {
                        val name = cursor.getString(nameCol) ?: continue
                        if (name.startsWith(".")) continue
                        val key = name.lowercase()
                        if (itemsByName.containsKey(key)) continue

                        val id = cursor.getLong(idCol)
                        val size = cursor.getLong(sizeCol)
                        if (size <= 0L) continue
                        val modifiedMs = cursor.getLong(dateCol) * 1000L
                        val uri = Uri.withAppendedPath(MediaStore.Downloads.EXTERNAL_CONTENT_URI, id.toString())

                        itemsByName[key] = DownloadedItem(
                            id = "ms_$id",
                            name = name,
                            sizeFormatted = formatFileSize(size),
                            dateFormatted = dateFormat.format(Date(modifiedMs)),
                            extension = name.substringAfterLast('.', "").lowercase(),
                            lastModified = modifiedMs,
                            file = null,
                            contentUri = uri,
                            isInProgress = false,
                            progressPercent = 100
                        )
                    }
                }
            } catch (_: Exception) {}
        }

        // 3. Direct filesystem scan of public Downloads directory (covers API < 29 and app-visible files)
        try {
            @Suppress("DEPRECATION")
            val downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
            if (downloadsDir.exists() && downloadsDir.isDirectory) {
                downloadsDir.listFiles()?.forEach { f ->
                    if (f.isFile && !f.name.startsWith(".") && f.length() > 0) {
                        val key = f.name.lowercase()
                        val existing = itemsByName[key]
                        if (existing == null) {
                            itemsByName[key] = DownloadedItem(
                                id = "file_${f.absolutePath.hashCode()}",
                                name = f.name,
                                sizeFormatted = formatFileSize(f.length()),
                                dateFormatted = dateFormat.format(Date(f.lastModified())),
                                extension = f.extension.lowercase(),
                                lastModified = f.lastModified(),
                                file = f,
                                contentUri = null,
                                isInProgress = false,
                                progressPercent = 100
                            )
                        } else if (existing.file == null) {
                            itemsByName[key] = existing.copy(file = f)
                        }
                    }
                }
            }
        } catch (_: Exception) {}

        return itemsByName.values
            .sortedWith(compareByDescending<DownloadedItem> { it.isInProgress }.thenByDescending { it.lastModified })
    }

    /**
     * Saves base64 / data-URI bytes (from blob: or generated PDF downloads in WebView)
     * directly into the phone's Downloads folder.
     */
    fun saveBase64ToDownloads(
        context: Context,
        base64OrDataUrl: String,
        suggestedName: String,
        mimeTypeHint: String? = null
    ): Boolean {
        return try {
            var cleanData = base64OrDataUrl
            var detectedMime = mimeTypeHint
            if (cleanData.startsWith("data:", ignoreCase = true)) {
                val commaIdx = cleanData.indexOf(',')
                if (commaIdx > 0) {
                    val header = cleanData.substring(5, commaIdx)
                    val semiIdx = header.indexOf(';')
                    if (semiIdx > 0 && detectedMime.isNullOrBlank()) {
                        detectedMime = header.substring(0, semiIdx)
                    }
                    cleanData = cleanData.substring(commaIdx + 1)
                }
            }

            val bytes = Base64.decode(cleanData, Base64.DEFAULT)
            if (bytes.isEmpty()) return false

            var cleanName = suggestedName.trim().replace("[\\\\/:*?\"<>|]".toRegex(), "_")
            if (cleanName.isBlank()) cleanName = "StudyParcham_File_${System.currentTimeMillis()}"
            if (!cleanName.contains('.')) {
                val extFromMime = detectedMime?.let { MimeTypeMap.getSingleton().getExtensionFromMimeType(it) }
                cleanName += if (!extFromMime.isNullOrBlank()) ".$extFromMime" else ".pdf"
            }

            val finalMime = detectedMime?.takeIf { it.isNotBlank() } ?: getMimeTypeByName(cleanName)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, cleanName)
                    put(MediaStore.Downloads.MIME_TYPE, finalMime)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val resolver = context.contentResolver
                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return false
                resolver.openOutputStream(uri)?.use { out ->
                    out.write(bytes)
                    out.flush()
                } ?: return false
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
                true
            } else {
                @Suppress("DEPRECATION")
                val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (!dir.exists()) dir.mkdirs()
                val outFile = File(dir, cleanName)
                FileOutputStream(outFile).use { out ->
                    out.write(bytes)
                    out.flush()
                }
                true
            }
        } catch (_: Exception) {
            false
        }
    }

    /**
     * Opens a downloaded file using Android's system viewer (PDF reader, video player, etc.).
     */
    fun openFile(context: Context, item: DownloadedItem) {
        try {
            val uri = resolveUri(context, item) ?: run {
                Toast.makeText(context, "File not available", Toast.LENGTH_SHORT).show()
                return
            }
            val mimeType = getMimeTypeByName(item.name)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, mimeType)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(Intent.createChooser(intent, "Open with..."))
        } catch (e: Exception) {
            Toast.makeText(context, "Could not open file: ${e.localizedMessage}", Toast.LENGTH_SHORT).show()
        }
    }

    /**
     * Shares a downloaded file using Android's share sheet.
     */
    fun shareFile(context: Context, item: DownloadedItem) {
        try {
            val uri = resolveUri(context, item) ?: return
            val mimeType = getMimeTypeByName(item.name)
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(Intent.createChooser(intent, "Share file via..."))
        } catch (e: Exception) {
            Toast.makeText(context, "Could not share file: ${e.localizedMessage}", Toast.LENGTH_SHORT).show()
        }
    }

    /**
     * Deletes a downloaded file from storage / MediaStore.
     */
    fun deleteFile(context: Context, item: DownloadedItem): Boolean {
        var deleted = false
        try {
            item.contentUri?.let { uri ->
                if (context.contentResolver.delete(uri, null, null) > 0) {
                    deleted = true
                }
            }
        } catch (_: Exception) {}
        try {
            item.file?.let { f ->
                if (f.exists() && f.delete()) {
                    deleted = true
                }
            }
        } catch (_: Exception) {}
        return deleted
    }

    private fun resolveUri(context: Context, item: DownloadedItem): Uri? {
        if (item.contentUri != null) return item.contentUri
        val file = item.file ?: return null
        if (!file.exists()) return null
        return FileProvider.getUriForFile(
            context,
            "${context.packageName}.provider",
            file
        )
    }

    /**
     * Launches the phone's native Downloads folder or Files app.
     */
    fun openSystemDownloadsFolder(context: Context) {
        try {
            val intent = Intent(DownloadManager.ACTION_VIEW_DOWNLOADS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        } catch (_: Exception) {
            try {
                @Suppress("DEPRECATION")
                val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                    setDataAndType(
                        Uri.parse(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS).path),
                        "*/*"
                    )
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            } catch (_: Exception) {
                Toast.makeText(context, "Please open the 'Files' app to view Downloads", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun getMimeTypeByName(fileName: String): String {
        val ext = fileName.substringAfterLast('.', "").lowercase()
        return when (ext) {
            "pdf" -> "application/pdf"
            "mp4", "mkv", "webm" -> "video/*"
            "mp3", "m4a", "wav" -> "audio/*"
            "doc", "docx" -> "application/msword"
            "xls", "xlsx" -> "application/vnd.ms-excel"
            "ppt", "pptx" -> "application/vnd.ms-powerpoint"
            "zip", "rar" -> "application/zip"
            "apk" -> "application/vnd.android.package-archive"
            "png", "jpg", "jpeg", "webp" -> "image/*"
            "txt", "csv" -> "text/plain"
            else -> MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "*/*"
        }
    }

    private fun formatFileSize(bytes: Long): String {
        if (bytes <= 0) return "0 B"
        val kb = bytes / 1024.0
        val mb = kb / 1024.0
        val gb = mb / 1024.0
        return when {
            gb >= 1.0 -> String.format(Locale.US, "%.1f GB", gb)
            mb >= 1.0 -> String.format(Locale.US, "%.1f MB", mb)
            kb >= 1.0 -> String.format(Locale.US, "%.0f KB", kb)
            else -> "$bytes B"
        }
    }
}
