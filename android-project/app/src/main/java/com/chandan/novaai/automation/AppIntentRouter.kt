package com.chandan.novaai.automation

import android.app.SearchManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings

object AppIntentRouter {

    private val candidatePackages = mapOf(
        "youtube" to listOf("com.google.android.youtube"),
        "whatsapp" to listOf("com.whatsapp", "com.whatsapp.w4b"),
        "chrome" to listOf("com.android.chrome"),
        "google maps" to listOf("com.google.android.apps.maps"),
        "maps" to listOf("com.google.android.apps.maps"),
        "gmail" to listOf("com.google.android.gm"),
        "phone" to listOf("com.google.android.dialer", "com.samsung.android.dialer"),
        "contacts" to listOf("com.google.android.contacts", "com.samsung.android.app.contacts"),
        "messages" to listOf("com.google.android.apps.messaging", "com.samsung.android.messaging"),
        "camera" to listOf("com.google.android.GoogleCamera", "com.sec.android.app.camera", "com.android.camera2"),
        "gallery" to listOf("com.google.android.apps.photos", "com.sec.android.gallery3d", "com.miui.gallery"),
        "facebook" to listOf("com.facebook.katana", "com.facebook.lite"),
        "instagram" to listOf("com.instagram.android"),
        "settings" to listOf("com.android.settings")
    )

    fun openApp(context: Context, appName: String, queryOrTarget: String? = null): Result<String> {
        val raw = appName.trim().lowercase()
        val key = normalizeKey(raw)
        val candidates = buildCandidateIntents(context, key, appName, queryOrTarget)

        val pm = context.packageManager
        for (intent in candidates) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (intent.resolveActivity(pm) != null) {
                return runCatching {
                    context.startActivity(intent)
                    "Launched $appName via official Android Intent."
                }
            }
        }

        // Final fallback: search launcher activities by visible app label
        val labelIntent = findInstalledAppByLabel(context, appName)
        if (labelIntent != null) {
            labelIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            return runCatching {
                context.startActivity(labelIntent)
                "Launched $appName via launcher match."
            }
        }

        return Result.failure(IllegalStateException("App '$appName' is not installed or unavailable on this device."))
    }

    private fun normalizeKey(raw: String): String = when {
        raw.contains("youtube") || raw == "yt" -> "youtube"
        raw.contains("whatsapp") || raw == "wa" -> "whatsapp"
        raw.contains("chrome") || raw.contains("browser") -> "chrome"
        raw.contains("maps") -> "google maps"
        raw.contains("gmail") || raw.contains("mail") -> "gmail"
        raw.contains("phone") || raw.contains("dial") || raw.contains("call") -> "phone"
        raw.contains("contact") -> "contacts"
        raw.contains("message") || raw.contains("sms") -> "messages"
        raw.contains("camera") -> "camera"
        raw.contains("gallery") || raw.contains("photos") -> "gallery"
        raw.contains("facebook") || raw == "fb" -> "facebook"
        raw.contains("instagram") || raw == "insta" -> "instagram"
        raw.contains("setting") -> "settings"
        else -> raw
    }

    private fun buildCandidateIntents(
        context: Context,
        key: String,
        originalName: String,
        query: String?
    ): List<Intent> {
        val list = mutableListOf<Intent>()
        when (key) {
            "youtube" -> {
                if (!query.isNullOrBlank()) {
                    list.add(Intent(Intent.ACTION_SEARCH).apply {
                        `package` = "com.google.android.youtube"
                        putExtra(SearchManager.QUERY, query)
                    })
                    list.add(
                        Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("https://www.youtube.com/results?search_query=${Uri.encode(query)}")
                        )
                    )
                }
                addPackageLaunches(context, key, list)
            }

            "whatsapp" -> {
                if (!query.isNullOrBlank()) {
                    list.add(
                        Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("https://wa.me/?text=${Uri.encode(query)}")
                        ).apply { `package` = "com.whatsapp" }
                    )
                    list.add(
                        Intent(
                            Intent.ACTION_VIEW,
                            Uri.parse("https://wa.me/?text=${Uri.encode(query)}")
                        )
                    )
                }
                addPackageLaunches(context, key, list)
            }

            "chrome" -> {
                val url = if (!query.isNullOrBlank()) {
                    if (query.startsWith("http")) query
                    else "https://www.google.com/search?q=${Uri.encode(query)}"
                } else {
                    "https://www.google.com"
                }
                list.add(Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply { `package` = "com.android.chrome" })
                list.add(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                addPackageLaunches(context, key, list)
            }

            "google maps" -> {
                val uri = if (!query.isNullOrBlank()) {
                    Uri.parse("geo:0,0?q=${Uri.encode(query)}")
                } else {
                    Uri.parse("geo:0,0")
                }
                list.add(Intent(Intent.ACTION_VIEW, uri).apply { `package` = "com.google.android.apps.maps" })
                list.add(Intent(Intent.ACTION_VIEW, uri))
                addPackageLaunches(context, key, list)
            }

            "gmail" -> {
                list.add(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")).apply {
                    `package` = "com.google.android.gm"
                    if (!query.isNullOrBlank()) putExtra(Intent.EXTRA_TEXT, query)
                })
                list.add(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")).apply {
                    if (!query.isNullOrBlank()) putExtra(Intent.EXTRA_TEXT, query)
                })
                addPackageLaunches(context, key, list)
            }

            "phone" -> {
                list.add(Intent(Intent.ACTION_DIAL).apply {
                    if (!query.isNullOrBlank()) {
                        data = Uri.parse("tel:${Uri.encode(query)}")
                    }
                })
                addPackageLaunches(context, key, list)
            }

            "contacts" -> {
                list.add(Intent(Intent.ACTION_VIEW, ContactsContract.Contacts.CONTENT_URI))
                addPackageLaunches(context, key, list)
            }

            "messages" -> {
                list.add(Intent(Intent.ACTION_VIEW, Uri.parse("sms:")).apply {
                    if (!query.isNullOrBlank()) putExtra("sms_body", query)
                })
                addPackageLaunches(context, key, list)
            }

            "camera" -> {
                list.add(Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA))
                list.add(Intent(MediaStore.ACTION_IMAGE_CAPTURE))
                addPackageLaunches(context, key, list)
            }

            "gallery" -> {
                addPackageLaunches(context, key, list)
                list.add(Intent(Intent.ACTION_VIEW, MediaStore.Images.Media.EXTERNAL_CONTENT_URI))
            }

            "facebook" -> {
                addPackageLaunches(context, key, list)
                val url = if (!query.isNullOrBlank()) {
                    "https://www.facebook.com/search/top/?q=${Uri.encode(query)}"
                } else {
                    "https://www.facebook.com"
                }
                list.add(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            }

            "instagram" -> {
                addPackageLaunches(context, key, list)
                val url = if (!query.isNullOrBlank()) {
                    "https://www.instagram.com/${Uri.encode(query.removePrefix("@"))}/"
                } else {
                    "https://www.instagram.com"
                }
                list.add(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            }

            "settings" -> {
                list.add(Intent(Settings.ACTION_SETTINGS))
                addPackageLaunches(context, key, list)
            }

            else -> {
                addPackageLaunches(context, originalName.lowercase(), list)
            }
        }
        return list
    }

    private fun addPackageLaunches(context: Context, key: String, out: MutableList<Intent>) {
        val packages = candidatePackages[key] ?: return
        for (pkg in packages) {
            context.packageManager.getLaunchIntentForPackage(pkg)?.let { out.add(it) }
        }
    }

    private fun findInstalledAppByLabel(context: Context, label: String): Intent? {
        val pm = context.packageManager
        val launcherIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val apps = pm.queryIntentActivities(launcherIntent, 0)
        val match = apps.firstOrNull {
            it.loadLabel(pm).toString().contains(label, ignoreCase = true)
        } ?: return null
        return pm.getLaunchIntentForPackage(match.activityInfo.packageName)
    }
}
