import QtQuick

Rectangle {
    id: root
    color: "#060B12"

    property int stage

    onStageChanged: {
        if (stage == 1) {
            introAnimation.running = true;
        }
    }

    // Subtle frosted crystal wallpaper backdrop
    Image {
        anchors.fill: parent
        source: "images/background.png"
        fillMode: Image.PreserveAspectCrop
        opacity: 0.42
    }

    // Electric blue -> emerald ambient prism aura
    Rectangle {
        anchors.centerIn: parent
        width: Math.min(parent.width, parent.height) * 0.54
        height: width
        radius: width / 2
        gradient: Gradient {
            orientation: Gradient.Horizontal
            GradientStop { position: 0.0; color: "#1E82FF" }
            GradientStop { position: 0.5; color: "#00DBFF" }
            GradientStop { position: 1.0; color: "#34FBA8" }
        }
        opacity: 0.11
    }

    // Frosted translucent center crystal card
    Rectangle {
        id: content
        anchors.centerIn: parent
        width: 390
        height: 270
        radius: 22
        color: "#CC0B1522"
        border.width: 1.5
        border.color: "#00DBFF"
        opacity: 0

        // Top neon rim highlight
        Rectangle {
            anchors.top: parent.top
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.leftMargin: 22
            anchors.rightMargin: 22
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
            anchors.centerIn: parent
            spacing: 18

            Image {
                anchors.horizontalCenter: parent.horizontalCenter
                source: "images/goshawk-prism-logo.svg"
                sourceSize.width: 112
                sourceSize.height: 112
                fillMode: Image.PreserveAspectFit
                smooth: true
            }

            Column {
                anchors.horizontalCenter: parent.horizontalCenter
                spacing: 4

                Text {
                    anchors.horizontalCenter: parent.horizontalCenter
                    text: "GOSHAWK OS"
                    color: "#E8FBFF"
                    font.pixelSize: 22
                    font.weight: Font.Bold
                    font.letterSpacing: 3.4
                }

                Text {
                    anchors.horizontalCenter: parent.horizontalCenter
                    text: "PRISM EDITION"
                    color: "#34FBA8"
                    font.pixelSize: 11
                    font.weight: Font.DemiBold
                    font.letterSpacing: 4.0
                }
            }

            Rectangle {
                anchors.horizontalCenter: parent.horizontalCenter
                width: 240
                height: 5
                radius: 2.5
                color: "#152538"
                border.width: 1
                border.color: "#224666"
                clip: true

                Rectangle {
                    height: parent.height
                    radius: 2.5
                    width: Math.min(parent.width, (parent.width / 6) * Math.max(1, root.stage))
                    gradient: Gradient {
                        orientation: Gradient.Horizontal
                        GradientStop { position: 0.0; color: "#1E82FF" }
                        GradientStop { position: 0.5; color: "#00DBFF" }
                        GradientStop { position: 1.0; color: "#34FBA8" }
                    }

                    Behavior on width {
                        NumberAnimation {
                            duration: 300
                            easing.type: Easing.OutCubic
                        }
                    }
                }
            }
        }
    }

    OpacityAnimator {
        id: introAnimation
        target: content
        from: 0
        to: 1
        duration: 480
        easing.type: Easing.OutCubic
    }
}
