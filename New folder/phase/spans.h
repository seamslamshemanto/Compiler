#ifndef SPANS_H
#define SPANS_H

#include <stddef.h>
#include <stdio.h>

typedef struct {
    int start_offset;
    int end_offset;
    int line;
    int start_col;
    int end_col;
    char phase[4];
    char token_type[32];
    char label[160];
} SourceSpan;

typedef struct {
    char id[24];
    char type[32];
    char *lexeme;
    SourceSpan span;
} Token;

typedef struct {
    Token *items;
    size_t count;
    size_t capacity;
} TokenList;

typedef struct {
    int *starts;
    size_t line_count;
} LineMap;

LineMap compute_line_map(const char *src, size_t len);
void free_line_map(LineMap *map);
void offset_to_line_col(const LineMap *map, int offset, int *out_line, int *out_col);
SourceSpan make_span(const LineMap *map, int start_offset, int end_offset,
                     const char *phase, const char *token_type, const char *label);

void token_list_init(TokenList *list);
void token_list_push(TokenList *list, const char *type, const char *lexeme, SourceSpan span);
void token_list_free(TokenList *list);

int is_c_keyword(const char *word);
int is_c_type(const char *word);
void json_print_escaped(FILE *out, const char *s);
void print_span_json(FILE *out, const SourceSpan *sp);

#endif /* SPANS_H */
