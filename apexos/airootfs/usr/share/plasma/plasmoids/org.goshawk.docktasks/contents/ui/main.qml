import QtQuick
import QtQuick.Layouts
import QtQuick.Controls as QQC2
import QtQuick.Window
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.plasma5support as Plasma5Support
import org.kde.kirigami as Kirigami
import org.kde.taskmanager as TaskManager

PlasmoidItem {
    id: root

    preferredRepresentation: fullRepresentation

    readonly property bool isVertical: Plasmoid.formFactor === PlasmaCore.Types.Vertical
    readonly property int iconSize: Math.max(20, Math.min(84, Plasmoid.configuration.iconSize))
    readonly property int iconSpacing: Math.max(0, Math.min(28, Plasmoid.configuration.iconSpacing))
    readonly property bool hoverZoom: Plasmoid.configuration.hoverZoom
    readonly property real hoverScale: hoverZoom ? (Math.max(100, Math.min(140, Plasmoid.configuration.hoverZoomScale)) / 100.0) : 1.0
    readonly property int desiredTileSize: iconSize + 6
    readonly property int availableCrossSize: isVertical
        ? (root.width > 0 ? Math.floor(root.width) : desiredTileSize)
        : (root.height > 0 ? Math.floor(root.height) : desiredTileSize)
    readonly property int tileHeight: Math.min(desiredTileSize, availableCrossSize)
    readonly property int tileWidth: isVertical
        ? Math.min(desiredTileSize, availableCrossSize)
        : Math.min(desiredTileSize, availableCrossSize + 2)
    readonly property int renderedIconSize: Math.max(22, Math.min(iconSize, Math.min(tileWidth, tileHeight) - 5))

    readonly property bool isDark: Kirigami.Theme.backgroundColor.hslLightness < 0.5
    readonly property color themeAccentColor: {
        var hc = Kirigami.Theme.highlightColor;
        return (hc && hc.a > 0.1) ? hc : (isDark ? "#38BDF8" : "#0A84FF");
    }
    readonly property int baseFontPx: {
        if (Kirigami.Theme.defaultFont.pixelSize > 0) {
            return Math.max(11, Math.min(18, Kirigami.Theme.defaultFont.pixelSize));
        }
        if (Kirigami.Theme.defaultFont.pointSize > 0) {
            return Math.max(11, Math.min(18, Math.round(Kirigami.Theme.defaultFont.pointSize * 1.2)));
        }
        return 12;
    }
    readonly property int smallFontPx: Math.max(10, baseFontPx - 1)
    readonly property int microFontPx: Math.max(9, baseFontPx - 2)
    readonly property int badgeFontPx: Math.max(9, baseFontPx - 3)
    readonly property color activePillBg: Qt.rgba(themeAccentColor.r, themeAccentColor.g, themeAccentColor.b, isDark ? 0.28 : 0.20)
    readonly property color activeBorderColor: themeAccentColor
    readonly property color runningPillBg: isDark ? Qt.rgba(1, 1, 1, 0.22) : Qt.rgba(0.06, 0.09, 0.16, 0.14)
    readonly property color runningHoverPillBg: isDark ? Qt.rgba(1, 1, 1, 0.30) : Qt.rgba(0.06, 0.09, 0.16, 0.22)
    readonly property color runningBorderColor: isDark ? Qt.rgba(1, 1, 1, 0.54) : Qt.rgba(0.06, 0.09, 0.16, 0.36)
    readonly property color minimizedBorderColor: isDark ? Qt.rgba(0.98, 0.75, 0.14, 0.65) : Qt.rgba(0.85, 0.47, 0.02, 0.55)
    readonly property color hoverPillBg: isDark ? Qt.rgba(1, 1, 1, 0.12) : Qt.rgba(0, 0, 0, 0.08)
    readonly property color dotActiveColor: themeAccentColor
    readonly property color dotRunningColor: isDark ? "#34D399" : "#059669"
    readonly property color dotMinimizedColor: isDark ? "#FBBF24" : "#D97706"
    readonly property color dotAttentionColor: "#FF9F0A"
    readonly property color attentionBorderColor: "#FF9F0A"
    readonly property color dotRimColor: isDark ? Qt.rgba(0, 0, 0, 0.55) : Qt.rgba(1, 1, 1, 0.75)
    readonly property color menuTextPrimary: Kirigami.Theme.textColor
    readonly property color menuTextSecondary: Kirigami.Theme.disabledTextColor
    readonly property color menuHoverBg: isDark ? Qt.rgba(1, 1, 1, 0.11) : Qt.rgba(0, 0, 0, 0.08)
    readonly property color menuSepColor: isDark ? Qt.rgba(1, 1, 1, 0.14) : Qt.rgba(0, 0, 0, 0.12)
    readonly property color previewCardBg: isDark ? Qt.rgba(1, 1, 1, 0.07) : Qt.rgba(0, 0, 0, 0.04)
    readonly property color previewCardHoverBg: isDark ? Qt.rgba(1, 1, 1, 0.14) : Qt.rgba(0, 0, 0, 0.09)
    readonly property color previewCardBorder: isDark ? Qt.rgba(1, 1, 1, 0.16) : Qt.rgba(0, 0, 0, 0.14)
    readonly property color previewThumbBg: isDark ? Qt.rgba(0.05, 0.07, 0.11, 0.88) : Qt.rgba(0.91, 0.93, 0.96, 0.92)
    readonly property color closeBtnIdleBg: isDark ? Qt.rgba(1, 1, 1, 0.10) : Qt.rgba(0, 0, 0, 0.08)

    Layout.fillWidth: isVertical
    Layout.fillHeight: !isVertical
    Layout.minimumWidth: isVertical ? 28 : taskGrid.implicitWidth
    Layout.preferredWidth: isVertical ? desiredTileSize : taskGrid.implicitWidth
    Layout.maximumWidth: isVertical ? desiredTileSize : taskGrid.implicitWidth
    Layout.minimumHeight: isVertical ? taskGrid.implicitHeight : 28
    Layout.preferredHeight: isVertical ? taskGrid.implicitHeight : desiredTileSize
    Layout.maximumHeight: isVertical ? taskGrid.implicitHeight : desiredTileSize

    implicitWidth: isVertical ? desiredTileSize : taskGrid.implicitWidth
    implicitHeight: isVertical ? taskGrid.implicitHeight : desiredTileSize

    property bool initialized: false
    property bool syncingLaunchers: false
    property bool destroying: false
    property int dragSourceIndex: -1
    property int dragTargetIndex: -1
    property real dragPointerOffset: 0
    property bool isDraggingTask: false

    property var menuEntries: []
    property int menuTargetRow: -1
    property var menuLauncherUrl: ""
    property string menuAppTitle: ""
    property string menuAppId: ""
    property string menuDisplayTitle: ""
    property var menuChildTitles: []
    property var menuVirtualWindows: []

    // Coherence Windows-app <-> Pinned Dock Launcher merging (eliminates duplicate dock icons!)
    property int coherenceVersion: 0
    property var coherenceByPinnedRow: ({})
    property var coherenceUnmatchedByRow: ({})
    property var coherenceSuppressedRows: ({})
    property var boundCoherenceUuids: ({})
    property var lastClickedPinnedWinApp: null
    property var pendingPinBindUuids: []

    readonly property string mbHelperCmd: "sh -c 'U=\"$HOME/.local/lib/mockingbird/winstart_helper.py\"; S=/usr/local/lib/mockingbird/winstart_helper.py; if [ -f \"$U\" ] && { [ ! -f \"$S\" ] || [ \"$U\" -nt \"$S\" ]; }; then H=\"$U\"; else H=\"$S\"; fi; exec python3 \"$H\" \"$@\"' -- "

    function isPinnedWinAppUrl(urlLike) {
        return String(urlLike || "").toLowerCase().indexOf("mockingbird-winapp-") !== -1;
    }

    function isBrokenFreeRdpUrl(urlLike) {
        var lo = String(urlLike || "").toLowerCase();
        if (lo.indexOf("mockingbird-winapp-") !== -1) return false;
        return (lo.indexOf("freerdp") !== -1 || lo.indexOf("mockingbird-windows-app") !== -1);
    }

    function isWindowsCoherenceTask(urlLike, appNameStr, appIdStr) {
        if (isPinnedWinAppUrl(urlLike)) return false;
        if (isBrokenFreeRdpUrl(urlLike)) return true;
        var a = String(appNameStr || "").toLowerCase();
        var id = String(appIdStr || "").toLowerCase();
        if (id.indexOf("mockingbird-winapp-") !== -1) return false;
        return (
            a.indexOf("freerdp") !== -1
            || a === "mockingbird-windows-app"
            || id.indexOf("freerdp") !== -1
            || id.indexOf("mockingbird-windows-app") !== -1
        );
    }

    function isWineNativeTask(urlLike, appIdStr) {
        var u = String(urlLike || "").toLowerCase();
        var id = String(appIdStr || "").toLowerCase();
        return (
            u.indexOf("goshawk-winexec") !== -1
            || u.indexOf("wine-protocol-") !== -1
            || u.indexOf("winapp-") !== -1
            || id.indexOf("goshawk-winexec") !== -1
            || id.endsWith(".exe")
        );
    }

    function sanitizeLauncherArray(arr) {
        var out = [];
        for (var i = 0; i < arr.length; ++i) {
            if (!isBrokenFreeRdpUrl(arr[i])) {
                out.push(arr[i]);
            }
        }
        return out;
    }

    function utf8ToBase64(str) {
        var utf8 = unescape(encodeURIComponent(String(str || "")));
        return Qt.btoa(utf8);
    }

    function buildPinnedMatchTokens(appName) {
        var raw = String(appName || "").trim().toLowerCase();
        if (!raw) return [];
        var tokens = [raw];
        var prefixes = ["microsoft ", "adobe ", "google ", "mozilla ", "windows "];
        for (var p = 0; p < prefixes.length; ++p) {
            if (raw.indexOf(prefixes[p]) === 0) {
                var stripped = raw.slice(prefixes[p].length).trim();
                if (stripped.length >= 3 && tokens.indexOf(stripped) === -1) {
                    tokens.push(stripped);
                }
            }
        }
        var aliases = {
            "file explorer": ["file explorer", "this pc", "quick access", "home", "documents", "downloads", "pictures", "music", "videos", "local disk", "network"],
            "command prompt": ["command prompt", "cmd.exe"],
            "powershell": ["powershell", "windows powershell"],
            "calculator": ["calculator", "calc"],
            "paint": ["paint", "mspaint"],
            "task manager": ["task manager"],
            "snipping tool": ["snipping tool"],
            "control panel": ["control panel", "all control panel items"],
            "settings": ["settings"],
            "wordpad": ["wordpad"]
        };
        var extra = aliases[raw];
        if (extra) {
            for (var e = 0; e < extra.length; ++e) {
                if (tokens.indexOf(extra[e]) === -1) tokens.push(extra[e]);
            }
        }
        return tokens;
    }

    function titleContainsToken(titleLower, token) {
        if (!titleLower || !token) return false;
        var pos = titleLower.indexOf(token);
        if (pos === -1) return false;
        if (token.length >= 6) return true;
        // For short tokens like "word" or "paint", ensure word boundaries so "wordpad" doesn't match "word"
        var beforeOk = (pos === 0) || !(/[a-z0-9]/.test(titleLower.charAt(pos - 1)));
        var endIdx = pos + token.length;
        var afterOk = (endIdx >= titleLower.length) || !(/[a-z0-9]/.test(titleLower.charAt(endIdx)));
        return beforeOk && afterOk;
    }

    function readTaskRole(idx, role, fallbackVal) {
        try {
            var v = tasksModel.data(idx, role);
            return (v !== undefined && v !== null) ? v : fallbackVal;
        } catch (e) {
            return fallbackVal;
        }
    }

    function makeCoherenceModelIndex(winObj) {
        if (!winObj) return tasksModel.makeModelIndex(-1);
        return (winObj.childRow >= 0)
            ? tasksModel.makeModelIndex(winObj.row, winObj.childRow)
            : tasksModel.makeModelIndex(winObj.row);
    }

    function rebuildCoherenceLinks() {
        if (root.destroying) return;
        var count = tasksModel.count;
        var pinnedList = [];
        var coherenceRows = [];

        for (var r = 0; r < count; ++r) {
            var idx = tasksModel.makeModelIndex(r);
            var lUrl = String(
                readTaskRole(idx, TaskManager.AbstractTasksModel.LauncherUrlWithoutIcon, "")
                || readTaskRole(idx, TaskManager.AbstractTasksModel.LauncherUrl, "")
                || ""
            );
            var appName = String(readTaskRole(idx, TaskManager.AbstractTasksModel.AppName, "") || readTaskRole(idx, Qt.DisplayRole, "") || "");
            var appId = String(readTaskRole(idx, TaskManager.AbstractTasksModel.AppId, "") || "");
            var isLauncherOnly = Boolean(readTaskRole(idx, TaskManager.AbstractTasksModel.IsLauncher, false));
            var isWin = Boolean(readTaskRole(idx, TaskManager.AbstractTasksModel.IsWindow, false));
            var isGrp = Boolean(readTaskRole(idx, TaskManager.AbstractTasksModel.IsGroupParent, false));

            if (isPinnedWinAppUrl(lUrl)) {
                pinnedList.push({
                    row: r,
                    name: appName,
                    nameLower: appName.trim().toLowerCase(),
                    tokens: buildPinnedMatchTokens(appName)
                });
            } else if (!isLauncherOnly && (isWin || isGrp) && isWindowsCoherenceTask(lUrl, appName, appId)) {
                coherenceRows.push({
                    row: r,
                    idx: idx,
                    appName: appName,
                    isGroup: isGrp,
                    childCount: Number(readTaskRole(idx, TaskManager.AbstractTasksModel.ChildCount, 0) || 0)
                });
            }
        }

        var byPinned = {};
        var unmatchedByRow = {};
        var suppressed = {};
        var nextBound = Object.assign({}, root.boundCoherenceUuids || {});
        var seenUuids = {};
        var nowMs = Date.now();
        var recentClick = root.lastClickedPinnedWinApp;
        var recentClickValid = Boolean(recentClick && recentClick.nameLower && (nowMs - recentClick.ts) < 30000);

        for (var c = 0; c < coherenceRows.length; ++c) {
            var cr = coherenceRows[c];
            var windows = [];
            var parentIcon = readTaskRole(cr.idx, Qt.DecorationRole, "application-x-executable");
            var parentWinIds = readTaskRole(cr.idx, TaskManager.AbstractTasksModel.WinIdList, []) || [];

            if (cr.isGroup && cr.childCount > 0) {
                for (var ch = 0; ch < cr.childCount; ++ch) {
                    var cIdx = tasksModel.makeModelIndex(cr.row, ch);
                    var cTitle = String(readTaskRole(cIdx, Qt.DisplayRole, "") || (cr.appName + " #" + (ch + 1)));
                    var cIcon = readTaskRole(cIdx, Qt.DecorationRole, parentIcon) || parentIcon;
                    var cWinIds = readTaskRole(cIdx, TaskManager.AbstractTasksModel.WinIdList, []) || [];
                    var cUuid = (cWinIds && cWinIds.length > 0)
                        ? String(cWinIds[0])
                        : ((parentWinIds && ch < parentWinIds.length) ? String(parentWinIds[ch]) : ("row-" + cr.row + "-" + ch));
                    windows.push({
                        row: cr.row,
                        childRow: ch,
                        title: cTitle,
                        iconSource: cIcon,
                        uuid: cUuid,
                        isActive: Boolean(readTaskRole(cIdx, TaskManager.AbstractTasksModel.IsActive, false)),
                        isMinimized: Boolean(readTaskRole(cIdx, TaskManager.AbstractTasksModel.IsMinimized, false)),
                        isAttention: Boolean(readTaskRole(cIdx, TaskManager.AbstractTasksModel.IsDemandingAttention, false))
                    });
                }
            } else {
                var sTitle = String(readTaskRole(cr.idx, Qt.DisplayRole, "") || cr.appName || "Windows App");
                var sUuid = (parentWinIds && parentWinIds.length > 0) ? String(parentWinIds[0]) : ("row-" + cr.row);
                windows.push({
                    row: cr.row,
                    childRow: -1,
                    title: sTitle,
                    iconSource: parentIcon,
                    uuid: sUuid,
                    isActive: Boolean(readTaskRole(cr.idx, TaskManager.AbstractTasksModel.IsActive, false)),
                    isMinimized: Boolean(readTaskRole(cr.idx, TaskManager.AbstractTasksModel.IsMinimized, false)),
                    isAttention: Boolean(readTaskRole(cr.idx, TaskManager.AbstractTasksModel.IsDemandingAttention, false))
                });
            }

            var unmatched = [];
            for (var wi = 0; wi < windows.length; ++wi) {
                var w = windows[wi];
                if (w.uuid) seenUuids[w.uuid] = true;
                var matchedPinned = null;

                // 1. Existing UUID binding (keeps window attached even if document title changes)
                if (w.uuid && nextBound[w.uuid]) {
                    var boundName = nextBound[w.uuid];
                    for (var bp = 0; bp < pinnedList.length; ++bp) {
                        if (pinnedList[bp].nameLower === boundName) {
                            matchedPinned = pinnedList[bp];
                            break;
                        }
                    }
                }

                // 2. Best token / title match against pinned Windows apps (longest token wins)
                if (!matchedPinned && pinnedList.length > 0) {
                    var tl = String(w.title || "").trim().toLowerCase();
                    var bestScore = 0;
                    for (var pp = 0; pp < pinnedList.length; ++pp) {
                        var pObj = pinnedList[pp];
                        for (var ti = 0; ti < pObj.tokens.length; ++ti) {
                            var tok = pObj.tokens[ti];
                            if (titleContainsToken(tl, tok)) {
                                var score = tok.length + (ti === 0 ? 4 : 0);
                                if (score > bestScore) {
                                    bestScore = score;
                                    matchedPinned = pObj;
                                }
                            }
                        }
                    }
                }

                // 3. Recently clicked pinned Windows app fallback (handles apps with generic titles)
                if (!matchedPinned && recentClickValid && pinnedList.length > 0) {
                    for (var rp = 0; rp < pinnedList.length; ++rp) {
                        if (pinnedList[rp].nameLower === recentClick.nameLower) {
                            matchedPinned = pinnedList[rp];
                            break;
                        }
                    }
                }

                if (matchedPinned) {
                    if (!byPinned[matchedPinned.row]) byPinned[matchedPinned.row] = [];
                    byPinned[matchedPinned.row].push(w);
                    if (w.uuid) nextBound[w.uuid] = matchedPinned.nameLower;
                } else {
                    unmatched.push(w);
                }
            }

            unmatchedByRow[cr.row] = unmatched;
            if (windows.length > 0 && unmatched.length === 0) {
                suppressed[cr.row] = true;
            }
        }

        // Prune UUIDs of closed windows so bindings never leak
        var prunedBound = {};
        var bKeys = Object.keys(nextBound);
        for (var bk = 0; bk < bKeys.length; ++bk) {
            if (seenUuids[bKeys[bk]]) {
                prunedBound[bKeys[bk]] = nextBound[bKeys[bk]];
            }
        }

        root.boundCoherenceUuids = prunedBound;
        root.coherenceByPinnedRow = byPinned;
        root.coherenceUnmatchedByRow = unmatchedByRow;
        root.coherenceSuppressedRows = suppressed;
        root.coherenceVersion += 1;
    }

    Timer {
        id: coherenceSyncTimer
        interval: 35
        repeat: false
        onTriggered: root.rebuildCoherenceLinks()
    }

    Plasma5Support.DataSource {
        id: mbHelperSource
        engine: "executable"
        connectedSources: []
        onNewData: function(sourceName, data) {
            var stdout = String((data && data["stdout"]) ? data["stdout"] : "").trim();
            disconnectSource(sourceName);
            if (stdout && stdout.indexOf("{") !== -1) {
                try {
                    var parsed = JSON.parse(stdout);
                    if (parsed && parsed.ok && parsed.launcher_url) {
                        if (parsed.name && root.pendingPinBindUuids && root.pendingPinBindUuids.length > 0) {
                            var nb = Object.assign({}, root.boundCoherenceUuids || {});
                            var nmLower = String(parsed.name).trim().toLowerCase();
                            for (var ui = 0; ui < root.pendingPinBindUuids.length; ++ui) {
                                if (root.pendingPinBindUuids[ui]) {
                                    nb[root.pendingPinBindUuids[ui]] = nmLower;
                                }
                            }
                            root.boundCoherenceUuids = nb;
                            root.pendingPinBindUuids = [];
                        }
                        tasksModel.requestAddLauncher(parsed.launcher_url);
                        Qt.callLater(root.commitTaskOrder);
                        coherenceSyncTimer.restart();
                    }
                } catch (e) {}
            }
        }
        function run(cmd) {
            if (cmd && cmd.length > 0) {
                connectSource(cmd);
            }
        }
    }

    // Live hover preview state
    property var previewEntries: []
    property string previewAppName: ""
    property var activeToolTipArea: null

    function toStringArray(listLike) {
        var out = [];
        if (!listLike) return out;
        if (typeof listLike === "string") {
            var parts = listLike.split(",");
            for (var p = 0; p < parts.length; ++p) {
                var ps = String(parts[p] || "").trim();
                if (ps.length > 0) out.push(ps);
            }
            return out;
        }
        for (var i = 0; i < listLike.length; ++i) {
            var s = String(listLike[i] || "").trim();
            if (s.length > 0) out.push(s);
        }
        return out;
    }

    function commitTaskOrder() {
        if (root.destroying) return;
        try {
            tasksModel.syncLaunchers();
        } catch (e) {}
        var currentCfg = root.toStringArray(Plasmoid.configuration.launchers);
        var nextList = root.sanitizeLauncherArray(root.toStringArray(tasksModel.launcherList));
        if (currentCfg.join(",") !== nextList.join(",")) {
            root.syncingLaunchers = true;
            Plasmoid.configuration.launchers = nextList;
            root.syncingLaunchers = false;
        }
    }

    TaskManager.ActivityInfo {
        id: activityInfo
    }

    TaskManager.VirtualDesktopInfo {
        id: virtualDesktopInfo
    }

    TaskManager.TasksModel {
        id: tasksModel
        sortMode: TaskManager.TasksModel.SortManual
        groupMode: TaskManager.TasksModel.GroupApplications
        separateLaunchers: false
        launchInPlace: true
        hideActivatedLaunchers: true
        taskReorderingEnabled: true
        launcherList: Plasmoid.configuration.launchers || []
        activity: activityInfo.currentActivity
        virtualDesktop: virtualDesktopInfo.currentDesktop
        screenGeometry: Plasmoid.containment && Plasmoid.containment.screenGeometry ? Plasmoid.containment.screenGeometry : Qt.rect(0, 0, 0, 0)
        filterByActivity: true
        filterByVirtualDesktop: Plasmoid.configuration.showOnlyCurrentDesktop
        filterByScreen: Plasmoid.configuration.showOnlyCurrentScreen

        onLauncherListChanged: {
            if (!root.initialized || root.syncingLaunchers || root.destroying) return;
            var currentCfg = root.toStringArray(Plasmoid.configuration.launchers);
            var nextList = root.sanitizeLauncherArray(root.toStringArray(tasksModel.launcherList));
            if (currentCfg.join(",") !== nextList.join(",")) {
                root.syncingLaunchers = true;
                Plasmoid.configuration.launchers = nextList;
                root.syncingLaunchers = false;
            }
            coherenceSyncTimer.restart();
        }
    }

    Connections {
        target: tasksModel
        function onRowsInserted() { coherenceSyncTimer.restart(); }
        function onRowsRemoved() { coherenceSyncTimer.restart(); }
        function onRowsMoved() { coherenceSyncTimer.restart(); }
        function onModelReset() { coherenceSyncTimer.restart(); }
        function onDataChanged() { coherenceSyncTimer.restart(); }
        function onCountChanged() { coherenceSyncTimer.restart(); }
    }

    Component.onCompleted: {
        root.initialized = true;
        var currentCfg = root.toStringArray(Plasmoid.configuration.launchers);
        var cleanedCfg = root.sanitizeLauncherArray(currentCfg);
        if (cleanedCfg.length !== currentCfg.length) {
            root.syncingLaunchers = true;
            Plasmoid.configuration.launchers = cleanedCfg;
            root.syncingLaunchers = false;
        }
        coherenceSyncTimer.restart();
    }

    Component.onDestruction: {
        root.destroying = true;
    }

    function hideActivePreview() {
        if (root.activeToolTipArea) {
            try {
                root.activeToolTipArea.hideImmediately();
            } catch (e) {}
        }
    }

    function updatePreviewForTask(rowIdx, itemRef) {
        if (!itemRef || !itemRef.effectiveIsRunning) {
            root.previewEntries = [];
            root.previewAppName = "";
            return;
        }

        root.activeToolTipArea = itemRef;
        root.previewAppName = itemRef.appTitleProp || "Application";

        var isCoherenceWin = Boolean(itemRef.isPinnedWinApp || itemRef.isCoherenceRawTile);
        var isWineWin = !isCoherenceWin && root.isWineNativeTask(itemRef.resolvedLauncherUrl, itemRef.appIdProp);
        var winKind = isCoherenceWin ? "coherence" : (isWineWin ? "wine" : "");

        // Unified preview for pinned Windows apps merged with live Coherence windows, or filtered unmatched Coherence windows
        if (itemRef.effectiveCoherenceWindows && itemRef.effectiveCoherenceWindows.length > 0) {
            var vEntries = [];
            for (var vi = 0; vi < itemRef.effectiveCoherenceWindows.length; ++vi) {
                var vw = itemRef.effectiveCoherenceWindows[vi];
                vEntries.push({
                    row: vw.row,
                    childRow: vw.childRow,
                    title: vw.title,
                    iconSource: vw.iconSource || itemRef.effectiveIconSource,
                    uuid: vw.uuid,
                    isActive: vw.isActive,
                    isMinimized: vw.isMinimized,
                    winKind: "coherence"
                });
            }
            root.previewEntries = vEntries;
            return;
        }

        var entries = [];
        var parentWinIds = itemRef.winIdListProp || [];

        if (itemRef.isGroupProp && itemRef.childCountProp > 0) {
            for (var c = 0; c < itemRef.childCountProp; ++c) {
                var cIdx = tasksModel.makeModelIndex(rowIdx, c);
                var cTitle = String(tasksModel.data(cIdx, Qt.DisplayRole) || (root.previewAppName + " #" + (c + 1)));
                var cIcon = tasksModel.data(cIdx, Qt.DecorationRole) || itemRef.appIconProp;
                var cWinIds = null;
                try {
                    cWinIds = tasksModel.data(cIdx, TaskManager.AbstractTasksModel.WinIdList);
                } catch (e) {}
                var cUuid = "";
                if (cWinIds && cWinIds.length > 0) {
                    cUuid = String(cWinIds[0]);
                } else if (parentWinIds && c < parentWinIds.length) {
                    cUuid = String(parentWinIds[c]);
                }
                var cActive = false;
                var cMin = false;
                try {
                    cActive = Boolean(tasksModel.data(cIdx, TaskManager.AbstractTasksModel.IsActive));
                    cMin = Boolean(tasksModel.data(cIdx, TaskManager.AbstractTasksModel.IsMinimized));
                } catch (e2) {}

                entries.push({
                    row: rowIdx,
                    childRow: c,
                    title: cTitle,
                    iconSource: cIcon,
                    uuid: cUuid,
                    isActive: cActive,
                    isMinimized: cMin,
                    winKind: winKind
                });
            }
        } else {
            var singleUuid = (parentWinIds && parentWinIds.length > 0) ? String(parentWinIds[0]) : "";
            var singleTitle = itemRef.displayTitleProp || itemRef.appTitleProp || "Application";
            entries.push({
                row: rowIdx,
                childRow: -1,
                title: singleTitle,
                iconSource: itemRef.appIconProp,
                uuid: singleUuid,
                isActive: itemRef.isActiveProp,
                isMinimized: itemRef.isMinimizedProp,
                winKind: winKind
            });
        }

        root.previewEntries = entries;
    }

    function activatePreviewEntry(entry) {
        if (!entry) return;
        var idx = entry.childRow >= 0
            ? tasksModel.makeModelIndex(entry.row, entry.childRow)
            : tasksModel.makeModelIndex(entry.row);
        tasksModel.requestActivate(idx);
        root.hideActivePreview();
    }

    function closePreviewEntry(entryIndex) {
        if (entryIndex < 0 || entryIndex >= root.previewEntries.length) return;
        var entry = root.previewEntries[entryIndex];
        var idx = entry.childRow >= 0
            ? tasksModel.makeModelIndex(entry.row, entry.childRow)
            : tasksModel.makeModelIndex(entry.row);
        tasksModel.requestClose(idx);

        var remaining = [];
        for (var i = 0; i < root.previewEntries.length; ++i) {
            if (i !== entryIndex) {
                var src = root.previewEntries[i];
                remaining.push({
                    row: src.row,
                    childRow: (entry.childRow >= 0 && src.childRow > entry.childRow) ? (src.childRow - 1) : src.childRow,
                    title: src.title,
                    iconSource: src.iconSource,
                    uuid: src.uuid,
                    isActive: src.isActive,
                    isMinimized: src.isMinimized
                });
            }
        }
        root.previewEntries = remaining;
        if (remaining.length === 0) {
            root.hideActivePreview();
        }
    }

    // Shared interactive live window preview host used by PlasmaCore.ToolTipArea.mainItem
    Item {
        id: toolTipPreviewHost
        visible: false

        readonly property int cardWidth: 232
        readonly property int cardHeight: 168
        readonly property int maxVisibleWidth: 960

        implicitWidth: Math.min(maxVisibleWidth, Math.max(cardWidth + 12, previewRow.implicitWidth + 12))
        implicitHeight: previewRow.implicitHeight + 12
        width: implicitWidth
        height: implicitHeight

        Flickable {
            id: previewFlick
            anchors.fill: parent
            anchors.margins: 6
            clip: true
            contentWidth: previewRow.implicitWidth
            contentHeight: previewRow.implicitHeight
            interactive: contentWidth > width
            boundsBehavior: Flickable.StopAtBounds

            Row {
                id: previewRow
                spacing: 8

                Repeater {
                    model: root.previewEntries

                    delegate: Rectangle {
                        id: previewCard
                        width: toolTipPreviewHost.cardWidth
                        height: toolTipPreviewHost.cardHeight
                        radius: 10
                        color: cardHover.hovered ? root.previewCardHoverBg : root.previewCardBg
                        border.width: modelData.isActive ? 2 : 1
                        border.color: modelData.isActive
                            ? root.activeBorderColor
                            : (cardHover.hovered ? root.runningBorderColor : root.previewCardBorder)

                        Behavior on color { ColorAnimation { duration: 110 } }
                        Behavior on border.color { ColorAnimation { duration: 110 } }

                        HoverHandler {
                            id: cardHover
                        }

                        MouseArea {
                            anchors.fill: parent
                            acceptedButtons: Qt.LeftButton | Qt.MiddleButton
                            cursorShape: Qt.PointingHandCursor
                            onClicked: function(mouse) {
                                if (mouse.button === Qt.MiddleButton) {
                                    root.closePreviewEntry(index);
                                } else {
                                    root.activatePreviewEntry(modelData);
                                }
                            }
                        }

                        ColumnLayout {
                            anchors.fill: parent
                            anchors.margins: 8
                            spacing: 6

                            // Card Header: App icon + Window title + Close (×) button
                            RowLayout {
                                Layout.fillWidth: true
                                Layout.preferredHeight: 24
                                spacing: 6

                                Kirigami.Icon {
                                    source: modelData.iconSource || "application-x-executable"
                                    Layout.preferredWidth: 16
                                    Layout.preferredHeight: 16
                                }

                                QQC2.Label {
                                    text: modelData.title || root.previewAppName
                                    color: root.menuTextPrimary
                                    font.pixelSize: root.baseFontPx
                                    font.weight: modelData.isActive ? Font.DemiBold : Font.Medium
                                    elide: Text.ElideRight
                                    Layout.fillWidth: true
                                }

                                // Interactive Close (×) Button
                                Rectangle {
                                    id: closeBtn
                                    Layout.preferredWidth: 22
                                    Layout.preferredHeight: 22
                                    radius: 6
                                    color: closeMouse.containsMouse ? "#EF4444" : root.closeBtnIdleBg
                                    Behavior on color { ColorAnimation { duration: 100 } }

                                    QQC2.Label {
                                        anchors.centerIn: parent
                                        text: "✕"
                                        font.pixelSize: root.smallFontPx
                                        font.weight: Font.Bold
                                        color: closeMouse.containsMouse ? "#FFFFFF" : root.menuTextPrimary
                                    }

                                    MouseArea {
                                        id: closeMouse
                                        anchors.fill: parent
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: function(mouse) {
                                            mouse.accepted = true;
                                            root.closePreviewEntry(index);
                                        }
                                    }
                                }
                            }

                            // Live PipeWire Window Preview Viewport (with icon fallback)
                            Rectangle {
                                id: thumbViewport
                                Layout.fillWidth: true
                                Layout.fillHeight: true
                                radius: 7
                                clip: true
                                color: root.previewThumbBg
                                border.width: 1
                                border.color: root.previewCardBorder

                                Loader {
                                    id: pwLoader
                                    anchors.fill: parent
                                    anchors.margins: 1
                                    active: toolTipPreviewHost.visible
                                        && Boolean(modelData.uuid)
                                        && String(modelData.uuid).indexOf("-") !== -1
                                    source: "PipeWirePreview.qml"
                                    onLoaded: {
                                        if (item) {
                                            item.windowUuid = Qt.binding(function() { return String(modelData.uuid || ""); });
                                            item.streamActive = Qt.binding(function() { return toolTipPreviewHost.visible; });
                                        }
                                    }
                                }

                                // Fallback when window is minimized or stream is initializing / X11
                                Column {
                                    anchors.centerIn: parent
                                    spacing: 6
                                    visible: !pwLoader.item || !pwLoader.item.hasFrame

                                    Kirigami.Icon {
                                        anchors.horizontalCenter: parent.horizontalCenter
                                        width: 44
                                        height: 44
                                        source: modelData.iconSource || "application-x-executable"
                                        opacity: modelData.isMinimized ? 0.72 : 0.95
                                    }

                                    QQC2.Label {
                                        anchors.horizontalCenter: parent.horizontalCenter
                                        text: modelData.isMinimized ? "Minimized" : (modelData.isActive ? "Active Window" : "Background Window")
                                        color: root.menuTextSecondary
                                        font.pixelSize: root.microFontPx
                                        font.weight: Font.Medium
                                    }
                                }

                                // Subtle status pill in bottom-left corner of live preview
                                Rectangle {
                                    visible: modelData.isActive || modelData.isMinimized
                                    anchors.left: parent.left
                                    anchors.bottom: parent.bottom
                                    anchors.margins: 5
                                    height: 16
                                    width: statusBadgeLabel.implicitWidth + 10
                                    radius: 4
                                    color: modelData.isActive
                                        ? Qt.rgba(root.themeAccentColor.r, root.themeAccentColor.g, root.themeAccentColor.b, 0.88)
                                        : Qt.rgba(0.85, 0.47, 0.02, 0.85)

                                    QQC2.Label {
                                        id: statusBadgeLabel
                                        anchors.centerIn: parent
                                        text: modelData.isActive ? "Active" : "Minimized"
                                        color: "#FFFFFF"
                                        font.pixelSize: root.badgeFontPx
                                        font.weight: Font.DemiBold
                                    }
                                }
                            }
                        }

                        // Subtle Windows-app indicator bar (Coherence VM / native Wine)
                        Rectangle {
                            visible: Boolean(modelData.winKind)
                            anchors.left: parent.left
                            anchors.right: parent.right
                            anchors.bottom: parent.bottom
                            anchors.leftMargin: 12
                            anchors.rightMargin: 12
                            anchors.bottomMargin: 2
                            height: 2
                            radius: 1
                            color: modelData.winKind === "coherence"
                                ? root.themeAccentColor
                                : root.dotRunningColor
                            opacity: modelData.isActive ? 0.95 : 0.72
                        }
                    }
                }
            }
        }
    }

    PlasmaCore.Dialog {
        id: taskPopupDialog
        visible: false
        type: PlasmaCore.Dialog.PopupMenu
        hideOnWindowDeactivate: true
        location: Plasmoid.location
        backgroundHints: PlasmaCore.Dialog.StandardBackground
        floating: 6

        mainItem: Item {
            id: menuRootItem
            focus: true
            width: 248
            height: menuCol.implicitHeight + 12
            implicitWidth: 248
            implicitHeight: menuCol.implicitHeight + 12

            Keys.onEscapePressed: taskPopupDialog.visible = false

            ColumnLayout {
                id: menuCol
                anchors.left: parent.left
                anchors.right: parent.right
                anchors.top: parent.top
                anchors.margins: 6
                spacing: 2

                Repeater {
                    model: root.menuEntries

                    delegate: Item {
                        Layout.fillWidth: true
                        Layout.preferredHeight: modelData.isSep ? 9 : (modelData.isHeader ? 26 : 32)

                        Rectangle {
                            visible: Boolean(modelData.isSep)
                            anchors.verticalCenter: parent.verticalCenter
                            anchors.left: parent.left
                            anchors.right: parent.right
                            anchors.leftMargin: 6
                            anchors.rightMargin: 6
                            height: 1
                            color: root.menuSepColor
                        }

                        QQC2.Label {
                            visible: Boolean(modelData.isHeader)
                            anchors.fill: parent
                            anchors.leftMargin: 10
                            anchors.rightMargin: 10
                            verticalAlignment: Text.AlignVCenter
                            text: modelData.label || ""
                            color: root.menuTextSecondary
                            font.pixelSize: root.smallFontPx
                            font.weight: Font.DemiBold
                            elide: Text.ElideRight
                        }

                        Rectangle {
                            visible: !modelData.isSep && !modelData.isHeader
                            anchors.fill: parent
                            radius: 6
                            color: itemMouse.containsMouse ? root.menuHoverBg : "transparent"

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 10
                                anchors.rightMargin: 10
                                spacing: 10

                                Kirigami.Icon {
                                    visible: Boolean(modelData.iconSource)
                                    source: modelData.iconSource || ""
                                    Layout.preferredWidth: 16
                                    Layout.preferredHeight: 16
                                }

                                QQC2.Label {
                                    text: modelData.label || ""
                                    color: root.menuTextPrimary
                                    font.pixelSize: root.baseFontPx
                                    elide: Text.ElideRight
                                    Layout.fillWidth: true
                                }
                            }

                            MouseArea {
                                id: itemMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.executeMenuEntry(index)
                            }
                        }
                    }
                }
            }
        }
    }

    function executeMenuEntry(entryIndex) {
        if (entryIndex < 0 || entryIndex >= root.menuEntries.length) return;
        var entry = root.menuEntries[entryIndex];
        var rowIdx = root.menuTargetRow;
        var lUrl = root.menuLauncherUrl;
        taskPopupDialog.visible = false;

        if (!entry || entry.isSep || entry.isHeader) return;

        if (entry.op === "activateChild") {
            tasksModel.requestActivate(tasksModel.makeModelIndex(rowIdx, entry.childRow));
        } else if (entry.op === "activateVirtual") {
            var vIdx = (entry.targetChildRow >= 0)
                ? tasksModel.makeModelIndex(entry.targetRow, entry.targetChildRow)
                : tasksModel.makeModelIndex(entry.targetRow);
            tasksModel.requestActivate(vIdx);
        } else if (entry.op === "open" || entry.op === "newInstancePinned") {
            if (root.isPinnedWinAppUrl(lUrl) && root.menuAppTitle) {
                root.lastClickedPinnedWinApp = {
                    name: root.menuAppTitle,
                    nameLower: root.menuAppTitle.trim().toLowerCase(),
                    ts: Date.now()
                };
            }
            tasksModel.requestActivate(tasksModel.makeModelIndex(rowIdx));
        } else if (entry.op === "newInstance") {
            tasksModel.requestNewInstance(tasksModel.makeModelIndex(rowIdx));
        } else if (entry.op === "pin") {
            if (root.isWindowsCoherenceTask(lUrl, root.menuAppTitle, root.menuAppId)) {
                var vWins = root.menuVirtualWindows || [];
                var pinTitle = (vWins.length > 0 && vWins[0].title) ? vWins[0].title : (root.menuDisplayTitle || root.menuAppTitle || "");
                var pinChildren = [];
                var bindIds = [];
                for (var pv = 0; pv < vWins.length; ++pv) {
                    if (vWins[pv].title) pinChildren.push(vWins[pv].title);
                    if (vWins[pv].uuid) bindIds.push(vWins[pv].uuid);
                }
                root.pendingPinBindUuids = bindIds;
                var payloadObj = {
                    title: pinTitle,
                    children: pinChildren.length > 0 ? pinChildren : (root.menuChildTitles || [])
                };
                mbHelperSource.run(root.mbHelperCmd + "pin-running-dock " + root.utf8ToBase64(JSON.stringify(payloadObj)));
            } else if (lUrl) {
                tasksModel.requestAddLauncher(lUrl);
                Qt.callLater(root.commitTaskOrder);
            }
        } else if (entry.op === "unpin") {
            if (lUrl) {
                tasksModel.requestRemoveLauncher(lUrl);
                Qt.callLater(root.commitTaskOrder);
            }
        } else if (entry.op === "moveLeft") {
            if (rowIdx > 0) {
                tasksModel.move(rowIdx, rowIdx - 1);
                root.commitTaskOrder();
            }
        } else if (entry.op === "moveRight") {
            if (rowIdx < tasksModel.count - 1) {
                tasksModel.move(rowIdx, rowIdx + 1);
                root.commitTaskOrder();
            }
        } else if (entry.op === "minimize") {
            tasksModel.requestToggleMinimized(tasksModel.makeModelIndex(rowIdx));
        } else if (entry.op === "minimizeVirtual") {
            if (root.menuVirtualWindows && root.menuVirtualWindows.length > 0) {
                tasksModel.requestToggleMinimized(root.makeCoherenceModelIndex(root.menuVirtualWindows[0]));
            }
        } else if (entry.op === "close") {
            tasksModel.requestClose(tasksModel.makeModelIndex(rowIdx));
        } else if (entry.op === "closeVirtual") {
            var toClose = root.menuVirtualWindows || [];
            for (var cl = toClose.length - 1; cl >= 0; --cl) {
                tasksModel.requestClose(root.makeCoherenceModelIndex(toClose[cl]));
            }
        } else if (entry.op === "configure") {
            var act = Plasmoid.internalAction("configure");
            if (act) act.trigger();
        }
    }

    function openMenuForTask(rowIdx, itemRef) {
        root.hideActivePreview();

        if (taskPopupDialog.visible && root.menuTargetRow === rowIdx && taskPopupDialog.visualParent === itemRef) {
            taskPopupDialog.visible = false;
            return;
        }
        taskPopupDialog.visible = false;

        root.menuTargetRow = rowIdx;
        root.menuLauncherUrl = itemRef.resolvedLauncherUrl;
        root.menuAppTitle = itemRef.appTitleProp || "";
        root.menuAppId = itemRef.appIdProp || "";
        root.menuDisplayTitle = itemRef.displayTitleProp || itemRef.appTitleProp || "";
        root.menuVirtualWindows = itemRef.effectiveCoherenceWindows || [];
        var childTitles = [];
        var rawChildren = itemRef.groupChildrenList || [];
        for (var ci = 0; ci < rawChildren.length; ++ci) {
            if (rawChildren[ci] && rawChildren[ci].title) {
                childTitles.push(String(rawChildren[ci].title));
            }
        }
        root.menuChildTitles = childTitles;

        var vWins = root.menuVirtualWindows;
        var hasVirtualWins = vWins.length > 0;
        var isPinnedWin = itemRef.isPinnedWinApp;
        var isCoherenceWin = itemRef.isCoherenceRawTile;

        var appTitle = (isCoherenceWin && hasVirtualWins && vWins[0].title)
            ? vWins[0].title
            : (itemRef.appTitleProp || String(tasksModel.data(tasksModel.makeModelIndex(rowIdx), Qt.DisplayRole) || "Application"));
        var entries = [{ isHeader: true, isSep: false, label: appTitle }];

        if (hasVirtualWins && (vWins.length > 1 || isCoherenceWin)) {
            for (var vc = 0; vc < vWins.length; ++vc) {
                entries.push({
                    isHeader: false,
                    isSep: false,
                    label: vWins[vc].title || appTitle,
                    iconSource: vWins[vc].iconSource || itemRef.effectiveIconSource,
                    op: "activateVirtual",
                    targetRow: vWins[vc].row,
                    targetChildRow: vWins[vc].childRow
                });
            }
            entries.push({ isSep: true, isHeader: false });
        } else {
            var children = itemRef.groupChildrenList || [];
            if (children.length > 0) {
                for (var c = 0; c < children.length; ++c) {
                    entries.push({
                        isHeader: false,
                        isSep: false,
                        label: children[c].title,
                        iconSource: itemRef.appIconProp,
                        op: "activateChild",
                        childRow: children[c].childRow
                    });
                }
                entries.push({ isSep: true, isHeader: false });
            }
        }

        var isWin = hasVirtualWins || itemRef.isWindowProp || itemRef.isGroupProp;
        var isGrp = hasVirtualWins ? (vWins.length > 1) : itemRef.isGroupProp;
        var isMin = itemRef.effectiveIsMinimized;
        var canNew = itemRef.canNewInstanceProp;
        var hasPin = isCoherenceWin ? false : itemRef.hasLauncherProp;
        var hasUrl = Boolean(itemRef.resolvedLauncherUrl) && String(itemRef.resolvedLauncherUrl).length > 0;

        if (isPinnedWin) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: hasVirtualWins ? "New Window" : "Open",
                iconSource: hasVirtualWins ? "window-new" : "system-run",
                op: "newInstancePinned"
            });
        } else if ((canNew && !isCoherenceWin) || !isWin) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: isWin ? "New Window" : "Open",
                iconSource: isWin ? "window-new" : "system-run",
                op: isWin ? "newInstance" : "open"
            });
        }

        if (hasUrl || isCoherenceWin) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: hasPin ? "Unpin from Dock" : "Pin to Dock",
                iconSource: hasPin ? "window-unpin" : "pin",
                op: hasPin ? "unpin" : "pin"
            });
        }

        if (rowIdx > 0) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: root.isVertical ? "Move Up" : "Move Left",
                iconSource: root.isVertical ? "arrow-up" : "arrow-left",
                op: "moveLeft"
            });
        }

        if (rowIdx < tasksModel.count - 1) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: root.isVertical ? "Move Down" : "Move Right",
                iconSource: root.isVertical ? "arrow-down" : "arrow-right",
                op: "moveRight"
            });
        }

        if (isWin) {
            entries.push({ isSep: true, isHeader: false });
            if (!isGrp) {
                entries.push({
                    isHeader: false,
                    isSep: false,
                    label: isMin ? "Restore" : "Minimize",
                    iconSource: "window-minimize",
                    op: hasVirtualWins ? "minimizeVirtual" : "minimize"
                });
            }
            entries.push({
                isHeader: false,
                isSep: false,
                label: isGrp ? "Close All Windows" : "Close",
                iconSource: "window-close",
                op: hasVirtualWins ? "closeVirtual" : "close"
            });
        }

        entries.push({ isSep: true, isHeader: false });
        entries.push({
            isHeader: false,
            isSep: false,
            label: "Icon Size & Settings…",
            iconSource: "configure",
            op: "configure"
        });

        root.menuEntries = entries;
        taskPopupDialog.visualParent = itemRef;
        taskPopupDialog.visible = true;
        menuRootItem.forceActiveFocus();
    }

    // Drop external .desktop files onto the dock to pin them
    DropArea {
        anchors.fill: parent
        onDropped: function(drop) {
            if (drop.hasUrls) {
                for (var i = 0; i < drop.urls.length; ++i) {
                    var u = String(drop.urls[i]);
                    if (u.indexOf(".desktop") !== -1) {
                        tasksModel.requestAddLauncher(drop.urls[i]);
                    }
                }
                Qt.callLater(root.commitTaskOrder);
                drop.acceptProposedAction();
            }
        }
    }

    GridLayout {
        id: taskGrid
        anchors.centerIn: parent
        flow: root.isVertical ? GridLayout.TopToBottom : GridLayout.LeftToRight
        rowSpacing: root.iconSpacing
        columnSpacing: root.iconSpacing

        Repeater {
            id: taskRepeater
            model: tasksModel

            delegate: PlasmaCore.ToolTipArea {
                id: taskTile

                readonly property int taskIndex: index
                readonly property string appIdProp: String(model.AppId || "")
                readonly property string appTitleProp: String(model.AppName || model.display || "Application")
                readonly property string displayTitleProp: String(model.display || model.AppName || "Application")
                readonly property var appIconProp: model.decoration || "application-x-executable"
                readonly property var resolvedLauncherUrl: model.LauncherUrlWithoutIcon || model.LauncherUrl || ""
                readonly property bool hasLauncherProp: Boolean(model.HasLauncher || model.IsLauncher)
                readonly property bool isWindowProp: Boolean(model.IsWindow)
                readonly property bool isGroupProp: Boolean(model.IsGroupParent)
                readonly property int childCountProp: Number(model.ChildCount || 0)
                readonly property var winIdListProp: model.WinIdList || []
                readonly property int winIdCountProp: (winIdListProp && winIdListProp.length !== undefined) ? Number(winIdListProp.length) : 0
                readonly property int openWindowCountProp: Math.max(childCountProp, winIdCountProp)
                readonly property bool isStartupProp: Boolean(model.IsStartup)
                readonly property bool isActiveProp: Boolean(model.IsActive)
                readonly property bool isMinimizedProp: Boolean(model.IsMinimized)
                readonly property bool isAttentionProp: Boolean(model.IsDemandingAttention)
                readonly property bool isRunningProp: isWindowProp || isGroupProp || openWindowCountProp > 0 || isStartupProp || isActiveProp || isMinimizedProp || (model.IsLauncher === false)
                readonly property bool canNewInstanceProp: Boolean(model.CanLaunchNewInstance)

                // Merged Coherence Windows app state (one icon per pinned Windows app!)
                readonly property bool isPinnedWinApp: root.isPinnedWinAppUrl(resolvedLauncherUrl)
                readonly property bool isCoherenceRawTile: !isPinnedWinApp && root.isWindowsCoherenceTask(resolvedLauncherUrl, appTitleProp, appIdProp)
                readonly property var matchedCoherenceList: {
                    var _v = root.coherenceVersion;
                    return (isPinnedWinApp && root.coherenceByPinnedRow && root.coherenceByPinnedRow[taskIndex])
                        ? root.coherenceByPinnedRow[taskIndex]
                        : [];
                }
                readonly property var unmatchedCoherenceList: {
                    var _v = root.coherenceVersion;
                    return (isCoherenceRawTile && root.coherenceUnmatchedByRow && root.coherenceUnmatchedByRow[taskIndex])
                        ? root.coherenceUnmatchedByRow[taskIndex]
                        : [];
                }
                readonly property var effectiveCoherenceWindows: isPinnedWinApp ? matchedCoherenceList : (isCoherenceRawTile ? unmatchedCoherenceList : [])
                readonly property bool isSuppressedCoherenceTile: {
                    var _v = root.coherenceVersion;
                    return Boolean(isCoherenceRawTile && root.coherenceSuppressedRows && root.coherenceSuppressedRows[taskIndex]);
                }
                readonly property bool effectiveIsRunning: isPinnedWinApp ? (isRunningProp || matchedCoherenceList.length > 0) : isRunningProp
                readonly property bool effectiveIsActive: {
                    if (effectiveCoherenceWindows.length > 0) {
                        for (var a = 0; a < effectiveCoherenceWindows.length; ++a) {
                            if (effectiveCoherenceWindows[a].isActive) return true;
                        }
                        return false;
                    }
                    return isActiveProp;
                }
                readonly property bool effectiveIsMinimized: {
                    if (effectiveCoherenceWindows.length > 0) {
                        for (var m = 0; m < effectiveCoherenceWindows.length; ++m) {
                            if (!effectiveCoherenceWindows[m].isMinimized) return false;
                        }
                        return true;
                    }
                    return isMinimizedProp;
                }
                readonly property bool effectiveIsAttention: {
                    if (effectiveCoherenceWindows.length > 0) {
                        for (var at = 0; at < effectiveCoherenceWindows.length; ++at) {
                            if (effectiveCoherenceWindows[at].isAttention) return true;
                        }
                        return false;
                    }
                    return isAttentionProp;
                }
                readonly property int effectiveOpenCount: effectiveCoherenceWindows.length > 0 ? effectiveCoherenceWindows.length : openWindowCountProp
                readonly property var effectiveIconSource: (isCoherenceRawTile && unmatchedCoherenceList.length > 0 && unmatchedCoherenceList[0].iconSource)
                    ? unmatchedCoherenceList[0].iconSource
                    : appIconProp

                visible: !isSuppressedCoherenceTile

                readonly property var groupChildrenList: {
                    if (!isGroupProp || childCountProp <= 0) return [];
                    var list = [];
                    for (var c = 0; c < childCountProp; ++c) {
                        var cIdx = tasksModel.makeModelIndex(index, c);
                        var t = String(tasksModel.data(cIdx, Qt.DisplayRole) || "Window " + (c + 1));
                        list.push({
                            childRow: c,
                            title: t
                        });
                    }
                    return list;
                }

                readonly property bool isBeingDragged: root.isDraggingTask && root.dragSourceIndex === taskIndex
                readonly property real dragAxisShift: {
                    if (!root.isDraggingTask || root.dragSourceIndex < 0 || root.dragTargetIndex < 0) return 0;
                    if (taskIndex === root.dragSourceIndex) return root.dragPointerOffset;
                    var stride = (root.isVertical ? root.tileHeight : root.tileWidth) + root.iconSpacing;
                    if (root.dragSourceIndex < root.dragTargetIndex) {
                        if (taskIndex > root.dragSourceIndex && taskIndex <= root.dragTargetIndex) {
                            return -stride;
                        }
                    } else if (root.dragSourceIndex > root.dragTargetIndex) {
                        if (taskIndex >= root.dragTargetIndex && taskIndex < root.dragSourceIndex) {
                            return stride;
                        }
                    }
                    return 0;
                }

                z: isBeingDragged ? 100 : 0

                // ToolTipArea wraps the entire task tile so hover reaches live previews cleanly
                location: Plasmoid.location
                interactive: taskTile.effectiveIsRunning
                mainItem: taskTile.effectiveIsRunning ? toolTipPreviewHost : null
                mainText: taskTile.effectiveIsRunning ? "" : taskTile.appTitleProp
                subText: ""
                icon: taskTile.effectiveIsRunning ? "" : taskTile.effectiveIconSource
                active: visible && !taskPopupDialog.visible && !root.isDraggingTask

                onContainsMouseChanged: {
                    if (containsMouse && taskTile.effectiveIsRunning && !taskPopupDialog.visible && !root.isDraggingTask) {
                        root.updatePreviewForTask(taskTile.taskIndex, taskTile);
                    }
                }

                Layout.preferredWidth: visible ? root.tileWidth : 0
                Layout.preferredHeight: visible ? root.tileHeight : 0
                implicitWidth: visible ? root.tileWidth : 0
                implicitHeight: visible ? root.tileHeight : 0

                function publishGeometry() {
                    if (!visible) return;
                    if (!isWindowProp && !isGroupProp && matchedCoherenceList.length === 0) return;
                    try {
                        var win = taskTile.Window.window;
                        if (!win) return;
                        var pt = taskTile.mapToItem(null, 0, 0);
                        var rect = Qt.rect(Math.round(win.x + pt.x), Math.round(win.y + pt.y), Math.round(width), Math.round(height));
                        if (matchedCoherenceList.length > 0) {
                            for (var gi = 0; gi < matchedCoherenceList.length; ++gi) {
                                tasksModel.requestPublishDelegateGeometry(root.makeCoherenceModelIndex(matchedCoherenceList[gi]), rect, taskTile);
                            }
                        } else {
                            tasksModel.requestPublishDelegateGeometry(tasksModel.makeModelIndex(index), rect, taskTile);
                        }
                    } catch (e) {}
                }

                Component.onCompleted: publishGeometry()
                onXChanged: publishGeometry()
                onYChanged: publishGeometry()
                onWidthChanged: publishGeometry()
                onHeightChanged: publishGeometry()
                onMatchedCoherenceListChanged: publishGeometry()

                // Visual layer translates independently of taskTile/tileMouse so pointer tracking stays linear & flicker-free
                Item {
                    id: tileVisual
                    anchors.fill: parent

                    transform: Translate {
                        x: root.isVertical ? 0 : taskTile.dragAxisShift
                        y: root.isVertical ? taskTile.dragAxisShift : 0

                        Behavior on x {
                            enabled: !root.isVertical && root.isDraggingTask && !taskTile.isBeingDragged
                            NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
                        }
                        Behavior on y {
                            enabled: root.isVertical && root.isDraggingTask && !taskTile.isBeingDragged
                            NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
                        }
                    }

                    Rectangle {
                        id: tilePill
                        anchors.fill: parent
                        radius: Math.max(8, Math.round(Math.min(root.tileWidth, root.tileHeight) * 0.22))
                        color: taskTile.isBeingDragged
                            ? root.activePillBg
                            : ((tileMouse.containsMouse && !root.isDraggingTask) ? root.hoverPillBg : "transparent")
                        border.width: taskTile.isBeingDragged ? 1 : 0
                        border.color: taskTile.isBeingDragged ? root.activeBorderColor : "transparent"
                        Behavior on color { ColorAnimation { duration: 120 } }
                    }

                    Kirigami.Icon {
                        id: appIcon
                        anchors.centerIn: parent
                        anchors.verticalCenterOffset: -2
                        width: root.renderedIconSize
                        height: root.renderedIconSize
                        source: taskTile.effectiveIconSource
                        opacity: taskTile.isBeingDragged ? 0.94 : (taskTile.effectiveIsMinimized ? 0.80 : 1.0)
                        scale: taskTile.isBeingDragged
                            ? Math.max(1.08, root.hoverScale)
                            : (tileMouse.pressed
                                ? 0.92
                                : ((tileMouse.containsMouse && !root.isDraggingTask) ? root.hoverScale : 1.0))

                        Behavior on scale {
                            NumberAnimation { duration: 130; easing.type: Easing.OutCubic }
                        }
                        Behavior on opacity {
                            NumberAnimation { duration: 130 }
                        }
                    }

                    // Clean indicator line underneath open apps (focused, background, minimized, attention)
                    Row {
                        z: 10
                        anchors.horizontalCenter: parent.horizontalCenter
                        anchors.bottom: parent.bottom
                        anchors.bottomMargin: 0
                        spacing: 3
                        visible: taskTile.effectiveIsRunning || taskTile.effectiveIsAttention

                        Rectangle {
                            width: taskTile.effectiveIsActive ? 22 : (taskTile.effectiveIsAttention ? 18 : (taskTile.effectiveIsMinimized ? 10 : 14))
                            height: 3
                            radius: 2
                            color: taskTile.effectiveIsAttention
                                ? root.dotAttentionColor
                                : (taskTile.effectiveIsActive
                                    ? root.dotActiveColor
                                    : (taskTile.effectiveIsMinimized ? root.dotMinimizedColor : root.dotRunningColor))
                            Behavior on width { NumberAnimation { duration: 140; easing.type: Easing.OutCubic } }
                            Behavior on color { ColorAnimation { duration: 140 } }
                        }

                        Rectangle {
                            visible: taskTile.effectiveOpenCount > 1
                            width: 4
                            height: 3
                            radius: 2
                            color: taskTile.effectiveIsActive ? root.dotActiveColor : root.dotRunningColor
                        }
                    }
                }

                MouseArea {
                    id: tileMouse
                    anchors.fill: parent
                    hoverEnabled: true
                    acceptedButtons: Qt.LeftButton | Qt.MiddleButton | Qt.RightButton
                    cursorShape: taskTile.isBeingDragged ? Qt.ClosedHandCursor : Qt.PointingHandCursor
                    preventStealing: leftPressed

                    property bool leftPressed: false
                    property bool dragTriggered: false
                    property bool suppressNextClick: false
                    property real pressAxisPos: 0
                    property real dragStartCenterAxis: 0

                    onEntered: {
                        if (taskTile.effectiveIsRunning && !taskPopupDialog.visible && !root.isDraggingTask) {
                            root.updatePreviewForTask(taskTile.taskIndex, taskTile);
                        }
                    }

                    onPressed: function(mouse) {
                        taskTile.hideImmediately();
                        if (mouse.button === Qt.LeftButton) {
                            leftPressed = true;
                            dragTriggered = false;
                            suppressNextClick = false;
                            var p = tileMouse.mapToItem(taskGrid, mouse.x, mouse.y);
                            pressAxisPos = root.isVertical ? p.y : p.x;
                            dragStartCenterAxis = root.isVertical
                                ? (taskTile.y + taskTile.height / 2)
                                : (taskTile.x + taskTile.width / 2);
                        }
                    }

                    onPositionChanged: function(mouse) {
                        if (!leftPressed || !(mouse.buttons & Qt.LeftButton)) return;
                        var p = tileMouse.mapToItem(taskGrid, mouse.x, mouse.y);
                        var currentAxis = root.isVertical ? p.y : p.x;
                        var delta = currentAxis - pressAxisPos;

                        if (!dragTriggered) {
                            if (Math.abs(delta) < 8) return;
                            dragTriggered = true;
                            root.hideActivePreview();
                            taskPopupDialog.visible = false;
                            root.dragSourceIndex = taskTile.taskIndex;
                            root.dragTargetIndex = taskTile.taskIndex;
                            root.isDraggingTask = true;
                        }

                        var stride = Math.max(1, (root.isVertical ? root.tileHeight : root.tileWidth) + root.iconSpacing);
                        var minOff = -root.dragSourceIndex * stride;
                        var maxOff = (Math.max(0, tasksModel.count - 1) - root.dragSourceIndex) * stride;
                        root.dragPointerOffset = Math.max(minOff - stride * 0.25, Math.min(maxOff + stride * 0.25, delta));

                        var draggedCenter = dragStartCenterAxis + root.dragPointerOffset;
                        var rawTarget = Math.floor(draggedCenter / stride);
                        root.dragTargetIndex = Math.max(0, Math.min(Math.max(0, tasksModel.count - 1), rawTarget));
                    }

                    onReleased: function(mouse) {
                        if (!leftPressed) return;
                        var wasDrag = dragTriggered;
                        var fromIdx = root.dragSourceIndex;
                        var toIdx = root.dragTargetIndex;

                        leftPressed = false;
                        dragTriggered = false;

                        if (wasDrag) {
                            suppressNextClick = true;
                            root.isDraggingTask = false;
                            root.dragSourceIndex = -1;
                            root.dragTargetIndex = -1;
                            root.dragPointerOffset = 0;

                            if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx && fromIdx < tasksModel.count && toIdx < tasksModel.count) {
                                tasksModel.move(fromIdx, toIdx);
                                root.commitTaskOrder();
                            }
                        }
                    }

                    onCanceled: {
                        leftPressed = false;
                        dragTriggered = false;
                        suppressNextClick = false;
                        root.isDraggingTask = false;
                        root.dragSourceIndex = -1;
                        root.dragTargetIndex = -1;
                        root.dragPointerOffset = 0;
                    }

                    onClicked: function(mouse) {
                        if (suppressNextClick) {
                            suppressNextClick = false;
                            return;
                        }
                        taskTile.hideImmediately();
                        var idx = tasksModel.makeModelIndex(taskTile.taskIndex);
                        if (mouse.button === Qt.RightButton) {
                            root.openMenuForTask(taskTile.taskIndex, taskTile);
                            return;
                        }
                        if (mouse.button === Qt.MiddleButton) {
                            if (Plasmoid.configuration.middleClickNewInstance) {
                                if (taskTile.isPinnedWinApp) {
                                    root.lastClickedPinnedWinApp = {
                                        name: taskTile.appTitleProp,
                                        nameLower: taskTile.appTitleProp.trim().toLowerCase(),
                                        ts: Date.now()
                                    };
                                    tasksModel.requestActivate(idx);
                                } else if (taskTile.isWindowProp || taskTile.isGroupProp) {
                                    tasksModel.requestNewInstance(idx);
                                } else {
                                    tasksModel.requestActivate(idx);
                                }
                            }
                            return;
                        }
                        // Left click
                        if (taskTile.effectiveCoherenceWindows.length > 0) {
                            if (taskTile.effectiveCoherenceWindows.length > 1) {
                                root.openMenuForTask(taskTile.taskIndex, taskTile);
                            } else {
                                var targetWin = taskTile.effectiveCoherenceWindows[0];
                                var targetIdx = root.makeCoherenceModelIndex(targetWin);
                                if (targetWin.isActive) {
                                    tasksModel.requestToggleMinimized(targetIdx);
                                } else {
                                    tasksModel.requestActivate(targetIdx);
                                }
                            }
                            return;
                        }
                        if (taskTile.isPinnedWinApp) {
                            root.lastClickedPinnedWinApp = {
                                name: taskTile.appTitleProp,
                                nameLower: taskTile.appTitleProp.trim().toLowerCase(),
                                ts: Date.now()
                            };
                            tasksModel.requestActivate(idx);
                            return;
                        }
                        if (taskTile.isGroupProp && taskTile.childCountProp > 1) {
                            root.openMenuForTask(taskTile.taskIndex, taskTile);
                        } else if (taskTile.isWindowProp && taskTile.isActiveProp) {
                            tasksModel.requestToggleMinimized(idx);
                        } else {
                            tasksModel.requestActivate(idx);
                        }
                    }
                }
            }
        }
    }
}
