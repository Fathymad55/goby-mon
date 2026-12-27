#include "platform/Process.h"

#include <fcntl.h>
#include <sys/wait.h>
#include <unistd.h>

namespace goby {

bool spawnProcess(const std::vector<std::string>& args, ChildProcess& out) {
    int fds[2];
    if (pipe(fds) != 0) return false;
    pid_t pid = fork();
    if (pid < 0) { close(fds[0]); close(fds[1]); return false; }
    if (pid == 0) {
        dup2(fds[1], STDOUT_FILENO);
        int devnull = open("/dev/null", O_WRONLY);
        if (devnull >= 0) dup2(devnull, STDERR_FILENO);
        close(fds[0]);
        close(fds[1]);
        std::vector<char*> argv;
        argv.reserve(args.size() + 1);
        for (const auto& a : args) argv.push_back(const_cast<char*>(a.c_str()));
        argv.push_back(nullptr);
        execvp(argv[0], argv.data());
        _exit(127);
    }
    close(fds[1]);
    out.fd = fds[0];
    out.pid = (int)pid;
    return true;
}

bool spawnProcessToStdin(const std::vector<std::string>& args, ChildProcess& out) {
    int fds[2];
    if (pipe(fds) != 0) return false;
    pid_t pid = fork();
    if (pid < 0) { close(fds[0]); close(fds[1]); return false; }
    if (pid == 0) {
        dup2(fds[0], STDIN_FILENO);
        int devnull = open("/dev/null", O_WRONLY);
        if (devnull >= 0) { dup2(devnull, STDOUT_FILENO); dup2(devnull, STDERR_FILENO); }
        close(fds[0]);
        close(fds[1]);
        std::vector<char*> argv;
        argv.reserve(args.size() + 1);
        for (const auto& a : args) argv.push_back(const_cast<char*>(a.c_str()));
        argv.push_back(nullptr);
        execvp(argv[0], argv.data());
        _exit(127);
    }
    close(fds[0]);
    out.writeFd = fds[1];
    out.pid = (int)pid;
    return true;
}

bool writeProcess(ChildProcess& p, const void* data, size_t bytes) {
    if (p.writeFd < 0) return false;
    const char* ptr = (const char*)data;
    size_t left = bytes;
    while (left > 0) {
        ssize_t n = write(p.writeFd, ptr, left);
        if (n <= 0) return false;
        ptr += n;
        left -= (size_t)n;
    }
    return true;
}

long readProcess(ChildProcess& p, void* buffer, size_t bytes) {
    if (p.fd < 0) return 0;
    ssize_t n = read(p.fd, buffer, bytes);
    return (long)n;
}

void closeProcess(ChildProcess& p) {
    if (p.writeFd >= 0) { close(p.writeFd); p.writeFd = -1; }
    if (p.fd >= 0) { close(p.fd); p.fd = -1; }
    if (p.pid > 0) { waitpid(p.pid, nullptr, 0); p.pid = -1; }
}

} // namespace goby
