// Child process with a pipe on its stdout. Used to run FFmpeg.
#pragma once

#include <string>
#include <vector>

namespace goby {

struct ChildProcess {
#ifdef _WIN32
    void* hProcess = nullptr;
    void* hRead = nullptr;
    void* hWrite = nullptr;
#else
    int pid = -1;
    int fd = -1;
    int writeFd = -1;
#endif
};

// Arguments are passed as a vector, never through a shell, so a file name can
// never be read as a command on either platform.
bool spawnProcess(const std::vector<std::string>& args, ChildProcess& out);

// Spawns a process whose stdin is a pipe, for feeding raw frames to an encoder.
bool spawnProcessToStdin(const std::vector<std::string>& args, ChildProcess& out);
bool writeProcess(ChildProcess& p, const void* data, size_t bytes);
long readProcess(ChildProcess& p, void* buffer, size_t bytes); // <0 error, 0 EOF
void closeProcess(ChildProcess& p);

} // namespace goby
