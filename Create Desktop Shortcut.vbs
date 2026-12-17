' Creates a Desktop shortcut named "Fin V1" that opens the app with one click.
Option Explicit

Dim fso, shell, desktop, link, target
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

desktop = shell.SpecialFolders("Desktop")
target = fso.GetParentFolderName(WScript.ScriptFullName) & "\Open Fin V1.vbs"

Set link = shell.CreateShortcut(desktop & "\Fin V1.lnk")
link.TargetPath = "wscript.exe"
link.Arguments = """" & target & """"
link.WorkingDirectory = fso.GetParentFolderName(target)
link.Description = "Fin V1 Money Lending"
link.Save

MsgBox "Desktop shortcut created: Fin V1" & vbCrLf & vbCrLf & "Double-click Fin V1 on your Desktop to open the app.", 64, "Fin V1"
