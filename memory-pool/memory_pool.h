#ifndef MEMORY_POOL_H
#define MEMORY_POOL_H

#include <stddef.h>
#include <stdbool.h>
#include <pthread.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct memory_pool memory_pool_t;

typedef struct pool_stats {
    size_t total_capacity;
    size_t used_capacity;
    size_t free_blocks;
    size_t max_contiguous_free;
    size_t external_in_use;
} pool_stats_t;

memory_pool_t *pool_create(size_t total_size, size_t min_unit, size_t max_unit);

void pool_destroy(memory_pool_t *pool);

void *pool_alloc(memory_pool_t *pool, size_t size);

void pool_free(memory_pool_t *pool, void *ptr);

size_t pool_shrink(memory_pool_t *pool);

pool_stats_t *pool_get_stats(memory_pool_t *pool);

bool pool_validate(memory_pool_t *pool);

#ifdef __cplusplus
}
#endif

#endif /* MEMORY_POOL_H */
