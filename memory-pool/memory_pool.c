#include "memory_pool.h"

#include <errno.h>
#include <inttypes.h>
#include <stdint.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/param.h>
#include <unistd.h>
#include <time.h>

#define ALIGNMENT 16UL
#define GUARD_PATTERN 0xDEADC0DECAFEBABEULL
#define GUARD_SIZE (sizeof(uint64_t))

typedef struct block_header block_header_t;

struct block_header {
    size_t size;               /* total block size including header and guards */
    size_t requested;          /* user requested size */
    block_header_t *prev_phys; /* previous block in physical memory */
    block_header_t *next_phys; /* next block in physical memory */
    block_header_t *prev_free; /* previous block in free list */
    block_header_t *next_free; /* next block in free list */
    int is_free;               /* flag indicating free or allocated */
};

typedef struct external_block {
    void *raw;
    void *user_ptr;
    uint64_t *head_guard;
    uint64_t *tail_guard;
    size_t size;
    size_t aligned_size;
    struct external_block *next;
    int in_use;
} external_block_t;

struct memory_pool {
    uint8_t *base;
    size_t total_size;
    size_t min_unit;
    size_t max_unit;
    size_t min_block_size;
    size_t class_count;
    block_header_t **free_lists;
    block_header_t *first_block;
    block_header_t *last_block;
    size_t used_bytes;
    pthread_mutex_t mutex;
    external_block_t *external_head;
    size_t external_in_use;
};

#define BLOCK_GUARD_HEAD(block) ((uint64_t *)((uint8_t *)(block) + sizeof(block_header_t)))
#define BLOCK_PAYLOAD(block) ((void *)((uint8_t *)(block) + sizeof(block_header_t) + GUARD_SIZE))
#define BLOCK_GUARD_TAIL(block) ((uint64_t *)((uint8_t *)(block) + (block)->size - GUARD_SIZE))
#define BLOCK_HEADER_FROM_PAYLOAD(ptr)                                                                         \
    ((block_header_t *)((uint8_t *)(ptr) - sizeof(block_header_t) - GUARD_SIZE))

static size_t align_up(size_t value, size_t alignment)
{
    return (value + alignment - 1UL) & ~(alignment - 1UL);
}

static uintptr_t align_up_ptr(uintptr_t value, size_t alignment)
{
    return (value + alignment - 1U) & ~(alignment - 1U);
}

static size_t payload_capacity(const block_header_t *block)
{
    if (!block) {
        return 0U;
    }
    if (block->size <= sizeof(block_header_t) + (2U * GUARD_SIZE)) {
        return 0U;
    }
    return block->size - sizeof(block_header_t) - (2U * GUARD_SIZE);
}

static void set_guards(block_header_t *block)
{
    uint64_t *front = BLOCK_GUARD_HEAD(block);
    uint64_t *rear = BLOCK_GUARD_TAIL(block);
    *front = GUARD_PATTERN;
    *rear = GUARD_PATTERN;
}

static int check_guards(const block_header_t *block)
{
    const uint64_t *front = BLOCK_GUARD_HEAD(block);
    const uint64_t *rear = BLOCK_GUARD_TAIL(block);
    return (*front == GUARD_PATTERN) && (*rear == GUARD_PATTERN);
}

static size_t compute_class_count(size_t min_unit, size_t max_unit)
{
    size_t classes = 0U;
    size_t current = min_unit;
    while (current <= max_unit) {
        classes++;
        if (current > (SIZE_MAX / 2U)) {
            break;
        }
        current <<= 1U;
    }
    return classes;
}

static size_t class_index_for(const memory_pool_t *pool, size_t size)
{
    size_t target = align_up(size, pool->min_unit);
    size_t current = pool->min_unit;
    size_t idx = 0U;
    while ((idx + 1U) < pool->class_count && current < target) {
        current <<= 1U;
        idx++;
    }
    return idx;
}

static void remove_from_free_list(memory_pool_t *pool, block_header_t *block)
{
    if (!block || !block->is_free) {
        return;
    }
    size_t idx = class_index_for(pool, payload_capacity(block));
    if (pool->free_lists[idx] == block) {
        pool->free_lists[idx] = block->next_free;
    }
    if (block->prev_free) {
        block->prev_free->next_free = block->next_free;
    }
    if (block->next_free) {
        block->next_free->prev_free = block->prev_free;
    }
    block->prev_free = NULL;
    block->next_free = NULL;
}

static void insert_into_free_list(memory_pool_t *pool, block_header_t *block)
{
    if (!block) {
        return;
    }
    block->is_free = 1;
    block->requested = 0U;
    set_guards(block);

    size_t idx = class_index_for(pool, payload_capacity(block));
    block->next_free = pool->free_lists[idx];
    block->prev_free = NULL;
    if (pool->free_lists[idx]) {
        pool->free_lists[idx]->prev_free = block;
    }
    pool->free_lists[idx] = block;
}

static block_header_t *split_block(memory_pool_t *pool, block_header_t *block, size_t desired_total)
{
    if (!block) {
        return NULL;
    }
    size_t remaining = block->size - desired_total;
    if (remaining < pool->min_block_size) {
        return block;
    }

    block_header_t *new_block = (block_header_t *)((uint8_t *)block + desired_total);
    memset(new_block, 0, sizeof(*new_block));
    new_block->size = remaining;
    new_block->prev_phys = block;
    new_block->next_phys = block->next_phys;
    new_block->is_free = 1;
    set_guards(new_block);

    if (block->next_phys) {
        block->next_phys->prev_phys = new_block;
    } else {
        pool->last_block = new_block;
    }
    block->next_phys = new_block;
    block->size = desired_total;
    set_guards(block);

    insert_into_free_list(pool, new_block);
    return block;
}

static block_header_t *coalesce(memory_pool_t *pool, block_header_t *block)
{
    if (!block) {
        return NULL;
    }

    block_header_t *next = block->next_phys;
    if (next && next->is_free) {
        remove_from_free_list(pool, next);
        block->size += next->size;
        block->next_phys = next->next_phys;
        if (next->next_phys) {
            next->next_phys->prev_phys = block;
        } else {
            pool->last_block = block;
        }
    }

    block_header_t *prev = block->prev_phys;
    if (prev && prev->is_free) {
        remove_from_free_list(pool, prev);
        prev->size += block->size;
        prev->next_phys = block->next_phys;
        if (block->next_phys) {
            block->next_phys->prev_phys = prev;
        } else {
            pool->last_block = prev;
        }
        block = prev;
    }

    set_guards(block);
    return block;
}

static void initialise_first_block(memory_pool_t *pool)
{
    block_header_t *block = (block_header_t *)pool->base;
    memset(block, 0, sizeof(*block));
    block->size = pool->total_size;
    block->prev_phys = NULL;
    block->next_phys = NULL;
    block->is_free = 1;
    set_guards(block);

    pool->first_block = block;
    pool->last_block = block;
    insert_into_free_list(pool, block);
}

static void log_message(const char *fmt, ...)
{
    FILE *file = fopen("pool_leaks.log", "a");
    if (!file) {
        return;
    }
    va_list args;
    va_start(args, fmt);
    vfprintf(file, fmt, args);
    va_end(args);
    fclose(file);
}

memory_pool_t *pool_create(size_t total_size, size_t min_unit, size_t max_unit)
{
    if (min_unit == 0U || max_unit == 0U || total_size == 0U || min_unit > max_unit || max_unit > total_size) {
        return NULL;
    }

    size_t page_size = (size_t)getpagesize();
    total_size = align_up(total_size, page_size);
    min_unit = align_up(min_unit, ALIGNMENT);
    max_unit = align_up(max_unit, ALIGNMENT);

    memory_pool_t *pool = (memory_pool_t *)calloc(1U, sizeof(memory_pool_t));
    if (!pool) {
        return NULL;
    }

    pool->class_count = compute_class_count(min_unit, max_unit);
    pool->free_lists = (block_header_t **)calloc(pool->class_count, sizeof(block_header_t *));
    if (!pool->free_lists) {
        free(pool);
        return NULL;
    }

    void *region = mmap(NULL, total_size, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (region == MAP_FAILED) {
        free(pool->free_lists);
        free(pool);
        return NULL;
    }

    pthread_mutex_init(&pool->mutex, NULL);
    pool->base = (uint8_t *)region;
    pool->total_size = total_size;
    pool->min_unit = min_unit;
    pool->max_unit = max_unit;
    pool->min_block_size = align_up(min_unit + sizeof(block_header_t) + (2U * GUARD_SIZE), ALIGNMENT);
    pool->used_bytes = 0U;
    pool->external_head = NULL;
    pool->external_in_use = 0U;

    initialise_first_block(pool);
    return pool;
}

static void destroy_external_blocks(memory_pool_t *pool)
{
    external_block_t *iter = pool->external_head;
    while (iter) {
        external_block_t *next = iter->next;
        if (iter->in_use) {
            log_message("[leak] external block %p size %zu not freed\n", iter->user_ptr, iter->size);
        }
        free(iter->raw);
        free(iter);
        iter = next;
    }
    pool->external_head = NULL;
    pool->external_in_use = 0U;
}

void pool_destroy(memory_pool_t *pool)
{
    if (!pool) {
        return;
    }
    pthread_mutex_lock(&pool->mutex);

    block_header_t *block = pool->first_block;
    while (block) {
        if (!block->is_free) {
            log_message("[leak] pool block %p size %zu not freed\n", BLOCK_PAYLOAD(block), block->requested);
        }
        block = block->next_phys;
    }

    destroy_external_blocks(pool);

    pthread_mutex_unlock(&pool->mutex);
    pthread_mutex_destroy(&pool->mutex);

    munmap(pool->base, pool->total_size);
    free(pool->free_lists);
    free(pool);
}

static external_block_t *create_external_block(size_t size)
{
    external_block_t *node = (external_block_t *)calloc(1U, sizeof(external_block_t));
    if (!node) {
        return NULL;
    }
    size_t aligned = align_up(size, sizeof(uint64_t));
    size_t total = aligned + (2U * GUARD_SIZE);
    void *raw_ptr = NULL;
    if (posix_memalign(&raw_ptr, sizeof(uint64_t), total) != 0) {
        raw_ptr = malloc(total);
        if (!raw_ptr) {
            free(node);
            return NULL;
        }
    }
    uint8_t *raw = (uint8_t *)raw_ptr;
    node->raw = raw;
    node->user_ptr = raw + GUARD_SIZE;
    node->size = size;
    node->aligned_size = aligned;
    node->in_use = 1;
    node->head_guard = (uint64_t *)raw;
    node->tail_guard = (uint64_t *)(raw + GUARD_SIZE + aligned);
    *(node->head_guard) = GUARD_PATTERN;
    *(node->tail_guard) = GUARD_PATTERN;
    return node;
}

static void append_external_block(memory_pool_t *pool, external_block_t *node)
{
    node->next = pool->external_head;
    pool->external_head = node;
    pool->external_in_use++;
}

static void *alloc_external(memory_pool_t *pool, size_t size)
{
    external_block_t *node = create_external_block(size);
    if (!node) {
        return NULL;
    }
    append_external_block(pool, node);
    return node->user_ptr;
}

static int free_external(memory_pool_t *pool, void *ptr)
{
    external_block_t *prev = NULL;
    external_block_t *iter = pool->external_head;
    while (iter) {
        if (iter->user_ptr == ptr) {
            if (!iter->in_use) {
                return -1;
            }
            if (*(iter->head_guard) != GUARD_PATTERN || *(iter->tail_guard) != GUARD_PATTERN) {
                log_message("[error] guard mismatch on external block %p\n", ptr);
            }

            iter->in_use = 0;
            pool->external_in_use--;

            if (prev) {
                prev->next = iter->next;
            } else {
                pool->external_head = iter->next;
            }
            free(iter->raw);
            free(iter);
            return 0;
        }
        prev = iter;
        iter = iter->next;
    }
    return 1;
}

void *pool_alloc(memory_pool_t *pool, size_t size)
{
    if (!pool || size == 0U) {
        return NULL;
    }

    pthread_mutex_lock(&pool->mutex);

    if (size > pool->max_unit) {
        void *ext = alloc_external(pool, size);
        pthread_mutex_unlock(&pool->mutex);
        return ext;
    }

    if (!pool->base || pool->total_size == 0U) {
        pthread_mutex_unlock(&pool->mutex);
        return NULL;
    }

    size_t aligned_size = align_up(size, pool->min_unit);
    size_t total_needed = align_up(aligned_size + sizeof(block_header_t) + (2U * GUARD_SIZE), ALIGNMENT);

    size_t start_idx = class_index_for(pool, aligned_size);
    block_header_t *chosen = NULL;
    for (size_t idx = start_idx; idx < pool->class_count; ++idx) {
        block_header_t *iter = pool->free_lists[idx];
        while (iter) {
            if (payload_capacity(iter) >= aligned_size) {
                chosen = iter;
                break;
            }
            iter = iter->next_free;
        }
        if (chosen) {
            break;
        }
    }

    if (!chosen) {
        pthread_mutex_unlock(&pool->mutex);
        return NULL;
    }

    remove_from_free_list(pool, chosen);
    chosen = split_block(pool, chosen, total_needed);
    chosen->is_free = 0;
    chosen->requested = size;
    set_guards(chosen);

    pool->used_bytes += size;

    void *payload = BLOCK_PAYLOAD(chosen);
    pthread_mutex_unlock(&pool->mutex);
    return payload;
}

static int block_belongs_to_pool(const memory_pool_t *pool, const block_header_t *block)
{
    const uint8_t *ptr = (const uint8_t *)block;
    return (ptr >= pool->base) && (ptr < (pool->base + pool->total_size));
}

void pool_free(memory_pool_t *pool, void *ptr)
{
    if (!pool || !ptr) {
        return;
    }

    pthread_mutex_lock(&pool->mutex);

    int ext = free_external(pool, ptr);
    if (ext == 0) {
        pthread_mutex_unlock(&pool->mutex);
        return;
    }
    if (ext == -1) {
        log_message("[error] double free detected on external block %p\n", ptr);
        pthread_mutex_unlock(&pool->mutex);
        return;
    }

    block_header_t *block = BLOCK_HEADER_FROM_PAYLOAD(ptr);
    if (!block_belongs_to_pool(pool, block)) {
        log_message("[error] pointer %p does not belong to pool\n", ptr);
        pthread_mutex_unlock(&pool->mutex);
        return;
    }

    if (block->is_free) {
        log_message("[error] double free detected on pool block %p\n", ptr);
        pthread_mutex_unlock(&pool->mutex);
        return;
    }

    if (!check_guards(block)) {
        log_message("[error] guard mismatch for block %p\n", ptr);
    }

    pool->used_bytes -= block->requested;
    block->requested = 0U;
    block->is_free = 1;
    block->prev_free = NULL;
    block->next_free = NULL;

    block = coalesce(pool, block);
    insert_into_free_list(pool, block);

    pthread_mutex_unlock(&pool->mutex);
}

static size_t count_free_blocks(memory_pool_t *pool, size_t *max_free)
{
    size_t count = 0U;
    size_t max_size = 0U;
    block_header_t *block = pool->first_block;
    while (block) {
        if (block->is_free) {
            ++count;
            size_t payload = payload_capacity(block);
            if (payload > max_size) {
                max_size = payload;
            }
        }
        block = block->next_phys;
    }
    if (max_free) {
        *max_free = max_size;
    }
    return count;
}

pool_stats_t *pool_get_stats(memory_pool_t *pool)
{
    if (!pool) {
        return NULL;
    }
    pthread_mutex_lock(&pool->mutex);

    pool_stats_t *stats = (pool_stats_t *)calloc(1U, sizeof(pool_stats_t));
    if (!stats) {
        pthread_mutex_unlock(&pool->mutex);
        return NULL;
    }

    stats->total_capacity = pool->total_size;
    stats->used_capacity = pool->used_bytes;
    stats->free_blocks = count_free_blocks(pool, &stats->max_contiguous_free);
    stats->external_in_use = pool->external_in_use;

    pthread_mutex_unlock(&pool->mutex);
    return stats;
}

static bool validate_free_lists(memory_pool_t *pool)
{
    size_t visited = 0U;
    block_header_t *block = pool->first_block;
    while (block) {
        if (!check_guards(block)) {
            return false;
        }
        if (block->is_free) {
            ++visited;
        }
        block = block->next_phys;
    }

    size_t counted = 0U;
    for (size_t idx = 0U; idx < pool->class_count; ++idx) {
        block_header_t *iter = pool->free_lists[idx];
        while (iter) {
            if (!iter->is_free) {
                return false;
            }
            ++counted;
            iter = iter->next_free;
        }
    }

    return visited == counted;
}

bool pool_validate(memory_pool_t *pool)
{
    if (!pool) {
        return false;
    }
    pthread_mutex_lock(&pool->mutex);
    bool ok = validate_free_lists(pool);
    pthread_mutex_unlock(&pool->mutex);
    return ok;
}

size_t pool_shrink(memory_pool_t *pool)
{
    if (!pool) {
        return 0U;
    }

    pthread_mutex_lock(&pool->mutex);

    if (!pool->base || pool->total_size == 0U) {
        pthread_mutex_unlock(&pool->mutex);
        return 0U;
    }

    size_t page = (size_t)getpagesize();

    block_header_t *last_used = pool->last_block;
    while (last_used && last_used->is_free) {
        last_used = last_used->prev_phys;
    }

    block_header_t *first_free = last_used ? last_used->next_phys : pool->first_block;
    if (!first_free || !first_free->is_free) {
        pthread_mutex_unlock(&pool->mutex);
        return 0U;
    }

    uintptr_t base_addr = (uintptr_t)pool->base;
    uintptr_t pool_end = base_addr + pool->total_size;
    uintptr_t free_start = (uintptr_t)first_free;
    uintptr_t release_start = align_up_ptr(free_start, page);

    if (release_start >= pool_end) {
        pthread_mutex_unlock(&pool->mutex);
        return 0U;
    }

    size_t release_size = pool_end - release_start;
    release_size -= release_size % page;
    if (release_size == 0U) {
        pthread_mutex_unlock(&pool->mutex);
        return 0U;
    }

    int partial_needed = 0;
    block_header_t *check = first_free;
    while (check) {
        uintptr_t chk_addr = (uintptr_t)check;
        uintptr_t chk_end = chk_addr + check->size;
        if (chk_addr >= release_start) {
            break;
        }
        if (chk_end > release_start) {
            size_t keep = release_start - chk_addr;
            if (keep < pool->min_block_size) {
                pthread_mutex_unlock(&pool->mutex);
                return 0U;
            }
            partial_needed = 1;
            break;
        }
        check = check->next_phys;
    }

    block_header_t *prev = last_used;
    block_header_t *current = first_free;
    block_header_t *new_last = last_used;

    while (current) {
        uintptr_t blk_addr = (uintptr_t)current;
        uintptr_t blk_end = blk_addr + current->size;
        block_header_t *next = current->next_phys;

        if (blk_addr >= release_start) {
            remove_from_free_list(pool, current);
            current = next;
            continue;
        }

        if (blk_end > release_start) {
            remove_from_free_list(pool, current);
            size_t keep = release_start - blk_addr;
            current->size = keep;
            set_guards(current);
            insert_into_free_list(pool, current);
            if (prev) {
                prev->next_phys = current;
                current->prev_phys = prev;
            } else {
                pool->first_block = current;
                current->prev_phys = NULL;
            }
            block_header_t *tail_chain = next;
            while (tail_chain) {
                block_header_t *tmp = tail_chain->next_phys;
                remove_from_free_list(pool, tail_chain);
                tail_chain = tmp;
            }
            current->next_phys = NULL;
            new_last = current;
            break;
        }

        prev = current;
        new_last = current;
        current = next;
    }

    if (!partial_needed) {
        if (prev) {
            prev->next_phys = NULL;
            new_last = prev;
        } else {
            pool->first_block = NULL;
            new_last = NULL;
        }
    }

    pool->last_block = new_last;
    if (!pool->last_block) {
        pool->first_block = NULL;
    }

    munmap((void *)release_start, release_size);
    pool->total_size -= release_size;
    if (pool->total_size == 0U) {
        pool->base = NULL;
        pool->first_block = NULL;
        pool->last_block = NULL;
    }

    pthread_mutex_unlock(&pool->mutex);
    return release_size;
}
