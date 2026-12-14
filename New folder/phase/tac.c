#include "tac.h"
#include <stdlib.h>
#include <string.h>

static void tac_emit(TacList *list, const char *text, SourceSpan span,
                     const char *op, const char *lhs, const char *l_arg,
                     const char *r_arg, int is_assign, const char *rhs_ref) {
    if (list->count >= list->capacity) {
        list->capacity = list->capacity == 0 ? 64 : list->capacity * 2;
        list->items = (TacInstr *)realloc(list->items, list->capacity * sizeof(TacInstr));
    }
    TacInstr *ins = &list->items[list->count];
    memset(ins, 0, sizeof(*ins));
    snprintf(ins->id, sizeof(ins->id), "ir-%zu", list->count);
    ins->line_no = (int)list->count + 1;
    snprintf(ins->text, sizeof(ins->text), "%s", text);
    if (op) snprintf(ins->op, sizeof(ins->op), "%s", op);
    if (lhs) snprintf(ins->lhs, sizeof(ins->lhs), "%s", lhs);
    if (l_arg) snprintf(ins->left_arg, sizeof(ins->left_arg), "%s", l_arg);
    if (r_arg) snprintf(ins->right_arg, sizeof(ins->right_arg), "%s", r_arg);
    ins->is_assign = is_assign;
    if (rhs_ref) snprintf(ins->rhs_ref, sizeof(ins->rhs_ref), "%s", rhs_ref);
    ins->span = span;
    snprintf(ins->span.phase, sizeof(ins->span.phase), "04");
    snprintf(ins->span.token_type, sizeof(ins->span.token_type), "TAC");
    list->count++;
}

static void lower_expr(const AstNode *node, TacList *list, int *t_idx, char *out_ref, size_t cap) {
    if (!node) { out_ref[0] = '\0'; return; }
    if (strcmp(node->kind, "Literal") == 0 || strcmp(node->kind, "Identifier") == 0) {
        snprintf(out_ref, cap, "%s", node->label);
        return;
    }
    if (strcmp(node->kind, "BinaryExpr") == 0 && node->child_count >= 2) {
        char l[64], r[64], tmp[32], line[256];
        lower_expr(node->children[0], list, t_idx, l, sizeof(l));
        lower_expr(node->children[1], list, t_idx, r, sizeof(r));
        snprintf(tmp, sizeof(tmp), "t%d", (*t_idx)++);
        snprintf(line, sizeof(line), "  %s = %s %s %s", tmp, l, node->op, r);
        tac_emit(list, line, node->span, node->op, tmp, l, r, 0, NULL);
        TacInstr *ins = &list->items[list->count - 1];
        ins->origin_spans[0] = node->children[0]->span;
        ins->origin_spans[1] = node->children[1]->span;
        ins->origin_count = 2;
        snprintf(out_ref, cap, "%s", tmp);
        return;
    }
    char tmp[32], line[256];
    snprintf(tmp, sizeof(tmp), "t%d", (*t_idx)++);
    snprintf(line, sizeof(line), "  %s = %s", tmp, node->label);
    tac_emit(list, line, node->span, NULL, tmp, NULL, NULL, 0, NULL);
    snprintf(out_ref, cap, "%s", tmp);
}

static void visit_ast(const AstNode *node, const TokenList *tokens, TacList *list, int *t_idx, int *l_idx) {
    if (!node) return;
    char line[256];

    if (strcmp(node->kind, "FunctionDecl") == 0) {
        snprintf(line, sizeof(line), "FUNC_BEGIN %s", node->label);
        tac_emit(list, line, node->span, NULL, NULL, NULL, NULL, 0, NULL);
        for (size_t i = 0; i < node->child_count; i++) visit_ast(node->children[i], tokens, list, t_idx, l_idx);
        tac_emit(list, "FUNC_END", node->span, NULL, NULL, NULL, NULL, 0, NULL);
        return;
    }
    if (strcmp(node->kind, "VarDecl") == 0) {
        size_t eq_idx = node->tok_end_idx;
        for (size_t i = node->tok_start_idx; i < node->tok_end_idx; i++) {
            if (strcmp(tokens->items[i].lexeme, "=") == 0) { eq_idx = i; break; }
        }
        if (eq_idx > node->tok_start_idx && node->child_count > 0) {
            const char *var_name = tokens->items[eq_idx - 1].lexeme;
            char rhs[64];
            lower_expr(node->children[0], list, t_idx, rhs, sizeof(rhs));
            snprintf(line, sizeof(line), "  %s = %s", var_name, rhs);
            tac_emit(list, line, node->span, NULL, var_name, NULL, NULL, 1, rhs);
        } else {
            snprintf(line, sizeof(line), "  ALLOC %s", node->label);
            tac_emit(list, line, node->span, NULL, NULL, NULL, NULL, 0, NULL);
        }
        return;
    }
    if (strcmp(node->kind, "ReturnStmt") == 0) {
        char r[64];
        if (node->child_count > 0) lower_expr(node->children[0], list, t_idx, r, sizeof(r));
        else snprintf(r, sizeof(r), "%s", node->label);
        snprintf(line, sizeof(line), "  return %s", r);
        tac_emit(list, line, node->span, NULL, NULL, NULL, NULL, 0, NULL);
        return;
    }
    if (strncmp(node->kind, "ControlFlow", 11) == 0) {
        int lbl = (*l_idx)++;
        snprintf(line, sizeof(line), "  ifFalse (%s) goto L%d", node->label, lbl);
        tac_emit(list, line, node->span, NULL, NULL, NULL, NULL, 0, NULL);
        for (size_t i = 0; i < node->child_count; i++) visit_ast(node->children[i], tokens, list, t_idx, l_idx);
        snprintf(line, sizeof(line), "L%d:", lbl);
        tac_emit(list, line, node->span, NULL, NULL, NULL, NULL, 0, NULL);
        return;
    }

    for (size_t i = 0; i < node->child_count; i++) {
        visit_ast(node->children[i], tokens, list, t_idx, l_idx);
    }
}

void tac_generate(const AstNode *ast, const TokenList *tokens, TacList *out) {
    out->items = NULL;
    out->count = 0;
    out->capacity = 0;
    int t_idx = 0;
    int l_idx = 0;
    visit_ast(ast, tokens, out, &t_idx, &l_idx);
}

void tac_print_json(FILE *out, const TacList *list) {
    fputc('[', out);
    for (size_t i = 0; i < list->count; i++) {
        const TacInstr *ins = &list->items[i];
        if (i > 0) fputc(',', out);
        fputs("{\"id\":", out);
        json_print_escaped(out, ins->id);
        fprintf(out, ",\"lineNo\":%d,\"text\":", ins->line_no);
        json_print_escaped(out, ins->text);
        fputs(",\"span\":", out);
        print_span_json(out, &ins->span);
        fputc('}', out);
    }
    fputc(']', out);
}

void tac_free(TacList *list) {
    free(list->items);
    list->items = NULL;
    list->count = 0;
    list->capacity = 0;
}
