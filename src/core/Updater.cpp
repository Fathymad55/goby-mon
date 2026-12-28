#include "core/Updater.h"

#include "platform/Process.h"

#include <cstdint>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <vector>

#ifdef _WIN32
#include <windows.h>
#include <winsock2.h>
#include <ws2tcpip.h>
typedef int socklen_t;
#else
#include <unistd.h>
#include <netdb.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#endif

namespace fs = std::filesystem;

namespace goby {

namespace {

// ------------------------------------------------------------------ SHA-256
struct Sha256 {
    uint32_t h[8] = {0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
                     0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19};
    uint64_t total = 0;
    unsigned char buf[64];
    size_t used = 0;

    static uint32_t ror(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

    void block(const unsigned char* p) {
        static const uint32_t k[64] = {
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
            0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
            0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
            0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
            0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
            0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
            0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
            0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
            0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
            0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2};
        uint32_t w[64];
        for (int i = 0; i < 16; ++i)
            w[i] = ((uint32_t)p[i * 4] << 24) | ((uint32_t)p[i * 4 + 1] << 16) |
                   ((uint32_t)p[i * 4 + 2] << 8) | p[i * 4 + 3];
        for (int i = 16; i < 64; ++i) {
            uint32_t s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >> 3);
            uint32_t s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16] + s0 + w[i - 7] + s1;
        }
        uint32_t a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
        for (int i = 0; i < 64; ++i) {
            uint32_t S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
            uint32_t ch = (e & f) ^ (~e & g);
            uint32_t t1 = hh + S1 + ch + k[i] + w[i];
            uint32_t S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
            uint32_t mj = (a & b) ^ (a & c) ^ (b & c);
            uint32_t t2 = S0 + mj;
            hh = g; g = f; f = e; e = d + t1;
            d = c; c = b; b = a; a = t1 + t2;
        }
        h[0] += a; h[1] += b; h[2] += c; h[3] += d;
        h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    }

    void add(const void* data, size_t n) {
        const unsigned char* p = (const unsigned char*)data;
        total += n;
        while (n) {
            size_t take = 64 - used;
            if (take > n) take = n;
            memcpy(buf + used, p, take);
            used += take;
            p += take;
            n -= take;
            if (used == 64) { block(buf); used = 0; }
        }
    }

    std::string hex() {
        uint64_t bits = total * 8;
        unsigned char pad = 0x80;
        add(&pad, 1);
        unsigned char zero = 0;
        while (used != 56) add(&zero, 1);
        unsigned char len[8];
        for (int i = 0; i < 8; ++i) len[i] = (unsigned char)(bits >> (56 - i * 8));
        add(len, 8);
        char out[65];
        for (int i = 0; i < 8; ++i) snprintf(out + i * 8, 9, "%08x", h[i]);
        return std::string(out, 64);
    }
};

std::string trim(const std::string& s) {
    size_t a = 0, b = s.size();
    while (a < b && (s[a] == ' ' || s[a] == '\t' || s[a] == '\r' || s[a] == '\n')) ++a;
    while (b > a && (s[b - 1] == ' ' || s[b - 1] == '\t' || s[b - 1] == '\r' || s[b - 1] == '\n')) --b;
    return s.substr(a, b - a);
}

// Which program can fetch a URL on this machine. Empty when none can.
std::string curlBinary() {
#ifdef _WIN32
    const char* candidates[] = {"curl.exe", "C:\\Windows\\System32\\curl.exe"};
#else
    const char* candidates[] = {"curl", "/usr/bin/curl"};
#endif
    for (const char* c : candidates) {
        std::vector<std::string> args = {c, "--version"};
        ChildProcess proc;
        if (!spawnProcess(args, proc)) continue;
        char buf[256];
        long n = readProcess(proc, buf, sizeof buf - 1);
        closeProcess(proc);
        if (n > 0) return c;
    }
    return "";
}

} // namespace

std::string sha256Hex(const void* data, size_t size) {
    Sha256 s;
    s.add(data, size);
    return s.hex();
}

std::string sha256File(const std::string& path) {
    std::ifstream in(path, std::ios::binary);
    if (!in) return "";
    Sha256 s;
    std::vector<char> buf(1 << 16);
    while (in) {
        in.read(buf.data(), (std::streamsize)buf.size());
        std::streamsize n = in.gcount();
        if (n > 0) s.add(buf.data(), (size_t)n);
    }
    return s.hex();
}

UpdateManifest parseManifest(const std::string& text) {
    UpdateManifest m;
    std::istringstream in(text);
    std::string line;
    int lineNo = 0;
    while (std::getline(in, line)) {
        ++lineNo;
        std::string t = trim(line);
        if (t.empty() || t[0] == '#') continue;
        size_t eq = t.find('=');
        if (eq == std::string::npos) {
            m.error = "line " + std::to_string(lineNo) + ": no '='";
            return m;
        }
        std::string key = trim(t.substr(0, eq));
        std::string val = trim(t.substr(eq + 1));
        if (key == "version") {
            m.version = val;
        } else if (key == "base") {
            m.base = val;
            if (!m.base.empty() && m.base.back() != '/') m.base += '/';
        } else if (key == "file") {
            // path|size|sha256
            size_t b1 = val.find('|');
            size_t b2 = b1 == std::string::npos ? std::string::npos : val.find('|', b1 + 1);
            if (b1 == std::string::npos || b2 == std::string::npos) {
                m.error = "line " + std::to_string(lineNo) + ": file needs path|size|sha256";
                return m;
            }
            UpdateFile f;
            f.path = trim(val.substr(0, b1));
            f.size = atoll(trim(val.substr(b1 + 1, b2 - b1 - 1)).c_str());
            f.sha256 = trim(val.substr(b2 + 1));
            if (f.path.empty() || f.sha256.size() != 64) {
                m.error = "line " + std::to_string(lineNo) + ": bad file entry";
                return m;
            }
            m.files.push_back(f);
        }
    }
    if (m.version.empty()) { m.error = "manifest has no version"; return m; }
    if (m.base.empty()) { m.error = "manifest has no base"; return m; }
    m.ok = true;
    return m;
}

UpdatePlan planUpdate(const UpdateManifest& m, const std::string& installDir) {
    UpdatePlan p;
    p.version = m.version;
    for (const UpdateFile& f : m.files) {
        fs::path local = fs::path(installDir) / fs::path(f.path);
        std::string have = fs::exists(local) ? sha256File(local.string()) : std::string();
        if (have == f.sha256) { ++p.sameCount; continue; }
        p.changed.push_back(f);
    }
    p.upToDate = p.changed.empty();
    return p;
}

namespace {

#ifdef _WIN32
struct WinsockOnce {
    WinsockOnce() { WSADATA d; WSAStartup(MAKEWORD(2, 2), &d); }
};
#endif

// A plain HTTP GET, no TLS. Used for http:// URLs so the updater works on a
// machine without curl; https:// still goes through curl, which carries the
// certificates.
bool httpGet(const std::string& url, std::string& body, std::string& error) {
    if (url.rfind("http://", 0) != 0) { error = "not an http url"; return false; }
    std::string rest = url.substr(7);
    size_t slash = rest.find('/');
    std::string hostPort = slash == std::string::npos ? rest : rest.substr(0, slash);
    std::string path = slash == std::string::npos ? "/" : rest.substr(slash);
    std::string host = hostPort;
    std::string port = "80";
    size_t colon = hostPort.rfind(':');
    if (colon != std::string::npos) {
        host = hostPort.substr(0, colon);
        port = hostPort.substr(colon + 1);
    }
#ifdef _WIN32
    static WinsockOnce once;
#endif
    struct addrinfo hints;
    memset(&hints, 0, sizeof hints);
    hints.ai_family = AF_UNSPEC;
    hints.ai_socktype = SOCK_STREAM;
    struct addrinfo* res = nullptr;
    if (getaddrinfo(host.c_str(), port.c_str(), &hints, &res) != 0 || !res) {
        error = "cannot resolve " + host;
        return false;
    }
    int fd = -1;
    for (struct addrinfo* ai = res; ai; ai = ai->ai_next) {
        fd = (int)socket(ai->ai_family, ai->ai_socktype, ai->ai_protocol);
        if (fd < 0) continue;
        if (connect(fd, ai->ai_addr, (socklen_t)ai->ai_addrlen) == 0) break;
#ifdef _WIN32
        closesocket(fd);
#else
        close(fd);
#endif
        fd = -1;
    }
    freeaddrinfo(res);
    if (fd < 0) { error = "cannot connect to " + host; return false; }
    std::string req = "GET " + path + " HTTP/1.0\r\nHost: " + host +
                      "\r\nUser-Agent: goby-mon-updater\r\nConnection: close\r\n\r\n";
    if (send(fd, req.data(), (int)req.size(), 0) < 0) {
        error = "send failed";
#ifdef _WIN32
        closesocket(fd);
#else
        close(fd);
#endif
        return false;
    }
    std::string raw;
    char buf[8192];
    for (;;) {
#ifdef _WIN32
        int n = recv(fd, buf, sizeof buf, 0);
#else
        ssize_t n = recv(fd, buf, sizeof buf, 0);
#endif
        if (n <= 0) break;
        raw.append(buf, (size_t)n);
    }
#ifdef _WIN32
    closesocket(fd);
#else
    close(fd);
#endif
    size_t hdrEnd = raw.find("\r\n\r\n");
    if (hdrEnd == std::string::npos) { error = "no http header"; return false; }
    std::string head = raw.substr(0, hdrEnd);
    if (head.find("200") == std::string::npos) {
        error = "http status: " + head.substr(0, head.find("\r\n"));
        return false;
    }
    body = raw.substr(hdrEnd + 4);
    return true;
}

} // namespace

bool fetchToFile(const std::string& url, const std::string& outPath, std::string& error) {
    if (url.rfind("http://", 0) == 0) {
        std::string body;
        if (!httpGet(url, body, error)) return false;
        std::ofstream out(outPath, std::ios::binary);
        if (!out) { error = "cannot write " + outPath; return false; }
        out.write(body.data(), (std::streamsize)body.size());
        return true;
    }
    std::string curl = curlBinary();
    if (curl.empty()) {
        error = "no curl on this machine";
        return false;
    }
    std::vector<std::string> args = {curl, "-fsSL", "--max-time", "60", "-o", outPath, url};
    ChildProcess proc;
    if (!spawnProcess(args, proc)) {
        error = "could not start curl";
        return false;
    }
    char sink[512];
    while (readProcess(proc, sink, sizeof sink) > 0) {}
    closeProcess(proc);
    if (!fs::exists(outPath)) {
        error = "download produced no file: " + url;
        return false;
    }
    return true;
}

UpdateResult runUpdate(const std::string& manifestUrl, const std::string& installDir,
                       const std::string& currentVersion) {
    UpdateResult r;
    r.fromVersion = currentVersion;
    fs::path staging = fs::path(installDir) / ".update";
    std::error_code ec;
    // A previous update could not delete the replaced exe while it was running;
    // that .old file is dead weight, so it goes now that we are a new process.
    for (const auto& entry : fs::directory_iterator(installDir, ec)) {
        if (entry.path().extension() == ".old") fs::remove(entry.path(), ec);
    }
    fs::remove_all(staging, ec);
    fs::create_directories(staging, ec);

    std::string manifestPath = (staging / "manifest.txt").string();
    std::string err;
    if (!fetchToFile(manifestUrl, manifestPath, err)) {
        r.error = err;
        return r;
    }
    std::ifstream in(manifestPath, std::ios::binary);
    std::stringstream ss;
    ss << in.rdbuf();
    in.close();   // Windows will not delete the staging folder while it is open
    UpdateManifest m = parseManifest(ss.str());
    if (!m.ok) {
        r.error = "bad manifest: " + m.error;
        return r;
    }
    r.checked = true;
    if (m.version == currentVersion) return r;
    UpdatePlan plan = planUpdate(m, installDir);
    if (plan.upToDate) {
        r.toVersion = m.version;
        return r;
    }
    for (const UpdateFile& f : plan.changed) {
        std::string name = fs::path(f.path).filename().string();
        fs::path staged = staging / name;
        std::string dlErr;
        if (!fetchToFile(m.base + f.path, staged.string(), dlErr)) {
            r.error = "download failed for " + f.path + ": " + dlErr;
            return r;
        }
        if (sha256File(staged.string()) != f.sha256) {
            r.error = "hash mismatch for " + f.path;
            return r;
        }
        fs::path target = fs::path(installDir) / fs::path(f.path);
        fs::create_directories(target.parent_path(), ec);
        // Windows cannot overwrite a running exe: move the old one aside first.
        fs::path old = target;
        old += ".old";
        fs::remove(old, ec);
        fs::rename(target, old, ec);
        fs::copy_file(staged, target, fs::copy_options::overwrite_existing, ec);
        if (ec) {
            r.error = "could not replace " + f.path + ": " + ec.message();
            return r;
        }
        fs::remove(old, ec);
        ++r.filesReplaced;
        r.replaced.push_back(f.path);
    }
    fs::remove_all(staging, ec);
    r.updated = true;
    r.toVersion = m.version;
    return r;
}

std::string executablePath() {
#ifdef _WIN32
    wchar_t buf[MAX_PATH];
    DWORD n = GetModuleFileNameW(nullptr, buf, MAX_PATH);
    if (n == 0) return "";
    char utf8[MAX_PATH * 4];
    WideCharToMultiByte(CP_UTF8, 0, buf, -1, utf8, sizeof utf8, nullptr, nullptr);
    return utf8;
#else
    char buf[4096];
    ssize_t n = readlink("/proc/self/exe", buf, sizeof buf - 1);
    if (n <= 0) return "";
    buf[n] = 0;
    return buf;
#endif
}

} // namespace goby
