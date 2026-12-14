#ifndef CODEGEN_H
#define CODEGEN_H

#include "opt.h"

typedef struct {
    char id[24];
    int line_no;
    char text[256];
    SourceSpan span;
} TargetInstr;

typedef struct {
    TargetInstr *items;
    size_t count;
    size_t capacity;
} TargetList;

void codegen_emit(const OptList *opt, TargetList *out);
void codegen_print_json(FILE *out, const TargetList *list);
void codegen_free(TargetList *list);

#endif /* CODEGEN_H */
