#include "platform/Process.h"

#include <windows.h>

#include <cstdio>

namespace goby {

// Quotes one argument the way the Windows CRT parses a command line.
static std::string quoteArg(const std::string& in) {
    if (!in.empty() && in.find_first_of(" \t\"") == std::string::npos) return in;
    std::string out = "\"";
    for (char c : in) {
        if (c == '"') out += "\\\"";
        else out += c;
    }
    out += "\"";
    return out;
}

bool spawnProcess(const std::vector<std::string>& args, ChildProcess& out) {
    if (args.empty()) return false;

    SECURITY_ATTRIBUTES sa{};
    sa.nLength = sizeof sa;
    sa.bInheritHandle = TRUE;

    HANDLE readEnd = nullptr, writeEnd = nullptr;
    if (!CreatePipe(&readEnd, &writeEnd, &sa, 0)) return false;
    SetHandleInformation(readEnd, HANDLE_FLAG_INHERIT, 0);

    std::string cmdline;
    for (size_t i = 0; i < args.size(); ++i) {
        if (i) cmdline += ' ';
        cmdline += quoteArg(args[i]);
    }

    STARTUPINFOA si{};
    si.cb = sizeof si;
    si.dwFlags = STARTF_USESTDHANDLES;
    // stderr must not share the pipe: any diagnostic byte would land in the
    // middle of the frame stream and shift every row after it.
    HANDLE nulErr = CreateFileA("NUL", GENERIC_WRITE, FILE_SHARE_WRITE, &sa, OPEN_EXISTING, 0, nullptr);
    si.hStdOutput = writeEnd;
    si.hStdError = nulErr;
    si.hStdInput = GetStdHandle(STD_INPUT_HANDLE);

    PROCESS_INFORMATION pi{};
    std::vector<char> mutableCmd(cmdline.begin(), cmdline.end());
    mutableCmd.push_back('\0');
    BOOL ok = CreateProcessA(nullptr, mutableCmd.data(), nullptr, nullptr, TRUE,
                             CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi);
    CloseHandle(writeEnd);
    if (nulErr != INVALID_HANDLE_VALUE) CloseHandle(nulErr);
    if (!ok) {
        CloseHandle(readEnd);
        return false;
    }
    CloseHandle(pi.hThread);
    out.hProcess = pi.hProcess;
    out.hRead = readEnd;
    return true;
}

bool spawnProcessToStdin(const std::vector<std::string>& args, ChildProcess& out) {
    if (args.empty()) return false;
    SECURITY_ATTRIBUTES sa{};
    sa.nLength = sizeof sa;
    sa.bInheritHandle = TRUE;
    HANDLE readEnd = nullptr, writeEnd = nullptr;
    if (!CreatePipe(&readEnd, &writeEnd, &sa, 0)) return false;
    SetHandleInformation(writeEnd, HANDLE_FLAG_INHERIT, 0);

    std::string cmdline;
    for (size_t i = 0; i < args.size(); ++i) {
        if (i) cmdline += ' ';
        cmdline += quoteArg(args[i]);
    }
    STARTUPINFOA si{};
    si.cb = sizeof si;
    si.dwFlags = STARTF_USESTDHANDLES;
    si.hStdInput = readEnd;
    // Null handles are not valid std handles for a child; send its output to
    // the null device so the encoder never trips on a missing handle.
    HANDLE nul = CreateFileA("NUL", GENERIC_WRITE, FILE_SHARE_WRITE, &sa, OPEN_EXISTING, 0, nullptr);
    si.hStdOutput = nul;
    si.hStdError = nul;
    PROCESS_INFORMATION pi{};
    std::vector<char> mutableCmd(cmdline.begin(), cmdline.end());
    mutableCmd.push_back('\0');
    BOOL ok = CreateProcessA(nullptr, mutableCmd.data(), nullptr, nullptr, TRUE, CREATE_NO_WINDOW,
                             nullptr, nullptr, &si, &pi);
    CloseHandle(readEnd);
    if (nul != INVALID_HANDLE_VALUE) CloseHandle(nul);
    if (!ok) { CloseHandle(writeEnd); return false; }
    CloseHandle(pi.hThread);
    out.hProcess = pi.hProcess;
    out.hWrite = writeEnd;
    return true;
}

bool writeProcess(ChildProcess& p, const void* data, size_t bytes) {
    if (!p.hWrite) return false;
    const char* ptr = (const char*)data;
    size_t left = bytes;
    while (left > 0) {
        DWORD wrote = 0;
        if (!WriteFile((HANDLE)p.hWrite, ptr, (DWORD)left, &wrote, nullptr)) return false;
        if (wrote == 0) return false;
        ptr += wrote;
        left -= wrote;
    }
    return true;
}

long readProcess(ChildProcess& p, void* buffer, size_t bytes) {
    if (!p.hRead) return 0;
    DWORD got = 0;
    if (!ReadFile((HANDLE)p.hRead, buffer, (DWORD)bytes, &got, nullptr)) return 0;
    return (long)got;
}

void closeProcess(ChildProcess& p) {
    if (p.hWrite) { CloseHandle((HANDLE)p.hWrite); p.hWrite = nullptr; }
    if (p.hRead) { CloseHandle((HANDLE)p.hRead); p.hRead = nullptr; }
    if (p.hProcess) {
        WaitForSingleObject((HANDLE)p.hProcess, 2000);
        CloseHandle((HANDLE)p.hProcess);
        p.hProcess = nullptr;
    }
}

} // namespace goby
