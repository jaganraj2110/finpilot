' Creates a Desktop shortcut named "FinPilot" that opens the app with one click.
Option Explicit

Dim fso, shell, desktop, link, target
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

desktop = shell.SpecialFolders("Desktop")
target = fso.GetParentFolderName(WScript.ScriptFullName) & "\Open FinPilot.vbs"

Set link = shell.CreateShortcut(desktop & "\FinPilot.lnk")
link.TargetPath = "wscript.exe"
link.Arguments = """" & target & """"
link.WorkingDirectory = fso.GetParentFolderName(target)
link.Description = "FinPilot Money Lending"
link.Save

MsgBox "Desktop shortcut created: FinPilot" & vbCrLf & vbCrLf & "Double-click FinPilot on your Desktop to open the app.", 64, "FinPilot"
