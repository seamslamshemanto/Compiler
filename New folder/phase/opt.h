#ifndef OPT_H
#define OPT_H

#include "tac.h"

typedef struct {
    char id[24];
    int line_no;
    char text[256];
    char pass[48];
    SourceSpan span;
    SourceSpan extra_spans[4];
    size_t extra_count;
} OptInstr;

typedef struct {
    OptInstr *items;
    size_t count;
    size_t capacity;
} OptList;

void opt_run(const TacList *tac, const char *opt_level, OptList *out);
void opt_print_json(FILE *out, const OptList *list);
void opt_free(OptList *list);

#endif /* OPT_H */
