import QtQuick 2.15

Rectangle {
    id: root
    width: 1920
    height: 1080
    color: "#060B12"

    property int sessionIndex: (typeof sessionModel !== "undefined" && sessionModel.lastIndex >= 0) ? sessionModel.lastIndex : 0
    property string errorMessage: ""
    property string currentSessionName: {
        if (sessionRepeater.count > 0) {
            var idx = Math.max(0, Math.min(sessionIndex, sessionRepeater.count - 1));
            var item = sessionRepeater.itemAt(idx);
            if (item && item.sessionLabel.length > 0) return item.sessionLabel;
        }
        return "Plasma (Wayland)";
    }

    function submitLogin() {
        var u = userField.text.trim();
        if (u.length === 0 && userRepeater.count > 0) {
            var firstUser = userRepeater.itemAt(0);
            if (firstUser && firstUser.userName.length > 0) {
                u = firstUser.userName;
                userField.text = u;
            }
        }
        errorMessage = "";
        sddm.login(u, passwordField.text, sessionIndex);
    }

    // Safe QML model readers (avoids QAbstractItemModel.index() TypeErrors in Qt6 SDDM)
    Item {
        visible: false
        Repeater {
            id: sessionRepeater
            model: sessionModel
            delegate: Item {
                property string sessionLabel: (typeof model !== "undefined" && model.name) ? model.name : ""
            }
        }
        Repeater {
            id: userRepeater
            model: userModel
            delegate: Item {
                property string userName: (typeof model !== "undefined" && model.name) ? model.name : ""
            }
        }
    }

    Connections {
        target: sddm
        function onLoginFailed() {
            passwordField.text = "";
            errorMessage = "Incorrect password — please try again";
            passwordField.forceActiveFocus();
        }
        function onLoginSucceeded() {
            errorMessage = "";
        }
    }

    Component.onCompleted: {
        if (userField.text.length === 0 && userRepeater.count > 0) {
            var first = userRepeater.itemAt(0);
            if (first && first.userName.length > 0) {
                userField.text = first.userName;
            }
        }
        if (userField.text.length > 0) {
            passwordField.forceActiveFocus();
        } else {
            userField.forceActiveFocus();
        }
    }

    Image {
        anchors.fill: parent
        source: (typeof config !== "undefined" && config.background) ? config.background : "background.png"
        fillMode: Image.PreserveAspectCrop
        smooth: true
    }

    // Subtle dark readability vignette
    Rectangle {
        anchors.fill: parent
        color: "#060C15"
        opacity: 0.34
    }

    // Top-center glowing frosted-ice Digital Clock & Date
    Column {
        anchors.top: parent.top
        anchors.topMargin: Math.max(48, parent.height * 0.08)
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 6

        Text {
            id: clockText
            anchors.horizontalCenter: parent.horizontalCenter
            text: Qt.formatTime(new Date(), "HH:mm")
            color: "#96ECFF"
            font.pixelSize: 78
            font.weight: Font.Light
            font.letterSpacing: 3
        }

        Text {
            id: dateText
            anchors.horizontalCenter: parent.horizontalCenter
            text: Qt.formatDate(new Date(), "dddd, d MMMM yyyy")
            color: "#52E6FF"
            font.pixelSize: 18
            font.weight: Font.Medium
            font.letterSpacing: 1.2
        }

        Timer {
            interval: 1000
            running: true
            repeat: true
            onTriggered: {
                var now = new Date();
                clockText.text = Qt.formatTime(now, "HH:mm");
                dateText.text = Qt.formatDate(now, "dddd, d MMMM yyyy");
            }
        }
    }

    // Centered Frosted Translucent Crystal Login Card with Electric Blue -> Mint Neon Rim & Halo
    Rectangle {
        id: loginGlowOuter
        anchors.centerIn: loginCard
        width: loginCard.width + 20
        height: loginCard.height + 20
        radius: 30
        color: "transparent"
        border.width: 8
        border.color: "#2200DBFF"
    }

    Rectangle {
        id: loginCard
        anchors.centerIn: parent
        anchors.verticalCenterOffset: 36
        width: 396
        height: 420
        radius: 22
        color: "#CC0B1522"
        border.width: 2
        border.color: "#00DBFF"

        // Top neon gradient highlight bar
        Rectangle {
            anchors.top: parent.top
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.leftMargin: 24
            anchors.rightMargin: 24
            height: 2
            radius: 1
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0.0; color: "#1E82FF" }
                GradientStop { position: 0.5; color: "#00DBFF" }
                GradientStop { position: 1.0; color: "#34FBA8" }
            }
        }

        Column {
            anchors.fill: parent
            anchors.margins: 30
            spacing: 16

            Image {
                anchors.horizontalCenter: parent.horizontalCenter
                source: "logo.png"
                width: 88
                height: 88
                fillMode: Image.PreserveAspectFit
                smooth: true
            }

            Text {
                anchors.horizontalCenter: parent.horizontalCenter
                text: "Goshawk Prism"
                color: "#B4F0FF"
                font.pixelSize: 20
                font.weight: Font.DemiBold
                font.letterSpacing: 1.4
            }

            // Frosted Neon Username Input
            Rectangle {
                width: parent.width
                height: 44
                radius: 10
                color: "#CC07101B"
                border.width: userField.activeFocus ? 2 : 1
                border.color: userField.activeFocus ? "#34FBA8" : "#3E9EDB"

                TextInput {
                    id: userField
                    anchors.fill: parent
                    anchors.leftMargin: 14
                    anchors.rightMargin: 14
                    verticalAlignment: TextInput.AlignVCenter
                    text: (typeof userModel !== "undefined" && userModel.lastUser) ? userModel.lastUser : ""
                    color: "#D8F8FF"
                    selectionColor: "#1E82FF"
                    font.pixelSize: 15
                    clip: true
                    KeyNavigation.tab: passwordField
                    onAccepted: passwordField.forceActiveFocus()
                }

                Text {
                    anchors.verticalCenter: parent.verticalCenter
                    anchors.left: parent.left
                    anchors.leftMargin: 14
                    text: "Username"
                    color: "#6C9BB8"
                    font.pixelSize: 14
                    visible: userField.text.length === 0
                }
            }

            // Frosted Neon Password Input
            Rectangle {
                width: parent.width
                height: 44
                radius: 10
                color: "#CC07101B"
                border.width: passwordField.activeFocus ? 2 : 1
                border.color: passwordField.activeFocus ? "#00DBFF" : "#3E9EDB"

                TextInput {
                    id: passwordField
                    anchors.fill: parent
                    anchors.leftMargin: 14
                    anchors.rightMargin: 14
                    verticalAlignment: TextInput.AlignVCenter
                    echoMode: TextInput.Password
                    color: "#D8F8FF"
                    selectionColor: "#1E82FF"
                    font.pixelSize: 15
                    clip: true
                    focus: true
                    KeyNavigation.backtab: userField
                    onAccepted: root.submitLogin()
                }

                Text {
                    anchors.verticalCenter: parent.verticalCenter
                    anchors.left: parent.left
                    anchors.leftMargin: 14
                    text: "Password"
                    color: "#6C9BB8"
                    font.pixelSize: 14
                    visible: passwordField.text.length === 0
                }
            }

            // Electric Blue -> Mint Neon Sign In Button
            Rectangle {
                id: loginBtn
                width: parent.width
                height: 44
                radius: 10
                gradient: Gradient {
                    orientation: Gradient.Horizontal
                    GradientStop { position: 0.0; color: loginMouse.containsMouse ? "#3896FF" : "#1E82FF" }
                    GradientStop { position: 0.5; color: loginMouse.containsMouse ? "#33E4FF" : "#00C8FF" }
                    GradientStop { position: 1.0; color: loginMouse.containsMouse ? "#56FFBA" : "#34FBA8" }
                }

                Text {
                    anchors.centerIn: parent
                    text: "Sign In"
                    color: "#05101A"
                    font.pixelSize: 15
                    font.weight: Font.Bold
                    font.letterSpacing: 0.8
                }

                MouseArea {
                    id: loginMouse
                    anchors.fill: parent
                    hoverEnabled: true
                    cursorShape: Qt.PointingHandCursor
                    onClicked: root.submitLogin()
                }
            }

            Text {
                anchors.horizontalCenter: parent.horizontalCenter
                text: root.errorMessage
                color: "#FF7896"
                font.pixelSize: 13
                visible: root.errorMessage.length > 0
            }
        }
    }

    // Frosted bottom bar: Desktop Session selector + Sleep / Restart / Shut Down
    Rectangle {
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 28
        anchors.horizontalCenter: parent.horizontalCenter
        width: bottomRow.implicitWidth + 36
        height: 44
        radius: 14
        color: "#BF0B1522"
        border.width: 1
        border.color: "#36B8E6"

        Row {
            id: bottomRow
            anchors.centerIn: parent
            spacing: 18

            // Session cycler
            Text {
                text: "Session: " + root.currentSessionName
                color: "#B4ECFF"
                font.pixelSize: 13
                font.weight: Font.Medium
                MouseArea {
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: {
                        if (sessionRepeater.count > 0) {
                            sessionIndex = (sessionIndex + 1) % sessionRepeater.count;
                        }
                    }
                }
            }

            Rectangle { width: 1; height: 18; color: "#2D6A8E"; anchors.verticalCenter: parent.verticalCenter }

            Text {
                text: "Sleep"
                color: "#7CE6FF"
                font.pixelSize: 13
                font.weight: Font.DemiBold
                visible: sddm.canSuspend
                MouseArea { anchors.fill: parent; cursorShape: Qt.PointingHandCursor; onClicked: sddm.suspend() }
            }

            Text {
                text: "Restart"
                color: "#7CE6FF"
                font.pixelSize: 13
                font.weight: Font.DemiBold
                visible: sddm.canReboot
                MouseArea { anchors.fill: parent; cursorShape: Qt.PointingHandCursor; onClicked: sddm.reboot() }
            }

            Text {
                text: "Shut Down"
                color: "#34FBA8"
                font.pixelSize: 13
                font.weight: Font.DemiBold
                visible: sddm.canPowerOff
                MouseArea { anchors.fill: parent; cursorShape: Qt.PointingHandCursor; onClicked: sddm.powerOff() }
            }
        }
    }
}
