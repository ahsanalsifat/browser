package com.custom.browser

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Computer
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PictureInPictureAlt
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.ViewAgenda
import androidx.compose.material.icons.rounded.WbSunny
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import kotlin.math.abs

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val colorScheme = if (isSystemInDarkTheme()) darkColorScheme() else lightColorScheme(
                primary = Color(0xFF007AFF),
                onPrimary = Color.White,
                background = Color.White,
                onBackground = Color(0xFF1D1D1F),
                surface = Color.White,
                onSurface = Color(0xFF1D1D1F),
                surfaceVariant = Color.White,
                onSurfaceVariant = Color(0xFF1D1D1F)
            )
            MaterialTheme(colorScheme = colorScheme) {
                CustomBrowserApp()
            }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun CustomBrowserApp() {
    val context = LocalContext.current
    val focusManager = LocalFocusManager.current
    val configuration = LocalConfiguration.current

    val tabs = remember {
        mutableStateListOf(
            BrowserTab(id = "tab-1", url = HOME_URL, title = "Home", pane = PaneSide.LEFT)
        )
    }
    var nextTabCounter by remember { mutableIntStateOf(2) }
    var activeTabId by remember { mutableStateOf("tab-1") }
    var splitMode by remember { mutableStateOf(false) }
    var activePane by remember { mutableStateOf(PaneSide.LEFT) }
    var lastLeftTabId by remember { mutableStateOf<String?>("tab-1") }
    var lastRightTabId by remember { mutableStateOf<String?>(null) }

    val webViews = remember { mutableStateMapOf<String, WebView>() }
    val dailyLinks = remember {
        mutableStateListOf<DailyLink>().apply { addAll(LinksStorage.load(context)) }
    }

    var isEditingUrl by remember { mutableStateOf(false) }
    var urlDraft by remember { mutableStateOf(TextFieldValue("")) }
    val urlFocusRequester = remember { FocusRequester() }
    var onlinePredictions by remember { mutableStateOf<List<String>>(emptyList()) }
    var menuTabId by remember { mutableStateOf<String?>(null) }
    var renamingTab by remember { mutableStateOf<BrowserTab?>(null) }
    var renameDraft by remember { mutableStateOf("") }
    var showAddLinkDialog by remember { mutableStateOf(false) }
    var newLinkName by remember { mutableStateOf("") }
    var newLinkUrl by remember { mutableStateOf("") }
    var frizzWarningMessage by remember { mutableStateOf<String?>(null) }
    var frizzWarningConfirmLabel by remember { mutableStateOf("Continue") }
    var frizzWarningAction by remember { mutableStateOf<(() -> Unit)?>(null) }
    val notePrefs = remember { context.getSharedPreferences("cb_floating_note_prefs", Context.MODE_PRIVATE) }
    var showFloatingNote by remember { mutableStateOf(false) }
    var floatingNoteText by remember { mutableStateOf(notePrefs.getString("note_text", "") ?: "") }
    var showTodoList by remember { mutableStateOf(false) }
    var todoDraft by remember { mutableStateOf("") }
    val todoItems = remember {
        mutableStateListOf<Pair<String, Boolean>>().apply {
            try {
                val arr = JSONArray(notePrefs.getString("todo_list_v1", "[]") ?: "[]")
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val text = obj.optString("text").trim()
                    if (text.isNotEmpty()) add(text to obj.optBoolean("done", false))
                }
            } catch (_: Exception) {
            }
        }
    }
    fun saveTodoItems() {
        val arr = JSONArray()
        todoItems.forEach { (text, done) ->
            arr.put(JSONObject().apply {
                put("text", text)
                put("done", done)
            })
        }
        notePrefs.edit().putString("todo_list_v1", arr.toString()).apply()
    }
    var showFloatingTab by remember { mutableStateOf(false) }
    var showHeaderMenu by remember { mutableStateOf(false) }
    var showFindBar by remember { mutableStateOf(false) }
    var findQuery by remember { mutableStateOf("") }
    var keepAwake by remember { mutableStateOf(false) }
    var autoOpenWordDoc by remember { mutableStateOf(notePrefs.getBoolean("auto_open_word_doc", true)) }

    DisposableEffect(keepAwake) {
        val window = (context as? Activity)?.window
        if (keepAwake) {
            window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
            window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
        onDispose {
            window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }
    var floatingTabAllTabs by remember { mutableStateOf(true) }
    var floatingTabOwnerId by remember { mutableStateOf<String?>(null) }
    var floatingTabUrl by remember { mutableStateOf("https://chatgpt.com") }
    var floatingTabUrlInput by remember { mutableStateOf("https://chatgpt.com") }
    var floatingWebView by remember { mutableStateOf<WebView?>(null) }

    val activeTab = tabs.find { it.id == activeTabId } ?: tabs.first()
    val tabListState = rememberLazyListState()
    var isVoiceListening by remember { mutableStateOf(false) }
    var blinkOn by remember { mutableStateOf(true) }
    LaunchedEffect(isVoiceListening) {
        if (!isVoiceListening) {
            blinkOn = true
        } else {
            while (true) {
                blinkOn = !blinkOn
                delay(420L)
            }
        }
    }

    fun insertSpokenIntoWebView(wv: WebView, spoken: String) {
        wv.requestFocus()
        val jsArg = JSONObject.quote("$spoken ")
        wv.evaluateJavascript(
            """(function(text){
                function isVisible(node) {
                    if (!node || !node.getClientRects) return false;
                    var r = node.getClientRects();
                    if (!r || !r.length) return false;
                    var s = window.getComputedStyle(node);
                    return s.visibility !== 'hidden' && s.display !== 'none';
                }
                function isEditable(node) {
                    if (!node || node.disabled || node.readOnly) return false;
                    if (node.isContentEditable) return true;
                    if (node.tagName === 'TEXTAREA') return true;
                    if (node.tagName === 'INPUT') {
                        var t = (node.type || 'text').toLowerCase();
                        return ['text', 'search', 'url', 'email', 'tel', ''].indexOf(t) >= 0;
                    }
                    return false;
                }
                var el = document.activeElement;
                while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
                if (!isEditable(el)) {
                    var list = document.querySelectorAll('#prompt-textarea, input[name="search_query"], input[name="q"], textarea, [contenteditable="true"], input[type="search"], input[type="text"], input:not([type])');
                    el = null;
                    for (var i = 0; i < list.length; i++) {
                        if (isEditable(list[i]) && isVisible(list[i])) { el = list[i]; break; }
                    }
                }
                if (!el) return false;
                el.focus();
                if (el.isContentEditable) {
                    document.execCommand('insertText', false, text);
                    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
                    return true;
                }
                if ('value' in el) {
                    var s = typeof el.selectionStart === 'number' ? el.selectionStart : el.value.length;
                    var e = typeof el.selectionEnd === 'number' ? el.selectionEnd : el.value.length;
                    var nextVal = el.value.slice(0, s) + text + el.value.slice(e);
                    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
                    var setter = Object.getOwnPropertyDescriptor(proto, 'value') && Object.getOwnPropertyDescriptor(proto, 'value').set;
                    if (setter) setter.call(el, nextVal); else el.value = nextVal;
                    if (typeof el.setSelectionRange === 'function') el.setSelectionRange(s + text.length, s + text.length);
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                    return true;
                }
                return false;
            })($jsArg)"""
        ) { res ->
            if (res != "true") {
                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Voice Text", spoken))
                Toast.makeText(context, "Select a text box first (copied: $spoken)", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun insertSpokenText(spoken: String) {
        val clean = spoken.trim()
        if (clean.isEmpty()) return
        val floatingVisible = showFloatingTab && (floatingTabAllTabs || floatingTabOwnerId == activeTabId)
        when {
            isEditingUrl -> {
                val next = if (urlDraft.text.isEmpty()) clean else "${urlDraft.text.trimEnd()} $clean"
                urlDraft = TextFieldValue(next, TextRange(next.length))
            }
            showTodoList -> {
                todoDraft = if (todoDraft.isEmpty()) clean else "${todoDraft.trimEnd()} $clean"
            }
            showFloatingNote -> {
                val next = if (floatingNoteText.isEmpty()) clean else "${floatingNoteText.trimEnd()} $clean"
                floatingNoteText = next
                notePrefs.edit().putString("note_text", next).apply()
            }
            floatingVisible && floatingWebView != null -> {
                floatingWebView?.let { insertSpokenIntoWebView(it, clean) }
            }
            activeTab.url != HOME_URL && webViews[activeTab.id] != null -> {
                webViews[activeTab.id]?.let { insertSpokenIntoWebView(it, clean) }
            }
            else -> {
                urlDraft = TextFieldValue(clean, TextRange(clean.length))
                isEditingUrl = true
            }
        }
    }

    val speechRecognizer = remember {
        if (SpeechRecognizer.isRecognitionAvailable(context)) {
            SpeechRecognizer.createSpeechRecognizer(context)
        } else null
    }

    var livePartialInserted by remember { mutableStateOf("") }

    fun applyLivePartialToComposeBox(spoken: String) {
        val clean = spoken.trim()
        if (clean.isEmpty()) return
        when {
            isEditingUrl -> {
                val base = if (livePartialInserted.isNotEmpty() && urlDraft.text.endsWith(livePartialInserted)) {
                    urlDraft.text.removeSuffix(livePartialInserted).trimEnd()
                } else {
                    urlDraft.text.trimEnd()
                }
                val next = if (base.isEmpty()) clean else "$base $clean"
                livePartialInserted = clean
                urlDraft = TextFieldValue(next, TextRange(next.length))
            }
            showTodoList -> {
                val base = if (livePartialInserted.isNotEmpty() && todoDraft.endsWith(livePartialInserted)) {
                    todoDraft.removeSuffix(livePartialInserted).trimEnd()
                } else {
                    todoDraft.trimEnd()
                }
                livePartialInserted = clean
                todoDraft = if (base.isEmpty()) clean else "$base $clean"
            }
            showFloatingNote -> {
                val base = if (livePartialInserted.isNotEmpty() && floatingNoteText.endsWith(livePartialInserted)) {
                    floatingNoteText.removeSuffix(livePartialInserted).trimEnd()
                } else {
                    floatingNoteText.trimEnd()
                }
                val next = if (base.isEmpty()) clean else "$base $clean"
                livePartialInserted = clean
                floatingNoteText = next
                notePrefs.edit().putString("note_text", next).apply()
            }
        }
    }

    DisposableEffect(speechRecognizer) {
        speechRecognizer?.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                livePartialInserted = ""
                isVoiceListening = true
            }
            override fun onBeginningOfSpeech() { isVoiceListening = true }
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() { isVoiceListening = false }
            override fun onError(error: Int) {
                isVoiceListening = false
                livePartialInserted = ""
                if (error != SpeechRecognizer.ERROR_CLIENT && error != SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                    Toast.makeText(context, "Could not recognize speech", Toast.LENGTH_SHORT).show()
                }
            }
            override fun onResults(results: Bundle?) {
                isVoiceListening = false
                val spoken = results
                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()
                if (!spoken.isNullOrBlank()) {
                    if (isEditingUrl || showTodoList || showFloatingNote) {
                        applyLivePartialToComposeBox(spoken)
                    } else {
                        insertSpokenText(spoken)
                    }
                }
                livePartialInserted = ""
            }
            override fun onPartialResults(partialResults: Bundle?) {
                val partial = partialResults
                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()
                if (!partial.isNullOrBlank()) {
                    applyLivePartialToComposeBox(partial)
                }
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        onDispose {
            speechRecognizer?.destroy()
        }
    }

    val fallbackVoiceLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        isVoiceListening = false
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data
                ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                ?.firstOrNull()
            if (!spoken.isNullOrBlank()) insertSpokenText(spoken)
        }
    }

    fun beginSpeechRecognition() {
        val sr = speechRecognizer
        if (sr != null) {
            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            }
            isVoiceListening = true
            sr.startListening(intent)
        } else {
            try {
                val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                    setPackage("com.google.android.googlequicksearchbox")
                    putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                }
                fallbackVoiceLauncher.launch(intent)
            } catch (_: Exception) {
                Toast.makeText(context, "Voice recognition not available", Toast.LENGTH_SHORT).show()
            }
        }
    }

    val micPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            beginSpeechRecognition()
        } else {
            Toast.makeText(context, "Microphone permission required for voice typing", Toast.LENGTH_SHORT).show()
        }
    }

    fun toggleVoiceListening() {
        if (isVoiceListening) {
            speechRecognizer?.stopListening()
            isVoiceListening = false
            return
        }
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            beginSpeechRecognition()
        } else {
            micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    fun updateTab(id: String, transform: (BrowserTab) -> BrowserTab) {
        val idx = tabs.indexOfFirst { it.id == id }
        if (idx >= 0) tabs[idx] = transform(tabs[idx])
    }

    val recentTabIds = remember { mutableStateListOf("tab-1") }

    fun activateTab(id: String) {
        val tab = tabs.find { it.id == id } ?: return
        activeTabId = id
        activePane = tab.pane
        if (tab.pane == PaneSide.LEFT) lastLeftTabId = id else lastRightTabId = id
        recentTabIds.remove(id)
        recentTabIds.add(0, id)
        while (recentTabIds.size > 3) recentTabIds.removeAt(recentTabIds.lastIndex)
        isEditingUrl = false
        val nextText = if (tab.url == HOME_URL) "" else tab.url
        urlDraft = TextFieldValue(nextText, TextRange(0, nextText.length))
    }

    fun createTab(url: String = HOME_URL, pane: PaneSide = activePane) {
        val id = "tab-${nextTabCounter++}"
        val newTab = BrowserTab(
            id = id,
            url = url,
            title = if (url == HOME_URL) "Home" else "Loading...",
            pane = pane
        )
        tabs.add(newTab)
        activateTab(id)
    }

    fun closeTabImmediate(id: String) {
        val tab = tabs.find { it.id == id } ?: return
        val wasActive = id == activeTabId
        webViews.remove(id)?.destroy()
        tabs.removeAll { it.id == id }
        if (tabs.isEmpty()) {
            createTab(HOME_URL, tab.pane)
            return
        }
        if (wasActive) {
            val replacement = tabs.lastOrNull { it.pane == tab.pane } ?: tabs.last()
            activateTab(replacement.id)
        }
    }

    fun closeTab(id: String) {
        val tab = tabs.find { it.id == id } ?: return
        if (tab.isFrozen) {
            frizzWarningMessage = "This tab is frizzed. Are you sure you want to close it?"
            frizzWarningConfirmLabel = "Close"
            frizzWarningAction = { closeTabImmediate(id) }
            return
        }
        closeTabImmediate(id)
    }

    fun closeAllTabsImmediate() {
        webViews.values.forEach { it.destroy() }
        webViews.clear()
        tabs.clear()
        splitMode = false
        createTab(HOME_URL, PaneSide.LEFT)
    }

    fun closeAllTabs() {
        if (tabs.any { it.isFrozen }) {
            frizzWarningMessage = "One or more tabs are frizzed. Are you sure you want to close all tabs?"
            frizzWarningConfirmLabel = "Close all"
            frizzWarningAction = { closeAllTabsImmediate() }
            return
        }
        closeAllTabsImmediate()
    }

    fun addLinkToHomeScreen(name: String, url: String) {
        val cleanName = name.trim()
        val cleanUrl = normalizeUrl(url)
        if (cleanName.isEmpty() || cleanUrl == HOME_URL) return
        dailyLinks.add(DailyLink(cleanName, cleanUrl))
        LinksStorage.save(context, dailyLinks)
    }

    fun setSplitMode(enabled: Boolean, createDefaultRight: Boolean = true) {
        splitMode = enabled
        if (enabled && createDefaultRight && tabs.none { it.pane == PaneSide.RIGHT }) {
            createTab(HOME_URL, PaneSide.RIGHT)
        } else if (!enabled) {
            val current = tabs.find { it.id == activeTabId }
            val keepRightActive = current != null &&
                current.pane == PaneSide.RIGHT &&
                current.url != HOME_URL

            val rightTabs = tabs.filter { it.pane == PaneSide.RIGHT }
            rightTabs.forEach { rt ->
                val isUntouchedHome = rt.url == HOME_URL && tabs.size > 1
                if (isUntouchedHome && (!keepRightActive || rt.id != current?.id) && tabs.any { it.pane == PaneSide.LEFT }) {
                    webViews.remove(rt.id)?.destroy()
                    tabs.removeAll { it.id == rt.id }
                } else {
                    updateTab(rt.id) { it.copy(pane = PaneSide.LEFT) }
                }
            }

            activePane = PaneSide.LEFT
            val target = when {
                keepRightActive && current != null -> current
                lastLeftTabId != null && tabs.any { it.id == lastLeftTabId } -> tabs.first { it.id == lastLeftTabId }
                else -> tabs.firstOrNull { it.pane == PaneSide.LEFT } ?: tabs.first()
            }
            activateTab(target.id)
        }
    }

    fun navigateTab(tabId: String, rawInput: String) {
        val targetUrl = normalizeUrl(rawInput)
        updateTab(tabId) {
            it.copy(
                url = targetUrl,
                title = if (targetUrl == HOME_URL) "Home" else it.title
            )
        }
        if (targetUrl != HOME_URL) {
            webViews[tabId]?.loadUrl(targetUrl)
        }
        isEditingUrl = false
        focusManager.clearFocus()
    }

    LaunchedEffect(activeTabId, tabs.size) {
        val idx = tabs.indexOfFirst { it.id == activeTabId }
        if (idx >= 0) tabListState.animateScrollToItem(idx)
    }

    BackHandler(enabled = activeTab.url != HOME_URL && activeTab.canGoBack) {
        webViews[activeTab.id]?.goBack()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .statusBarsPadding()
            .navigationBarsPadding()
            .imePadding()
    ) {
        val audioManager = remember { context.getSystemService(Context.AUDIO_SERVICE) as AudioManager }
        var isMusicPlaying by remember { mutableStateOf(false) }
        var musicPausedByUser by remember { mutableStateOf(false) }
        LaunchedEffect(Unit) {
            while (true) {
                val active = try { audioManager.isMusicActive } catch (_: Exception) { false }
                isMusicPlaying = active
                if (active) musicPausedByUser = false
                delay(1000L)
            }
        }

        // Top Safari-style compact toolbar (no Back/Forward arrows, no bookmarks bar)
        val pillBorder = if (isSystemInDarkTheme()) Color.White.copy(alpha = 0.14f) else Color.Black.copy(alpha = 0.09f)
        Surface(
            tonalElevation = 0.dp,
            color = MaterialTheme.colorScheme.surface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                IconButton(
                    onClick = {
                        if (activeTab.url != HOME_URL) {
                            if (activeTab.isFrozen) {
                                frizzWarningMessage = "This tab is frizzed. Are you sure you want to reload it?"
                                frizzWarningConfirmLabel = "Reload"
                                frizzWarningAction = { webViews[activeTab.id]?.reload() }
                            } else {
                                webViews[activeTab.id]?.reload()
                            }
                        }
                    },
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.surface)
                        .border(1.dp, pillBorder, CircleShape)
                ) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Reload", modifier = Modifier.size(22.dp))
                }

                if (isMusicPlaying || musicPausedByUser) {
                    IconButton(
                        onClick = {
                            val shouldPause = isMusicPlaying
                            webViews.values.forEach { wv ->
                                wv.evaluateJavascript(
                                    "(function(p){var e=document.querySelectorAll('audio,video');for(var i=0;i<e.length;i++){try{if(p){if(!e[i].paused){e[i].dataset.cbPaused='1';e[i].pause();}}else{if(e[i].dataset.cbPaused==='1'||e[i].paused){delete e[i].dataset.cbPaused;e[i].play();}}}catch(x){}}})($shouldPause)",
                                    null
                                )
                            }
                            if (shouldPause) {
                                musicPausedByUser = true
                                isMusicPlaying = false
                            } else {
                                musicPausedByUser = false
                                isMusicPlaying = true
                            }
                        },
                        modifier = Modifier
                            .size(42.dp)
                            .clip(CircleShape)
                            .background(if (isMusicPlaying) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surface)
                            .border(1.dp, pillBorder, CircleShape)
                    ) {
                        Icon(
                            imageVector = if (isMusicPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                            contentDescription = if (isMusicPlaying) "Pause music" else "Resume music",
                            tint = if (isMusicPlaying) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }

                Box(
                    modifier = Modifier.weight(1f),
                    contentAlignment = Alignment.Center
                ) {
                    LazyRow(
                        state = tabListState,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(MaterialTheme.colorScheme.surface)
                            .border(1.dp, pillBorder, RoundedCornerShape(999.dp))
                            .padding(3.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                    items(tabs, key = { it.id }) { tab ->
                        val isActive = tab.id == activeTabId
                        Box {
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                tonalElevation = 0.dp,
                                color = if (isActive) MaterialTheme.colorScheme.surface else Color.Transparent,
                                shadowElevation = if (isActive) 2.dp else 0.dp,
                                modifier = Modifier
                                    .height(34.dp)
                                    .widthIn(
                                        min = if (isActive && isEditingUrl) 140.dp else 48.dp,
                                        max = if (isActive && isEditingUrl) 220.dp else 160.dp
                                    )
                                    .combinedClickable(
                                        onClick = {
                                            if (isActive) {
                                                val full = if (tab.url == HOME_URL) "" else tab.url
                                                urlDraft = TextFieldValue(full, TextRange(0, full.length))
                                                isEditingUrl = true
                                            } else {
                                                activateTab(tab.id)
                                            }
                                        },
                                        onLongClick = { menuTabId = tab.id }
                                    )
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    if (isActive && isEditingUrl) {
                                        LaunchedEffect(Unit) {
                                            urlFocusRequester.requestFocus()
                                        }
                                        BasicTextField(
                                            value = urlDraft,
                                            onValueChange = { urlDraft = it },
                                            singleLine = true,
                                            cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                                            textStyle = TextStyle(
                                                color = MaterialTheme.colorScheme.onSurface,
                                                fontSize = 13.5.sp,
                                                fontWeight = FontWeight.SemiBold
                                            ),
                                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                                            keyboardActions = KeyboardActions(
                                                onGo = { navigateTab(tab.id, urlDraft.text) }
                                            ),
                                            modifier = Modifier
                                                .weight(1f)
                                                .focusRequester(urlFocusRequester)
                                        )
                                    } else {
                                        Text(
                                            text = displayHostOrTitle(tab),
                                            fontSize = 13.sp,
                                            fontWeight = if (isActive) FontWeight.Bold else FontWeight.SemiBold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.weight(1f, fill = false)
                                        )
                                    }
                                }
                            }

                            DropdownMenu(
                                expanded = menuTabId == tab.id,
                                onDismissRequest = { menuTabId = null }
                            ) {
                                DropdownMenuItem(
                                    text = { Text("Rename tab") },
                                    onClick = {
                                        menuTabId = null
                                        renameDraft = tab.customTitle ?: tab.title
                                        renamingTab = tab
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Add to home screen") },
                                    enabled = tab.url.startsWith("http", ignoreCase = true),
                                    onClick = {
                                        menuTabId = null
                                        addLinkToHomeScreen(
                                            name = tab.customTitle ?: tab.title.ifBlank { displayHostOrTitle(tab) },
                                            url = tab.url
                                        )
                                    }
                                )
                                DropdownMenuItem(
                                    text = {
                                        Text(if (tab.swipeDisabled) "Enable swipe for this tab" else "Disable swipe for this tab")
                                    },
                                    onClick = {
                                        menuTabId = null
                                        updateTab(tab.id) { it.copy(swipeDisabled = !it.swipeDisabled) }
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text(if (tab.isFrozen) "Unfrizz tab" else "Frizz tab") },
                                    onClick = {
                                        menuTabId = null
                                        updateTab(tab.id) { it.copy(isFrozen = !it.isFrozen) }
                                    }
                                )
                                HorizontalDivider()
                                DropdownMenuItem(
                                    text = { Text("Zoom in (${tab.textZoom}%)") },
                                    enabled = tab.textZoom < 200,
                                    onClick = {
                                        menuTabId = null
                                        updateTab(tab.id) { it.copy(textZoom = (it.textZoom + 15).coerceAtMost(200)) }
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Zoom out") },
                                    enabled = tab.textZoom > 50,
                                    onClick = {
                                        menuTabId = null
                                        updateTab(tab.id) { it.copy(textZoom = (it.textZoom - 15).coerceAtLeast(50)) }
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Reset zoom") },
                                    enabled = tab.textZoom != 100,
                                    onClick = {
                                        menuTabId = null
                                        updateTab(tab.id) { it.copy(textZoom = 100) }
                                    }
                                )
                                HorizontalDivider()
                                if (splitMode) {
                                    DropdownMenuItem(
                                        text = { Text("Close split view") },
                                        onClick = {
                                            menuTabId = null
                                            setSplitMode(false)
                                        }
                                    )
                                } else {
                                    DropdownMenuItem(
                                        text = { Text("Open in split view") },
                                        onClick = {
                                            menuTabId = null
                                            val other = if (tab.pane == PaneSide.LEFT) PaneSide.RIGHT else PaneSide.LEFT
                                            setSplitMode(true, createDefaultRight = false)
                                            createTab(tab.url, other)
                                        }
                                    )
                                }
                                HorizontalDivider()
                                DropdownMenuItem(
                                    text = { Text("Close tab") },
                                    onClick = {
                                        menuTabId = null
                                        closeTab(tab.id)
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Close all tabs", color = MaterialTheme.colorScheme.error) },
                                    onClick = {
                                        menuTabId = null
                                        closeAllTabs()
                                    }
                                )
                            }
                        }
                    }
                    }
                }

                IconButton(
                    onClick = { toggleVoiceListening() },
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .background(
                            when {
                                isVoiceListening && blinkOn -> Color(0xFFFF3B30)
                                isVoiceListening -> Color(0xFFFF3B30).copy(alpha = 0.35f)
                                else -> MaterialTheme.colorScheme.surface
                            }
                        )
                        .border(1.dp, pillBorder, CircleShape)
                ) {
                    Icon(
                        Icons.Rounded.Mic,
                        contentDescription = "Google Voice Mode",
                        tint = if (isVoiceListening) Color.White else MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.size(22.dp)
                    )
                }

                Box {
                    IconButton(
                        onClick = { showHeaderMenu = true },
                        modifier = Modifier
                            .size(42.dp)
                            .clip(CircleShape)
                            .background(MaterialTheme.colorScheme.surface)
                            .border(1.dp, pillBorder, CircleShape)
                    ) {
                        Icon(
                            Icons.Rounded.Menu,
                            contentDescription = "Menu",
                            modifier = Modifier.size(22.dp)
                        )
                    }
                    DropdownMenu(
                        expanded = showHeaderMenu,
                        onDismissRequest = { showHeaderMenu = false }
                    ) {
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Home, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text("Home") },
                            onClick = {
                                showHeaderMenu = false
                                navigateTab(activeTab.id, HOME_URL)
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text("New Tab") },
                            onClick = {
                                showHeaderMenu = false
                                createTab(HOME_URL, activePane)
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.ViewAgenda, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text(if (splitMode) "Close Split View" else "Split View") },
                            onClick = {
                                showHeaderMenu = false
                                setSplitMode(!splitMode)
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.EditNote, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text(if (showFloatingNote) "Hide Quick Note" else "Quick Note") },
                            onClick = {
                                showHeaderMenu = false
                                showFloatingNote = !showFloatingNote
                                if (showFloatingNote) showTodoList = false
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text(if (showTodoList) "Hide To-Do List" else "To-Do List") },
                            onClick = {
                                showHeaderMenu = false
                                showTodoList = !showTodoList
                                if (showTodoList) showFloatingNote = false
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Mic, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text(if (isVoiceListening) "Stop Google Voice" else "Google Voice to Text") },
                            onClick = {
                                showHeaderMenu = false
                                toggleVoiceListening()
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.PictureInPictureAlt, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text(if (showFloatingTab) "Hide Floating Tab" else "Floating Tab") },
                            onClick = {
                                showHeaderMenu = false
                                val nextOpen = !showFloatingTab
                                showFloatingTab = nextOpen
                                if (nextOpen && !floatingTabAllTabs && floatingTabOwnerId == null) {
                                    floatingTabOwnerId = activeTabId
                                }
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.WbSunny, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text(if (keepAwake) "Awake: ON" else "Awake: OFF") },
                            onClick = {
                                showHeaderMenu = false
                                keepAwake = !keepAwake
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Description, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text("Save Page as Word (.doc)") },
                            enabled = activeTab.url != HOME_URL,
                            onClick = {
                                showHeaderMenu = false
                                savePageAsWordDoc(
                                    context = context,
                                    webView = webViews[activeTab.id],
                                    fallbackTitle = activeTab.customTitle ?: activeTab.title,
                                    fallbackUrl = activeTab.url,
                                    onSaved = { docTitle, docHtml ->
                                        if (autoOpenWordDoc) {
                                            val dataUrl = "data:text/html;charset=utf-8,${Uri.encode(docHtml)}"
                                            val newId = "tab-${nextTabCounter++}"
                                            tabs.add(
                                                BrowserTab(
                                                    id = newId,
                                                    url = dataUrl,
                                                    title = docTitle,
                                                    customTitle = "📄 $docTitle",
                                                    pane = activePane
                                                )
                                            )
                                            activateTab(newId)
                                        }
                                    }
                                )
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Description, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text(if (autoOpenWordDoc) "Auto-open saved doc: ON" else "Auto-open saved doc: OFF") },
                            onClick = {
                                showHeaderMenu = false
                                autoOpenWordDoc = !autoOpenWordDoc
                                notePrefs.edit().putBoolean("auto_open_word_doc", autoOpenWordDoc).apply()
                            }
                        )
                        HorizontalDivider()
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text("Back") },
                            enabled = activeTab.url != HOME_URL && activeTab.canGoBack,
                            onClick = {
                                showHeaderMenu = false
                                webViews[activeTab.id]?.goBack()
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.ArrowForward, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text("Forward") },
                            enabled = activeTab.url != HOME_URL && activeTab.canGoForward,
                            onClick = {
                                showHeaderMenu = false
                                webViews[activeTab.id]?.goForward()
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text("Find in Page") },
                            enabled = activeTab.url != HOME_URL,
                            onClick = {
                                showHeaderMenu = false
                                showFindBar = !showFindBar
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Computer, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text(if (activeTab.desktopMode) "Desktop Site: ON" else "Desktop Site: OFF") },
                            enabled = activeTab.url != HOME_URL,
                            onClick = {
                                showHeaderMenu = false
                                updateTab(activeTab.id) { it.copy(desktopMode = !it.desktopMode) }
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(18.dp)) },
                            text = { Text("Reset Google Login") },
                            onClick = {
                                showHeaderMenu = false
                                CookieManager.getInstance().removeAllCookies {
                                    CookieManager.getInstance().flush()
                                }
                                Toast.makeText(context, "Cookies cleared — opening Google Sign In", Toast.LENGTH_SHORT).show()
                                navigateTab(activeTab.id, "https://accounts.google.com/ServiceLogin")
                            }
                        )
                    }
                }
            }
        }

        if (isEditingUrl && urlDraft.text.isNotBlank()) {
            UrlSuggestionsDropdown(
                query = urlDraft.text,
                dailyLinks = dailyLinks,
                tabs = tabs,
                onSelect = { target -> navigateTab(activeTab.id, target) }
            )
        }

        if (activeTab.url != HOME_URL && activeTab.loadProgress in 1..99) {
            LinearProgressIndicator(
                progress = { activeTab.loadProgress / 100f },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.dp)
            )
        }

        if (showFindBar && activeTab.url != HOME_URL) {
            Surface(
                tonalElevation = 0.dp,
                color = MaterialTheme.colorScheme.surface,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    BasicTextField(
                        value = findQuery,
                        onValueChange = { q ->
                            findQuery = q
                            val wv = webViews[activeTab.id]
                            if (q.isEmpty()) wv?.clearMatches() else wv?.findAllAsync(q)
                        },
                        singleLine = true,
                        cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                        textStyle = TextStyle(color = MaterialTheme.colorScheme.onSurface, fontSize = 14.sp),
                        decorationBox = { inner ->
                            if (findQuery.isEmpty()) {
                                Text("Find in page...", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            inner()
                        },
                        modifier = Modifier.weight(1f).padding(vertical = 4.dp)
                    )
                    IconButton(
                        onClick = { webViews[activeTab.id]?.findNext(false) },
                        modifier = Modifier.size(30.dp)
                    ) {
                        Icon(Icons.Rounded.KeyboardArrowUp, contentDescription = "Previous", modifier = Modifier.size(18.dp))
                    }
                    IconButton(
                        onClick = { webViews[activeTab.id]?.findNext(true) },
                        modifier = Modifier.size(30.dp)
                    ) {
                        Icon(Icons.Rounded.KeyboardArrowDown, contentDescription = "Next", modifier = Modifier.size(18.dp))
                    }
                    IconButton(
                        onClick = {
                            showFindBar = false
                            findQuery = ""
                            webViews[activeTab.id]?.clearMatches()
                        },
                        modifier = Modifier.size(30.dp)
                    ) {
                        Icon(Icons.Rounded.Close, contentDescription = "Close find", modifier = Modifier.size(18.dp))
                    }
                }
            }
        }

        // Viewport (single pane or split screen)
        val leftTab = tabs.firstOrNull { it.id == activeTabId && it.pane == PaneSide.LEFT }
            ?: tabs.firstOrNull { it.id == lastLeftTabId && it.pane == PaneSide.LEFT }
            ?: tabs.firstOrNull { it.pane == PaneSide.LEFT }
            ?: activeTab

        val rightTab = tabs.firstOrNull { it.id == activeTabId && it.pane == PaneSide.RIGHT }
            ?: tabs.firstOrNull { it.id == lastRightTabId && it.pane == PaneSide.RIGHT }
            ?: tabs.firstOrNull { it.pane == PaneSide.RIGHT }

        LaunchedEffect(leftTab.id, rightTab?.id, splitMode, webViews.size, recentTabIds.size) {
            val liveIds = buildSet {
                add(leftTab.id)
                if (splitMode && rightTab != null) add(rightTab.id)
                addAll(recentTabIds.take(3))
            }
            webViews.forEach { (id, wv) ->
                if (id in liveIds) wv.onResume() else wv.onPause()
            }
        }

        val useSideBySide = configuration.screenWidthDp >= 600

        if (!splitMode || rightTab == null) {
            BrowserPaneView(
                tab = leftTab,
                webViews = webViews,
                dailyLinks = dailyLinks,
                modifier = Modifier.weight(1f).fillMaxWidth(),
                onUpdateTab = ::updateTab,
                onNavigate = { url -> navigateTab(leftTab.id, url) },
                onRequestAddLink = { showAddLinkDialog = true },
                onRemoveLink = { idx ->
                    dailyLinks.removeAt(idx)
                    LinksStorage.save(context, dailyLinks)
                },
                onActivatePane = { if (activeTabId != leftTab.id) activateTab(leftTab.id) }
            )
        } else if (useSideBySide) {
            Row(modifier = Modifier.weight(1f).fillMaxWidth()) {
                BrowserPaneView(
                    tab = leftTab,
                    webViews = webViews,
                    dailyLinks = dailyLinks,
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                    onUpdateTab = ::updateTab,
                    onNavigate = { url -> navigateTab(leftTab.id, url) },
                    onRequestAddLink = { showAddLinkDialog = true },
                    onRemoveLink = { idx ->
                        dailyLinks.removeAt(idx)
                        LinksStorage.save(context, dailyLinks)
                    },
                    onActivatePane = { if (activeTabId != leftTab.id) activateTab(leftTab.id) }
                )
                Box(
                    modifier = Modifier
                        .width(1.dp)
                        .fillMaxHeight()
                        .background(MaterialTheme.colorScheme.outlineVariant)
                )
                BrowserPaneView(
                    tab = rightTab,
                    webViews = webViews,
                    dailyLinks = dailyLinks,
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                    onUpdateTab = ::updateTab,
                    onNavigate = { url -> navigateTab(rightTab.id, url) },
                    onRequestAddLink = { showAddLinkDialog = true },
                    onRemoveLink = { idx ->
                        dailyLinks.removeAt(idx)
                        LinksStorage.save(context, dailyLinks)
                    },
                    onActivatePane = { if (activeTabId != rightTab.id) activateTab(rightTab.id) }
                )
            }
        } else {
            Column(modifier = Modifier.weight(1f).fillMaxWidth()) {
                BrowserPaneView(
                    tab = leftTab,
                    webViews = webViews,
                    dailyLinks = dailyLinks,
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    onUpdateTab = ::updateTab,
                    onNavigate = { url -> navigateTab(leftTab.id, url) },
                    onRequestAddLink = { showAddLinkDialog = true },
                    onRemoveLink = { idx ->
                        dailyLinks.removeAt(idx)
                        LinksStorage.save(context, dailyLinks)
                    },
                    onActivatePane = { if (activeTabId != leftTab.id) activateTab(leftTab.id) }
                )
                Box(
                    modifier = Modifier
                        .height(1.dp)
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.outlineVariant)
                )
                BrowserPaneView(
                    tab = rightTab,
                    webViews = webViews,
                    dailyLinks = dailyLinks,
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                    onUpdateTab = ::updateTab,
                    onNavigate = { url -> navigateTab(rightTab.id, url) },
                    onRequestAddLink = { showAddLinkDialog = true },
                    onRemoveLink = { idx ->
                        dailyLinks.removeAt(idx)
                        LinksStorage.save(context, dailyLinks)
                    },
                    onActivatePane = { if (activeTabId != rightTab.id) activateTab(rightTab.id) }
                )
            }
        }
    }

    // Floating To-Do List overlay
    if (showTodoList) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .navigationBarsPadding()
                .imePadding()
                .padding(16.dp),
            contentAlignment = Alignment.BottomEnd
        ) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                tonalElevation = 0.dp,
                color = MaterialTheme.colorScheme.surface,
                shadowElevation = 10.dp,
                modifier = Modifier.width(300.dp)
            ) {
                Column(modifier = Modifier.padding(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "To-Do List",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            TextButton(
                                onClick = {
                                    val hasDone = todoItems.any { it.second }
                                    if (hasDone) todoItems.removeAll { it.second } else todoItems.clear()
                                    saveTodoItems()
                                },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                                modifier = Modifier.height(26.dp)
                            ) {
                                Text("Clear", fontSize = 11.5.sp)
                            }
                            IconButton(
                                onClick = { showTodoList = false },
                                modifier = Modifier.size(26.dp)
                            ) {
                                Icon(Icons.Rounded.Close, contentDescription = "Close to-do list", modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        OutlinedTextField(
                            value = todoDraft,
                            onValueChange = { todoDraft = it },
                            placeholder = { Text("Add a task (e.g. search x)...", fontSize = 12.sp) },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                        TextButton(
                            onClick = {
                                val text = todoDraft.trim()
                                if (text.isNotEmpty()) {
                                    todoItems.add(0, text to false)
                                    saveTodoItems()
                                    todoDraft = ""
                                }
                            },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)
                        ) {
                            Text("Add", fontWeight = FontWeight.SemiBold)
                        }
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    todoItems.forEachIndexed { index, (text, done) ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Checkbox(
                                checked = done,
                                onCheckedChange = { checked ->
                                    todoItems[index] = text to checked
                                    saveTodoItems()
                                }
                            )
                            Text(
                                text = text,
                                fontSize = 13.sp,
                                color = if (done) MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.55f) else MaterialTheme.colorScheme.onSurface,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(
                                onClick = {
                                    showTodoList = false
                                    createTab(normalizeUrl(text), activePane)
                                },
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(Icons.Rounded.Search, contentDescription = "Search in new tab", modifier = Modifier.size(16.dp))
                            }
                            IconButton(
                                onClick = {
                                    todoItems.removeAt(index)
                                    saveTodoItems()
                                },
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(Icons.Rounded.Close, contentDescription = "Delete task", modifier = Modifier.size(15.dp))
                            }
                        }
                    }
                }
            }
        }
    }

    // Floating Quick Note overlay
    if (showFloatingNote) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .navigationBarsPadding()
                .imePadding()
                .padding(16.dp),
            contentAlignment = Alignment.BottomEnd
        ) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                tonalElevation = 0.dp,
                color = MaterialTheme.colorScheme.surface,
                shadowElevation = 10.dp,
                modifier = Modifier.width(270.dp)
            ) {
                Column(modifier = Modifier.padding(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "Quick Note",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            TextButton(
                                onClick = {
                                    floatingNoteText = ""
                                    notePrefs.edit().putString("note_text", "").apply()
                                },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp),
                                modifier = Modifier.height(26.dp)
                            ) {
                                Text("Clear", fontSize = 11.5.sp)
                            }
                            IconButton(
                                onClick = { showFloatingNote = false },
                                modifier = Modifier.size(26.dp)
                            ) {
                                Icon(Icons.Rounded.Close, contentDescription = "Close note", modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = floatingNoteText,
                        onValueChange = { next ->
                            floatingNoteText = next
                            notePrefs.edit().putString("note_text", next).apply()
                        },
                        placeholder = { Text("Write a quick note...", fontSize = 13.sp) },
                        minLines = 4,
                        maxLines = 7,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }

    // Floating Mini-Tab overlay
    val isFloatingTabVisible = showFloatingTab && (floatingTabAllTabs || floatingTabOwnerId == activeTabId)
    if (isFloatingTabVisible) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .navigationBarsPadding()
                .imePadding()
                .padding(12.dp),
            contentAlignment = Alignment.BottomStart
        ) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                tonalElevation = 0.dp,
                color = MaterialTheme.colorScheme.surface,
                shadowElevation = 12.dp,
                modifier = Modifier
                    .widthIn(max = 350.dp)
                    .fillMaxWidth()
                    .height(430.dp)
            ) {
                Column(modifier = Modifier.fillMaxSize()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.clickable {
                                if (floatingTabAllTabs) {
                                    floatingTabAllTabs = false
                                    floatingTabOwnerId = activeTabId
                                } else {
                                    floatingTabAllTabs = true
                                    floatingTabOwnerId = null
                                }
                            }
                        ) {
                            Text(
                                text = if (floatingTabAllTabs) "📌 Pinned" else "Only This Tab",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                        listOf(
                            "ChatGPT" to "https://chatgpt.com",
                            "Gemini" to "https://gemini.google.com",
                            "Google" to "https://www.google.com"
                        ).forEach { (label, target) ->
                            Surface(
                                shape = RoundedCornerShape(999.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                modifier = Modifier.clickable {
                                    floatingTabUrl = target
                                    floatingTabUrlInput = target
                                    floatingWebView?.loadUrl(target)
                                }
                            ) {
                                Text(
                                    text = label,
                                    fontSize = 11.sp,
                                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp)
                                )
                            }
                        }
                        Spacer(modifier = Modifier.weight(1f))
                        IconButton(
                            onClick = { showFloatingTab = false },
                            modifier = Modifier.size(26.dp)
                        ) {
                            Icon(Icons.Rounded.Close, contentDescription = "Close floating tab", modifier = Modifier.size(16.dp))
                        }
                    }
                    BasicTextField(
                        value = floatingTabUrlInput,
                        onValueChange = { floatingTabUrlInput = it },
                        singleLine = true,
                        cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
                        textStyle = TextStyle(color = MaterialTheme.colorScheme.onSurface, fontSize = 12.sp),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                        keyboardActions = KeyboardActions(
                            onGo = {
                                val next = normalizeUrl(floatingTabUrlInput)
                                floatingTabUrl = next
                                floatingTabUrlInput = next
                                floatingWebView?.loadUrl(next)
                                focusManager.clearFocus()
                            }
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f))
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                    AndroidView(
                        modifier = Modifier.weight(1f).fillMaxWidth(),
                        factory = { ctx ->
                            (floatingWebView ?: createConfiguredWebView(
                                context = ctx,
                                tabId = "floating-mini-tab",
                                initialUrl = floatingTabUrl,
                                isSwipeDisabled = { true },
                                onUpdateTab = { _, _ -> },
                                onActivatePane = {}
                            ).also { floatingWebView = it }).also { wv ->
                                (wv.parent as? ViewGroup)?.removeView(wv)
                            }
                        }
                    )
                }
            }
        }
    }

    // Frizz Warning Dialog
    frizzWarningMessage?.let { message ->
        AlertDialog(
            onDismissRequest = {
                frizzWarningMessage = null
                frizzWarningAction = null
            },
            title = { Text("Frizzed Tab Warning") },
            text = { Text(message) },
            confirmButton = {
                TextButton(onClick = {
                    val action = frizzWarningAction
                    frizzWarningMessage = null
                    frizzWarningAction = null
                    action?.invoke()
                }) {
                    Text(frizzWarningConfirmLabel)
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    frizzWarningMessage = null
                    frizzWarningAction = null
                }) {
                    Text("Cancel")
                }
            }
        )
    }

    // Rename Tab Dialog
    renamingTab?.let { target ->
        AlertDialog(
            onDismissRequest = { renamingTab = null },
            title = { Text("Rename tab") },
            text = {
                OutlinedTextField(
                    value = renameDraft,
                    onValueChange = { renameDraft = it },
                    placeholder = { Text("Tab name (leave blank to reset)") },
                    singleLine = true
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    val trimmed = renameDraft.trim().ifEmpty { null }
                    updateTab(target.id) { it.copy(customTitle = trimmed) }
                    renamingTab = null
                }) {
                    Text("Save")
                }
            },
            dismissButton = {
                TextButton(onClick = { renamingTab = null }) {
                    Text("Cancel")
                }
            }
        )
    }

    // Add Link Dialog
    if (showAddLinkDialog) {
        AlertDialog(
            onDismissRequest = { showAddLinkDialog = false },
            title = { Text("Add a link") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = newLinkName,
                        onValueChange = { newLinkName = it },
                        placeholder = { Text("Name (e.g. YouTube)") },
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = newLinkUrl,
                        onValueChange = { newLinkUrl = it },
                        placeholder = { Text("URL (e.g. youtube.com)") },
                        singleLine = true
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    addLinkToHomeScreen(newLinkName, newLinkUrl)
                    newLinkName = ""
                    newLinkUrl = ""
                    showAddLinkDialog = false
                }) {
                    Text("+ Add")
                }
            },
            dismissButton = {
                TextButton(onClick = {
                    newLinkName = ""
                    newLinkUrl = ""
                    showAddLinkDialog = false
                }) {
                    Text("Cancel")
                }
            }
        )
    }
}

@SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
@Composable
fun BrowserPaneView(
    tab: BrowserTab,
    webViews: MutableMap<String, WebView>,
    dailyLinks: List<DailyLink>,
    modifier: Modifier = Modifier,
    onUpdateTab: (String, (BrowserTab) -> BrowserTab) -> Unit,
    onNavigate: (String) -> Unit,
    onRequestAddLink: () -> Unit,
    onRemoveLink: (Int) -> Unit,
    onActivatePane: () -> Unit
) {
    if (tab.url == HOME_URL) {
        Box(
            modifier = modifier
                .background(MaterialTheme.colorScheme.background)
                .clickable { onActivatePane() }
        ) {
            LazyVerticalGrid(
                columns = GridCells.Adaptive(minSize = 110.dp),
                contentPadding = PaddingValues(20.dp),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                itemsIndexed(dailyLinks) { index, link ->
                    val cardBorder = if (isSystemInDarkTheme()) Color.White.copy(alpha = 0.1f) else Color.Black.copy(alpha = 0.08f)
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        tonalElevation = 0.dp,
                        color = MaterialTheme.colorScheme.surface,
                        shadowElevation = 2.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, cardBorder, RoundedCornerShape(18.dp))
                            .clickable {
                                onActivatePane()
                                onNavigate(link.url)
                            }
                    ) {
                        Box(modifier = Modifier.padding(12.dp)) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "Remove link",
                                modifier = Modifier
                                    .size(18.dp)
                                    .align(Alignment.TopEnd)
                                    .clickable { onRemoveLink(index) }
                            )
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 10.dp, bottom = 4.dp)
                            ) {
                                LinkFaviconBox(
                                    name = link.name,
                                    url = link.url
                                )
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = link.name,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                }
            }
        }
    } else {
        val swipeDisabledState = remember(tab.swipeDisabled) { tab.swipeDisabled }
        AndroidView(
            modifier = modifier,
            factory = { ctx ->
                webViews.getOrPut(tab.id) {
                    createConfiguredWebView(
                        context = ctx,
                        tabId = tab.id,
                        initialUrl = tab.url,
                        isSwipeDisabled = { swipeDisabledState },
                        onUpdateTab = onUpdateTab,
                        onActivatePane = onActivatePane
                    )
                }.also { wv ->
                    (wv.parent as? ViewGroup)?.removeView(wv)
                }
            },
            update = { wv ->
                wv.setTag(R.id.swipe_disabled_tag, tab.swipeDisabled)
                wv.setTag(R.id.pull_refresh_frozen_tag, tab.isFrozen)
                if (wv.settings.textZoom != tab.textZoom) {
                    wv.settings.textZoom = tab.textZoom
                }
                val defaultUa = WebSettings.getDefaultUserAgent(wv.context)
                    .replace("; wv", "")
                    .replace("Version/4.0 ", "")
                val desktopUa = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                val desiredUa = if (tab.desktopMode) desktopUa else defaultUa
                if (wv.settings.userAgentString != desiredUa) {
                    wv.settings.userAgentString = desiredUa
                    wv.reload()
                }
                if (wv.url == null && tab.url != HOME_URL) {
                    wv.loadUrl(tab.url)
                }
            }
        )
    }
}

@SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
private fun createConfiguredWebView(
    context: Context,
    tabId: String,
    initialUrl: String,
    isSwipeDisabled: () -> Boolean,
    onUpdateTab: (String, (BrowserTab) -> BrowserTab) -> Unit,
    onActivatePane: () -> Unit
): WebView {
    return WebView(context).apply {
        layoutParams = ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        )
        setLayerType(View.LAYER_TYPE_NONE, null)
        setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true)
        isFocusable = true
        isFocusableInTouchMode = true
        isLongClickable = true
        isHapticFeedbackEnabled = true
        isVerticalScrollBarEnabled = true
        isScrollbarFadingEnabled = true
        scrollBarStyle = View.SCROLLBARS_INSIDE_OVERLAY
        overScrollMode = View.OVER_SCROLL_IF_CONTENT_SCROLLS
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        settings.javaScriptCanOpenWindowsAutomatically = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.offscreenPreRaster = true
        settings.userAgentString = settings.userAgentString
            .replace("; wv", "")
            .replace("Version/4.0 ", "")
        settings.loadWithOverviewMode = true
        settings.useWideViewPort = true
        settings.builtInZoomControls = true
        settings.displayZoomControls = false
        settings.saveFormData = false
        @Suppress("DEPRECATION")
        settings.setRenderPriority(WebSettings.RenderPriority.HIGH)
        val webView = this
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }

        webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val u = request?.url?.toString() ?: ""
                return !u.startsWith("http://") && !u.startsWith("https://") && !u.startsWith("data:")
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                if (url != null) {
                    onUpdateTab(tabId) {
                        it.copy(
                            url = url,
                            canGoBack = view?.canGoBack() ?: false,
                            canGoForward = view?.canGoForward() ?: false
                        )
                    }
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                onUpdateTab(tabId) {
                    it.copy(
                        url = url ?: it.url,
                        title = view?.title?.takeIf { t -> t.isNotBlank() } ?: it.title,
                        canGoBack = view?.canGoBack() ?: false,
                        canGoForward = view?.canGoForward() ?: false
                    )
                }
            }
        }

        webChromeClient = object : WebChromeClient() {
            override fun onReceivedTitle(view: WebView?, title: String?) {
                if (!title.isNullOrBlank()) {
                    onUpdateTab(tabId) { it.copy(title = title) }
                }
            }

            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                onUpdateTab(tabId) { it.copy(loadProgress = newProgress) }
            }
        }

        setDownloadListener { downloadUrl, userAgent, contentDisposition, mimetype, _ ->
            try {
                val request = DownloadManager.Request(Uri.parse(downloadUrl)).apply {
                    val fileName = URLUtil.guessFileName(downloadUrl, contentDisposition, mimetype)
                    setTitle(fileName)
                    setDescription("Downloading file...")
                    addRequestHeader("User-Agent", userAgent)
                    CookieManager.getInstance().getCookie(downloadUrl)?.let { addRequestHeader("Cookie", it) }
                    setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                }
                val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                dm.enqueue(request)
                Toast.makeText(context, "Downloading to Downloads...", Toast.LENGTH_SHORT).show()
            } catch (_: Exception) {
                Toast.makeText(context, "Could not start download", Toast.LENGTH_SHORT).show()
            }
        }

        var downX = 0f
        var downY = 0f
        var lastSwipeAt = 0L
        val density = context.resources.displayMetrics.density
        val minSwipePx = 110f * density

        setOnTouchListener { view, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    onActivatePane()
                    downX = event.x
                    downY = event.y
                }
                MotionEvent.ACTION_UP -> {
                    val disabled = (view.getTag(R.id.swipe_disabled_tag) as? Boolean) ?: isSwipeDisabled()
                    val now = System.currentTimeMillis()
                    val dx = event.x - downX
                    val dy = event.y - downY
                    if (!disabled && now - lastSwipeAt > 500L) {
                        if (abs(dx) > minSwipePx && abs(dx) > abs(dy) * 2.2f) {
                            lastSwipeAt = now
                            if (dx < 0f && canGoForward()) {
                                goForward()
                            } else if (dx > 0f && canGoBack()) {
                                goBack()
                            }
                        }
                    }
                }
            }
            false
        }

        loadUrl(initialUrl)
    }
}

private object FaviconMemoryCache {
    val cache = mutableMapOf<String, ImageBitmap>()
}

@Composable
private fun LinkFaviconBox(name: String, url: String) {
    val host = remember(url) {
        try {
            Uri.parse(url).host?.removePrefix("www.") ?: ""
        } catch (_: Exception) {
            ""
        }
    }
    val cached = remember(host) { FaviconMemoryCache.cache[host] }
    val iconBitmap by produceState<ImageBitmap?>(initialValue = cached, key1 = host) {
        if (cached != null || host.isEmpty()) return@produceState
        value = withContext(Dispatchers.IO) {
            val candidates = listOf(
                "https://www.google.com/s2/favicons?domain=${Uri.encode(host)}&sz=128",
                "https://icons.duckduckgo.com/ip3/${Uri.encode(host)}.ico"
            )
            for (candidate in candidates) {
                try {
                    val conn = (URL(candidate).openConnection() as HttpURLConnection).apply {
                        connectTimeout = 3000
                        readTimeout = 3000
                        instanceFollowRedirects = true
                    }
                    conn.inputStream.use { stream ->
                        val bmp = BitmapFactory.decodeStream(stream)
                        if (bmp != null && bmp.width > 1) {
                            val img = bmp.asImageBitmap()
                            FaviconMemoryCache.cache[host] = img
                            return@withContext img
                        }
                    }
                } catch (_: Exception) {
                }
            }
            null
        }
    }

    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier
            .size(56.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(if (iconBitmap != null) Color.White else MaterialTheme.colorScheme.primaryContainer)
    ) {
        val bmp = iconBitmap
        if (bmp != null) {
            Image(
                bitmap = bmp,
                contentDescription = name,
                modifier = Modifier.size(38.dp)
            )
        } else {
            Text(
                text = name.take(1).uppercase(),
                fontSize = 24.sp,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onPrimaryContainer
            )
        }
    }
}

private fun escapeWordHtml(value: String): String {
    return value
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
}

private fun buildWordDocHtml(title: String, url: String, text: String): String {
    val paragraphs = text
        .split(Regex("\\r?\\n+"))
        .map { it.trim() }
        .filter { it.isNotEmpty() }
        .joinToString("\n") { line -> "<p class=\"line\">${escapeWordHtml(line)}</p>" }
        .ifEmpty { "<p class=\"line\">(No visible text found on this page.)</p>" }
    return """<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escapeWordHtml(title)}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #111111; margin: 24pt; }
  h1 { font-size: 16pt; margin: 0 0 4pt 0; }
  p.url { color: #555555; font-size: 9.5pt; margin: 0 0 14pt 0; word-break: break-all; }
  p.line { margin: 0 0 8pt 0; }
</style>
</head>
<body>
<h1>${escapeWordHtml(title)}</h1>
${if (url.isNotBlank()) "<p class=\"url\">${escapeWordHtml(url)}</p>" else ""}
$paragraphs
</body>
</html>"""
}

private fun savePageAsWordDoc(
    context: Context,
    webView: WebView?,
    fallbackTitle: String,
    fallbackUrl: String,
    onSaved: (String, String) -> Unit = { _, _ -> }
) {
    if (webView == null) {
        Toast.makeText(context, "Open a webpage first", Toast.LENGTH_SHORT).show()
        return
    }
    webView.evaluateJavascript(
        "(function(){ return JSON.stringify({ title: document.title || '', url: location.href || '', text: (document.body && document.body.innerText) || document.documentElement.innerText || '' }); })()"
    ) { raw ->
        try {
            val jsonStr = JSONTokener(raw ?: "null").nextValue() as? String ?: "{}"
            val obj = JSONObject(jsonStr)
            val title = obj.optString("title").ifBlank { fallbackTitle.ifBlank { "Webpage" } }
            val url = obj.optString("url").ifBlank { fallbackUrl }
            val text = obj.optString("text")
            val safeName = title
                .replace(Regex("[\\\\/:*?\"<>|]+"), " ")
                .replace(Regex("\\s+"), " ")
                .trim()
                .take(80)
                .ifBlank { "webpage" }
            val fileName = "$safeName.doc"
            val docHtml = buildWordDocHtml(title, url, text)
            val content = ("\uFEFF" + docHtml).toByteArray(Charsets.UTF_8)

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                    put(MediaStore.Downloads.MIME_TYPE, "application/msword")
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                }
                val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                if (uri != null) {
                    context.contentResolver.openOutputStream(uri)?.use { it.write(content) }
                    Toast.makeText(context, "Saved to Downloads: $fileName", Toast.LENGTH_LONG).show()
                    onSaved(title, docHtml)
                } else {
                    Toast.makeText(context, "Could not save document", Toast.LENGTH_SHORT).show()
                }
            } else {
                @Suppress("DEPRECATION")
                val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                if (!dir.exists()) dir.mkdirs()
                val file = File(dir, fileName)
                FileOutputStream(file).use { it.write(content) }
                Toast.makeText(context, "Saved to Downloads: $fileName", Toast.LENGTH_LONG).show()
                onSaved(title, docHtml)
            }
        } catch (_: Exception) {
            Toast.makeText(context, "Could not save document", Toast.LENGTH_SHORT).show()
        }
    }
}
