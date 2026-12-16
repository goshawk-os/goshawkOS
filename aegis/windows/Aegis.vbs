' ==============================================================================
' Aegis Browser Silent Windows Launcher (Zero Console Window Flash)
' ==============================================================================
Option Explicit

Dim fso, shell, scriptDir, psScript, args, i, arg, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
psScript = fso.BuildPath(scriptDir, "aegis-launcher.ps1")

args = ""
For i = 0 To WScript.Arguments.Count - 1
    arg = WScript.Arguments(i)
    arg = Replace(arg, """", "\""")
    args = args & " """ & arg & """"
Next

cmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & psScript & """" & args
shell.Run cmd, 0, False
