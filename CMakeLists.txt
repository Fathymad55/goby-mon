cmake_minimum_required(VERSION 3.16)
project(goby_native CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()

add_compile_options(-Wall -Wextra -Wno-unused-parameter -O2)

include_directories(${CMAKE_SOURCE_DIR}/src)

set(SOURCES
  src/main.cpp
  src/core/Model.cpp
  src/core/ColorPresets.cpp
  src/core/Presets.cpp
  src/core/Versions.cpp
  src/core/Updater.cpp
  src/core/Project.cpp
  src/core/Settings.cpp
  src/core/FadePresets.cpp
  src/core/FadePresets.cpp
  src/media/Streams.cpp
  src/media/Diag.cpp
  src/media/ImageCache.cpp
  src/media/Mixer.cpp
  src/media/AudioFx.cpp
  src/media/Lut.cpp
  src/media/Exporter.cpp
  src/media/GifWriter.cpp
  src/ui/Painter.cpp
  src/ui/App.cpp
  src/ui/TextShaper.cpp
  src/ui/Overlay.cpp
  src/ui/Compositor.cpp
  src/ui/Theme.cpp
  src/ui/ColorPicker.cpp
  src/ui/Icons.cpp
  src/ui/Logo.cpp
  src/ui/Type.cpp
  src/ui/Strings.cpp
  src/tools/ToolRegistry.cpp
  src/core/Chart.cpp
  src/tools/ChartTool.cpp
)

if(WIN32)
  # Cross-compiled with MinGW-w64 from the sandbox, or built with MSVC on a
  # normal Windows machine.
  list(APPEND SOURCES
    src/platform/WindowWin32.cpp
    src/platform/ProcessWin32.cpp
    src/platform/AudioWin32.cpp
    src/platform/PathsWin32.cpp
  )
  # FreeType, built for Windows as a static library (see README).
  if(DEFINED ENV{GOBY_FREETYPE_WIN})
    set(FT $ENV{GOBY_FREETYPE_WIN})
    include_directories(${FT}/include/freetype2)
    link_directories(${FT}/lib)
  endif()
  # HarfBuzz and FriBidi, built for Windows as static libraries.
  if(DEFINED ENV{GOBY_HB_WIN})
    set(HB $ENV{GOBY_HB_WIN})
    include_directories(${HB}/include)
    link_directories(${HB}/lib)
  endif()
  if(DEFINED ENV{GOBY_FB_WIN})
    set(FB $ENV{GOBY_FB_WIN})
    include_directories(${FB}/include)
    link_directories(${FB}/lib)
  endif()
  # Two binaries from one source set: the windowed app, and a console build that
  # can run --selftest and print to a terminal (used for Windows verification).
  add_executable(goby-native WIN32 ${SOURCES})
  # Static runtime: the .exe must not need libstdc++-6.dll or libgcc DLLs.
  target_link_options(goby-native PRIVATE -static -static-libgcc -static-libstdc++)
  target_link_libraries(goby-native PRIVATE freetype harfbuzz fribidi winmm gdi32 user32 shell32 ws2_32)
  set_target_properties(goby-native PROPERTIES SUFFIX ".exe")

  add_executable(goby-native-test ${SOURCES})
  target_link_options(goby-native-test PRIVATE -static -static-libgcc -static-libstdc++)
  target_link_libraries(goby-native-test PRIVATE freetype harfbuzz fribidi winmm gdi32 user32 shell32 ws2_32)
  set_target_properties(goby-native-test PROPERTIES SUFFIX ".exe")
else()
  list(APPEND SOURCES
    src/platform/WindowX11.cpp
    src/platform/ProcessPosix.cpp
    src/platform/AudioPosix.cpp
    src/platform/PathsPosix.cpp
  )
  if(DEFINED ENV{GOBY_SYSROOT})
    set(GOBY_SYSROOT $ENV{GOBY_SYSROOT})
    include_directories(${GOBY_SYSROOT}/usr/include
                        ${GOBY_SYSROOT}/usr/include/freetype2
                        ${GOBY_SYSROOT}/usr/include/x86_64-linux-gnu)
    link_directories(${GOBY_SYSROOT}/usr/lib/x86_64-linux-gnu)
  else()
    include_directories(/usr/include/freetype2)
  endif()
  find_package(Threads REQUIRED)
  add_executable(goby-native ${SOURCES})
  target_link_libraries(goby-native PRIVATE X11 freetype harfbuzz fribidi asound Threads::Threads)
endif()
