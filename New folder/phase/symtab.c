#include "symtab.h"
#include <stdlib.h>
#include <string.h>

void symtab_init(SymbolTable *tab) {
    tab->items = NULL;
    tab->count = 0;
    tab->capacity = 0;
}

const SymbolEntry *symtab_add(SymbolTable *tab, const char *name, const char *kind,
                              const char *data_type, const char *scope, SourceSpan span) {
    if (tab->count >= tab->capacity) {
        tab->capacity = tab->capacity == 0 ? 32 : tab->capacity * 2;
        tab->items = (SymbolEntry *)realloc(tab->items, tab->capacity * sizeof(SymbolEntry));
    }
    SymbolEntry *e = &tab->items[tab->count];
    snprintf(e->id, sizeof(e->id), "sym-%zu", tab->count);
    snprintf(e->name, sizeof(e->name), "%s", name ? name : "");
    snprintf(e->kind, sizeof(e->kind), "%s", kind ? kind : "Variable");
    snprintf(e->data_type, sizeof(e->data_type), "%s", data_type ? data_type : "auto");
    snprintf(e->scope, sizeof(e->scope), "%s", scope ? scope : "global");
    e->line = span.line;
    e->span = span;
    tab->count++;
    return e;
}

const SymbolEntry *symtab_lookup(const SymbolTable *tab, const char *name) {
    if (!name) return NULL;
    for (size_t i = 0; i < tab->count; i++) {
        if (strcmp(tab->items[i].name, name) == 0) {
            return &tab->items[i];
        }
    }
    return NULL;
}

void symtab_print_json(FILE *out, const SymbolTable *tab) {
    fputc('[', out);
    for (size_t i = 0; i < tab->count; i++) {
        const SymbolEntry *e = &tab->items[i];
        if (i > 0) fputc(',', out);
        fputs("{\"id\":", out);
        json_print_escaped(out, e->id);
        fputs(",\"name\":", out);
        json_print_escaped(out, e->name);
        fputs(",\"kind\":", out);
        json_print_escaped(out, e->kind);
        fputs(",\"dataType\":", out);
        json_print_escaped(out, e->data_type);
        fputs(",\"scope\":", out);
        json_print_escaped(out, e->scope);
        fprintf(out, ",\"line\":%d,\"span\":", e->line);
        print_span_json(out, &e->span);
        fputc('}', out);
    }
    fputc(']', out);
}

void symtab_free(SymbolTable *tab) {
    free(tab->items);
    tab->items = NULL;
    tab->count = 0;
    tab->capacity = 0;
}
