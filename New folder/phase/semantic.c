#include "semantic.h"
#include <stdlib.h>
#include <string.h>

static void push_sem_item(SemanticResult *res, const char *cat, const char *summary,
                          const char *badge, SourceSpan span, const SourceSpan *decl_span) {
    if (res->count >= res->capacity) {
        res->capacity = res->capacity == 0 ? 32 : res->capacity * 2;
        res->items = (SemanticItem *)realloc(res->items, res->capacity * sizeof(SemanticItem));
    }
    SemanticItem *it = &res->items[res->count];
    snprintf(it->id, sizeof(it->id), "sem-%zu", res->count);
    snprintf(it->category, sizeof(it->category), "%s", cat);
    snprintf(it->summary, sizeof(it->summary), "%s", summary);
    snprintf(it->badge, sizeof(it->badge), "%s", badge);
    it->span = span;
    if (decl_span) {
        it->has_decl_span = 1;
        it->decl_span = *decl_span;
    } else {
        it->has_decl_span = 0;
    }
    res->count++;
}

static void walk_ast(const AstNode *node, const TokenList *tokens, SymbolTable *symtab,
                     SemanticResult *res, const char *scope) {
    if (!node) return;

    if (strcmp(node->kind, "FunctionDecl") == 0) {
        char fn_name[64] = {0};
        const char *lp = strchr(node->label, '(');
        if (lp && lp > node->label) {
            const char *end = lp;
            while (end > node->label && end[-1] == ' ') end--;
            const char *start = end;
            while (start > node->label && (start[-1] == '_' || (start[-1] >= 'A' && start[-1] <= 'Z') ||
                   (start[-1] >= 'a' && start[-1] <= 'z') || (start[-1] >= '0' && start[-1] <= '9'))) {
                start--;
            }
            size_t len = (size_t)(end - start);
            if (len > 0 && len < sizeof(fn_name)) {
                memcpy(fn_name, start, len);
                fn_name[len] = '\0';
                symtab_add(symtab, fn_name, "Function", "fn", scope, node->span);
                char summary[192];
                snprintf(summary, sizeof(summary), "Declare function %s", fn_name);
                SourceSpan sp = node->span;
                snprintf(sp.phase, sizeof(sp.phase), "03");
                push_sem_item(res, "ScopeBinding", summary, "fn", sp, NULL);
                scope = fn_name;
            }
        }
    } else if (strcmp(node->kind, "VarDecl") == 0 && node->tok_end_idx > node->tok_start_idx) {
        size_t eq_idx = node->tok_end_idx;
        for (size_t i = node->tok_start_idx; i < node->tok_end_idx; i++) {
            if (strcmp(tokens->items[i].lexeme, "=") == 0) { eq_idx = i; break; }
        }
        if (eq_idx > node->tok_start_idx + 1) {
            const Token *name_tok = &tokens->items[eq_idx - 1];
            const char *type_lex = tokens->items[node->tok_start_idx].lexeme;
            if (strcmp(name_tok->type, "IDENTIFIER") == 0) {
                symtab_add(symtab, name_tok->lexeme, "Variable", type_lex, scope, name_tok->span);
                char summary[192];
                snprintf(summary, sizeof(summary), "Declare variable %s : %s", name_tok->lexeme, type_lex);
                SourceSpan sp = name_tok->span;
                snprintf(sp.phase, sizeof(sp.phase), "03");
                push_sem_item(res, "ScopeBinding", summary, type_lex, sp, NULL);

                if (strcmp(type_lex, "double") == 0 || strcmp(type_lex, "float") == 0) {
                    for (size_t k = eq_idx + 1; k < node->tok_end_idx; k++) {
                        if (strcmp(tokens->items[k].type, "INTEGER_LITERAL") == 0) {
                            snprintf(summary, sizeof(summary), "Implicit inttofloat(%s) -> %s",
                                     tokens->items[k].lexeme, type_lex);
                            SourceSpan conv_sp = tokens->items[k].span;
                            snprintf(conv_sp.phase, sizeof(conv_sp.phase), "03");
                            push_sem_item(res, "TypeConversion", summary, "int -> float", conv_sp, &name_tok->span);
                            break;
                        }
                    }
                }
            }
        }
    } else if (strcmp(node->kind, "BinaryExpr") == 0) {
        char summary[192];
        snprintf(summary, sizeof(summary), "Type-check (%s %s %s)",
                 node->left_text ? node->left_text : "",
                 node->op,
                 node->right_text ? node->right_text : "");
        SourceSpan sp = node->span;
        snprintf(sp.phase, sizeof(sp.phase), "03");
        push_sem_item(res, "TypeCheck", summary, "op-check", sp, NULL);
    } else if (strcmp(node->kind, "Identifier") == 0) {
        const SymbolEntry *decl = symtab_lookup(symtab, node->label);
        if (decl && decl->span.start_offset != node->span.start_offset) {
            char summary[192];
            snprintf(summary, sizeof(summary), "Resolve \"%s\" -> declared at L%d", node->label, decl->line);
            SourceSpan sp = node->span;
            snprintf(sp.phase, sizeof(sp.phase), "03");
            push_sem_item(res, "SymbolUse", summary, decl->data_type, sp, &decl->span);
        }
    }

    for (size_t i = 0; i < node->child_count; i++) {
        walk_ast(node->children[i], tokens, symtab, res, scope);
    }
}

void semantic_analyze(const AstNode *ast, const TokenList *tokens, SymbolTable *symtab, SemanticResult *out) {
    out->items = NULL;
    out->count = 0;
    out->capacity = 0;
    walk_ast(ast, tokens, symtab, out, "global");
}

void semantic_print_json(FILE *out, const SemanticResult *res) {
    fputc('[', out);
    for (size_t i = 0; i < res->count; i++) {
        const SemanticItem *it = &res->items[i];
        if (i > 0) fputc(',', out);
        fputs("{\"id\":", out);
        json_print_escaped(out, it->id);
        fputs(",\"category\":", out);
        json_print_escaped(out, it->category);
        fputs(",\"summary\":", out);
        json_print_escaped(out, it->summary);
        fputs(",\"badge\":", out);
        json_print_escaped(out, it->badge);
        fputs(",\"span\":", out);
        print_span_json(out, &it->span);
        if (it->has_decl_span) {
            fputs(",\"declSpan\":", out);
            print_span_json(out, &it->decl_span);
        }
        fputc('}', out);
    }
    fputc(']', out);
}

void semantic_free(SemanticResult *res) {
    free(res->items);
    res->items = NULL;
    res->count = 0;
    res->capacity = 0;
}
