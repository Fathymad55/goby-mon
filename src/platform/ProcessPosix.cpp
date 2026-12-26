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

long readProcess(ChildProcess& p, void* buffer, size_t bytes) {
    if (p.fd < 0) return 0;
    ssize_t n = read(p.fd, buffer, bytes);
    return (long)n;
}

void closeProcess(ChildProcess& p) {
    if (p.fd >= 0) { close(p.fd); p.fd = -1; }
    if (p.pid > 0) { waitpid(p.pid, nullptr, 0); p.pid = -1; }
}

} // namespace goby
