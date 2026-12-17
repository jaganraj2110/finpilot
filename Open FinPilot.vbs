' Double-click this file to open FinPilot like a normal app (no Command Prompt).
Option Explicit

Dim fso, shell, appPath, url, browsers, i, found, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

appPath = fso.GetParentFolderName(WScript.ScriptFullName) & "\public\index.html"
url = "file:///" & Replace(appPath, "\", "/")

browsers = Array( _
  shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe", _
  shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Microsoft\Edge\Application\msedge.exe", _
  shell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe", _
  shell.ExpandEnvironmentStrings("%LocalAppData%") & "\Google\Chrome\Application\chrome.exe" _
)

found = False
For i = 0 To UBound(browsers)
  If fso.FileExists(browsers(i)) Then
    cmd = """" & browsers(i) & """ --app=""" & url & """"
    shell.Run cmd, 1, False
    found = True
    Exit For
  End If
Next

If Not found Then
  shell.Run "explorer.exe """ & appPath & """", 1, False
End If
