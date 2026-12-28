/* GobyMon Windows installer — single double-click .exe.
 *
 * Installs the embedded payload to %LOCALAPPDATA%\GobyMon, creates Desktop and
 * Start Menu shortcuts, registers an Add/Remove Programs entry, and ships its
 * own uninstaller (this exe copied as uninstall.exe, run with /uninstall).
 *
 * Payload is a raw archive appended by objcopy:
 *   "GMSETUP1" + u32 count + (u16 nameLen, name utf8, u64 size, bytes)*
 */
#define UNICODE
#define _UNICODE
#include <windows.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <stdio.h>
#include <stdarg.h>
#include <tlhelp32.h>

extern const unsigned char _binary_payload_bin_start[];
extern const unsigned char _binary_payload_bin_end[];

#define APP_NAME L"Goby Mon"
#define APP_DIRNAME L"GobyMon"
#define APP_EXE L"goby-native.exe"
#define APP_VERSION L"1.0.0"
#define UNINST_KEY L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\GobyMon"
#define UNINST_ROOT HKEY_LOCAL_MACHINE

static FILE *g_log;
static void dlog(const char *fmt, ...)
{
    if (!g_log) return;
    va_list ap; va_start(ap, fmt); vfprintf(g_log, fmt, ap); va_end(ap);
    fputc('\n', g_log); fflush(g_log);
}
static HWND g_win;
static HWND g_status;
static int g_fail;

static void pump(void)
{
    MSG m;
    while (PeekMessageW(&m, NULL, 0, 0, PM_REMOVE)) {
        TranslateMessage(&m);
        DispatchMessageW(&m);
    }
}

static void status(const wchar_t *text)
{
    if (g_status) SetWindowTextW(g_status, text);
    pump();
}

static LRESULT CALLBACK wndproc(HWND h, UINT msg, WPARAM wp, LPARAM lp)
{
    if (msg == WM_DESTROY) { PostQuitMessage(0); return 0; }
    return DefWindowProcW(h, msg, wp, lp);
}

static void make_window(void)
{
    WNDCLASSW wc;
    RECT r;
    ZeroMemory(&wc, sizeof wc);
    wc.lpfnWndProc = wndproc;
    wc.hInstance = GetModuleHandleW(NULL);
    wc.hCursor = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW);
    wc.hbrBackground = (HBRUSH)(COLOR_BTNFACE + 1);
    wc.lpszClassName = L"GobyMonSetup";
    RegisterClassW(&wc);
    r.left = 0; r.top = 0; r.right = 520; r.bottom = 150;
    AdjustWindowRect(&r, WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU, FALSE);
    g_win = CreateWindowExW(0, L"GobyMonSetup", L"Goby Mon - التثبيت",
                            WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_VISIBLE,
                            CW_USEDEFAULT, CW_USEDEFAULT,
                            r.right - r.left, r.bottom - r.top,
                            NULL, NULL, wc.hInstance, NULL);
    CreateWindowExW(0, L"STATIC", L"بيتم تثبيت جوبى مون...",
                    WS_CHILD | WS_VISIBLE, 16, 16, 470, 24, g_win, NULL, wc.hInstance, NULL);
    g_status = CreateWindowExW(0, L"STATIC", L"", WS_CHILD | WS_VISIBLE,
                               16, 48, 470, 60, g_win, NULL, wc.hInstance, NULL);
    ShowWindow(g_win, SW_SHOW);
    UpdateWindow(g_win);
    pump();
}

static void join(wchar_t *out, size_t cap, const wchar_t *a, const wchar_t *b)
{
    _snwprintf(out, cap, L"%s\\%s", a, b);
    out[cap - 1] = 0;
}

/* Create the directory tree that holds this file path. */
static void ensure_dirs(const wchar_t *path)
{
    wchar_t dir[MAX_PATH * 2];
    wcsncpy(dir, path, MAX_PATH * 2 - 1);
    dir[MAX_PATH * 2 - 1] = 0;
    wchar_t *slash = wcsrchr(dir, L'\\');
    if (slash) *slash = 0;
    int rc = SHCreateDirectoryExW(NULL, dir, NULL);
    dlog("mkdir %ls -> %d", dir, rc);
}

static BOOL make_link(const wchar_t *link, const wchar_t *target,
                      const wchar_t *workdir, const wchar_t *desc)
{
    IShellLinkW *sl = NULL;
    IPersistFile *pf = NULL;
    BOOL ok = FALSE;
    if (FAILED(CoCreateInstance(&CLSID_ShellLink, NULL, CLSCTX_INPROC_SERVER,
                                &IID_IShellLinkW, (void **)&sl)))
        return FALSE;
    sl->lpVtbl->SetPath(sl, target);
    sl->lpVtbl->SetWorkingDirectory(sl, workdir);
    sl->lpVtbl->SetDescription(sl, desc);
    if (SUCCEEDED(sl->lpVtbl->QueryInterface(sl, &IID_IPersistFile, (void **)&pf))) {
        ok = SUCCEEDED(pf->lpVtbl->Save(pf, link, TRUE));
        pf->lpVtbl->Release(pf);
    }
    sl->lpVtbl->Release(sl);
    return ok;
}

static void reg_set(HKEY root, const wchar_t *key, const wchar_t *name, const wchar_t *val)
{
    HKEY k;
    if (RegCreateKeyExW(root, key, 0, NULL, 0, KEY_WRITE, NULL, &k, NULL) == ERROR_SUCCESS) {
        RegSetValueExW(k, name, 0, REG_SZ, (const BYTE *)val,
                       (DWORD)((wcslen(val) + 1) * sizeof(wchar_t)));
        RegCloseKey(k);
    }
}

static void reg_set_dword(HKEY root, const wchar_t *key, const wchar_t *name, DWORD v)
{
    HKEY k;
    if (RegCreateKeyExW(root, key, 0, NULL, 0, KEY_WRITE, NULL, &k, NULL) == ERROR_SUCCESS) {
        RegSetValueExW(k, name, 0, REG_DWORD, (const BYTE *)&v, sizeof v);
        RegCloseKey(k);
    }
}

static void special(int csidl, wchar_t *out, size_t cap)
{
    out[0] = 0;
    if (FAILED(SHGetFolderPathW(NULL, csidl | CSIDL_FLAG_CREATE, NULL, 0, out)))
        out[0] = 0;
    out[cap - 1] = 0;
}

/* Walk the payload, calling cb for each entry. Returns entry count, or -1. */
typedef int (*entry_cb)(const char *name, unsigned long long size,
                        const unsigned char *data, void *user);

static int walk_payload(entry_cb cb, void *user)
{
    const unsigned char *p = _binary_payload_bin_start;
    const unsigned char *end = _binary_payload_bin_end;
    if (end - p < 12 || memcmp(p, "GMSETUP1", 8) != 0) return -1;
    unsigned int count;
    memcpy(&count, p + 8, 4);
    p += 12;
    for (unsigned int i = 0; i < count; i++) {
        if (p + 2 > end) return -1;
        unsigned short nlen;
        memcpy(&nlen, p, 2);
        p += 2;
        if (p + nlen + 8 > end) return -1;
        char name[512];
        if (nlen >= sizeof name) return -1;
        memcpy(name, p, nlen);
        name[nlen] = 0;
        p += nlen;
        unsigned long long size;
        memcpy(&size, p, 8);
        p += 8;
        if (p + size > end) return -1;
        if (cb(name, size, p, user) != 0) return -1;
        p += size;
    }
    return (int)count;
}

static wchar_t g_dest[MAX_PATH * 2];
static int g_dest_set;

static int write_entry(const char *name, unsigned long long size,
                       const unsigned char *data, void *user)
{
    (void)user;
    wchar_t wname[512];
    MultiByteToWideChar(CP_UTF8, 0, name, -1, wname, 512);
    for (wchar_t *q = wname; *q; q++) if (*q == L'/') *q = L'\\';
    wchar_t path[MAX_PATH * 2];
    join(path, MAX_PATH * 2, g_dest, wname);
    ensure_dirs(path);
    wchar_t msg[600];
    _snwprintf(msg, 600, L"%s", wname);
    status(msg);
    FILE *f = _wfopen(path, L"wb");
    if (!f) {
        dlog("FOPEN FAIL %s err=%lu", name, (unsigned long)GetLastError());
        g_fail = 1;
        return 1;
    }
    size_t wrote = fwrite(data, 1, (size_t)size, f);
    fclose(f);
    if (wrote != (size_t)size) {
        dlog("SHORT WRITE %s %llu/%llu", name, (unsigned long long)wrote, size);
        g_fail = 1;
        return 1;
    }
    dlog("WROTE %s %llu", name, size);
    return 0;
}

static int delete_entry(const char *name, unsigned long long size,
                        const unsigned char *data, void *user)
{
    (void)size; (void)data; (void)user;
    wchar_t wname[512];
    MultiByteToWideChar(CP_UTF8, 0, name, -1, wname, 512);
    for (wchar_t *q = wname; *q; q++) if (*q == L'/') *q = L'\\';
    wchar_t path[MAX_PATH * 2];
    join(path, MAX_PATH * 2, g_dest, wname);
    DeleteFileW(path);
    return 0;
}

static void remove_dir_tree(const wchar_t *dir)
{
    wchar_t pat[MAX_PATH * 2];
    WIN32_FIND_DATAW fd;
    join(pat, MAX_PATH * 2, dir, L"*");
    HANDLE h = FindFirstFileW(pat, &fd);
    if (h != INVALID_HANDLE_VALUE) {
        do {
            if (wcscmp(fd.cFileName, L".") == 0 || wcscmp(fd.cFileName, L"..") == 0)
                continue;
            wchar_t sub[MAX_PATH * 2];
            join(sub, MAX_PATH * 2, dir, fd.cFileName);
            if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)
                remove_dir_tree(sub);
            else
                DeleteFileW(sub);
        } while (FindNextFileW(h, &fd));
        FindClose(h);
    }
    RemoveDirectoryW(dir);
}

static void shortcut_paths(wchar_t *desktop, wchar_t *startmenu, wchar_t *linkname)
{
    wchar_t dir[MAX_PATH];
    wcsncpy(linkname, APP_NAME, MAX_PATH);
    wcscat(linkname, L".lnk");
    special(CSIDL_COMMON_DESKTOPDIRECTORY, desktop, MAX_PATH);
    if (desktop[0]) join(desktop, MAX_PATH, desktop, linkname);
    special(CSIDL_COMMON_PROGRAMS, dir, MAX_PATH);
    if (dir[0]) join(startmenu, MAX_PATH, dir, linkname);
    else startmenu[0] = 0;
}

static int do_install(void)
{
    wchar_t base[MAX_PATH], exe[MAX_PATH], uninst[MAX_PATH];
    wchar_t desktop[MAX_PATH], startmenu[MAX_PATH], linkname[MAX_PATH];
    special(CSIDL_PROGRAM_FILES, base, MAX_PATH);
    if (!base[0]) return 1;
    join(g_dest, MAX_PATH * 2, base, APP_DIRNAME);

    status(L"بيتم فك الملفات...");
    dlog("dest=%ls", g_dest);
    {
        int n = walk_payload(write_entry, NULL);
        dlog("walk returned %d fail=%d", n, g_fail);
        if (n < 0 || g_fail) return 2;
    }

    join(exe, MAX_PATH, g_dest, APP_EXE);
    join(uninst, MAX_PATH, g_dest, L"uninstall.exe");

    /* Self-copy as the uninstaller. */
    wchar_t self[MAX_PATH];
    GetModuleFileNameW(NULL, self, MAX_PATH);
    CopyFileW(self, uninst, FALSE);

    status(L"بيتم عمل الاختصارات...");
    shortcut_paths(desktop, startmenu, linkname);
    if (desktop[0]) make_link(desktop, exe, g_dest, APP_NAME);
    if (startmenu[0]) make_link(startmenu, exe, g_dest, APP_NAME);

    status(L"بيتم التسجيل...");
    reg_set(UNINST_ROOT, UNINST_KEY, L"DisplayName", L"Goby Mon");
    reg_set(UNINST_ROOT, UNINST_KEY, L"DisplayVersion", APP_VERSION);
    reg_set(UNINST_ROOT, UNINST_KEY, L"Publisher", L"Eftekasat");
    reg_set(UNINST_ROOT, UNINST_KEY, L"DisplayIcon", exe);
    reg_set(UNINST_ROOT, UNINST_KEY, L"InstallLocation", g_dest);
    reg_set(UNINST_ROOT, UNINST_KEY, L"UninstallString", uninst);
    reg_set_dword(UNINST_ROOT, UNINST_KEY, L"NoModify", 1);
    reg_set_dword(UNINST_ROOT, UNINST_KEY, L"NoRepair", 1);
    status(L"خلص التثبيت.");
    return 0;
}

/* Close a running copy of the app (and its ffmpeg decoders) so files unlock. */
static void kill_instances(void)
{
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (snap == INVALID_HANDLE_VALUE) return;
    PROCESSENTRY32W pe;
    pe.dwSize = sizeof pe;
    if (Process32FirstW(snap, &pe)) {
        do {
            if (_wcsicmp(pe.szExeFile, L"goby-native.exe") == 0 ||
                _wcsicmp(pe.szExeFile, L"ffmpeg.exe") == 0) {
                HANDLE h = OpenProcess(PROCESS_TERMINATE, FALSE, pe.th32ProcessID);
                if (h) { TerminateProcess(h, 0); CloseHandle(h); dlog("killed %ls", pe.szExeFile); }
            }
        } while (Process32NextW(snap, &pe));
    }
    CloseHandle(snap);
    Sleep(700);
}

static int do_uninstall(void)
{
    wchar_t self[MAX_PATH], base[MAX_PATH];
    wchar_t desktop[MAX_PATH], startmenu[MAX_PATH], linkname[MAX_PATH];
    GetModuleFileNameW(NULL, self, MAX_PATH);
    if (!g_dest_set) {
        wcsncpy(base, self, MAX_PATH);
        wchar_t *slash = wcsrchr(base, L'\\');
        if (slash) *slash = 0;
        wcsncpy(g_dest, base, MAX_PATH * 2);
        g_dest[MAX_PATH * 2 - 1] = 0;
    }

    status(L"بيتم إزالة البرنامج...");
    kill_instances();
    shortcut_paths(desktop, startmenu, linkname);
    if (desktop[0]) DeleteFileW(desktop);
    if (startmenu[0]) DeleteFileW(startmenu);
    RegDeleteKeyW(UNINST_ROOT, UNINST_KEY);

    walk_payload(delete_entry, NULL);
    /* Remove any file left in the tree (autosaves, logs) and the tree itself. */
    remove_dir_tree(g_dest);
    /* NTFS lets a running image be deleted; try that first, then the folder. */
    if (DeleteFileW(self)) dlog("self deleted");
    RemoveDirectoryW(g_dest);
    /* Fallback for the cases where the image was still mapped. */
    wchar_t cmdline[MAX_PATH * 3];
    _snwprintf(cmdline, MAX_PATH * 3,
               L"/c ping -n 3 127.0.0.1 >nul & del /f /q \"%s\" >nul 2>&1 & rmdir \"%s\" >nul 2>&1",
               self, g_dest);
    STARTUPINFOW si;
    PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof si);
    si.cb = sizeof si;
    ZeroMemory(&pi, sizeof pi);
    if (CreateProcessW(NULL, cmdline, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, NULL, &si, &pi)) {
        CloseHandle(pi.hProcess);
        CloseHandle(pi.hThread);
    }
    return 0;
}

int wmain(int argc, wchar_t **argv)
{
    (void)argc; (void)argv;
    const wchar_t *cmd = GetCommandLineW();
    int uninstall = cmd && wcsstr(cmd, L"/uninstall") != NULL;
    int silent = cmd && wcsstr(cmd, L"/silent") != NULL;
    {
        wchar_t tmp[MAX_PATH];
        GetTempPathW(MAX_PATH, tmp);
        wcscat(tmp, L"gobysetup.log");
        g_log = _wfopen(tmp, L"w");
    }
    dlog("start uninstall=%d", uninstall);
    int stage2 = cmd && wcsstr(cmd, L"/stage2") != NULL;
    if (uninstall && !stage2) {
        /* Stage 1: copy ourselves to %TEMP% and let that copy delete the install
           folder (including the uninstall.exe that is running right now). */
        wchar_t tmp[MAX_PATH], exe[MAX_PATH], self[MAX_PATH], dir[MAX_PATH], args[MAX_PATH * 4];
        GetTempPathW(MAX_PATH, tmp);
        join(exe, MAX_PATH, tmp, L"goby-uninst.exe");
        GetModuleFileNameW(NULL, self, MAX_PATH);
        wcsncpy(dir, self, MAX_PATH);
        wchar_t *sl = wcsrchr(dir, L'\\');
        if (sl) *sl = 0;
        CopyFileW(self, exe, FALSE);
        _snwprintf(args, MAX_PATH * 4, L"\"%s\" /uninstall /stage2%s \"%s\"",
                   exe, silent ? L" /silent" : L"", dir);
        STARTUPINFOW si; PROCESS_INFORMATION pi;
        ZeroMemory(&si, sizeof si); si.cb = sizeof si; ZeroMemory(&pi, sizeof pi);
        if (CreateProcessW(NULL, args, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, NULL, &si, &pi)) {
            CloseHandle(pi.hProcess); CloseHandle(pi.hThread);
            return 0;
        }
    }
    if (stage2) {
        /* last quoted argument is the install folder */
        const wchar_t *q = wcsrchr(cmd, L'"');
        if (q) {
            const wchar_t *p2 = q - 1;
            while (p2 > cmd && *p2 != L'"') p2--;
            if (p2 < q && *p2 == L'"') {
                wcsncpy(g_dest, p2 + 1, (size_t)(q - p2 - 1));
                g_dest[q - p2 - 1] = 0;
                g_dest_set = 1;
                dlog("stage2 dest=%ls", g_dest);
            }
        }
    }
    CoInitialize(NULL);
    if (!uninstall) make_window();
    int rc = uninstall ? do_uninstall() : do_install();
    CoUninitialize();
    if (g_win) DestroyWindow(g_win);

    if (uninstall) {
        if (!silent && rc == 0)
            MessageBoxW(NULL, L"تمت إزالة جوبى مون.", L"جوبى مون", MB_OK | MB_ICONINFORMATION);
        return rc;
    }
    if (rc != 0) {
        wchar_t msg[256];
        _snwprintf(msg, 256, L"التثبيت وقف عند خطأ (كود %d).", rc);
        MessageBoxW(NULL, msg, L"جوبى مون", MB_OK | MB_ICONERROR);
        return rc;
    }
    wchar_t exe[MAX_PATH];
    join(exe, MAX_PATH, g_dest, APP_EXE);
    if (MessageBoxW(NULL, L"تم تثبيت جوبى مون. تحب أفتحه دلوقتى؟", L"جوبى مون",
                    MB_YESNO | MB_ICONQUESTION) == IDYES) {
        ShellExecuteW(NULL, L"open", exe, NULL, g_dest, SW_SHOWNORMAL);
    }
    return 0;
}
