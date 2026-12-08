#include <inttypes.h>
#include <stdio.h>
#include <sys/neutrino.h>
#include <sys/syspage.h>
#include <time.h>

int main(void) {
    uint64_t cps = SYSPAGE_ENTRY(qtime)->cycles_per_sec;
    uint64_t start_cycles = ClockCycles();

    struct timespec res;
    if (clock_getres(CLOCK_MONOTONIC, &res) == 0) {
        printf("CLOCK_MONOTONIC resolution: %ld ns\n", res.tv_nsec);
    }

    uint64_t end_cycles = ClockCycles();
    printf("QNX ClockCycles frequency: %" PRIu64 " Hz (sample delta: %" PRIu64 " cycles)\n",
           cps, (end_cycles - start_cycles));
    return 0;
}
