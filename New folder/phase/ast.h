#ifndef AST_H
#define AST_H

#include "spans.h"

typedef struct AstNode {
    char id[24];
    char kind[32];
    char *label;
    char op[16];
    char *left_text;
    char *right_text;
    SourceSpan span;
    int expects_block;
    size_t tok_start_idx;
    size_t tok_end_idx;
    struct AstNode **children;
    size_t child_count;
    size_t child_cap;
} AstNode;

AstNode *ast_create_node(const char *kind, const char *label, SourceSpan span);
void ast_add_child(AstNode *parent, AstNode *child);
AstNode *ast_build_expr(const TokenList *tokens, const LineMap *map, size_t start_idx, size_t end_idx);
void ast_print_json(FILE *out, const AstNode *node);
void ast_free(AstNode *node);

#endif /* AST_H */
