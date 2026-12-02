package com.custom.browser

import android.content.Context
import android.net.Uri
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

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
    val isFrozen: Boolean = false,
    val desktopMode: Boolean = false,
    val loadProgress: Int = 100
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
    if (tab.url.startsWith("data:", ignoreCase = true)) return prefix + tab.title.ifBlank { "Saved Document" }
    return try {
        prefix + (Uri.parse(tab.url).host?.removePrefix("www.") ?: tab.title)
    } catch (_: Exception) {
        prefix + tab.title
    }
}

@Composable
fun UrlSuggestionsDropdown(
    query: String,
    dailyLinks: List<DailyLink>,
    tabs: List<BrowserTab>,
    onSelect: (String) -> Unit
) {
    val trimmed = query.trim()
    if (trimmed.isEmpty()) return
    val lower = trimmed.lowercase()
    val tabHistory = tabs.filter { it.url.startsWith("http") }.map { DailyLink(it.title, it.url) }
    val siteMatches = (dailyLinks + tabHistory)
        .distinctBy { Uri.parse(it.url).host?.lowercase() ?: it.url }
        .filter { it.name.lowercase().contains(lower) || it.url.lowercase().contains(lower) }
        .take(5)

    Surface(
        tonalElevation = 6.dp,
        shadowElevation = 6.dp,
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp, vertical = 4.dp)
    ) {
        Column(modifier = Modifier.padding(vertical = 4.dp)) {
            siteMatches.forEach { site ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelect(site.url) }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        site.name,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        Uri.parse(site.url).host ?: site.url,
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1
                    )
                }
            }
            if (lower.contains(".") && !lower.contains(" ")) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelect(trimmed) }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "Open $trimmed",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSelect(trimmed) }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "Search for \"$trimmed\"",
                    fontSize = 13.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
