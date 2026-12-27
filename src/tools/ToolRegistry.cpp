#include "tools/ToolModule.h"

namespace goby {

ToolRegistry& ToolRegistry::instance() {
    static ToolRegistry r;
    return r;
}

void ToolRegistry::add(const char* id, std::function<ToolModule*()> factory) {
    ids_.push_back(id);
    factories_.push_back(std::move(factory));
    live_.push_back(nullptr);
}

const char* ToolRegistry::idAt(int i) const {
    if (i < 0 || i >= (int)ids_.size()) return "";
    return ids_[i].c_str();
}

ToolModule* ToolRegistry::get(int i) {
    if (i < 0 || i >= (int)live_.size()) return nullptr;
    return live_[i];
}

ToolModule* ToolRegistry::open(int index, ToolContext& ctx, std::string* error) {
    if (index < 0 || index >= (int)factories_.size()) {
        if (error) *error = "no such tool";
        return nullptr;
    }
    ToolModule*& slot = live_[index];
    if (!slot) {
        // The tool does not exist until this moment: nothing is allocated at
        // startup, which is the whole point of the module system.
        slot = factories_[index]();
        if (!slot) {
            if (error) *error = "the tool could not be created";
            return nullptr;
        }
    }
    if (slot->disabled) {
        if (error) *error = "the tool is disabled after an earlier failure";
        return nullptr;
    }
    // A tool that throws is caught here: it is disabled and reported, and the
    // editor keeps running.
    try {
        if (!slot->open(ctx)) {
            if (error) *error = slot->error();
            return slot;
        }
    } catch (...) {
        slot->disabled = true;
        if (error) *error = "the tool failed to open and was disabled";
        try { slot->close(); } catch (...) { }
    }
    return slot;
}

void ToolRegistry::closeAll() {
    for (auto*& t : live_) {
        if (!t) continue;
        try { t->close(); } catch (...) { }
    }
}

size_t ToolRegistry::totalBytesHeld() const {
    size_t total = 0;
    for (auto* t : live_)
        if (t) total += t->bytesHeld();
    return total;
}

} // namespace goby
