#include "memory_pool.h"

#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define THREAD_COUNT 4
#define ITERATIONS 10000
#define SLOT_COUNT 128

typedef struct thread_payload {
    memory_pool_t *pools[2];
    void *slots[SLOT_COUNT];
    int slot_pool[SLOT_COUNT];
} thread_payload_t;

static size_t random_size(void)
{
    int large = rand() % 100;
    if (large < 20) {
        return (size_t)(1024 + (rand() % 4096));
    }
    return (size_t)(16 + (rand() % 1024));
}

static void *worker_thread(void *arg)
{
    thread_payload_t *payload = (thread_payload_t *)arg;
    memset(payload->slots, 0, sizeof(payload->slots));
    memset(payload->slot_pool, -1, sizeof(payload->slot_pool));

    for (int i = 0; i < ITERATIONS; ++i) {
        int slot_index = rand() % SLOT_COUNT;
        int pool_index = rand() % 2;
        memory_pool_t *pool = payload->pools[pool_index];

        if (payload->slots[slot_index]) {
            int existing_pool = payload->slot_pool[slot_index];
            if (existing_pool >= 0 && existing_pool < 2) {
                pool_free(payload->pools[existing_pool], payload->slots[slot_index]);
            }
            payload->slots[slot_index] = NULL;
            payload->slot_pool[slot_index] = -1;
        } else {
            size_t req = random_size();
            void *ptr = pool_alloc(pool, req);
            if (ptr) {
                payload->slots[slot_index] = ptr;
                payload->slot_pool[slot_index] = pool_index;
                memset(ptr, 0xA5, (req < 256) ? req : 256); /* touch memory */
            }
        }
    }

    for (int i = 0; i < SLOT_COUNT; ++i) {
        if (payload->slots[i]) {
            int pool_idx = payload->slot_pool[i];
            if (pool_idx >= 0 && pool_idx < 2) {
                pool_free(payload->pools[pool_idx], payload->slots[i]);
            }
            payload->slots[i] = NULL;
            payload->slot_pool[i] = -1;
        }
    }

    return NULL;
}

int main(void)
{
    srand((unsigned int)time(NULL));

    memory_pool_t *pool_a = pool_create(4UL * 1024UL * 1024UL, 32U, 1024U);
    memory_pool_t *pool_b = pool_create(2UL * 1024UL * 1024UL, 64U, 2048U);

    if (!pool_a || !pool_b) {
        fprintf(stderr, "failed to create memory pools\n");
        return EXIT_FAILURE;
    }

    pthread_t threads[THREAD_COUNT];
    thread_payload_t payloads[THREAD_COUNT];

    for (int i = 0; i < THREAD_COUNT; ++i) {
        payloads[i].pools[0] = pool_a;
        payloads[i].pools[1] = pool_b;
        if (pthread_create(&threads[i], NULL, worker_thread, &payloads[i]) != 0) {
            fprintf(stderr, "failed to create thread\n");
            return EXIT_FAILURE;
        }
    }

    for (int i = 0; i < THREAD_COUNT; ++i) {
        pthread_join(threads[i], NULL);
    }

    pool_stats_t *stats_a = pool_get_stats(pool_a);
    pool_stats_t *stats_b = pool_get_stats(pool_b);

    printf("Pool A: total=%zu used=%zu free_blocks=%zu max_free=%zu external=%zu\n",
           stats_a->total_capacity,
           stats_a->used_capacity,
           stats_a->free_blocks,
           stats_a->max_contiguous_free,
           stats_a->external_in_use);

    printf("Pool B: total=%zu used=%zu free_blocks=%zu max_free=%zu external=%zu\n",
           stats_b->total_capacity,
           stats_b->used_capacity,
           stats_b->free_blocks,
           stats_b->max_contiguous_free,
           stats_b->external_in_use);

    free(stats_a);
    free(stats_b);

    if (!pool_validate(pool_a) || !pool_validate(pool_b)) {
        fprintf(stderr, "pool validation failed\n");
    }

    size_t shrink_a = pool_shrink(pool_a);
    size_t shrink_b = pool_shrink(pool_b);

    printf("Shrink: pool A %zu bytes, pool B %zu bytes\n", shrink_a, shrink_b);

    pool_destroy(pool_a);
    pool_destroy(pool_b);

    printf("Leak log written to pool_leaks.log (if any leaks detected).\n");
    return EXIT_SUCCESS;
}
