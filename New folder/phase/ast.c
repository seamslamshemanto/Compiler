#include "ast.h"
#include <stdlib.h>
#include <string.h>

static int g_ast_counter = 0;

static char *dup_range_text(const TokenList *tokens, size_t start_idx, size_t end_idx) {
    size_t total = 1;
    for (size_t i = start_idx; i < end_idx; i++) {
        total += strlen(tokens->items[i].lexeme) + 1;
    }
    char *buf = (char *)malloc(total);
    buf[0] = '\0';
    for (size_t i = start_idx; i < end_idx; i++) {
        if (i > start_idx) strcat(buf, " ");
        strcat(buf, tokens->items[i].lexeme);
    }
    return buf;
}

AstNode *ast_create_node(const char *kind, const char *label, SourceSpan span) {
    AstNode *node = (AstNode *)calloc(1, sizeof(AstNode));
    snprintf(node->id, sizeof(node->id), "ast-%d", g_ast_counter++);
    snprintf(node->kind, sizeof(node->kind), "%s", kind);
    node->label = strdup(label ? label : "");
    node->span = span;
    return node;
}

void ast_add_child(AstNode *parent, AstNode *child) {
    if (!parent || !child) return;
    if (parent->child_count >= parent->child_cap) {
        parent->child_cap = parent->child_cap == 0 ? 4 : parent->child_cap * 2;
        parent->children = (AstNode **)realloc(parent->children, parent->child_cap * sizeof(AstNode *));
    }
    parent->children[parent->child_count++] = child;
}

AstNode *ast_build_expr(const TokenList *tokens, const LineMap *map, size_t start_idx, size_t end_idx) {
    if (start_idx >= end_idx) return NULL;
    const Token *first = &tokens->items[start_idx];
    const Token *last = &tokens->items[end_idx - 1];

    if (end_idx - start_idx == 1) {
        const char *kind = strstr(first->type, "LITERAL") ? "Literal" :
                           (strcmp(first->type, "IDENTIFIER") == 0 ? "Identifier" : "ExprToken");
        char lbl[160];
        snprintf(lbl, sizeof(lbl), "%s: %s", kind, first->lexeme);
        SourceSpan sp = make_span(map, first->span.start_offset, last->span.end_offset, "02", kind, lbl);
        return ast_create_node(kind, first->lexeme, sp);
    }

    int depth = 0;
    for (size_t i = start_idx; i < end_idx; i++) {
        const char *lx = tokens->items[i].lexeme;
        if (strcmp(lx, "(") == 0 || strcmp(lx, "[") == 0) depth++;
        else if (strcmp(lx, ")") == 0 || strcmp(lx, "]") == 0) depth--;
        else if (depth == 0 && (strcmp(lx, "=") == 0 || strcmp(lx, "+=") == 0 || strcmp(lx, "-=") == 0) &&
                 i > start_idx && i + 1 < end_idx) {
            char lbl[160];
            snprintf(lbl, sizeof(lbl), "AssignExpr: %s", lx);
            SourceSpan sp = make_span(map, first->span.start_offset, last->span.end_offset, "02", "AssignExpr", lbl);
            AstNode *node = ast_create_node("AssignExpr", lx, sp);
            ast_add_child(node, ast_build_expr(tokens, map, start_idx, i));
            ast_add_child(node, ast_build_expr(tokens, map, i + 1, end_idx));
            return node;
        }
    }

    static const char *PREC_OPS[][6] = {
        {"||", "&&", NULL},
        {"==", "!=", "<", ">", "<=", ">="},
        {"+", "-", "<<", ">>", NULL},
        {"*", "/", "%", NULL}
    };
    for (size_t g = 0; g < 4; g++) {
        depth = 0;
        for (size_t idx = end_idx; idx-- > start_idx;) {
            const char *lx = tokens->items[idx].lexeme;
            if (strcmp(lx, ")") == 0 || strcmp(lx, "]") == 0) depth++;
            else if (strcmp(lx, "(") == 0 || strcmp(lx, "[") == 0) depth--;
            else if (depth == 0 && idx > start_idx && idx + 1 < end_idx) {
                int match = 0;
                for (size_t k = 0; k < 6 && PREC_OPS[g][k]; k++) {
                    if (strcmp(lx, PREC_OPS[g][k]) == 0) { match = 1; break; }
                }
                if (match) {
                    char lbl[160];
                    snprintf(lbl, sizeof(lbl), "BinaryExpr: %s", lx);
                    SourceSpan sp = make_span(map, first->span.start_offset, last->span.end_offset, "02", "BinaryExpr", lbl);
                    AstNode *node = ast_create_node("BinaryExpr", lx, sp);
                    snprintf(node->op, sizeof(node->op), "%s", lx);
                    node->left_text = dup_range_text(tokens, start_idx, idx);
                    node->right_text = dup_range_text(tokens, idx + 1, end_idx);
                    ast_add_child(node, ast_build_expr(tokens, map, start_idx, idx));
                    ast_add_child(node, ast_build_expr(tokens, map, idx + 1, end_idx));
                    return node;
                }
            }
        }
    }

    char *joined = dup_range_text(tokens, start_idx, end_idx);
    SourceSpan sp = make_span(map, first->span.start_offset, last->span.end_offset, "02", "Expr", joined);
    AstNode *node = ast_create_node("Expr", joined, sp);
    free(joined);
    return node;
}

void ast_print_json(FILE *out, const AstNode *node) {
    fputs("{\"id\":", out);
    json_print_escaped(out, node->id);
    fputs(",\"kind\":", out);
    json_print_escaped(out, node->kind);
    fputs(",\"label\":", out);
    json_print_escaped(out, node->label);
    fputs(",\"span\":", out);
    print_span_json(out, &node->span);
    fputs(",\"children\":[", out);
    for (size_t i = 0; i < node->child_count; i++) {
        if (i > 0) fputc(',', out);
        ast_print_json(out, node->children[i]);
    }
    fputs("]}", out);
}

void ast_free(AstNode *node) {
    if (!node) return;
    for (size_t i = 0; i < node->child_count; i++) {
        ast_free(node->children[i]);
    }
    free(node->children);
    free(node->label);
    free(node->left_text);
    free(node->right_text);
    free(node);
}
