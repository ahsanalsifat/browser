package com.custom.browser

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject

const val HOME_URL = "about:home"

enum class PaneSide {
    LEFT,
    RIGHT
}

data class BrowserTab(
    val id: String,
    val url: String = HOME_URL,
    val title: String = "Home",
    val customTitle: String? = null,
    val pane: PaneSide = PaneSide.LEFT,
    val swipeDisabled: Boolean = false,
    val canGoBack: Boolean = false,
    val canGoForward: Boolean = false,
    val textZoom: Int = 100,
    val isFrozen: Boolean = false
)

data class DailyLink(
    val name: String,
    val url: String
)

object LinksStorage {
    private const val PREFS_NAME = "cb_daily_links_prefs"
    private const val KEY_LINKS = "daily_links_v2"

    private val defaultLinks = listOf(
        DailyLink("Google", "https://www.google.com"),
        DailyLink("YouTube", "https://www.youtube.com"),
        DailyLink("GitHub", "https://github.com")
    )

    fun load(context: Context): List<DailyLink> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_LINKS, null) ?: return defaultLinks
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    val name = obj.optString("name").trim()
                    val url = obj.optString("url").trim()
                    if (name.isNotEmpty() && url.isNotEmpty()) {
                        add(DailyLink(name, url))
                    }
                }
            }.ifEmpty { defaultLinks }
        } catch (_: Exception) {
            defaultLinks
        }
    }

    fun save(context: Context, links: List<DailyLink>) {
        val arr = JSONArray()
        links.forEach { link ->
            arr.put(JSONObject().apply {
                put("name", link.name)
                put("url", link.url)
            })
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_LINKS, arr.toString())
            .apply()
    }
}

fun normalizeUrl(raw: String): String {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return HOME_URL
    if (trimmed.startsWith("http://", ignoreCase = true) ||
        trimmed.startsWith("https://", ignoreCase = true)
    ) {
        return trimmed
    }
    if (trimmed.contains('.') && !trimmed.contains(' ')) {
        return "https://$trimmed"
    }
    return "https://www.google.com/search?q=${Uri.encode(trimmed)}"
}

fun displayHostOrTitle(tab: BrowserTab): String {
    val prefix = if (tab.isFrozen) "❄️ " else ""
    if (!tab.customTitle.isNullOrBlank()) return prefix + tab.customTitle
    if (tab.url == HOME_URL) return prefix + "Home"
    return try {
        prefix + (Uri.parse(tab.url).host?.removePrefix("www.") ?: tab.title)
    } catch (_: Exception) {
        prefix + tab.title
    }
}
