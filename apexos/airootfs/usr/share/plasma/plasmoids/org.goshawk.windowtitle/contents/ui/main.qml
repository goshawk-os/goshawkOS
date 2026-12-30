import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.components as PlasmaComponents3
import org.kde.kirigami as Kirigami
import org.kde.taskmanager as TaskManager

PlasmoidItem {
    id: root

    preferredRepresentation: fullRepresentation

    property string activeTitle: "Goshawk OS"

    TaskManager.TasksModel {
        id: tasksModel
        sortMode: TaskManager.TasksModel.SortDisabled
        groupMode: TaskManager.TasksModel.GroupDisabled
        filterByVirtualDesktop: false
        filterByActivity: false
        filterByScreen: false

        onDataChanged: titleRefreshDebounce.restart()
        onRowsInserted: titleRefreshDebounce.restart()
        onRowsRemoved: titleRefreshDebounce.restart()
        onModelReset: titleRefreshDebounce.restart()
        onCountChanged: titleRefreshDebounce.restart()
    }

    function cleanAppName(rawName, rawDisplay) {
        var name = (rawName || "").trim();
        var disp = (rawDisplay || "").trim();
        if (!name && disp) {
            var parts = disp.split(" — ");
            name = parts[parts.length - 1].trim();
        }
        var lower = name.toLowerCase();
        if (lower === "settings_app.py" || lower === "goshawk-settings") return "Goshawk Settings";
        if (lower === "system settings" || lower === "systemsettings") return "System Settings";
        if (lower === "mockingbird_app.py" || lower === "mockingbird") return "Mockingbird";
        if (lower === "lyrebird" || lower === "goshawk-lyrebird") return "Lyrebird";
        if (lower === "condor" || lower === "goshawk-condor") return "Condor";
        if (lower === "vulture" || lower === "goshawk-vulture") return "Vulture";
        if (lower === "merlin" || lower === "goshawk-assistant") return "Merlin";
        if (lower === "kingfisher" || lower === "goshawk-office") return "Kingfisher";
        if (lower === "aegis-browser" || lower === "aegis" || lower === "chromium" || lower === "chromium-browser") return "Aegis";
        if (lower === "brave-browser" || lower === "brave") return "Brave";
        if (lower === "org.kde.konsole" || lower === "konsole") return "Konsole";
        if (lower === "org.kde.dolphin" || lower === "dolphin") return "Dolphin";
        return name || "Goshawk OS";
    }

    function updateActiveTitle() {
        var found = "";
        var total = tasksModel.count;
        for (var i = 0; i < total; ++i) {
            var idx = tasksModel.index(i, 0);
            var isAct = tasksModel.data(idx, TaskManager.AbstractTasksModel.IsActive);
            if (isAct === true) {
                var appName = tasksModel.data(idx, TaskManager.AbstractTasksModel.AppName);
                var display = tasksModel.data(idx, Qt.DisplayRole);
                found = cleanAppName(appName, display);
                break;
            }
        }
        root.activeTitle = found || "Goshawk OS";
    }

    Component.onCompleted: updateActiveTitle()

    // Event-driven one-shot debounce (zero idle CPU wakeups)
    Timer {
        id: titleRefreshDebounce
        interval: 40
        running: false
        repeat: false
        onTriggered: root.updateActiveTitle()
    }

    fullRepresentation: Item {
        id: barItem
        readonly property bool isPrism: Kirigami.Theme.textColor.b > 0.85
            && Kirigami.Theme.textColor.g > 0.78
            && Kirigami.Theme.textColor.r < 0.65

        Layout.minimumWidth: Math.min(260, titleLabel.implicitWidth + 14)
        Layout.preferredWidth: Math.min(260, titleLabel.implicitWidth + 14)
        Layout.maximumWidth: 260
        Layout.fillHeight: true
        implicitWidth: Math.min(260, titleLabel.implicitWidth + 14)
        implicitHeight: 24

        // Soft neon cyan aura behind text when Goshawk Prism theme is active
        PlasmaComponents3.Label {
            visible: barItem.isPrism
            anchors.fill: titleLabel
            verticalAlignment: Text.AlignVCenter
            text: root.activeTitle
            font.pixelSize: 13
            font.weight: Font.Bold
            color: Qt.rgba(0.0, 0.86, 1.0, 0.40)
            style: Text.Outline
            styleColor: Qt.rgba(0.0, 0.86, 1.0, 0.36)
            elide: Text.ElideRight
            maximumLineCount: 1
        }

        PlasmaComponents3.Label {
            id: titleLabel
            anchors.verticalCenter: parent.verticalCenter
            anchors.left: parent.left
            anchors.leftMargin: 4
            anchors.right: parent.right
            anchors.rightMargin: 10
            text: root.activeTitle
            font.pixelSize: 13
            font.weight: Font.Bold
            color: barItem.isPrism ? "#88FAFF" : Kirigami.Theme.textColor
            elide: Text.ElideRight
            maximumLineCount: 1
        }
    }
}
