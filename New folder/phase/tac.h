#ifndef TAC_H
#define TAC_H

#include "ast.h"

typedef struct {
    char id[24];
    int line_no;
    char text[256];
    char op[16];
    char lhs[64];
    char left_arg[64];
    char right_arg[64];
    char rhs_ref[64];
    int is_assign;
    SourceSpan span;
    SourceSpan origin_spans[2];
    size_t origin_count;
} TacInstr;

typedef struct {
    TacInstr *items;
    size_t count;
    size_t capacity;
} TacList;

void tac_generate(const AstNode *ast, const TokenList *tokens, TacList *out);
void tac_print_json(FILE *out, const TacList *list);
void tac_free(TacList *list);

#endif /* TAC_H */
