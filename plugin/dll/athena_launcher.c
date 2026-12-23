// ATHENA launcher for ZBrush: lets ZScript start ATHENA.exe via [FileExecute,dll,"Open",exePath]
#include <windows.h>
#include <shellapi.h>
#include <string.h>

#define ZB_EXPORT __declspec(dllexport)

// Open: starts ATHENA.exe. The exe path is read from %PUBLIC%\\ATHENA\\athena-path.txt (ATHENA writes it every time it starts / installs the plugin),
// so the same DLL + compiled .zsc work for every user and every install location. Returns 1 on success, 0 on failure.
ZB_EXPORT float Open(char *textInput, double optValue, char *outputBuffer,
                     int optBuffer1Size, char *pOptBuffer2, int optBuffer2Size, char **zData)
{
    (void)textInput; (void)optValue; (void)optBuffer1Size; (void)pOptBuffer2; (void)optBuffer2Size; (void)zData;
    if (outputBuffer) outputBuffer[0] = 0;
    char pub[MAX_PATH]; DWORD n = GetEnvironmentVariableA("PUBLIC", pub, sizeof(pub));
    if (n == 0 || n >= sizeof(pub)) strcpy(pub, "C:\\Users\\Public");
    char cfg[MAX_PATH * 2]; strcpy(cfg, pub); strcat(cfg, "\\ATHENA\\athena-path.txt");
    HANDLE h = CreateFileA(cfg, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE, NULL, OPEN_EXISTING, 0, NULL);
    if (h == INVALID_HANDLE_VALUE) return 0.0f;
    char path[MAX_PATH * 2]; DWORD got = 0; BOOL ok = ReadFile(h, path, sizeof(path) - 1, &got, NULL); CloseHandle(h);
    if (!ok || got == 0) return 0.0f;
    path[got] = 0;
    char *s = path; if ((unsigned char)s[0] == 0xEF && (unsigned char)s[1] == 0xBB && (unsigned char)s[2] == 0xBF) s += 3;
    size_t len = strlen(s); while (len && (s[len-1] == '\r' || s[len-1] == '\n' || s[len-1] == ' ')) s[--len] = 0;
    if (!len) return 0.0f;
    for (char *p = s; *p; ++p) if (*p == '/') *p = '\\';
    char dir[MAX_PATH * 2]; strcpy(dir, s);
    char *slash = strrchr(dir, '\\'); if (slash) *slash = 0; else dir[0] = 0;
    HINSTANCE r = ShellExecuteA(NULL, "open", s, NULL, dir[0] ? dir : NULL, SW_SHOWNORMAL);
    return ((INT_PTR)r > 32) ? 1.0f : 0.0f;
}

ZB_EXPORT float Version(char *textInput, double optValue, char *outputBuffer,
                        int optBuffer1Size, char *pOptBuffer2, int optBuffer2Size, char **zData)
{
    (void)textInput; (void)optValue; (void)outputBuffer; (void)optBuffer1Size;
    (void)pOptBuffer2; (void)optBuffer2Size; (void)zData;
    return 1.0f;
}
