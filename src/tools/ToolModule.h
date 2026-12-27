// The tool module contract. A tool is its own translation unit, declares what it
// needs in a manifest, registers itself, and is created only when the user opens
// it. Nothing in the core knows a tool's internals: the core calls open/close and
// hands over a narrow context.
//
// Rules the contract enforces:
//  - a tool allocates in open() and releases everything in close();
//  - a tool touches the project only through ToolContext, never through globals;
//  - a tool that throws is caught by the host, disabled, and reported in its own
//    panel while every other tool keeps working.
#pragma once

#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace goby {

class TimelineModel;
struct Clip;

enum class ToolCategory { Charts, Map, Characters, ThreeD, Motion, Social, Text, Effects, Count };

// What a tool may read and change. Deliberately small and stable: adding a tool
// never means adding a member here.
struct ToolContext {
    TimelineModel* model = nullptr;
    // The clip the user has selected, or nullptr.
    std::function<Clip*()> selectedClip;
    // Seconds of the playhead, for a tool that places something on the timeline.
    std::function<double()> playhead;
    // Adds a text clip with the given text and duration at the playhead.
    std::function<bool(const std::string& text, double duration)> addTextClip;
    // Reports a message in the status bar.
    std::function<void(const std::string& message, bool isError)> report;
};

class ToolModule {
public:
    virtual ~ToolModule() = default;
    // Manifest.
    virtual const char* id() const = 0;
    virtual const char* nameAr() const = 0;
    virtual const char* nameEn() const = 0;
    virtual ToolCategory category() const = 0;
    // Lifecycle. open() allocates; close() must release everything.
    virtual bool open(ToolContext& ctx) = 0;
    virtual void close() = 0;
    virtual bool isOpen() const = 0;
    // Bytes the tool currently holds, so the host (and a test) can prove the
    // memory comes back down when the tool is closed.
    virtual size_t bytesHeld() const = 0;
    // Draws its own panel inside the given rect. Called only while open.
    virtual void drawPanel(void* painter, int x, int y, int w, int h) = 0;
    // Last error, empty when healthy.
    virtual const char* error() const = 0;
    // A tool that threw once is disabled until it is reset.
    bool disabled = false;
};

// The registry: tools register a factory, the app asks for one when the user
// opens it. Factories are the only thing alive at startup, so no tool pays for
// memory until it is used.
class ToolRegistry {
public:
    static ToolRegistry& instance();
    void add(const char* id, std::function<ToolModule*()> factory);
    int count() const { return (int)factories_.size(); }
    const char* idAt(int i) const;
    // Creates the tool on first use and keeps it, so opening twice reuses the
    // same module; closing releases its resources.
    ToolModule* open(int index, ToolContext& ctx, std::string* error);
    ToolModule* get(int index);
    void closeAll();
    size_t totalBytesHeld() const;

private:
    std::vector<std::string> ids_;
    std::vector<std::function<ToolModule*()>> factories_;
    std::vector<ToolModule*> live_;
};

// Registration helper: one static instance per module.
struct ToolRegistrar {
    ToolRegistrar(const char* id, std::function<ToolModule*()> factory) {
        ToolRegistry::instance().add(id, std::move(factory));
    }
};

} // namespace goby
