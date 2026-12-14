#ifndef SYMTAB_H
#define SYMTAB_H

#include "spans.h"

typedef struct {
    char id[24];
    char name[64];
    char kind[24];
    char data_type[64];
    char scope[64];
    int line;
    SourceSpan span;
} SymbolEntry;

typedef struct {
    SymbolEntry *items;
    size_t count;
    size_t capacity;
} SymbolTable;

void symtab_init(SymbolTable *tab);
const SymbolEntry *symtab_add(SymbolTable *tab, const char *name, const char *kind,
                              const char *data_type, const char *scope, SourceSpan span);
const SymbolEntry *symtab_lookup(const SymbolTable *tab, const char *name);
void symtab_print_json(FILE *out, const SymbolTable *tab);
void symtab_free(SymbolTable *tab);

#endif /* SYMTAB_H */
