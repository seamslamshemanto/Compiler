#ifndef SEMANTIC_H
#define SEMANTIC_H

#include "ast.h"
#include "symtab.h"

typedef struct {
    char id[24];
    char category[32];
    char summary[192];
    char badge[32];
    SourceSpan span;
    int has_decl_span;
    SourceSpan decl_span;
} SemanticItem;

typedef struct {
    SemanticItem *items;
    size_t count;
    size_t capacity;
} SemanticResult;

void semantic_analyze(const AstNode *ast, const TokenList *tokens, SymbolTable *symtab, SemanticResult *out);
void semantic_print_json(FILE *out, const SemanticResult *res);
void semantic_free(SemanticResult *res);

#endif /* SEMANTIC_H */
