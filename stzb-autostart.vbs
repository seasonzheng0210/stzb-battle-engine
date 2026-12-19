Option Explicit
' ============================================================
'  STZB advisor web service -- auto start at logon (hidden)
'
'  Why not Task Scheduler logon trigger:
'    An XML-registered LogonTrigger with an empty <UserId> never
'    fires -- 19/19 slots recorded only MissedRuns while the task
'    still showed "Ready / enabled" (verified 2026-09-19).
'    Startup folder + HKCU Run are the two paths that actually work.
'
'  This file is pure ASCII on purpose: WSH reads .vbs as system ANSI,
'  so non-ASCII content would need GBK-encoding to survive.
' ============================================================
Dim sh, fso, REPO, SCRIPT, NODE, cand, i, ver, exe, base

REPO = "C:\Users\Administrator\WorkBuddy\2026-07-30-20-07-34\stzb-battle-sim"
SCRIPT = REPO & "\scripts\autostart_web.mjs"

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")

If Not fso.FileExists(SCRIPT) Then
  WScript.Quit 1
End If

' Prefer the system Node: WorkBuddy swaps its managed node version
' directory on every upgrade (22.22.2-6 -> ...-7), so a hard-coded
' managed path is guaranteed to rot.
NODE = ""
cand = Array( _
  "C:\Program Files\nodejs\node.exe", _
  "C:\Program Files (x86)\nodejs\node.exe" )
For i = 0 To UBound(cand)
  If NODE = "" Then
    If fso.FileExists(cand(i)) Then NODE = cand(i)
  End If
Next

' Fallback: scan the managed node versions folder.
If NODE = "" Then
  base = sh.ExpandEnvironmentStrings("%USERPROFILE%") & "\.workbuddy\binaries\node\versions"
  If fso.FolderExists(base) Then
    For Each ver In fso.GetFolder(base).SubFolders
      exe = ver.Path & "\node.exe"
      If NODE = "" Then
        If fso.FileExists(exe) Then NODE = exe
      End If
    Next
  End If
End If

If NODE = "" Then
  WScript.Quit 1
End If

' 0 = hidden window, False = do not wait for it
sh.Run """" & NODE & """ """ & SCRIPT & """", 0, False
