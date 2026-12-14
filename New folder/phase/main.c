#include "spans.h"
#include "ast.h"
#include "symtab.h"
#include "semantic.h"
#include "tac.h"
#include "opt.h"
#include "codegen.h"

#include <ctype.h>
#include <stdlib.h>
#include <string.h>

static char *dup_slice(const char *s, size_t n) {
    char *p = (char *)malloc(n + 1);
    memcpy(p, s, n);
    p[n] = '\0';
    return p;
}

/* Built-in C scanner/parser driver matching lexer.l & parser.y rules */
static void scan_source_c(const char *src, size_t len, const LineMap *map, TokenList *tokens) {
    size_t i = 0;
    while (i < len) {
        unsigned char ch = (unsigned char)src[i];
        char next = i + 1 < len ? src[i + 1] : '\0';
        if (isspace(ch)) { i++; continue; }
        if (ch == '/' && next == '/') { while (i < len && src[i] != '\n') i++; continue; }
        if (ch == '/' && next == '*') {
            i += 2;
            while (i + 1 < len && !(src[i] == '*' && src[i + 1] == '/')) i++;
            i = (i + 1 < len) ? i + 2 : len;
            continue;
        }
        size_t start = i;
        if (ch == '#') {
            while (i < len && src[i] != '\n') i++;
            char *lex = dup_slice(src + start, i - start);
            token_list_push(tokens, "PREPROCESSOR", lex, make_span(map, (int)start, (int)i, "01", "PREPROCESSOR", lex));
            free(lex);
            continue;
        }
        if (ch == '"' || ch == '\'') {
            char q = (char)ch;
            i++;
            while (i < len && src[i] != '\n') {
                if (src[i] == '\\' && i + 1 < len) i += 2;
                else if (src[i] == q) { i++; break; }
                else i++;
            }
            char *lex = dup_slice(src + start, i - start);
            const char *t = q == '"' ? "STRING_LITERAL" : "CHAR_LITERAL";
            token_list_push(tokens, t, lex, make_span(map, (int)start, (int)i, "01", t, lex));
            free(lex);
            continue;
        }
        if (isdigit(ch)) {
            int is_float = 0;
            while (i < len && (isalnum((unsigned char)src[i]) || src[i] == '.')) {
                if (src[i] == '.') is_float = 1;
                i++;
            }
            char *lex = dup_slice(src + start, i - start);
            const char *t = is_float ? "FLOAT_LITERAL" : "INTEGER_LITERAL";
            token_list_push(tokens, t, lex, make_span(map, (int)start, (int)i, "01", t, lex));
            free(lex);
            continue;
        }
        if (isalpha(ch) || ch == '_' || ch == '$') {
            while (i < len && (isalnum((unsigned char)src[i]) || src[i] == '_' || src[i] == '$')) i++;
            char *lex = dup_slice(src + start, i - start);
            const char *t = is_c_keyword(lex) ? "KEYWORD" : (is_c_type(lex) ? "TYPE" : "IDENTIFIER");
            token_list_push(tokens, t, lex, make_span(map, (int)start, (int)i, "01", t, lex));
            free(lex);
            continue;
        }
        char buf[2] = {(char)ch, '\0'};
        const char *t = strchr("+-*/%=<>!&|^~?:", ch) ? "OPERATOR" : "PUNCTUATION";
        i++;
        token_list_push(tokens, t, buf, make_span(map, (int)start, (int)i, "01", t, buf));
    }
}

static AstNode *parse_tokens_c(const TokenList *tokens, const LineMap *map, const char *src) {
    AstNode *root = ast_create_node("Program", "C", make_span(map, 0, (int)strlen(src), "02", "Program", "Program Root"));
    AstNode *stack[64];
    int sp_top = 0;
    stack[0] = root;

    for (size_t i = 0; i < tokens->count; ) {
        const Token *tok = &tokens->items[i];
        AstNode *parent = stack[sp_top];
        if (strcmp(tok->type, "PREPROCESSOR") == 0) {
            ast_add_child(parent, ast_create_node("Preprocessor", tok->lexeme, tok->span));
            i++;
            continue;
        }
        if (strcmp(tok->lexeme, "{") == 0) {
            if (parent->child_count > 0 && parent->children[parent->child_count - 1]->expects_block && sp_top < 63) {
                stack[++sp_top] = parent->children[parent->child_count - 1];
            } else if (sp_top < 63) {
                AstNode *blk = ast_create_node("Block", "{ ... }", tok->span);
                ast_add_child(parent, blk);
                stack[++sp_top] = blk;
            }
            i++;
            continue;
        }
        if (strcmp(tok->lexeme, "}") == 0) {
            if (sp_top > 0) sp_top--;
            i++;
            continue;
        }
        if (strcmp(tok->lexeme, ";") == 0) { i++; continue; }

        size_t j = i;
        int depth = 0, saw_brace = 0;
        while (j < tokens->count) {
            const char *lx = tokens->items[j].lexeme;
            if (strcmp(lx, "(") == 0) depth++;
            else if (strcmp(lx, ")") == 0) depth--;
            else if (depth <= 0 && strcmp(lx, "{") == 0) { saw_brace = 1; break; }
            else if (depth <= 0 && (strcmp(lx, ";") == 0 || strcmp(lx, "}") == 0)) break;
            j++;
        }
        size_t last_idx = (j > i) ? j - 1 : i;
        SourceSpan nspan = make_span(map, tok->span.start_offset, tokens->items[last_idx].span.end_offset,
                                     "02", "Stmt", tok->lexeme);
        const char *kind = saw_brace ? "FunctionDecl" :
                           (strcmp(tok->lexeme, "return") == 0 ? "ReturnStmt" :
                           (strcmp(tok->type, "TYPE") == 0 ? "VarDecl" : "ExprStmt"));
        AstNode *node = ast_create_node(kind, tok->lexeme, nspan);
        node->expects_block = saw_brace;
        node->tok_start_idx = i;
        node->tok_end_idx = j;
        if (strcmp(kind, "VarDecl") == 0) {
            for (size_t k = i; k < j; k++) {
                if (strcmp(tokens->items[k].lexeme, "=") == 0 && k + 1 < j) {
                    ast_add_child(node, ast_build_expr(tokens, map, k + 1, j));
                    break;
                }
            }
        } else if (strcmp(kind, "ReturnStmt") == 0 && i + 1 < j) {
            ast_add_child(node, ast_build_expr(tokens, map, i + 1, j));
        }
        ast_add_child(parent, node);
        i = (j < tokens->count && strcmp(tokens->items[j].lexeme, ";") == 0) ? j + 1 : j;
    }
    return root;
}

int main(int argc, char **argv) {
    const char *src = "int main() {\n    int a = 60;\n    double rate = 60;\n    int sum = 2 + 3;\n    return sum;\n}\n";
    char *file_buf = NULL;
    if (argc > 1) {
        FILE *f = fopen(argv[1], "rb");
        if (f) {
            fseek(f, 0, SEEK_END);
            long sz = ftell(f);
            fseek(f, 0, SEEK_SET);
            file_buf = (char *)malloc((size_t)sz + 1);
            size_t rd = fread(file_buf, 1, (size_t)sz, f);
            file_buf[rd] = '\0';
            fclose(f);
            src = file_buf;
        }
    }

    size_t len = strlen(src);
    LineMap map = compute_line_map(src, len);
    TokenList tokens;
    token_list_init(&tokens);
    scan_source_c(src, len, &map, &tokens);

    AstNode *ast = parse_tokens_c(&tokens, &map, src);
    SymbolTable symtab;
    symtab_init(&symtab);
    SemanticResult sem;
    semantic_analyze(ast, &tokens, &symtab, &sem);

    TacList tac;
    tac_generate(ast, &tokens, &tac);
    OptList opt;
    opt_run(&tac, "-O2", &opt);
    TargetList codegen;
    codegen_emit(&opt, &codegen);

    printf("{\"tokens\":[");
    for (size_t i = 0; i < tokens.count; i++) {
        if (i > 0) putchar(',');
        printf("{\"id\":"); json_print_escaped(stdout, tokens.items[i].id);
        printf(",\"type\":"); json_print_escaped(stdout, tokens.items[i].type);
        printf(",\"lexeme\":"); json_print_escaped(stdout, tokens.items[i].lexeme);
        printf(",\"span\":"); print_span_json(stdout, &tokens.items[i].span);
        putchar('}');
    }
    printf("],\"ast\":"); ast_print_json(stdout, ast);
    printf(",\"symbols\":"); symtab_print_json(stdout, &symtab);
    printf(",\"semanticItems\":"); semantic_print_json(stdout, &sem);
    printf(",\"ir\":"); tac_print_json(stdout, &tac);
    printf(",\"optimized\":"); opt_print_json(stdout, &opt);
    printf(",\"codegen\":"); codegen_print_json(stdout, &codegen);
    printf("}\n");

    codegen_free(&codegen);
    opt_free(&opt);
    tac_free(&tac);
    semantic_free(&sem);
    symtab_free(&symtab);
    ast_free(ast);
    token_list_free(&tokens);
    free_line_map(&map);
    free(file_buf);
    return 0;
}
