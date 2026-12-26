cmake_minimum_required(VERSION 3.16)
project(goby_native CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_BUILD_TYPE Release)
add_compile_options(-Wall -Wextra -Wno-unused-parameter -O2)

# Dev headers/libs for X11, FreeType and ALSA are extracted into a local sysroot
# because this sandbox has no root and no apt install. On a normal machine these
# come from the system and GOBY_SYSROOT can stay empty.
if(DEFINED ENV{GOBY_SYSROOT})
  set(GOBY_SYSROOT $ENV{GOBY_SYSROOT})
  include_directories(${GOBY_SYSROOT}/usr/include
                      ${GOBY_SYSROOT}/usr/include/freetype2
                      ${GOBY_SYSROOT}/usr/include/x86_64-linux-gnu)
  link_directories(${GOBY_SYSROOT}/usr/lib/x86_64-linux-gnu)
else()
  include_directories(/usr/include/freetype2)
endif()

include_directories(${CMAKE_SOURCE_DIR}/src)

find_package(Threads REQUIRED)

add_executable(goby-native
  src/main.cpp
  src/core/Model.cpp
  src/media/Streams.cpp
  src/ui/Painter.cpp
  src/ui/App.cpp
  src/platform/X11Window.cpp
)
target_link_libraries(goby-native PRIVATE X11 freetype asound Threads::Threads)
