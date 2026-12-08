#include <stdio.h>
#include <sys/utsname.h>

int main(void) {
    struct utsname info;
    if (uname(&info) == 0) {
        printf("hello-qnx running on %s %s (%s)\n", info.sysname, info.release, info.machine);
    } else {
        printf("hello-qnx initialized on QNX Neutrino RTOS\n");
    }
    return 0;
}
