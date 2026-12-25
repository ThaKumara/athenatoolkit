ATHENA - Windows .exe + ZBrush plugin

BUILD
1. Install Node.js (LTS) from https://nodejs.org (one time).
2. Double-click build.bat. Result: dist\ATHENA.exe (portable, no installer).

ZBRUSH
1. Run ATHENA.exe -> open the "ZBrush" tab -> "Install plugin automatically". Then open ZBrush, go to ZScript > Load and pick athena.txt from the ZPlugs64 folder the installer used. ZBrush compiles it and creates athena.zsc in the same folder. Restart ZBrush.
2. In ZBrush: ZPlugin -> Athena -> Send Selected / Send Visible / Send All.
Files travel through %APPDATA%\ATHENA\inbox. If ATHENA is closed, the files wait there and load the next time it opens.
If you move ATHENA.exe to another folder, press "Install plugin automatically" again so the plugin knows the new path.

NOTE: ZBrush only auto-loads a COMPILED .zsc from ZPlugs64, and ZBrush itself makes that .zsc when you load the .txt (ZScript > Load). A plain-text file renamed to .zsc is invalid and gives "ZScript skipped due to error in its content". Re-run this step every time you press "Install plugin automatically" (it deletes the old .zsc because it holds the old ATHENA.exe path).

LAUNCHER DLL: the plugin starts ATHENA through plugin\dll\athena_launcher.dll (ZScript cannot start an .exe by itself). "Install plugin automatically" copies it to ZPlugs64\AthenaData\. Source: plugin\dll\athena_launcher.c (x64; build: x86_64-w64-mingw32-gcc -shared -O2 -o athena_launcher.dll athena_launcher.c -lshell32).

SHIPPING TO MODELLERS: "Install plugin automatically" copies athena.txt + AthenaData\athena_launcher.dll into ZPlugs64. ZBrush loads the .txt by itself at startup - no ZScript > Load and no .zsc needed. Just restart ZBrush.
The plugin has no user-specific paths: exports go to %PUBLIC%\ATHENA\inbox (C:\Users\Public\ATHENA\inbox) and the DLL finds ATHENA.exe through %PUBLIC%\ATHENA\athena-path.txt, which ATHENA rewrites on every start.

INSTALLER NOTE: files are copied byte-for-byte (plugin\athena.txt and plugin\dll\athena_launcher.dll, no editing). Program Files is write-protected, so Windows may show a permission (UAC) prompt - press Yes. After copying, the installer checks that the files really arrived and reports a failure if not.

UPDATE: plugin\athena.zsc (compiled in ZBrush 2025) is now the main plugin file and is copied unchanged to ZPlugs64 together with AthenaData\athena_launcher.dll. athena.txt stays in the project only as the source/fallback; the installer removes athena.txt from ZPlugs64 when it installs the .zsc, because having both makes ZBrush load the script twice and fail.

THREE-FILE INSTALL: working setup = athena.zsc + athena.txt in ZPlugs64 and athena_launcher.dll in ZPlugs64\AthenaData (what you get by pasting by hand). The in-app installer and plugin\Install-ATHENA-Plugin.bat both copy exactly these three files unchanged.

SETTINGS: the gear button (top right) opens Settings (Appearance with the dark-mode switch, ZBrush, Blender). The old ZBrush tab was moved there.
BLENDER: "Install" copies plugin\blender\athena_blender.py to %APPDATA%\Blender Foundation\Blender\<version>\scripts\startup\ (no admin needed). Blender runs it by itself at startup: 3D Viewport > N > ATHENA tab > Send Selected / Visible / All. Files go to %PUBLIC%\ATHENA\inbox like the ZBrush ones.

PARTS / EXPORT (new):
 - Parts: rename a part with the pencil button, a double-click on its name, "Rename selected", or F2. The list grows with the number of parts and the "Assembly size" card stays pinned at the top while the panel scrolls.
 - Export tab (STL export moved here): choose Numbered (1_name, 2_name ...) or Mesh name only, optional zero-padding (01_, 02_ ...). The list shows every file that will be saved, with its size; tick/untick parts, and click a file to highlight that part in the 3D view (the others fade) before saving. Hidden parts are never exported.

VIEW / LAYOUT (update):
 - Isolate (button in the 3D view, or key I): shows only the selected part, in every tab. It is view-only and does not change what gets exported.
 - The Preview tab (and its PNG preview sheet) was removed.
 - Export tab layout: file list | export settings | 3D view.

AUTO UPDATE (GitHub Releases):
 1. In package.json > build > publish, set "owner" and "repo" to your public GitHub repo.
 2. Put the contents of this folder at the root of that repo and push.
 3. To release: git tag v1.1.0  then  git push origin v1.1.0   (use a higher number each time).
 4. Install ATHENA-Setup-x.x.x.exe once. Later versions update by themselves at startup.
 The portable ATHENA.exe cannot update itself.
