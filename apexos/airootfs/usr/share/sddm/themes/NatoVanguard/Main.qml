import QtQuick 2.15
import QtQuick.Controls 2.15
import QtQuick.Layouts 1.15

Rectangle {
    id: root
    width: 1920
    height: 1080
    color: "#1B2317"

    Image {
        anchors.fill: parent
        source: "background.jpg"
        fillMode: Image.PreserveAspectCrop
    }

    Rectangle {
        anchors.fill: parent
        color: "#171F14"
        opacity: 0.34
    }

    ColumnLayout {
        anchors.top: parent.top
        anchors.topMargin: 56
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 6

        Text {
            id: clockText
            Layout.alignment: Qt.AlignHCenter
            text: Qt.formatTime(new Date(), "HH:mm")
            color: "#F2EBD5"
            font.pixelSize: 64
            font.bold: true
            font.letterSpacing: 4
        }
        Text {
            id: dateText
            Layout.alignment: Qt.AlignHCenter
            text: Qt.formatDate(new Date(), "dddd, dd MMMM yyyy").toUpperCase()
            color: "#D4AE54"
            font.pixelSize: 13
            font.letterSpacing: 3
        }
    }

    Timer {
        interval: 1000
        running: true
        repeat: true
        onTriggered: {
            var now = new Date()
            clockText.text = Qt.formatTime(now, "HH:mm")
            dateText.text = Qt.formatDate(now, "dddd, dd MMMM yyyy").toUpperCase()
        }
    }

    Rectangle {
        anchors.centerIn: parent
        width: 390
        height: 310
        color: "#EB232D1F"
        border.color: "#8EA369"
        border.width: 2

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 28
            spacing: 14

            Image {
                Layout.alignment: Qt.AlignHCenter
                Layout.preferredWidth: 68
                Layout.preferredHeight: 68
                source: "logo.svg"
                fillMode: Image.PreserveAspectFit
            }

            Text {
                Layout.alignment: Qt.AlignHCenter
                text: "NATO VANGUARD COMMAND"
                color: "#E6C365"
                font.pixelSize: 12
                font.bold: true
                font.letterSpacing: 3
            }

            ComboBox {
                id: userSelect
                Layout.fillWidth: true
                model: userModel
                textRole: "name"
                currentIndex: userModel.lastIndex >= 0 ? userModel.lastIndex : 0
            }

            TextField {
                id: passwordField
                Layout.fillWidth: true
                placeholderText: "Enter Passphrase"
                echoMode: TextInput.Password
                color: "#F2EBD5"
                focus: true
                background: Rectangle {
                    color: "#0E140D"
                    border.color: passwordField.activeFocus ? "#D4A843" : "#4E5E44"
                    border.width: 1.5
                }
                Keys.onReturnPressed: sddm.login(userSelect.currentText, passwordField.text, sessionSelect.currentIndex)
                Keys.onEnterPressed: sddm.login(userSelect.currentText, passwordField.text, sessionSelect.currentIndex)
            }

            Button {
                Layout.fillWidth: true
                text: "SIGN IN"
                onClicked: sddm.login(userSelect.currentText, passwordField.text, sessionSelect.currentIndex)
                contentItem: Text {
                    text: parent.text
                    color: "#121710"
                    font.bold: true
                    font.letterSpacing: 2
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                }
                background: Rectangle {
                    color: parent.down ? "#E6C365" : "#D4A843"
                }
            }

            Text {
                id: errorLabel
                Layout.alignment: Qt.AlignHCenter
                color: "#E34B5E"
                font.pixelSize: 12
                text: ""
            }
        }
    }

    RowLayout {
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 28
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 14

        ComboBox {
            id: sessionSelect
            model: sessionModel
            textRole: "name"
            currentIndex: sessionModel.lastIndex >= 0 ? sessionModel.lastIndex : 0
        }
        Button {
            text: "REBOOT"
            onClicked: sddm.reboot()
            contentItem: Text { text: parent.text; color: "#E6C365"; font.pixelSize: 12; font.letterSpacing: 2 }
            background: Rectangle { color: "#151D13"; border.color: "#526148"; border.width: 1 }
        }
        Button {
            text: "POWER OFF"
            onClicked: sddm.powerOff()
            contentItem: Text { text: parent.text; color: "#E34B5E"; font.pixelSize: 12; font.letterSpacing: 2 }
            background: Rectangle { color: "#151D13"; border.color: "#526148"; border.width: 1 }
        }
    }

    Connections {
        target: sddm
        function onLoginFailed() {
            errorLabel.text = "Authentication failed — check passphrase"
            passwordField.text = ""
            passwordField.forceActiveFocus()
        }
    }
}
