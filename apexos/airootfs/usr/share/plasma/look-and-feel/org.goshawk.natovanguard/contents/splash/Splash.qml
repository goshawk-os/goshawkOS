import QtQuick 2.15
import QtQuick.Layouts 1.15

Rectangle {
    id: root
    color: "#1B2317"
    property int stage

    Image {
        anchors.fill: parent
        source: "images/background.jpg"
        fillMode: Image.PreserveAspectCrop
        opacity: 0.82
    }

    Rectangle {
        anchors.fill: parent
        color: "#192116"
        opacity: 0.42
    }

    Item {
        anchors.centerIn: parent
        width: 240
        height: 240

        Rectangle {
            anchors.centerIn: parent
            width: 196
            height: 196
            radius: 98
            color: "transparent"
            border.color: "#8EA369"
            border.width: 2
            opacity: 0.78

            RotationAnimation on rotation {
                from: 0; to: 360; duration: 6000; loops: Animation.Infinite
            }

            Rectangle {
                width: 10; height: 10; radius: 5
                color: "#D4AE54"
                anchors.horizontalCenter: parent.horizontalCenter
                anchors.top: parent.top
                anchors.topMargin: -5
            }
        }

        Image {
            anchors.centerIn: parent
            width: 112
            height: 112
            source: "images/nato-vanguard-logo.svg"
            fillMode: Image.PreserveAspectFit
        }

        Text {
            anchors.horizontalCenter: parent.horizontalCenter
            anchors.top: parent.bottom
            anchors.topMargin: 18
            text: "NATO VANGUARD"
            color: "#EFEAD6"
            font.pixelSize: 16
            font.bold: true
            font.letterSpacing: 5
        }
    }
}
